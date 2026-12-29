import { expect, test } from 'vitest';
import { TRIP_S, melody, route } from './truck.ts';

test('垃圾車的旋律跟真車對得上：每個音都有音高、一個接一個、起音的時間差不到百分之二秒', () => {
    const beeps = melody();
    for (const [i, b] of beeps.entries()) {
        expect(b.hz).toBeGreaterThan(200);
        if (i) expect(b.at).toBeCloseTo(beeps[i - 1]!.at + beeps[i - 1]!.dur, 6);
    }
    // 真車錄音量到的：第幾個音、第幾秒
    for (const [nth, at] of [[6, 1.49], [15, 5.21], [30, 11.16], [45, 16.38], [62, 20.85]] as const) {
        expect(Math.abs(beeps[nth]!.at - at)).toBeLessThan(0.02);
    }
});

test('垃圾車從遠的地方開來、在門口停住、再開遠，中間不會跳、不會倒退', () => {
    let stopped = 0;
    for (let t = 0; t < TRIP_S; t += 0.05) {
        const step = route(t + 0.05) - route(t);
        expect(step).toBeGreaterThanOrEqual(0);
        expect(step).toBeLessThan(0.25);
        if (step === 0) {
            expect(route(t)).toBeCloseTo(0);
            stopped += 0.05;
        }
    }
    expect(stopped).toBeGreaterThan(6);
    // 出現跟消失的時候都要遠到看不見
    expect(route(0)).toBeLessThan(-15);
    expect(route(TRIP_S)).toBeGreaterThan(15);
});
