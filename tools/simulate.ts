// 收支模擬：三種程度的人各釣幾百小時，看一小時釣幾隻、幾斤、回本多少，以及多久爬到榜首。
//   npm run sim
import { BAITS, DRINKS, HOOKS, HOUR_MS, JIN_G, RIGS, RIVALS, RODS, TICKETS, baitOf, speciesOf } from '../src/engine/balance.ts';
import { Game, newSave } from '../src/engine/game.ts';
import { SEATS } from '../src/engine/pool.ts';
import { Rng } from '../src/engine/rng.ts';

interface Skill {
    name: string;
    /** 看懂之後多久才動手 */
    react: readonly [number, number];
    /** 把試探、假動作看成吃餌的機率 */
    fooled: number;
    /** 竿尾開始抖（彈尾巴的預告）之後多久放手 */
    letGo: readonly [number, number];
    /** 看得到水裡有蝦影、會往熱點下竿 */
    reads: number;
    /** 願意等第二隻 */
    greedy: number;
    /** 兩竿之間的空檔 */
    idle: readonly [number, number];
}
const SKILLS: Skill[] = [
    { name: '第一次玩', react: [500, 1300], fooled: 0.16, letGo: [420, 800], reads: 0.25, greedy: 0, idle: [1500, 3500] },
    { name: '看得懂浮標', react: [450, 900], fooled: 0.05, letGo: [320, 620], reads: 0.6, greedy: 0.25, idle: [900, 2000] },
    { name: '熟練', react: [350, 700], fooled: 0.02, letGo: [240, 440], reads: 0.9, greedy: 0.7, idle: [600, 1300] },
];

const STEP = 25;

function playHour(game: Game, skill: Skill, rng: Rng, onMinute?: () => void) {
    let idle = 0, act = 0, fooledAt = false, release = 0, wait = 0, minute = 0;
    const f = game.fishing;
    const until = game.save.playedMs + HOUR_MS;
    while (game.isFishing && game.save.playedMs < until) {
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
                        if (d > best.d) best = { x, z, d };
                    }
                }
                game.cast(best.x, best.z, 1000);
                idle = rng.range(...skill.idle);
                act = 0;
                wait = rng.chance(skill.greedy) ? 1500 : 0;
            }
        } else if (f.phase === 'bite' && f.beat) {
            if (f.beat.kind === 'take' || f.beat.kind === 'dive') {
                if (act === 0) act = rng.range(...skill.react) + wait;
                act -= STEP;
                if (act <= 0 || (wait > 0 && f.joined && act < wait - 300)) {
                    f.strike();
                    act = 0;
                }
            } else if (f.beatT < STEP * 1.5) {
                fooledAt = rng.chance(f.beat.kind === 'rest' ? 0 : skill.fooled);
            } else if (fooledAt && f.beatT > 260) {
                f.strike();
                fooledAt = false;
            }
        } else if (f.phase === 'fight' && f.fight) {
            if (f.fight.flicking || f.fight.warning) {
                release -= STEP;
                if (release <= 0) f.setHold(false);
            } else {
                release = rng.range(...skill.letGo);
                const tight = f.fight.tension / f.fight.breakAt;
                if (tight > 0.72) f.setHold(false);
                else if (tight < 0.4) f.setHold(true);
            }
        } else if (f.phase === 'landed') game.stow();
        game.tick(STEP);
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
    return { 隻: f(count), 斤: f(g / JIN_G, 2), 克: f(g, 0), 回蝦: f(coins, 0), 餌錢: f(baitCost, 0), 回本: `${((coins - baitCost) / hours / 4).toFixed(0)}%`, 雙弓: f(doubles), 下竿: f(casts) };
}

/** 挑最不值錢的幾隻烤到飽 */
function grill(game: Game) {
    const { net } = game.save;
    const cheap = net.map((c, i) => ({ i, g: c.g, price: speciesOf(c.species).pricePerJin * c.g })).sort((a, b) => a.price - b.price);
    const eat: number[] = [];
    for (let g = 0; g < 340 && cheap.length; ) {
        const c = cheap.shift()!;
        eat.push(c.i);
        g += c.g;
    }
    game.eat(eat, eat.map(() => 0.9));
}

/** 從頭玩到榜首：錢夠就買三小時、留幾隻烤來吃、有飲料就喝，有閒錢就升級買得起的下一件 */
function career(skill: Skill, seed: number) {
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
        const was = save.rank;
        playHour(game, skill, rng, () => {
            const have = DRINKS.find((d) => save.drinks[d.id]);
            if (!save.sip && have) game.drink(have.id);
        });
        for (let r = was; r < save.rank; r++) climbed.push(`${RIVALS[r]!.name}@${hour}`);
        game.returnRemote();
        if (save.ticketMs > 0 && !save.fullness) grill(game);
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
    /** 最後兩關：蝦王賽的勝率、蝦王拉不拉得上來 */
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
            console.log(s.name, gear, `比賽平均 ${(count / 40).toFixed(1)} 隻、勝率 ${(won / 0.4).toFixed(0)}%；一小時遇到蝦王 ${(met / 40).toFixed(1)} 次、釣起 ${(king / 0.4).toFixed(0)}%`);
        }
    },
    career() {
        for (const s of SKILLS) for (const seed of [1, 2, 3]) console.log(s.name, JSON.stringify(career(s, seed)));
    },
};
// 不給名字就全部跑；分開給可以同時開好幾個
const wanted = process.argv.slice(2);
for (const [name, run] of Object.entries(PARTS)) if (!wanted.length || wanted.includes(name)) run();
