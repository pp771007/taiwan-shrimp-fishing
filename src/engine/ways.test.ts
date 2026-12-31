import { expect, it } from 'vitest';
import { CLAW, CLAW_FROM_CAUGHT, DUEL_FROM_CAUGHT, FEAST_FROM_MS, RIVALS, SNACK, TRADE_EVERY_CAUGHT, TRADE_FROM_CAUGHT } from './balance.ts';
import { Claw, HOLE, SIZES } from './claw.ts';
import { Game, newSave, type Save } from './game.ts';
import { CLOSET, PLAIN, WEAR_KINDS, coverOf, put, wearKey, type Wear } from './look.ts';
import { Rng } from './rng.ts';
import { ALL_THINGS, STAKES, TRADES, WAY_IDS, goods, isOpen, isSnack, offers, spotted, stakes, skinKey, thingsOf } from './ways.ts';

const open = (edit: (s: Save) => void) => {
    const save = newSave();
    edit(save);
    return new Game(save, 1);
};
/** 把還沒領的都領掉 */
const claimAll = (g: Game) => {
    while (g.save.prizes.length) g.claim();
};

it('一個一個開放：剛好到了才開，以前就到了的合成一張，開了不關', () => {
    const at = (caught: number) => open((s) => void (s.stats.caught = caught));
    expect(at(CLAW_FROM_CAUGHT - 1).save.ways).toEqual([]);
    const g = at(CLAW_FROM_CAUGHT);
    expect([g.save.ways, g.save.prizes.filter((p) => p.kind === 'open')]).toEqual([['claw'], [{ kind: 'open', ways: ['claw'] }]]);
    // 釣滿了還要有人開口
    g.save.stats.caught = TRADE_FROM_CAUGHT;
    g.unlock();
    expect(g.save.ways).toEqual(['claw']);
    g.save.asker = 'uncle';
    g.unlock();
    expect(g.save.prizes.at(-1)).toEqual({ kind: 'open', ways: ['trade'] });
    const old = open((s) => {
        s.stats.caught = TRADE_FROM_CAUGHT;
        s.asker = 'uncle';
    });
    expect(old.save.prizes.filter((p) => p.kind === 'open')).toEqual([{ kind: 'open', ways: WAY_IDS }]);
    old.unlock();
    expect(old.save.prizes.filter((p) => p.kind === 'open')).toHaveLength(1);
});

it('比贏送的東西：每樣都有人拿出來賭，名次夠了才輪到他，拿到就不再賭；有人會來比了才讓玩家看到', () => {
    expect(new Set(STAKES.map((x) => skinKey(x.get)))).toEqual(new Set(thingsOf('duel').map(skinKey)));
    const save = newSave();
    expect(stakes(save).map((t) => t.who)).toEqual(['kid']);
    save.rank = RIVALS.length;
    expect(stakes(save)).toEqual(STAKES);
    save.closet.push(skinKey(STAKES[0]!.get));
    save.prizes.push({ kind: 'thing', from: 'duel', things: [STAKES[1]!.get] });
    expect(stakes(save)).toEqual(STAKES.slice(2));
    save.stats.caught = DUEL_FROM_CAUGHT - 1;
    expect(isOpen(save, 'duel')).toBe(false);
    save.stats.caught++;
    expect(isOpen(save, 'duel')).toBe(true);
});

it('拿蝦換：先給小隻的，變色的留著，每個人只換一次', () => {
    const g = open((s) => {
        s.stats.caught = TRADE_FROM_CAUGHT;
        s.asker = 'uncle';
    });
    claimAll(g);
    const [t] = offers(g.save);
    const net = Array.from({ length: t!.count + 1 }, (_, i) => ({ species: 'male' as const, g: 60 - i }));
    g.save.net = [...net.slice(0, t!.count - 1), { species: 'female', g: 10 }];
    expect(g.trade(t!)).toBe(false);
    g.save.net = [{ ...net[t!.count]!, color: 'blue' as never }, ...net];
    expect(g.trade(t!)).toBe(true);
    expect(g.save.net.map((c) => c.color ?? c.g)).toEqual(['blue', 60]);
    expect(offers(g.save)).toEqual([]);
    claimAll(g);
    expect(g.wear('paint', 'bamboo')).toBe(true);
    expect(new Set(TRADES.map((x) => skinKey(x.get)))).toEqual(new Set(thingsOf('trade').map(skinKey)));
});

it('過節：玩滿一小時才送，一年只送還沒有的', () => {
    const g = open((s) => Object.assign(s, { playedMs: FEAST_FROM_MS - 1 }));
    g.season = 'newyear';
    g.unlock();
    expect(g.save.prizes).toEqual([]);
    g.save.playedMs = FEAST_FROM_MS;
    g.unlock();
    g.unlock();
    expect(g.save.prizes).toEqual([{ kind: 'thing', from: 'newyear', things: thingsOf('newyear') }]);
    claimAll(g);
    g.unlock();
    expect(g.save.prizes).toEqual([]);
});

it('夾娃娃機：還沒夾到的全部擺在裡面，大小各一半；夾走的空著不補，全部夾完才換成餌料和飲料', () => {
    const save = newSave();
    const rng = new Rng(3);
    const all = goods(save, rng);
    expect(all.map((x) => x.item).sort()).toEqual(thingsOf('claw').map(skinKey).sort());
    for (const size of ['small', 'big'] as const) expect(all.filter((x) => x.size === size).length).toBeLessThanOrEqual(SIZES[size].spots.length);
    const g = new Game(save, 1);
    expect(g.clawSure).toBe(CLAW.sure);
    g.clawed(all[0]!.item);
    expect(goods(g.save, rng).map((x) => x.item)).toEqual(all.slice(1).map((x) => x.item));
    for (const { item } of all.slice(1)) g.clawed(item);
    expect(g.clawSure).toBe(CLAW.snackSure);
    const snacks = goods(g.save, rng);
    expect(snacks.length).toBeGreaterThan(0);
    expect(snacks.every((x) => isSnack(x.item))).toBe(true);
    claimAll(g);
    const had = g.save.baits.liver ?? 0;
    g.clawed('drink:tea');
    g.clawed('bait:liver');
    claimAll(g);
    expect([g.save.drinks.tea, g.save.baits.liver]).toEqual([SNACK.cans, had + SNACK.baits.liver!]);
});
it('夾娃娃機的錢：投的一直累計，投到保夾就不用再付，夾到才重新算；可以先一直投、之後再夾', () => {
    const g = open((s) => {
        s.stats.caught = CLAW_FROM_CAUGHT;
        s.coins = 5000;
    });
    claimAll(g);
    g.payClaw();
    g.payClaw();
    expect([g.save.coins, g.clawLeft]).toEqual([5000 - CLAW.price * 2, CLAW.sure - CLAW.price * 2]);
    expect([g.playClaw(), g.playClaw(), g.playClaw()]).toEqual([true, true, false]);
    while (g.clawLeft) g.payClaw();
    expect([g.save.coins, g.clawLeft]).toEqual([5000 - CLAW.sure, 0]);
    // 投滿了就不收錢，也不扣次數
    expect([g.payClaw(), g.playClaw(), g.save.coins, g.save.clawPlays]).toEqual([false, true, 5000 - CLAW.sure, CLAW.sure / CLAW.price - 2]);
    g.clawed(skinKey(thingsOf('claw')[0]!));
    expect(g.clawLeft).toBe(CLAW.sure);
});
it('卡在牆邊的盒子：回來的時候已經擺好了；靠在洞口邊的留著，投滿了還是夾不到才動', () => {
    const claw = new Claw<string>(new Rng(1));
    claw.fill([{ item: 'wall', size: 'small' }, { item: 'hole', size: 'small' }, { item: 'fine', size: 'small' }]);
    const at = (item: string) => claw.boxes.find((b) => b.item === item)!.body.position;
    at('wall').set(0.33, 0.9, 0.31);
    at('hole').set(-0.2, 0.95, 0.31);
    const fine = at('fine').clone();
    claw.rescue();
    expect([at('wall').x < 0.305, at('wall').z < 0.275, at('hole').x, at('fine').almostEquals(fine)]).toEqual([true, true, -0.2, true]);
    claw.rescue(true);
    expect(at('hole').z).toBeLessThan(0.275);
});
it('爪子是實心的，不會穿進盒子裡；碰到玻璃不會黏住，天車一走就跟上', () => {
    const claw = new Claw<string>(new Rng(1));
    claw.fill(goods(newSave(), new Rng(1)));
    let [deep, lag] = [0, 0];
    for (const [x, z] of [[0.04, 0.14], [0, -0.28], [0.17, 0.14], [0.1, 0.2], [-0.18, -0.2], [0.22, -0.1]] as const) {
        claw.start(false);
        for (let t = 0; t < 20_000 && claw.busy; t += 16) {
            const [dx, dz] = [x - claw.car.x, z - claw.car.z];
            claw.steer(Math.max(-1, Math.min(1, dx * 9)), Math.max(-1, Math.min(1, dz * 9)));
            if (claw.phase === 'steer') lag = Math.max(lag, Math.hypot(claw.hub.position.x - claw.car.x, claw.hub.position.z - claw.car.z));
            if (t > 3500 && claw.phase === 'steer') claw.press();
            claw.tick(16);
            for (const offset of claw.hub.shapeOffsets) {
                const at = claw.hub.pointToWorldFrame(offset);
                for (const { body, size } of claw.boxes) {
                    const p = body.pointToLocalFrame(at);
                    const { half } = SIZES[size];
                    deep = Math.max(deep, Math.min(half.x - Math.abs(p.x), half.y - Math.abs(p.y), half.z - Math.abs(p.z)));
                }
            }
        }
    }
    expect(deep).toBeLessThan(0.003);
    expect(lag).toBeLessThan(0.06);
});
it('拿蝦換一次只有一個人：看到你釣到他要的蝦才開口，換完再釣一陣子才輪到下一個', () => {
    const g = open((s) => Object.assign(s, { ticketMs: 9e6, ways: ['claw'] }));
    const s = g.save;
    s.stats.caught = TRADE_FROM_CAUGHT;
    expect([spotted(s, 'ribbon'), spotted(s, 'male')?.who]).toEqual([undefined, 'uncle']);
    s.stats.caught--;
    expect(spotted(s, 'male')).toBeUndefined();
    s.stats.caught++;
    s.asker = 'uncle';
    g.unlock();
    // 他還在等，釣到別人要的也沒有人插隊
    expect([spotted(s, 'female'), offers(s).map((t) => t.who)]).toEqual([undefined, ['uncle']]);
    s.net = Array.from({ length: 8 }, () => ({ species: 'male' as const, g: 40 }));
    expect(g.trade(offers(s)[0]!)).toBe(true);
    expect([offers(s), spotted(s, 'female')]).toEqual([[], undefined]);
    s.stats.caught += TRADE_EVERY_CAUGHT;
    expect([spotted(s, 'female')?.who, spotted(s, 'male')]).toEqual(['her', undefined]);
});
it('平常不來的人，有東西要跟你換的時候才來店裡坐', () => {
    const g = open((s) => {
        s.stats.caught = TRADE_FROM_CAUGHT;
    });
    const here = () => g.npcs.map((n) => n.id);
    expect(here()).not.toContain('teacher');
    claimAll(g);
    g.save.ways.push('trade');
    g.save.asker = 'teacher';
    g.seatNpcs();
    expect([here().includes('teacher'), here().includes('chef'), here().includes('uncle')]).toEqual([true, false, true]);
    expect(new Set(g.npcs.map((n) => n.seat.id)).size).toBe(g.npcs.length);
});
it('保夾的強爪：對準了下去，幾次之內一定出貨；盒子不會跑到機台外面', () => {
    for (const seed of [1, 2, 3]) {
        const claw = new Claw<string>(new Rng(seed));
        claw.fill(goods(newSave(), new Rng(seed)));
        let tries = 0;
        while (!claw.won.length && tries++ < 12) {
            const aim = claw.boxes.map((b) => b.body.position).reduce((a, b) => (b.y - Math.hypot(b.x - HOLE.x, b.z - HOLE.z) * 0.2 > a.y - Math.hypot(a.x - HOLE.x, a.z - HOLE.z) * 0.2 ? b : a));
            claw.start(true);
            for (let t = 0; t < 40_000 && claw.busy; t += 16) {
                const [dx, dz] = [aim.x - claw.car.x, aim.z - claw.car.z];
                const there = Math.hypot(dx, dz) < 0.004;
                if (claw.phase === 'steer') claw.steer(there ? 0 : Math.max(-1, Math.min(1, dx * 9)), there ? 0 : Math.max(-1, Math.min(1, dz * 9)));
                if (claw.phase === 'steer' && there && Math.hypot(claw.hub.position.x - claw.car.x, claw.hub.position.z - claw.car.z) < 0.003) claw.press();
                claw.tick(16);
            }
        }
        expect(claw.won.length).toBeGreaterThan(0);
        for (const { body: { position: p } } of claw.boxes) expect(Math.abs(p.x) < 0.42 && Math.abs(p.z) < 0.42 && p.y > 0.7).toBe(true);
    }
}, 60_000);

it('不用錢買的每一件都有地方拿，沒拿到之前穿不了', () => {
    const g = new Game(newSave(), 1);
    const free = WEAR_KINDS.flatMap((kind) => (CLOSET[kind] as readonly Wear[]).filter((x) => x.way).map((x) => [kind, x] as const));
    expect(free.filter(([kind, x]) => g.hasWear(kind, x))).toEqual([]);
    expect(free.every(([kind, x]) => ALL_THINGS.some((t) => skinKey(t) === wearKey(kind, x.id)))).toBe(true);
});

it('連身的衣服佔好幾個部位：脫掉就看得到底下的，換那個部位就先脫掉它', () => {
    const waders = put({ ...PLAIN, shoes: 'geta' }, 'top', 'waders');
    expect([coverOf(waders, 'shoes')?.item.id, coverOf(waders, 'gloves'), waders.shoes]).toEqual(['waders', null, 'geta']);
    expect(put(waders, 'top', 'polo')).toMatchObject({ top: 'polo', shoes: 'geta' });
    expect(put(waders, 'shoes', 'canvas', { top: 'stripe' })).toMatchObject({ top: 'stripe', shoes: 'canvas' });
    // 之前那件也是連身的，就換成最普通的
    expect(put(waders, 'shoes', 'canvas', { top: 'prawnsuit' }).top).toBe('tee');
});
