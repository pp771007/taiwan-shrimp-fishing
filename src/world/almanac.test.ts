import { expect, it } from 'vitest';
import { almanac, feastOf } from './almanac.ts';

const on = (date: string) => almanac(new Date(`${date}T00:30`));

it('日曆印的星期和農曆是對的', () => {
    expect(on('2026-12-28')).toEqual({ year: 115, month: 12, day: 28, week: '星期一', lunar: '十一月二十', off: false });
    // 瀏覽器內建的農曆在這裡會晚一天
    expect(on('2027-02-06').lunar).toBe('正月初一');
    expect(on('2030-02-02').lunar).toBe('十二月三十');
    expect(on('2025-07-25').lunar).toBe('閏六月初一');
    expect(on('2025-08-23').lunar).toBe('七月初一');
    // 手機的日期亂掉也要開得了店
    expect([on('1970-01-01').lunar, on('2150-01-01').lunar]).toEqual(['', '']);
});

it('放假的日子印紅字', () => {
    // 週末、國定假日、端午、中秋、清明；小年夜到初三，臘月二十九天和三十天的各一年
    const off = ['2026-12-26', '2026-12-27', '2027-01-01', '2026-06-19', '2026-09-25', '2028-04-04', '2027-04-05', '2027-02-04', '2027-02-08', '2030-02-01', '2030-02-05'];
    const work = ['2026-12-28', '2026-12-31', '2027-02-03', '2027-02-09', '2030-01-31', '2030-02-06', '2027-04-06'];
    expect(off.filter((d) => !on(d).off)).toEqual([]);
    expect(work.filter((d) => on(d).off)).toEqual([]);
});

it('過年從除夕到元宵，端午、中秋前後各幾天', () => {
    const at = (d: string) => feastOf(new Date(`${d}T12:00`));
    expect(['2027-02-04', '2027-02-05', '2027-02-20', '2027-02-21'].map(at)).toEqual([null, 'newyear', 'newyear', null]);
    expect(['2026-06-14', '2026-06-19', '2026-06-25'].map(at)).toEqual([null, 'dragonboat', null]);
    expect(['2026-09-19', '2026-09-25', '2026-10-01'].map(at)).toEqual([null, 'moon', null]);
    expect([at('1970-01-01'), at('2150-01-01')]).toEqual([null, null]);
});
