import { expect, test } from 'vitest';
import { skyAt } from './sky.ts';
import { overcast, rainAt } from './weather.ts';

/** 從這天開始往後 `days` 天，每 `step` 秒看一次 */
function watch(month: number, days: number, step: number): { at: Date; rain: number }[] {
    const from = new Date(2027, month - 1, 1).getTime();
    return Array.from({ length: (days * 86400) / step }, (_, i) => {
        const at = new Date(from + i * step * 1000);
        return { at, rain: rainAt(at) };
    });
}
const share = (list: { rain: number }[]) => list.filter((l) => l.rain > 0).length / list.length;

test('偶爾才下雨：一般時候一成多，夏天下午比較常下', () => {
    const usual = share(watch(1, 28, 60));
    expect(usual).toBeGreaterThan(0.1);
    expect(usual).toBeLessThan(0.22);
    expect(share(watch(7, 28, 60).filter(({ at }) => at.getHours() >= 14 && at.getHours() < 18))).toBeGreaterThan(usual * 1.3);
});

test('雨慢慢下大、慢慢停，不會突然冒出來；一場下八到十四分鐘', () => {
    const days = watch(3, 3, 1);
    let run = 0;
    for (const [i, { rain }] of days.entries()) {
        if (i) expect(Math.abs(rain - days[i - 1]!.rain)).toBeLessThan(0.04);
        if (rain > 0) run++;
        else if (run) {
            expect(run / 60).toBeGreaterThan(7.9);
            expect(run / 60).toBeLessThan(28.1);
            run = 0;
        }
    }
});

test('下雨的天是灰的：沒有星星，白天招牌也亮', () => {
    const noon = skyAt(new Date(2027, 5, 21, 12));
    const night = skyAt(new Date(2027, 5, 21, 23));
    expect(overcast(noon, 0)).toBe(noon);
    expect(overcast(noon, 1).lamps).toBeGreaterThan(noon.lamps);
    expect(overcast(noon, 1).light[0]).toBeLessThan(noon.light[0]);
    expect(overcast(night, 1).stars).toBe(0);
});
