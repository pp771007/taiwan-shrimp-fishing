import { describe, expect, it } from 'vitest';
import { BURN, FLAME_MS, GOOD, Grill, PLATE_Z, SPARK_MS, isPretty, sideLook } from './grill.ts';
import { Rng } from './rng.ts';

const lit = (...grams: number[]) => new Grill(grams, new Rng(4));
const put = (g: Grill, i: number, x: number, z: number) => {
    g.lift(i);
    g.drop(i, x, z);
};
function until(g: Grill, ok: () => boolean): void {
    for (let t = 0; t < 60_000 && !ok(); t += 20) g.tick(20);
    if (!ok()) throw new Error('等不到');
}

describe('烤蝦', () => {
    it('放在小火上，烤到炭熄了也不會熟、不會焦', () => {
        const g = lit(60);
        until(g, () => {
            const s = g.list[0]!;
            // 旺火滑過來就搬開
            if (g.hotAt(s.x, s.z) > 0) put(g, 0, g.fire.x > 0 ? -0.19 : 0.19, g.fire.z > 0 ? -0.16 : 0.16);
            return g.over;
        });
        expect(g.list[0]!.off).toBe(null);
        expect(sideLook(g.list[0]!.heat[0])).toBe('raw');
    });

    it('旺火上兩面都剛好就漂亮，大隻的比較慢；夾到盤子上就不再熟', () => {
        const cook = (grams: number) => {
            const g = lit(grams);
            const s = g.list[0]!;
            put(g, 0, g.fire.x, g.fire.z);
            until(g, () => s.heat[0] >= GOOD[0]);
            const { ms } = g;
            expect(g.flip(0)).toBe('good');
            // 只看烤，不看竄火
            g.sparkMs = 0;
            until(g, () => s.heat[1] >= GOOD[0]);
            g.drop(0, 0, 0);
            put(g, 0, 0, PLATE_Z + 0.05);
            return { g, s, ms };
        };
        const small = cook(50);
        expect(isPretty(small.s)).toBe(true);
        expect(small.g.over).toBe(true);
        expect(cook(200).ms).toBeGreaterThan(small.ms * 1.3);
    });

    it('竄火之前先冒火星，來得及搬；不搬就焦掉', () => {
        const g = lit(60, 60);
        put(g, 1, -0.19, -0.16);
        until(g, () => g.sparkMs > 0);
        expect(g.sparkMs).toBeGreaterThan(SPARK_MS - 40);
        put(g, 0, g.fire.x, g.fire.z);
        g.list[0]!.heat[0] = 0.6;
        until(g, () => g.flameMs > 0);
        const cold = g.list[1]!.heat[0];
        until(g, () => g.flameMs <= 0);
        expect(g.list[0]!.off).toBe('burnt');
        expect(isPretty(g.list[0]!)).toBe(false);
        expect(g.list[1]!.heat[0] - cold).toBeLessThan((0.3 * FLAME_MS) / 1000 / 4 + 0.01);
    });

    it('夾在半空中不會熟；放下來不出烤網、不疊在一起', () => {
        const g = lit(60, 60, 60);
        for (let i = 0; i < 3; i++) put(g, i, 0.5, 0.15);
        for (const a of g.list) {
            expect(Math.abs(a.x)).toBeLessThanOrEqual(0.19);
            for (const b of g.list) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.1);
        }
        g.lift(0);
        const was = g.list[0]!.heat[0];
        g.tick(1000);
        expect(g.list[0]!.heat[0]).toBe(was);
    });

    it('還沒翻也還沒熟才能放回網子；焦掉算結束', () => {
        const g = lit(60);
        expect(g.fresh).toBe(true);
        put(g, 0, g.fire.x, g.fire.z);
        g.flip(0);
        expect(g.fresh).toBe(false);
        g.list[0]!.heat[1] = BURN - 0.001;
        g.tick(100);
        expect([g.list[0]!.off, g.over]).toEqual(['burnt', true]);
    });
});
