// 收支模擬：三種程度的人各釣幾百小時，看一小時釣幾隻、幾斤、回本多少，以及多久爬到榜首。
//   npm run sim
import { BAITS, DRINKS, DUEL_FROM_CAUGHT, HOOKS, HOUR_MS, JIN_G, RIGS, RIVALS, RODS, SPECIES, TICKETS, baitOf, speciesOf } from '../src/engine/balance.ts';
import { GATHER_SPEED } from '../src/engine/fishing.ts';
import { Game, newSave, worthOf, type GameEvent, type Save } from '../src/engine/game.ts';
import { SEATS } from '../src/engine/pool.ts';
import { GRILL_ROOM } from '../src/engine/grill.ts';
import { Rng } from '../src/engine/rng.ts';

interface Skill {
    name: string;
    /** 看懂之後多久才動手 */
    react: readonly [number, number];
    /** 把試探、假動作看成吃餌的機率 */
    fooled: number;
    /** 線變紅、變回白之後多久才放開、再按 */
    letGo: readonly [number, number];
    /** 看得到水裡有蝦影、會往熱點下竿 */
    reads: number;
    /** 兩竿之間的空檔 */
    idle: readonly [number, number];
    /** 烤蝦烤得到幾顆星 */
    stars: number;
}
const SKILLS: Skill[] = [
    { name: '第一次玩', react: [500, 1300], fooled: 0.16, letGo: [420, 800], reads: 0.25, idle: [1500, 3500], stars: 1 },
    { name: '看得懂浮標', react: [450, 900], fooled: 0.05, letGo: [320, 620], reads: 0.6, idle: [900, 2000], stars: 2 },
    { name: '熟練', react: [350, 700], fooled: 0.02, letGo: [240, 440], reads: 0.9, idle: [600, 1300], stars: 3 },
];

const STEP = 25;

function playHour(game: Game, skill: Skill, rng: Rng, onMinute?: () => void, onStep?: () => void, done?: () => boolean) {
    let idle = 0, act = -1, fooledAt = false, release = 0, minute = 0, was = false;
    let spot: { x: number; z: number } | null = null;
    const f = game.fishing;
    const until = game.save.playedMs + HOUR_MS;
    while (game.isFishing && game.save.playedMs < until && !done?.()) {
        if (f.phase === 'ready') {
            idle -= STEP;
            if (idle <= 0) {
                const seat = game.seat!;
                let best = { x: seat.x - Math.sin(seat.yaw) * 1.5, z: seat.z - Math.cos(seat.yaw) * 1.5, d: 0 };
                if (rng.chance(skill.reads)) {
                    for (let i = 0; i < 24; i++) {
                        const x = seat.x - Math.sin(seat.yaw) * 1.6 + rng.range(-1.6, 1.6);
                        const z = seat.z - Math.cos(seat.yaw) * 1.6 + rng.range(-1.2, 1.2);
                        const d = game.pool.density(x, z);
                        if (d > best.d && !game.snags(x, z)) best = { x, z, d };
                    }
                    // 聚好蝦的點划得來就守著
                    if (spot && game.pool.density(spot.x, spot.z) + 2 * f.gathered * GATHER_SPEED > best.d) best = { ...spot, d: 0 };
                }
                spot = best;
                game.cast(best.x, best.z);
                idle = rng.range(...skill.idle);
                act = -1;
            }
        } else if (f.phase === 'bite' && f.beat) {
            if (f.beat.kind === 'take' || f.beat.kind === 'dive') {
                if (act < 0) act = rng.range(...skill.react);
                act -= STEP;
                if (act <= 0) {
                    f.strike();
                    act = -1;
                }
            } else if (f.beatT < STEP * 1.5) {
                fooledAt = rng.chance(f.beat.kind === 'rest' ? 0 : skill.fooled);
            } else if (fooledAt && f.beatT > 260) {
                f.strike();
                fooledAt = false;
            }
        } else if (f.phase === 'fight' && f.fight) {
            // 線紅就放、不紅就拉，只是慢半拍
            const { red } = f.fight;
            if (red !== was) {
                was = red;
                release = rng.range(...skill.letGo);
            }
            release -= STEP;
            if (release <= 0) f.setHold(!red);
        } else if (f.phase === 'landed') game.stow();
        while (game.claim());
        game.tick(STEP);
        onStep?.();
        minute += STEP;
        if (minute >= 60_000) {
            minute = 0;
            onMinute?.();
        }
    }
}

function rates(skill: Skill, setup: (g: Game) => void, hours: number, seed: number) {
    let count = 0, g = 0, coins = 0, doubles = 0, casts = 0, baitCost = 0;
    const rng = new Rng(seed * 7 + 1);
    for (let i = 0; i < hours; i++) {
        const game = new Game(newSave(), seed + i * 13);
        setup(game);
        game.save.ticketMs = HOUR_MS;
        const bait = baitOf(game.save.bait);
        game.save.baits[bait.id] = 999;
        const free = SEATS.filter((s) => !game.npcs.some((n) => n.seat.id === s.id));
        const hot = (s: (typeof SEATS)[number]) => game.pool.density(s.x - Math.sin(s.yaw) * 1.7, s.z - Math.cos(s.yaw) * 1.7);
        const seat = rng.chance(skill.reads) ? free.reduce((a, b) => (hot(b) > hot(a) ? b : a)) : rng.pick(free);
        game.sit(seat.id);
        const before = game.save.stats.caught;
        playHour(game, skill, rng);
        count += game.save.stats.caught - before;
        doubles += game.save.stats.doubles;
        casts += game.save.stats.casts;
        g += game.save.net.reduce((s, c) => s + c.g, 0);
        coins += game.quote().total;
        if (bait.price) baitCost += ((999 - (game.save.baits[bait.id] ?? 0)) / bait.uses) * bait.price;
    }
    const f = (v: number, d = 1) => (v / hours).toFixed(d);
    return { 隻: f(count), 斤: f(g / JIN_G, 2), 克: f(g, 0), 回蝦: f(coins, 0), 餌錢: f(baitCost, 0), 回本: `${((coins - baitCost) / hours / 4).toFixed(0)}%`, 雙弓: f(doubles), 幾竿一次: ((count - doubles) / doubles).toFixed(0), 下竿: f(casts) };
}

/** 挑最不值錢的三隻去烤，烤出幾顆星看本事 */
function grill(game: Game, stars: number) {
    const price = (i: number) => worthOf(game.save.net[i]!);
    const eat = game.save.net.map((_, i) => i).sort((a, b) => price(a) - price(b)).slice(0, GRILL_ROOM);
    if (eat.length === GRILL_ROOM) game.eat(eat, GRILL_ROOM, stars);
}

/** 從頭玩到榜首：錢夠就買三小時、留幾隻烤來吃、有飲料就喝，有閒錢就升級買得起的下一件 */
function career(skill: Skill, seed: number, onHour?: (hour: number, news: GameEvent[]) => void, onSit?: (save: Save) => void) {
    const game = new Game(newSave(), seed);
    const rng = new Rng(seed + 5);
    const { save } = game;
    const climbed: string[] = [];
    let chores = 0, low = Infinity;
    for (let hour = 1; hour <= 90; hour++) {
        if (save.ticketMs > 0) {
            // 上一張單還沒用完
        } else if (save.coins < TICKETS[0]!.price) {
            if (!game.doChore()) throw new Error('卡住了');
            chores++;
        } else game.buyTicket([...TICKETS].reverse().find((t) => t.hours === 1 || save.coins >= t.price + 300)!.hours);
        const free = SEATS.filter((s) => !game.npcs.some((n) => n.seat.id === s.id));
        const hot = (s: (typeof SEATS)[number]) => game.pool.density(s.x - Math.sin(s.yaw) * 1.7, s.z - Math.cos(s.yaw) * 1.7);
        game.sit((rng.chance(skill.reads) ? free.reduce((a, b) => (hot(b) > hot(a) ? b : a)) : rng.pick(free)).id);
        onSit?.(save);
        const was = save.rank;
        playHour(game, skill, rng, () => {
            const have = DRINKS.find((d) => save.drinks[d.id]);
            if (!save.sip && have) game.drink(have.id);
        });
        for (let r = was; r < save.rank; r++) climbed.push(`${RIVALS[r]!.name}@${hour}`);
        onHour?.(hour, game.drain());
        game.returnRemote();
        if (save.ticketMs > 0 && save.grillOpen && !save.fedMs) grill(game, skill.stars);
        game.sell();
        low = Math.min(low, save.coins);
        const spare = () => save.coins - 1000;
        for (const [list, owned, buy] of [
            [RIGS, save.ownedRigs, (id: string) => game.buyRig(id as never)],
            [RODS, save.ownedRods, (id: string) => game.buyRod(id as never)],
            [HOOKS, save.ownedHooks, (id: string) => game.buyHook(id as never)],
        ] as const) {
            const next = list.find((i) => !(owned as string[]).includes(i.id) && i.fromRank <= save.rank);
            if (next && spare() >= next.price) buy(next.id);
        }
        const bait = [...BAITS].reverse().find((b) => b.fromRank <= save.rank && b.price > 0 && b.id !== 'shrimpMeat')!;
        if (!save.baits[bait.id] && save.coins - bait.price >= TICKETS[0]!.price) game.buyBait(bait.id);
        if (save.baits[bait.id]) game.useBait(bait.id);
        if (save.rank >= RIVALS.length) return { hour, coins: save.coins, chores, low, climbed: climbed.join(' ') };
    }
    return { hour: '>90', coins: save.coins, chores, low, climbed: climbed.join(' ') };
}

const HOURS = 120;
/** 會看浮標的人，每個決定做跟不做差多少。差不到幾 % 的，就不算決定 */
function choices(gear: keyof typeof GEARS) {
    const base = SKILLS[1]!;
    const ways: Record<string, Partial<Skill>> = {
        '照平常釣': {},
        '反應慢一倍': { react: [900, 1800] },
        '不看蝦影、不守點': { reads: 0 },
        '線紅了慢一倍才放手': { letGo: [640, 1240] },
    };
    let first = 0;
    const rows = Object.entries(ways).map(([name, way]) => {
        let coins = 0, count = 0, doubles = 0, lost = 0;
        for (let i = 0; i < 100; i++) {
            const game = new Game(newSave(), 3000 + i * 31);
            veteran(game);
            Object.assign(game.save, GEARS[gear], { ticketMs: HOUR_MS });
            game.save.baits[game.save.bait] = 999;
            const rng = new Rng(i + 77);
            game.sit(rng.pick(SEATS.filter((s) => !game.npcs.some((n) => n.seat.id === s.id))).id);
            game.drain();
            playHour(game, { ...base, reads: 0.9, ...way }, rng);
            lost += game.drain().filter((e) => e.type === 'lose').length;
            coins += game.save.net.reduce((s, c) => s + worthOf(c), 0);
            count += game.save.net.length;
            doubles += game.save.stats.doubles;
        }
        first ||= coins;
        return [name, { 隻: (count / 100).toFixed(1), 雙弓: (doubles / 100).toFixed(1), 拉一半跑掉: (lost / 100).toFixed(1), 值: (coins / 100).toFixed(0), 差: `${((coins / first - 1) * 100).toFixed(0)}%` }] as const;
    });
    console.log(gear);
    console.table(Object.fromEntries(rows));
}

/** 每一種蝦拉起來多難：上鉤之後跑掉幾成、拉幾秒 */
function tempers(skill: Skill, gear: keyof typeof GEARS) {
    const seen: Record<string, { n: number; lost: number; ms: number }> = {};
    const rng = new Rng(3);
    for (let i = 0; i < 160; i++) {
        const game = new Game(newSave(), 8000 + i * 7);
        veteran(game);
        Object.assign(game.save, GEARS[gear], { rank: 7, ticketMs: HOUR_MS, deeds: SPECIES.flatMap((s) => s.deed ?? []), grudge: true });
        game.raining = true;
        game.save.baits[game.save.bait] = 999;
        game.sit(rng.pick(SEATS.filter((s) => !game.npcs.some((n) => n.seat.id === s.id))).id);
        let on: { id: string; ms: number } | null = null;
        playHour(game, skill, rng, undefined, () => {
            const { fight } = game.fishing;
            if (fight) on = { id: fight.catches[0]!.species, ms: fight.ms };
            else if (on) {
                const s = (seen[on.id] ??= { n: 0, lost: 0, ms: 0 });
                s.n++;
                s.ms += on.ms;
                if (game.fishing.phase !== 'landed') s.lost++;
                on = null;
            }
        });
    }
    console.log(skill.name, gear);
    console.table(Object.fromEntries(Object.entries(seen).map(([id, s]) => [speciesOf(id as never).name, { 隻: s.n, 跑掉: `${((s.lost / s.n) * 100).toFixed(0)}%`, 拉幾秒: (s.ms / s.n / 1000).toFixed(1) }])));
}

const DUELS = 700;
/** 坐下來等到有人來找，比完一場 */
function duelOnce(skill: Skill, save: Save, seed: number, table: Record<string, { n: number; won: number; drawn: number; extra: number; mine: number; theirs: number }>, total = '全部') {
    save.ticketMs = 3 * HOUR_MS;
    const game = new Game(save, seed);
    const rng = new Rng(seed + 3);
    game.sit(rng.pick(SEATS.filter((x) => !game.npcs.some((n) => n.seat.id === x.id))).id);
    for (let t = 0; t < HOUR_MS && !game.duel; t += STEP) game.tick(STEP);
    if (!game.duel) return;
    const { id } = game.duel;
    game.acceptDuel();
    game.drain();
    playHour(game, skill, rng, undefined, undefined, () => game.duel === null);
    const news = game.drain();
    const end = news.find((e) => e.type === 'duelWon' || e.type === 'duelLost' || e.type === 'duelDraw')!;
    for (const key of [`榜上 ${save.rank}・${id}`, total]) {
        const t = (table[key] ??= { n: 0, won: 0, drawn: 0, extra: 0, mine: 0, theirs: 0 });
        t.n++;
        if (end.type === 'duelWon') t.won++;
        if (end.type === 'duelDraw') t.drawn++;
        if (news.some((e) => e.type === 'duelExtra')) t.extra++;
        t.mine += end.mine;
        t.theirs += end.theirs;
    }
}

/** 訊號全開的人：難度看釣過幾隻 */
const veteran = (g: Game) => (g.save.stats.caught = 500);
const GEARS = {
    公用: { rank: 0 },
    中段: { rank: 3, rod: 'soft', hook: 'sharp', rig: 'balance15', bait: 'greenTail' },
    頂級: { rank: 7, rod: 'carbon', hook: 'master', rig: 'balance30', bait: 'greenTail' },
} as const;
const PARTS: Record<string, () => void> = {
    gear() {
        const rows = Object.entries(GEARS).flatMap(([gear, set]) => SKILLS.map((s, i) =>
            [`${gear}・${s.name}`, rates(s, (g) => { if (i > 0 || set.rank > 0) veteran(g); Object.assign(g.save, set); }, HOURS, 100)] as const));
        console.table(Object.fromEntries(rows));
    },
    bait() {
        console.table(Object.fromEntries(BAITS.map((b) => [b.name, rates(SKILLS[1]!, (g) => { veteran(g); Object.assign(g.save, { rank: 5, rod: 'soft', hook: 'sharp', bait: b.id }); }, HOURS, 400)])));
    },
    /** 最後兩關：蝦王賽的勝率、鎮店蝦拉不拉得上來 */
    finale() {
        for (const s of SKILLS) for (const gear of ['中段', '頂級'] as const) {
            const rng = new Rng(9);
            let won = 0, count = 0, met = 0, king = 0;
            for (let i = 0; i < 40; i++) {
                const game = new Game(newSave(), 900 + i);
                veteran(game);
                Object.assign(game.save, GEARS[gear], { rank: 8 });
                game.save.baits.greenTail = 999;
                game.sit(SEATS.find((x) => !game.npcs.some((n) => n.seat.id === x.id))!.id);
                game.startMatch();
                playHour(game, s, rng);
                count += game.match!.count;
                if (game.match!.won) won++;
                game.endMatch();
                Object.assign(game.save, { champion: true, ticketMs: 2 * HOUR_MS });
                game.sit(SEATS.find((x) => !game.npcs.some((n) => n.seat.id === x.id))!.id);
                game.drain();
                playHour(game, s, rng);
                met += game.drain().filter((e) => e.type === 'omen').length;
                if (game.save.dex.king) king++;
            }
            console.log(s.name, gear, `比賽平均 ${(count / 40).toFixed(1)} 隻、勝率 ${(won / 0.4).toFixed(0)}%；一小時遇到鎮店蝦 ${(met / 40).toFixed(1)} 次、釣起 ${(king / 0.4).toFixed(0)}%`);
        }
    },
    /** 跟店裡的人比一場，各贏幾成。目標：看得懂浮標的六成多，第一次玩的四成左右。用從頭玩到榜首一路上真的裝備去比 */
    duel() {
        const only = SKILLS[Number(process.env.SKILL ?? NaN)];
        for (const s of only ? [only] : SKILLS) {
            const saves: Save[] = [];
            for (let seed = 1; seed <= 12; seed++) career(s, seed, undefined, (save) => saves.push(structuredClone(save)));
            const table: Record<string, { n: number; won: number; drawn: number; extra: number; mine: number; theirs: number }> = {};
            // 榜首前那一段最久，抽樣就好，不用每個小時都比
            const some = saves.filter((x) => x.stats.caught >= DUEL_FROM_CAUGHT);
            const each = Math.max(1, Math.round(DUELS / some.length));
            const step = Math.max(1, Math.floor(some.length / DUELS));
            some.filter((_, i) => i % step === 0).forEach((save, i) => {
                for (let k = 0; k < each; k++) duelOnce(s, structuredClone(save), i * 31 + k * 7 + 1, table);
            });
            // 模擬的人頭一小時就爬過前三名；真人慢一點，拿公用裝備碰到前面這幾個的也要量
            for (let rank = 0; rank <= 3; rank++) for (let k = 0; k < 90; k++) {
                const save = { ...newSave(), rank };
                save.stats.caught = 20;
                duelOnce(s, save, 9000 + rank * 997 + k * 7, table, '剛開始');
            }
            console.log(s.name);
            console.table(Object.fromEntries(Object.entries(table).sort(([a], [b]) => a.localeCompare(b)).map(([k, t]) => {
                const pct = (v: number) => `${((v / t.n) * 100).toFixed(0)}%`;
                return [k, { 場: t.n, 贏: pct(t.won), 平手: pct(t.drawn), 加賽: pct(t.extra), 我幾隻: (t.mine / t.n).toFixed(1), 他幾隻: (t.theirs / t.n).toFixed(1) }];
            })));
        }
    },
    choice() {
        for (const gear of Object.keys(GEARS) as (keyof typeof GEARS)[]) choices(gear);
    },
    temper() {
        for (const gear of Object.keys(GEARS) as (keyof typeof GEARS)[]) tempers(SKILLS[1]!, gear);
    },
    /** 值得慶祝的事多久來一次：第幾小時，釣幾隻、幾次第一次釣到、幾次破紀錄 */
    cheer() {
        for (const s of SKILLS.slice(0, 2)) {
            const spans = [1, 3, 8, 16, 90].map((until) => ({ until, hours: 0, landed: 0, newSpecies: 0, newColor: 0, record: 0, newSize: 0 }));
            for (let seed = 1; seed <= 12; seed++) career(s, seed, (hour, news) => {
                const span = spans.find((x) => hour <= x.until)!;
                span.hours++;
                for (const { type } of news) if (type in span) span[type as 'landed']++;
            });
            console.log(s.name);
            console.table(Object.fromEntries(spans.filter((x) => x.hours).map(({ until, hours, ...n }) => [`到第 ${until} 小時`, Object.fromEntries(Object.entries(n).map(([k, v]) => [k, (v / hours).toFixed(1)]))])));
        }
    },
    career() {
        for (const s of SKILLS) for (const seed of [1, 2, 3]) console.log(s.name, JSON.stringify(career(s, seed)));
    },
};
// 不給名字就全部跑；分開給可以同時開好幾個
const wanted = process.argv.slice(2);
for (const [name, run] of Object.entries(PARTS)) if (!wanted.length || wanted.includes(name)) run();
