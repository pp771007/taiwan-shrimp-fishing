import { describe, expect, it } from 'vitest';
import { HOUR_MS, MATCH_FEE, RIVALS, TICKETS, speciesOf, type SpeciesId } from './balance.ts';
import type { Fishing } from './fishing.ts';
import { Game, newSave, type GameEvent, type Save } from './game.ts';
import { SEATS } from './pool.ts';

function seated(change: Partial<Save> = {}, seed = 3): Game {
    const game = new Game({ ...newSave(), ticketMs: HOUR_MS, ...change }, seed);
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
/** 用該有的手法把一隻拉上來：彈就放、夾住就撐、往旁邊跑就往反方向帶 */
function pull(f: Fishing): void {
    if (f.phase !== 'fight') return;
    const { move, next, warning, tension, breakAt, dir } = f.fight!;
    const doing = move ?? (warning ? next : null);
    f.lean = doing === 'run' ? -dir : 0;
    f.setHold(doing !== 'flick' && tension < breakAt * (doing === 'grip' ? 0.9 : 0.6));
}
/** 正在吃、第二隻也靠過來了的那一刻 */
function mated(seed: number): Game {
    const game = seated({ rig: 'balance30', stats: { ...newSave().stats, caught: 90 } }, seed);
    run(game, () => {
        if (game.fishing.phase === 'ready') game.cast(...ahead(game), 1000);
        return game.fishing.mate !== null;
    });
    return game;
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
        game.save.window = { ms: HOUR_MS - 20, g: 230, count: 4, ribbons: 0 };
        game.save.ticketMs = 20;
        game.tick(20);
        landed(game, ['male', 100]);
        game.stow();
        expect(game.save.rank).toBe(1);
    });

    it('拉到時間歸零才離開座位，這張單就算結束，吃飽也跟著退', () => {
        const game = seated({ fullness: 3 });
        game.tick(20);
        game.save.ticketMs = 0;
        landed(game, ['female', 50]);
        game.leaveSeat();
        expect(game.isFishing).toBe(false);
        expect(game.save).toMatchObject({ fullness: 0, net: netOf(['female', 50]) });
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
        run(game, () => game.fishing.phase === 'bite');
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

    it('焦掉的吃了不算', () => {
        const game = new Game({ ...newSave(), net: netOf(['blue', 200], ['blue', 200]) }, 1);
        expect(game.eat([0, 1], [0, 0])).toBe(0);
    });

    it('雙弓送一罐飲料', () => {
        const game = seated();
        game.fishing.catches = netOf(['female', 50], ['male', 80]);
        game.fishing.phase = 'landed';
        game.stow();
        expect(Object.values(game.save.drinks).reduce((a, b) => a + b, 0)).toBe(1);
        expect(game.drain().some((e) => e.type === 'gift' && e.why === 'double')).toBe(true);
    });

    it('第二隻咬上之前拉只有一隻，等到牠咬上就是兩隻', () => {
        const got = (wait: boolean) => {
            for (let seed = 1; seed < 40; seed++) {
                const game = mated(seed);
                const f = game.fishing;
                while (f.mate && !f.mate.leaving && !f.joined && wait) game.tick(20);
                if (f.joined !== wait) continue;
                f.strike();
                if (f.fight) return f.fight.catches.length;
            }
            return 0;
        };
        expect([got(false), got(true)]).toEqual([1, 2]);
    });

    it('一直等第二隻，先吃的那隻會自己走掉', () => {
        const ends = Array.from({ length: 30 }, (_, i) => {
            const game = mated(i + 1);
            return run(game, () => game.fishing.phase !== 'bite').some((e) => e.type === 'stolen' || e.type === 'cut' || e.type === 'left');
        });
        expect(ends.every(Boolean)).toBe(true);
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

    it('拖著線跑：手指往反方向帶才拉得動', () => {
        const after = (lean: number) => {
            const game = seated();
            fight(game);
            Object.assign(game.fishing.fight!, { move: 'run', dir: 1, moveLeft: 1200, lift: 0.3, tension: 0.2, strength: 1 });
            game.fishing.setHold(true);
            game.fishing.lean = lean;
            for (let t = 0; t < 600 && game.fishing.phase === 'fight'; t += 20) game.tick(20);
            return game.fishing.fight?.tension ?? 1;
        };
        expect(after(-1)).toBeLessThan(0.45);
        expect(after(1)).toBeGreaterThan(0.5);
    });

    it('同一個點連續中，蝦子越聚越多；跑掉一隻就散光，換個地方也散光', () => {
        const game = seated();
        const f = game.fishing;
        for (let i = 0; i < 3; i++) {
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

    it('最爛的裝備、勾在嘴邊的蝦王，照著秤上的字也拉得上來', () => {
        const took = Array.from({ length: 12 }, (_, i) => {
            const game = seated({}, i + 1);
            fight(game);
            const f = game.fishing;
            Object.assign(f, { hooked: [speciesOf('king')] });
            Object.assign(f.fight!, { lead: speciesOf('king'), strength: 2.07, breakAt: 0.82 });
            for (let t = 0; t < 120_000; t += 20) {
                const { call } = f.fight!;
                f.setHold(call !== 'let');
                f.lean = call === 'left' ? -1 : call === 'right' ? 1 : 0;
                f.tick(20);
                if (f.phase !== 'fight') return t;
            }
            return Infinity;
        });
        expect(Math.max(...took)).toBeLessThan(75_000);
    });

    it('再按一次已經選著的深度，不會把線收回來', () => {
        const game = seated();
        game.cast(...ahead(game), 1000);
        run(game, () => game.fishing.phase === 'soak');
        game.setDepth(game.save.depth);
        expect(game.fishing.phase).toBe('soak');
    });

    it('秤上寫什麼就做什麼，慢 0.3 秒也不會斷線', () => {
        const lost = Array.from({ length: 60 }, (_, seed): number => {
            const game = seated({ stats: { ...newSave().stats, caught: 90 } }, seed);
            fight(game);
            const f = game.fishing;
            const lag = Array<string>(15).fill('pull');
            while (f.fight) {
                lag.push(f.fight.call);
                const call = lag.shift()!;
                f.setHold(call !== 'let');
                if (call === 'left' || call === 'right') f.lean = call === 'left' ? -1 : 1;
                game.tick(20);
            }
            return f.phase === 'landed' ? 0 : 1;
        }).reduce((a, b) => a + b, 0);
        expect(lost).toBeLessThan(3);
    });

    it('等到第一隻開始抖才拉是在賭：有時候兩隻，有時候都沒了', () => {
        const got = Array.from({ length: 60 }, (_, seed) => {
            const game = mated(seed + 1);
            const f = game.fishing;
            while (f.phase === 'bite' && !f.joined && !f.restless) game.tick(20);
            for (let t = 0; t < 500 && f.phase === 'bite'; t += 20) game.tick(20);
            f.strike();
            return f.fight?.catches.length ?? 0;
        });
        expect(got.filter((n) => n === 2).length).toBeGreaterThan(10);
        expect(got.filter((n) => n === 0).length).toBeGreaterThan(5);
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

describe('蝦王榜與蝦王', () => {
    it('這一小時超過榜上的人就換名次、拿到獎勵', () => {
        const game = seated();
        const coins = game.save.coins;
        game.fishing.catches = netOf(['male', RIVALS[0]!.hourG + 10]);
        game.fishing.phase = 'landed';
        game.stow();
        expect(game.save.rank).toBe(1);
        expect(game.save.coins).toBe(coins + RIVALS[0]!.reward.coins!);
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

    it('蝦王賽贏了才會遇到蝦王', () => {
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
        expect(run(game, () => game.match!.done, 260_000).some((e) => e.type === 'matchEnd')).toBe(true);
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
    it('先釣到兩隻就贏一罐飲料', () => {
        const game = asked();
        game.acceptDuel();
        const drinks = () => Object.values(game.save.drinks).reduce((a, b) => a + b, 0);
        game.fishing.phase = 'landed';
        game.fishing.catches = [{ species: 'female', g: 50 }];
        game.stow();
        expect([game.duel?.mine, drinks()]).toEqual([1, 0]);
        game.fishing.phase = 'landed';
        game.fishing.catches = [{ species: 'female', g: 50 }];
        game.stow();
        expect([game.duel, drinks(), game.save.stats.duels]).toEqual([null, 1, 1]);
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
