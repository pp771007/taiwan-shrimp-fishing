import { expect, test } from 'vitest';
import { Rng } from '../engine/rng.ts';
import { Kick } from './kick.ts';

const DT = 1 / 60;
/** 拿著看 `secs` 秒，記下每一下從第幾秒開始 */
function hold(seed: number, secs: number) {
    const rng = new Rng(seed);
    const kick = new Kick(() => rng.next());
    const at: number[] = [];
    let moving = 0;
    for (let t = 0; t < secs; t += DT) {
        if (kick.tick(DT)) at.push(t);
        if (kick.curl > 0) moving += DT;
    }
    return { at, moving };
}

test('有的蝦會突然甩，有的一直安靜；甩的時間不固定，一下就停', () => {
    const all = Array.from({ length: 400 }, (_, i) => hold(i + 1, 4));
    const lively = all.filter((x) => x.at.length);
    expect(lively.length / all.length).toBeGreaterThan(0.5);
    expect(lively.length / all.length).toBeLessThan(0.7);
    const first = lively.map((x) => x.at[0]!);
    expect(Math.max(...first) - Math.min(...first)).toBeGreaterThan(2);
    for (const { at, moving } of lively) {
        expect(at.length).toBeLessThanOrEqual(2);
        expect(moving).toBeLessThan(0.3 * at.length);
    }
});

test('安靜的那隻，拿再久也不會甩', () => {
    expect(new Kick(() => 0.99).tick(60)).toBe(false);
});
