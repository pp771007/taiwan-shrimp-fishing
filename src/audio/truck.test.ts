import { expect, test } from 'vitest';
import { melody } from './truck.ts';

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
