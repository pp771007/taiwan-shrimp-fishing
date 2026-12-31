import { expect, it } from 'vitest';
import { CARD, CARD_FROM_MS, CLAW, CLAW_FROM_CAUGHT, FEAST_FROM_MS, TICKETS, TRADE_FROM_CAUGHT } from './balance.ts';
import { Claw, HOLE, REACH } from './claw.ts';
import { Game, newSave, type Save } from './game.ts';
import { CLOSET, PLAIN, WEAR_KINDS, coverOf, put, wearKey, type Wear } from './look.ts';
import { Rng } from './rng.ts';
import { ALL_THINGS, TRADES, WAY_IDS, lacking, offers, skinKey, thingsOf } from './ways.ts';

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
    expect(open((s) => Object.assign(s, { playedMs: CARD_FROM_MS - 1 })).save.ways).toEqual([]);
    const g = open((s) => Object.assign(s, { playedMs: CARD_FROM_MS }));
    expect([g.save.ways, g.save.stamps, g.save.prizes]).toEqual([['card'], CARD.gift, [{ kind: 'open', ways: ['card'] }]]);
    g.save.stats.caught = CLAW_FROM_CAUGHT;
    g.unlock();
    expect(g.save.prizes.at(-1)).toEqual({ kind: 'open', ways: ['claw'] });
    const old = open((s) => {
        s.playedMs = CARD_FROM_MS;
        s.stats.caught = TRADE_FROM_CAUGHT;
    });
    expect(old.save.prizes.filter((p) => p.kind === 'open')).toEqual([{ kind: 'open', ways: WAY_IDS }]);
    old.unlock();
    expect(old.save.prizes.filter((p) => p.kind === 'open')).toHaveLength(1);
});

it('集點卡：買一小時蓋一格，集滿挑一件，領了才穿得到；全部換完就不再蓋', () => {
    const g = open((s) => Object.assign(s, { playedMs: CARD_FROM_MS, coins: 1e6 }));
    claimAll(g);
    const [first] = lacking(g.save, 'card');
    g.buyTicket(TICKETS[1]!.hours);
    expect([g.save.stamps, g.redeem(first!)]).toEqual([CARD.gift + 2, false]);
    g.renew();
    expect(g.redeem(first!)).toBe(true);
    // 還沒領的也不能再挑一次
    expect([g.save.stamps, g.redeem(first!)]).toEqual([0, false]);
    expect(g.save.closet).not.toContain(skinKey(first!));
    claimAll(g);
    expect(g.save.closet).toContain(skinKey(first!));
    g.save.closet.push(...thingsOf('card').map(skinKey));
    g.renew();
    expect(g.save.stamps).toBe(0);
});

it('拿蝦換：要的蝦釣到過才會出現，先給小隻的，變色的留著，每個人只換一次', () => {
    const g = open((s) => {
        s.stats.caught = TRADE_FROM_CAUGHT;
        s.dex = { male: { count: 1, bestG: 30 } };
    });
    claimAll(g);
    const [t, ...rest] = offers(g.save);
    expect([t!.who, rest]).toEqual(['uncle', []]);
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

const STEP = 16;
/** 照著按：往右到 `x`、往裡面到 `z`，看最後怎樣 */
function play(c: Claw, x: number, z: number, sure = false): string[] {
    c.start(sure);
    c.drain();
    const seen: string[] = [];
    for (let i = 0; i < 2000 && c.busy; i++) {
        if (c.phase === 'right') c.press(c.x < x);
        else if (c.phase === 'back') c.press(c.z > z);
        c.tick(STEP);
        seen.push(...c.drain());
    }
    return seen;
}
it('夾娃娃機：對準了一定夾得回來，偏一點掉在比較近的地方，太偏夾不起來，保證的那次偏也夾得回來', () => {
    const items = lacking(newSave(), 'claw');
    for (let seed = 0; seed < 30; seed++) {
        const c = new Claw(items, new Rng(seed));
        const box = c.boxes[seed % 3]!;
        expect(play(c, box.x, box.z).at(-1)).toBe('won');
        expect(c.boxes).not.toContain(box);

        const near = new Claw(items, new Rng(seed));
        const b = near.boxes[0]!;
        const far = Math.hypot(b.x - HOLE.x, b.z - HOLE.z);
        const seen = play(near, b.x, b.z - (CLAW.holdM + CLAW.missM) / 2);
        expect(seen).toContain('slip');
        expect(Math.hypot(b.x - HOLE.x, b.z - HOLE.z)).toBeLessThan(far);
        expect(near.boxes.every((q) => q.x <= REACH.x + 0.01 && q.z >= REACH.z - 0.01)).toBe(true);

        const off = new Claw(items, new Rng(seed));
        expect(play(off, off.boxes[0]!.x, off.boxes[0]!.z - CLAW.missM * 1.3)).not.toContain('lift');
        const sure = new Claw(items, new Rng(seed));
        expect(play(sure, sure.boxes[0]!.x, sure.boxes[0]!.z - CLAW.missM * 1.3, true).at(-1)).toBe('won');
    }
});
it('夾娃娃機的錢：連續夾空到第幾次保證夾到，夾到了重新算，全部夾完就不收錢', () => {
    const g = open((s) => {
        s.stats.caught = CLAW_FROM_CAUGHT;
        s.coins = CLAW.price * 100;
    });
    claimAll(g);
    for (let left = CLAW.sure; left > 1; left--) {
        expect(g.clawLeft).toBe(left);
        g.payClaw();
    }
    expect(g.clawLeft).toBe(1);
    g.payClaw();
    g.clawed(lacking(g.save, 'claw')[0]!);
    expect(g.clawLeft).toBe(CLAW.sure);
    g.save.closet.push(...thingsOf('claw').map(skinKey));
    const { coins } = g.save;
    expect([g.payClaw(), g.save.coins]).toEqual([false, coins]);
});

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
