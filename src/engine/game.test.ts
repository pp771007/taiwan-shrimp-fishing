import { describe, expect, it } from 'vitest';
import { DUEL_FROM_CAUGHT, GRILL_FROM_COINS, HOUR_MS, MATCH_FEE, RIVALS, TICKETS, TRADE_FROM_CAUGHT, speciesOf, type SpeciesId } from './balance.ts';
import type { Fishing } from './fishing.ts';
import { Game, featOf, newSave, standings, type GameEvent, type Save } from './game.ts';
import { SEATS } from './pool.ts';

function seated(change: Partial<Save> = {}, seed = 3): Game {
    const game = new Game({ ...newSave(), ticketMs: HOUR_MS, deeds: ['first'], ...change }, seed);
    game.sit(SEATS.find((s) => !game.npcs.some((n) => n.seat.id === s.id))!.id);
    return game;
}
/** 正前方；剛好有別人的浮標就往旁邊讓 */
const ahead = (game: Game): [number, number] => {
    const s = game.seat!;
    const at = (side: number): [number, number] => [s.x - Math.sin(s.yaw) * 1.6 + Math.cos(s.yaw) * side, s.z - Math.cos(s.yaw) * 1.6 - Math.sin(s.yaw) * side];
    return [0, 0.45, -0.45].map(at).find(([x, z]) => !game.snags(x, z)) ?? at(0);
};
/** 跑到條件成立；太久就當作壞掉 */
function run(game: Game, until: () => boolean, limitMs = 240_000): GameEvent[] {
    const seen: GameEvent[] = [];
    for (let t = 0; t < limitMs; t += 20) {
        game.tick(20);
        seen.push(...game.drain());
        if (until()) return seen;
    }
    throw new Error(`等不到（停在 ${game.fishing.phase}）`);
}
/** 用該有的手法把一隻拉上來：按著拉，線紅了就放 */
function pull(f: Fishing): void {
    if (f.fight) f.setHold(!f.fight.red);
}
function fight(game: Game): void {
    while (game.fishing.phase !== 'fight') {
        if (game.fishing.phase === 'ready') game.cast(...ahead(game), 1000);
        if (game.fishing.beat?.kind === 'take' && game.fishing.beatT > 700) game.fishing.strike();
        game.tick(20);
    }
}
function catchOne(game: Game): void {
    for (let i = 0; i < 30_000 && game.fishing.phase !== 'landed'; i++) {
        const f = game.fishing;
        if (f.phase === 'ready') game.cast(...ahead(game), 1000);
        if (f.beat?.kind === 'take' && f.beatT > 700) f.strike();
        pull(f);
        game.tick(20);
    }
}
const netOf = (...list: [SpeciesId, number][]) => list.map(([species, g]) => ({ species, g }));
/** 剛拉上岸，戰利品卡還開著 */
function landed(game: Game, ...list: [SpeciesId, number][]): void {
    game.fishing.catches = netOf(...list);
    game.fishing.phase = 'landed';
}

describe('錢與時間', () => {
    it('買票扣錢、加時間；錢不夠就買不到', () => {
        const game = new Game(newSave(), 1);
        const before = game.save.coins;
        expect(game.buyTicket(2)).toBe(true);
        expect(game.save).toMatchObject({ ticketMs: 2 * HOUR_MS, coins: before - TICKETS[1]!.price });
        game.save.coins = 10;
        expect(game.buyTicket(1)).toBe(false);
        expect(game.save.ticketMs).toBe(2 * HOUR_MS);
    });

    it('時間到的時候正在拉，拉完那隻才結束', () => {
        const game = seated();
        fight(game);
        game.save.ticketMs = 20;
        game.drain();
        const during = run(game, () => {
            pull(game.fishing);
            return game.fishing.phase !== 'fight';
        });
        expect(during.some((e) => e.type === 'ticketEnd')).toBe(false);
        game.stow();
        expect(run(game, () => !game.isFishing).some((e) => e.type === 'ticketEnd')).toBe(true);
    });

    it('整數小時的單，超時拉上來的那隻算在這一小時', () => {
        const game = seated();
        fight(game);
        Object.assign(game.save.window, { ms: HOUR_MS - 20, g: 230, count: 4 });
        game.save.ticketMs = 20;
        game.tick(20);
        landed(game, ['male', 100]);
        game.stow();
        expect(game.save.rank).toBe(1);
    });

    it('每小時給一張成績：幾克、最重哪隻、跟以前最好的比；下一小時從零秤起', () => {
        const game = seated({ ticketMs: 3 * HOUR_MS });
        const hour = (...list: [SpeciesId, number][]) => {
            landed(game, ...list);
            game.stow();
            game.save.window.ms = HOUR_MS - 20;
            return run(game, () => game.save.window.count === 0).flatMap((e) => (e.type === 'hourOver' ? [e.hour] : []))[0];
        };
        expect(hour(['female', 50], ['male', 90])).toEqual({ g: 140, count: 2, top: { species: 'male', g: 90 }, before: 0, recent: [140] });
        expect(hour(['female', 60])).toMatchObject({ g: 60, top: { g: 60 }, before: 140, recent: [140, 60] });
        // 什麼都沒釣到，最後一根是 0，不是把上一小時蓋掉
        game.save.ticketMs = 20;
        const [end] = run(game, () => !game.isFishing).flatMap((e) => (e.type === 'ticketEnd' ? [e.hour] : []));
        expect(end).toMatchObject({ g: 0, recent: [140, 60, 0] });
        expect(game.save.hours).toEqual([140, 60]);
    });

    it('拉到時間歸零才離開座位，這張單就算結束，沒退的飽留到下一張', () => {
        const game = seated({ fedMs: 60_000 });
        game.tick(20);
        game.save.ticketMs = 0;
        landed(game, ['female', 50]);
        const closed = structuredClone(game.snapshot());
        game.leaveSeat();
        expect(game.isFishing).toBe(false);
        expect(game.save).toMatchObject({ fedMs: 59_980, net: netOf(['female', 50]), hours: [50] });
        expect(game.drain()).toContainEqual(expect.objectContaining({ type: 'hourOver', hour: expect.objectContaining({ g: 50 }) }));
        // 沒收戰利品就關掉網頁，下次進來一樣要結
        const back = new Game(closed, 1);
        back.leaveSeat();
        expect(back.save).toMatchObject({ fedMs: 59_980, net: netOf(['female', 50]), hours: [50] });
    });

    it('看戰利品看到一半關掉網頁，蝦子已經在存檔裡', () => {
        const game = seated();
        landed(game, ['king', 600]);
        expect(game.snapshot()).toMatchObject({ net: netOf(['king', 600]), dex: { king: { count: 1 } } });
        expect(game.save.net).toEqual([]);
    });

    it('身無分文、網子也空了，刷池子換半小時；還有蝦可以賣就不行', () => {
        const game = new Game({ ...newSave(), coins: 0 }, 1);
        game.save.net = netOf(['female', 50]);
        expect(game.doChore()).toBe(false);
        game.sell();
        game.save.coins = 0;
        expect(game.doChore()).toBe(true);
        expect(game.save.ticketMs).toBe(HOUR_MS / 2);
    });

    it('一直回蝦會降價，過一陣子恢復', () => {
        const game = seated({ net: netOf(['male', 3000]) });
        const first = game.quote().factor;
        game.sell();
        game.save.net = netOf(['male', 3000]);
        const second = game.quote().factor;
        expect(second).toBeLessThan(first);
        run(game, () => !game.isFishing, HOUR_MS + 1000);
        expect(game.quote().factor).toBeGreaterThan(second);
    });
});

describe('釣', () => {
    it('穩訊停住再揚竿，拉上來進網子、記進圖鑑', () => {
        const game = seated();
        catchOne(game);
        const got = game.stow();
        expect(got.length).toBeGreaterThan(0);
        expect(game.save.net).toEqual(got);
        expect(game.save.dex[got[0]!.species]!.bestG).toBeGreaterThan(0);
    });

    it('彈尾巴的時候硬拉會噴蝦', () => {
        const game = seated();
        const seen = run(game, () => {
            const f = game.fishing;
            if (f.phase === 'ready') game.cast(...ahead(game), 1000);
            if (f.beat?.kind === 'take' && f.beatT > 700) f.strike();
            if (f.phase === 'fight') f.setHold(true);
            if (f.phase === 'landed') game.stow();
            return f.phase === 'busy' && f.streak === 0 && game.save.stats.casts > 0;
        });
        expect(seen.some((e) => e.type === 'lose' && e.why === 'burst')).toBe(true);
    });

    it('跑掉了會說是誰、什麼顏色；底下還有第二隻不洩底', () => {
        const game = seated();
        const f = game.fishing;
        run(game, () => {
            if (f.phase === 'ready') game.cast(...ahead(game), 1000);
            if (f.beat?.kind === 'take' && f.beatT > 700) f.strike();
            return f.phase === 'fight';
        });
        f.fight!.catches = [{ species: 'male', g: 100, color: 'gold' }, { species: 'female', g: 50 }];
        f.fight!.tension = 9;
        game.drain();
        game.tick(20);
        expect(game.drain().filter((e) => e.type === 'lose')).toEqual([{ type: 'lose', why: 'burst', species: 'male', color: 'gold' }]);
    });

    it('拉完一隻之後手指沒放開，下一竿不會一直把蝦嚇跑', () => {
        const game = seated();
        catchOne(game);
        game.stow();
        expect(game.fishing.holding).toBe(false);
    });

    it('線已經在水裡才喝，這一竿也有用', () => {
        const game = seated({ drinks: { energy: 1 } });
        game.cast(...ahead(game), 1000);
        run(game, () => game.fishing.phase === 'soak');
        game.drink('energy');
        run(game, () => game.fishing.beat?.kind === 'take');
        expect(game.fishing.float.glow).toBe(true);
    });

    it('蝦子在吃的時候換成免費的餌，照樣扣鉤子上那一份', () => {
        const game = seated({ bait: 'liver', baits: { liver: 5 } });
        game.cast(...ahead(game), 1000);
        run(game, () => game.fishing.phase === 'bite' && game.fishing.phaseT > 400);
        game.useBait('dry');
        game.fishing.strike();
        game.tick(20);
        expect(game.fishing.phase === 'fight' || game.save.baits.liver === 4).toBe(true);
    });

    it('彩帶蝦釣到才少一隻，空收竿不會不見', () => {
        const game = seated();
        game.tick(20);
        game.save.window.ribbons = 2;
        for (let i = 0; i < 60; i++) {
            game.cast(...ahead(game), 1000);
            game.fishing.reset();
        }
        expect(game.save.window.ribbons).toBe(2);
        landed(game, ['ribbon', 90]);
        game.stow();
        expect(game.save.window.ribbons).toBe(1);
    });

    it('停電的時候離開座位，電還是會來', () => {
        const game = seated();
        game.blackoutMs = 1000;
        game.leaveSeat();
        expect(run(game, () => game.blackoutMs <= 0).some((e) => e.type === 'blackout' && !e.on)).toBe(true);
    });

    it('幾顆星決定飽多久；還飽著又吃，不會越加越久', () => {
        const game = seated({ net: netOf(['blue', 200], ['male', 90], ['female', 50], ['female', 60]) });
        game.eat([0], 0, 0);
        expect(game.save.fedMs).toBe(0);
        game.eat([0, 1], 2, 2);
        expect(game.save).toMatchObject({ fedMs: HOUR_MS, net: netOf(['female', 60]) });
        game.eat([0], 1, 1);
        expect(game.save.fedMs).toBe(HOUR_MS);
        game.save.fedMs = 20;
        expect(run(game, () => game.save.fedMs <= 0).filter((e) => e.type === 'fedEnd')).toHaveLength(1);
    });

    it('錢到過門檻一次，烤蝦台就一直開著，只慶祝一次', () => {
        const game = new Game({ ...newSave(), coins: GRILL_FROM_COINS - 1, net: netOf(['female', 50]) }, 1);
        expect(game.save.grillOpen).toBe(false);
        game.sell();
        game.buyTicket(3);
        expect(game.save.coins).toBeLessThan(GRILL_FROM_COINS);
        game.save.coins = GRILL_FROM_COINS;
        game.save.net = netOf(['female', 50]);
        game.sell();
        expect(game.save.grillOpen).toBe(true);
        expect(game.save.prizes.filter((p) => p.kind === 'grill')).toHaveLength(1);
    });

    it('吃飽了拉得快一截', () => {
        const pulled = (fedMs: number) => {
            const game = seated({ fedMs });
            fight(game);
            const { fight: f } = game.fishing;
            Object.assign(f!, { untilMove: 1e6, breakAt: 1e6, strength: 1, lift: 0.1 });
            game.fishing.setHold(true);
            for (let t = 0; t < 400; t += 20) game.tick(20);
            return f!.lift - 0.1;
        };
        expect(pulled(60_000) / pulled(0)).toBeCloseTo(1.5, 5);
    });

    it('一直不拉，蝦子一隻接一隻來拖，浮標也不會越跑越遠', () => {
        let far = 0;
        // 落空幾次蝦子就變老實、不拖了，所以換很多場
        for (let seed = 1; seed <= 120; seed++) {
            const game = seated({ rank: 6, stats: { ...newSave().stats, caught: 90 } }, seed);
            for (let t = 0; t < 60_000; t += 50) {
                if (game.fishing.phase === 'ready') game.cast(...ahead(game), 1000);
                game.tick(50);
                far = Math.max(far, Math.abs(game.fishing.float.slide));
            }
        }
        // 太近就看不出牠在搬餌，太遠會跑出直拿的手機
        expect(far).toBeGreaterThan(0.12);
        expect(far).toBeLessThan(0.3);
    });

    it('紀錄記得拉最久的一次、斷線幾次、烤來吃了幾隻', () => {
        const game = seated();
        fight(game);
        game.fishing.fight!.ms = 40_000;
        catchOne(game);
        game.stow();
        fight(game);
        game.fishing.fight!.tension = 99;
        run(game, () => game.fishing.phase !== 'fight');
        game.save.net = netOf(['female', 50], ['female', 50], ['female', 50]);
        game.eat([0, 1, 2], 2, 1);
        const { longestMs, snaps, eaten } = game.save.stats;
        expect(longestMs).toBeGreaterThan(40_000);
        expect([snaps, eaten]).toEqual([1, 2]);
    });

    it('快拉出水面才看得到是什麼蝦，之前什麼都不透露', () => {
        const game = seated();
        const f = game.fishing;
        fight(game);
        f.fight!.catches[0]!.color = 'gold';
        expect(game.drain().find((e) => e.type === 'hooked')).toEqual({ type: 'hooked', grade: f.fight!.grade });
        const lifts: number[] = [];
        while (f.fight) {
            const { lift } = f.fight;
            pull(f);
            game.tick(20);
            for (const e of game.drain()) if (e.type === 'seen') lifts.push(lift);
        }
        expect(lifts).toHaveLength(1);
        expect(lifts[0]).toBeGreaterThan(0.4);
    });

    it('第一次釣到、比同一種重、比釣過的都重，分得出來', () => {
        const save = { ...newSave(), dex: { female: { count: 3, bestG: 50 }, male: { count: 1, bestG: 90 } } };
        save.stats.biggestG = 90;
        const of = (species: SpeciesId, g: number, color?: 'gold') => {
            const { fresh, beat, top } = featOf(save, { species, g, ...(color && { color }) });
            return [fresh && '第一次', beat && '破紀錄', top && '最重'].filter(Boolean);
        };
        expect([of('female', 50), of('female', 51), of('male', 91), of('roe', 60), of('female', 40, 'gold')]).toEqual([[], ['破紀錄'], ['破紀錄', '最重'], ['第一次'], ['第一次']]);
    });

    it('雙弓送一罐飲料，按了領取才進冰箱', () => {
        const game = seated();
        const cans = () => Object.values(game.save.drinks).reduce((a, b) => a + b, 0);
        landed(game, ['female', 50], ['male', 80]);
        game.stow();
        expect([cans(), game.save.prizes.map((p) => p.kind)]).toEqual([0, ['double']]);
        game.claim();
        expect([cans(), game.save.prizes]).toEqual([1, []]);
    });

    it('雙弓很少見：一般鉤子幾乎碰不到，等久一點也不會變多；天秤明顯多，但還是驚喜', () => {
        const doubles = (rig: Save['rig'], waitMs: number) => {
            let n = 0;
            for (let seed = 0; seed < 500; seed++) {
                const game = seated({ rig }, seed);
                const f = game.fishing;
                while (!f.fight) {
                    if (f.phase === 'ready') game.cast(...ahead(game), 1000);
                    if (f.beat?.kind === 'take' && f.beatT > waitMs) f.strike();
                    game.tick(20);
                }
                if (f.fight.catches.length > 1) n++;
            }
            return n / 500;
        };
        const quick = doubles('pair', 500);
        expect(quick).toBeLessThan(0.03);
        expect(doubles('pair', 1600)).toBeLessThan(0.03);
        expect(doubles('balance15', 500)).toBeGreaterThan(quick * 2);
        expect(doubles('balance30', 500)).toBeLessThan(0.15);
    });

    it('拉出水面才知道是雙弓，而且只報一次', () => {
        const game = seated({ sip: { drink: 'ramune', leftMs: HOUR_MS } });
        const f = game.fishing;
        while (f.fight?.catches.length !== 2) {
            if (f.phase === 'landed') game.stow();
            fight(game);
            if (f.fight!.catches.length !== 2) f.reset();
        }
        const early: GameEvent[] = [];
        const told: GameEvent[] = [];
        while (f.fight) {
            const { out } = f.fight;
            pull(f);
            game.tick(20);
            (out ? told : early).push(...game.drain().filter((e) => e.type === 'two'));
        }
        expect([early.length + told.length, f.phase]).toEqual([1, 'landed']);
    });

    it('夾住池底：撐著會拔開，放掉就沒進展', () => {
        const after = (hold: boolean) => {
            const game = seated();
            fight(game);
            const f = game.fishing.fight!;
            Object.assign(f, { move: 'grip', moveLeft: 2600, gripMs: 0, lift: 0.3, tension: 0.2, strength: 0.8 });
            for (let t = 0; t < 1000; t += 20) {
                if (f.move === 'grip') game.fishing.setHold(hold);
                game.tick(20);
            }
            return f.lift;
        };
        expect(after(true)).toBeGreaterThan(0.38);
        expect(after(false)).toBeLessThan(0.3);
    });

    it('拖著線跑：硬拉會斷，線紅了放開就沒事', () => {
        const after = (stubborn: boolean) => {
            const game = seated();
            fight(game);
            Object.assign(game.fishing.fight!, { move: 'run', dir: 1, moveLeft: 1400, lift: 0.3, tension: 0.35, strength: 1 });
            for (let t = 0; t < 1400 && game.fishing.fight; t += 20) {
                game.fishing.setHold(stubborn || !game.fishing.fight.red);
                game.tick(20);
            }
            return game.fishing.phase;
        };
        expect([after(true), after(false)]).toEqual(['busy', 'fight']);
    });

    it('同一個點連續中，蝦子越聚越多；跑掉一隻就散光，換個地方也散光', () => {
        const game = seated();
        const f = game.fishing;
        while (f.streak < 3) {
            catchOne(game);
            game.stow();
        }
        expect(f.gathered).toBeGreaterThan(1);
        const near = f.gathered;
        game.cast(...ahead(game), 1000);
        // 時間到、當場續一小時：人沒離開，蝦也還在
        f.reset();
        expect([f.gathered, f.streak]).toEqual([near, 3]);
        const [x, z] = ahead(game);
        game.cast(x - Math.cos(game.seat!.yaw) * 1.2, z + Math.sin(game.seat!.yaw) * 1.2, 1000);
        expect([f.gathered, f.streak]).toEqual([0, 0]);

        f.reset();
        fight(game);
        f.gathered = 4;
        f.fight!.tension = 9;
        game.tick(20);
        expect(f.gathered).toBe(0);
        expect(game.drain().some((e) => e.type === 'scatter')).toBe(true);
    });

    it('最爛的裝備、勾在嘴邊的鎮店蝦，線紅就放、不紅就拉也拉得上來', () => {
        const took = Array.from({ length: 12 }, (_, i) => {
            const game = seated({}, i + 1);
            fight(game);
            const f = game.fishing;
            Object.assign(f, { hooked: [speciesOf('king')] });
            Object.assign(f.fight!, { lead: speciesOf('king'), strength: 2.07, breakAt: 0.82 });
            for (let t = 0; t < 120_000; t += 20) {
                pull(f);
                f.tick(20);
                if (f.phase !== 'fight') return t;
            }
            return Infinity;
        });
        expect(Math.max(...took)).toBeLessThan(75_000);
    });

    it('再按一次已經在用的餌，不會把線收回來', () => {
        const game = seated();
        game.cast(...ahead(game), 1000);
        run(game, () => game.fishing.phase === 'soak');
        game.useBait(game.save.bait);
        expect(game.fishing.phase).toBe('soak');
    });

    it('浮標沉多少竿尾就彎多少：看竿子分不出是試探、假動作還是真的吃', () => {
        const seen: Partial<Record<string, number[]>> = {};
        for (let seed = 0; seed < 40; seed++) {
            const game = seated({ stats: { ...newSave().stats, caught: 90 } }, seed);
            const f = game.fishing;
            game.cast(...ahead(game), 1000);
            run(game, () => f.phase === 'bite' || f.phase === 'ready');
            for (; f.phase === 'bite'; game.tick(20)) {
                const { sink } = f.float;
                if (sink > 0.1) (seen[f.beat!.kind] ??= []).push(f.load / sink);
            }
        }
        expect(Object.keys(seen)).toEqual(expect.arrayContaining(['nibble', 'fake', 'carry', 'take', 'dive']));
        const all = Object.values(seen).flatMap((list) => list!);
        expect(Math.min(...all)).toBeGreaterThan(0);
        expect(Math.max(...all)).toBeCloseTo(Math.min(...all));
    });

    it('線紅就放、不紅就拉，慢 0.3 秒也不會斷線', () => {
        const lost = Array.from({ length: 60 }, (_, seed): number => {
            const game = seated({ stats: { ...newSave().stats, caught: 90 } }, seed);
            fight(game);
            const f = game.fishing;
            const lag = Array<boolean>(15).fill(false);
            while (f.fight) {
                lag.push(f.fight.red);
                f.setHold(!lag.shift());
                game.tick(20);
            }
            return f.phase === 'landed' ? 0 : 1;
        }).reduce((a, b) => a + b, 0);
        expect(lost).toBeLessThan(3);
    });

    it('線在水裡才停電，蝦子一樣變大膽', () => {
        const waited = (dark: boolean) => {
            const game = seated();
            game.cast(...ahead(game), 1000);
            run(game, () => game.fishing.phase === 'soak');
            if (dark) game.blackoutMs = 60_000;
            const from = game.save.playedMs;
            run(game, () => game.fishing.phase === 'bite');
            return game.save.playedMs - from;
        };
        expect(waited(true)).toBeLessThan(waited(false) * 0.9);
    });

    it('最好的釣組配香的餌，也不會一下水就咬', () => {
        const SEEDS = 200;
        let instant = 0;
        for (let seed = 0; seed < SEEDS; seed++) {
            const game = seated({ rig: 'balance30', bait: 'greenTail', baits: { greenTail: 9 } }, seed);
            game.cast(...ahead(game), 1000);
            run(game, () => game.fishing.phase !== 'flying');
            const from = game.save.playedMs;
            run(game, () => game.fishing.phase !== 'soak');
            if (game.save.playedMs - from < 2000) instant++;
        }
        expect(instant / SEEDS).toBeLessThan(0.05);
    });

    it('隔壁正在拉蝦、線不在水裡，丟他的點不會纏住', () => {
        const game = seated();
        const npc = game.npcs[0]!;
        npc.pullingMs = 0;
        expect(game.snags(npc.spot.x, npc.spot.z)).toBe(true);
        for (const n of game.npcs) n.pullingMs = 1000;
        expect(game.snags(npc.spot.x, npc.spot.z)).toBe(false);
    });

    it('餌還在，但蝦子吃完走了，一樣算落空：聚著的散掉、連中斷掉', () => {
        for (let seed = 0; seed < 40; seed++) {
            const game = seated({ bait: 'pork', baits: { pork: 9 } }, seed);
            const f = game.fishing;
            game.cast(...ahead(game), 1000);
            run(game, () => f.eating);
            Object.assign(f, { gathered: 4, streak: 4 });
            run(game, () => !f.eating);
            if (f.phase !== 'soak') continue;
            expect([f.gathered, f.streak]).toEqual([0, 0]);
            return;
        }
        throw new Error('沒遇到餌還在的');
    });

    it('天秤下竿太快會打結，按夠久就不會', () => {
        const tangles = (heldMs: number) => {
            let n = 0;
            for (let seed = 0; seed < 40; seed++) {
                const game = seated({ rig: 'balance15' }, seed);
                game.npcs = [];
                game.cast(...ahead(game), heldMs);
                if (run(game, () => game.fishing.phase !== 'flying').some((e) => e.type === 'tangle')) n++;
            }
            return n;
        };
        expect(tangles(0)).toBeGreaterThan(10);
        expect(tangles(1000)).toBe(0);
    });
});

it('老闆倒蝦的時候沒有蝦來咬，倒完就會', () => {
    const game = seated();
    game.cast(...ahead(game), 1000);
    run(game, () => game.fishing.phase === 'soak');
    game.fishing.hush(30_000);
    for (let t = 0; t < 29_000; t += 20) {
        game.tick(20);
        expect(game.fishing.phase).toBe('soak');
    }
    run(game, () => game.fishing.phase === 'bite', 25_000);
});

describe('高手榜、蝦王賽與鎮店蝦', () => {
    it('這一小時超過榜上的人就換名次；獎金領了才入帳，重複按不會多給', () => {
        const game = seated();
        const coins = game.save.coins;
        landed(game, ['male', RIVALS[0]!.hourG + 10]);
        game.stow();
        expect([game.save.rank, game.save.coins]).toEqual([1, coins]);
        game.claim();
        game.claim();
        expect(game.save.coins).toBe(coins + RIVALS[0]!.reward.coins!);
    });

    it('以前最好的成績已經超過門檻，打開遊戲就補上名次，獎一個一個領', () => {
        const game = new Game({ ...newSave(), best: { g: RIVALS[1]!.hourG, count: 9 } }, 1);
        expect(game.save).toMatchObject({ rank: 2, prizes: [{ kind: 'rank', rank: 1 }, { kind: 'rank', rank: 2 }] });
    });

    it('身上沒錢，但還沒領的獎金夠開單，就不算沒錢', () => {
        const broke = (rank: number) => new Game({ ...newSave(), coins: 0, prizes: [{ kind: 'rank', rank }] }, 1).broke;
        expect([RIVALS[0]!.reward.coins! < TICKETS[0]!.price, broke(1)]).toEqual([true, true]);
        expect([RIVALS[4]!.reward.coins! >= TICKETS[0]!.price, broke(5)]).toEqual([true, false]);
    });

    it('一隻夠大，一次贏過好幾個人', () => {
        const game = seated();
        landed(game, ['king', RIVALS[1]!.hourG + 10]);
        game.stow();
        expect(game.save.rank).toBe(2);
        expect(game.drain().filter((e) => e.type === 'rankUp')).toHaveLength(2);
    });

    it('比賽要報名費，釣到的歸自己，但不算在這張單裡', () => {
        const game = seated({ rank: 8, coins: MATCH_FEE });
        expect(game.startMatch()).toBe(true);
        expect(game.save.coins).toBe(0);
        landed(game, ['male', 100]);
        game.stow();
        expect(game.save).toMatchObject({ net: netOf(['male', 100]), trip: { count: 0 } });
        expect(game.startMatch()).toBe(false);
    });

    it('蝦王賽哨音響了還在拉的，收進網子才結束；名次跟輸贏對得起來', () => {
        for (const [g, won] of [[901, true], [900, false], [10, false]] as const) {
            const game = seated({ rank: 8, coins: MATCH_FEE });
            game.startMatch();
            const m = game.match!;
            m.rivals.forEach((r, i) => Object.assign(r, { count: 5 - i, g: 900 - i, at: [] }));
            Object.assign(m, { count: 4, g: 0, leftMs: 20 });
            landed(game, ['male', g]);
            const hand = game.fishing.catches;
            const race = standings(m, '我', hand).map((r) => r.id);
            game.tick(100);
            expect(m.done).toBe(false);
            game.stow();
            const end = run(game, () => m.done).find((e) => e.type === 'matchEnd');
            expect(end).toBeDefined();
            expect(m.won).toBe(won);
            expect(race[0] === 'me').toBe(won);
            expect(standings(m, '我').map((r) => r.id)).toEqual(race);
        }
    });

    it('蝦王賽贏了才會遇到鎮店蝦', () => {
        const omens = (champion: boolean) => {
            const game = seated({ champion, rank: 8 });
            let n = 0;
            for (let i = 0; i < 200; i++) {
                game.cast(...ahead(game), 1000);
                game.fishing.reset();
                n += game.drain().filter((e) => e.type === 'omen').length;
            }
            return n;
        };
        expect(omens(false)).toBe(0);
        expect(omens(true)).toBeGreaterThan(0);
    });

    it('比賽結束後回到原本那張單，時間沒少', () => {
        const game = seated({ rank: 8 });
        game.startMatch();
        const seen = run(game, () => game.match!.done, 260_000);
        expect(seen.map((e) => e.type).filter((t) => t.startsWith('match'))).toEqual(['matchHalf', 'matchHurry', 'matchTime', 'matchEnd']);
        expect(seen.at(-1)).toMatchObject({ type: 'matchEnd', atWhistle: true });
        game.endMatch();
        expect(game.save.ticketMs).toBe(HOUR_MS);
    });
});

it('難度看釣過幾隻：坐再久都沒釣到，訊號還是最單純的', () => {
    const slow = newSave();
    slow.playedMs = 40 * HOUR_MS;
    expect(new Game(slow, 1).seasoned).toBe(0);
    const able = newSave();
    able.stats.caught = 200;
    expect(new Game(able, 1).seasoned).toBe(1);
});

describe('鄰座的戰帖', () => {
    const asked = () => {
        const game = seated({ stats: { ...newSave().stats, caught: 50 }, ticketMs: 40 * HOUR_MS });
        run(game, () => game.duel !== null, 20 * HOUR_MS);
        return game;
    };
    it('釣過的還不夠多，沒有人來找你比', () => {
        const caught = (n: number) => seated({ stats: { ...newSave().stats, caught: n }, ticketMs: 20 * HOUR_MS });
        const came = (game: Game) => run(game, () => game.duel !== null || game.save.ticketMs <= 0, 21 * HOUR_MS).some((e) => e.type === 'duelAsk');
        expect(came(caught(DUEL_FROM_CAUGHT - 1))).toBe(false);
        expect(came(caught(DUEL_FROM_CAUGHT))).toBe(true);
    });

    it('還沒回他蝦就來吃，他會等你忙完', () => {
        const game = asked();
        game.cast(...ahead(game), 1000);
        run(game, () => game.fishing.phase === 'soak');
        Object.assign(game.fishing, { waitLeft: 1 });
        run(game, () => game.fishing.phase === 'bite');
        const { leftMs } = game.duel!;
        run(game, () => game.fishing.phase !== 'bite');
        expect(game.duel?.leftMs).toBe(leftMs);
    });

    it('不理他就算了，什麼都不會少', () => {
        const game = asked();
        const before = JSON.stringify([game.save.coins, game.save.drinks, game.save.net]);
        run(game, () => game.duel === null);
        expect(JSON.stringify([game.save.coins, game.save.drinks, game.save.net])).toBe(before);
    });
    const start = () => {
        const game = asked();
        game.acceptDuel();
        game.drain();
        // 對手先別釣，隻數由測試決定
        rest(game);
        return game;
    };
    const rest = (game: Game) => Object.assign(game.npcs.find((n) => n.id === game.duel!.id)!, { pullingMs: 0, nextMs: 1e9 });
    const land = (game: Game, n = 1) => {
        landed(game, ...Array.from({ length: n }, () => ['female', 50] as [SpeciesId, number]));
        game.stow();
    };
    const theirs = (game: Game) => {
        const { theirs: before } = game.duel!;
        game.npcs.find((n) => n.id === game.duel!.id)!.nextMs = 0;
        run(game, () => game.duel === null || game.duel.theirs > before);
        if (game.duel) rest(game);
    };
    it('釣到店裡有人要的蝦，收進網子那一刻他就開口', () => {
        const game = seated({ stats: { ...newSave().stats, caught: TRADE_FROM_CAUGHT }, ways: ['claw'], deeds: ['first'] });
        game.drain();
        land(game);
        const asked = game.drain().filter((e) => e.type === 'wants');
        expect([asked.length, game.save.asker !== null]).toEqual([1, true]);
        land(game);
        expect(game.drain().some((e) => e.type === 'wants')).toBe(false);
    });
    const kinds = (events: GameEvent[]) => events.map((e) => e.type).filter((t) => t.startsWith('duel'));

    it('比兩分鐘：先釣到幾隻都還沒完，時間到釣得多的贏；第一次贏他拿走他賭的東西，之後是一罐飲料', () => {
        const game = start();
        const drinks = () => Object.values(game.save.drinks).reduce((a, b) => a + b, 0);
        land(game);
        land(game, 2);
        theirs(game);
        expect(game.duel).toMatchObject({ mine: 3, theirs: 1 });
        const seen = run(game, () => game.duel === null);
        expect(kinds(seen)).toEqual(['duelHurry', 'duelTime', 'duelWon']);
        expect(seen.find((e) => e.type === 'duelWon')).toMatchObject({ mine: 3, theirs: 1, atWhistle: true });
        // 中間雙弓的那罐飲料也在裡面
        while (game.save.prizes.length) game.claim();
        expect([game.save.closet, drinks(), game.save.stats.duels]).toEqual([['socks:prawn'], 1, 1]);
        // 東西拿到了，再來找你就是賭飲料
        run(game, () => game.duel !== null, 20 * HOUR_MS);
        expect(game.duel!.stake).toBeUndefined();
        game.acceptDuel();
        rest(game);
        land(game);
        run(game, () => game.duel === null);
        while (game.save.prizes.length) game.claim();
        expect([drinks(), game.save.stats.duels]).toEqual([2, 2]);
    });
    it('輸了什麼都不扣', () => {
        const game = start();
        theirs(game);
        const before = JSON.stringify([game.save.coins, game.save.drinks, game.save.prizes]);
        expect(kinds(run(game, () => game.duel === null)).at(-1)).toBe('duelLost');
        expect(JSON.stringify([game.save.coins, game.save.drinks, game.save.prizes])).toBe(before);
    });
    it('平手就加賽，先釣到一隻的贏', () => {
        for (const mine of [true, false]) {
            const game = start();
            expect(kinds(run(game, () => game.duel!.extra))).toEqual(['duelHurry', 'duelTime', 'duelExtra']);
            rest(game);
            if (mine) land(game);
            else theirs(game);
            expect(game.duel).toBeNull();
            expect(game.save.stats.duels).toBe(mine ? 1 : 0);
        }
    });
    it('加賽半分鐘都沒起，就算平手', () => {
        const game = start();
        run(game, () => game.duel!.extra);
        rest(game);
        const seen = run(game, () => game.duel === null, 40_000);
        expect(kinds(seen)).toEqual(['duelTime', 'duelDraw']);
        expect(game.save.prizes).toEqual([]);
    });
    it('哨音響的時候正在拉，拉上來還算；對手哨音以後起的不算', () => {
        const game = start();
        fight(game);
        game.duel!.leftMs = 1;
        const his = game.npcs.find((n) => n.id === game.duel!.id)!;
        game.tick(20);
        his.nextMs = 0;
        game.tick(20);
        expect(game.duel).toMatchObject({ mine: 0, theirs: 0 });
        land(game);
        expect(kinds(run(game, () => game.duel === null)).at(-1)).toBe('duelWon');
    });
    it('哨音響了線還泡著，就收竿比完', () => {
        const game = start();
        land(game);
        game.cast(...ahead(game), 1000);
        run(game, () => game.fishing.phase === 'soak');
        game.duel!.leftMs = 1;
        game.tick(20);
        expect([game.duel, game.fishing.phase]).toEqual([null, 'busy']);
    });
    it('單子剩的時間不夠比完就不來問；問了拖太久，他就不等了', () => {
        const short = seated({ stats: { ...newSave().stats, caught: 50 }, ticketMs: 155_000 });
        expect(run(short, () => short.save.ticketMs <= 0).some((e) => e.type === 'duelAsk')).toBe(false);
        const game = asked();
        game.save.ticketMs = 149_000;
        game.tick(20);
        expect(game.duel).toBeNull();
    });
    it('比到一半單子到期，當場照隻數算', () => {
        const game = start();
        land(game);
        game.save.ticketMs = 10;
        const seen = run(game, () => game.duel === null);
        const at = (type: string) => seen.findIndex((e) => e.type === type);
        expect(at('duelWon')).toBeGreaterThan(-1);
        expect(at('duelWon')).toBeLessThan(at('ticketEnd'));
    });
});

it('變色的蝦照倍數回蝦，圖鑑記得是哪個顏色', () => {
    const game = seated();
    const plain = game.quote([{ species: 'male', g: 300 }]).total;
    expect(game.quote([{ species: 'male', g: 300, color: 'gold' }]).total).toBe(plain * 9);
    game.fishing.phase = 'landed';
    game.fishing.catches = [{ species: 'male', g: 100, color: 'gold' }];
    game.stow();
    expect(game.save.dex.male?.colors).toEqual(['gold']);
});

it('存檔轉成文字再讀回來一模一樣', () => {
    const save = newSave();
    expect(JSON.parse(JSON.stringify(save))).toEqual(save);
});
