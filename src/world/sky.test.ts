import { expect, test } from 'vitest';
import { skyAt, sunHeight } from './sky.ts';

const at = (month: number, hour: number, minute = 0) => new Date(2026, month - 1, 21, hour, minute);

test('外面的天色跟著牆上的鐘：半夜黑、中午亮，夏天六點半還亮著、冬天已經黑了', () => {
    expect(skyAt(at(12, 0)).lamps).toBe(1);
    expect(skyAt(at(12, 12)).lamps).toBe(0);
    expect(skyAt(at(6, 18, 30)).lamps).toBeLessThan(0.3);
    expect(skyAt(at(12, 18, 30)).lamps).toBe(1);
    // 台北冬至日落 17:09、夏至 18:47，前後差十幾分鐘以內
    expect(sunHeight(at(12, 17, 9))).toBeGreaterThan(-3);
    expect(sunHeight(at(12, 17, 9))).toBeLessThan(3);
    expect(sunHeight(at(6, 18, 47))).toBeGreaterThan(-3);
    expect(sunHeight(at(6, 18, 47))).toBeLessThan(3);
});
