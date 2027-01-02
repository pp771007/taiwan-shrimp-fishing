/** 外面有沒有在下雨。照玩家手機的時間算，不用存檔：重新打開網頁，剛才在下的雨還在下 */
import type { Rgb, Sky } from './sky.ts';

const MINUTE_MS = 6e4;
const DAY_MS = 864e5;
/** 每隔這麼久擲一次，看這一段下不下、下多大 */
const SPELL_MIN = 30;
/** 夏天午後雷陣雨比較常來 */
const CHANCE = { usual: 0.42, summer: 0.72 } as const;
const SUMMER = { months: [4, 8], hours: [14, 18] } as const;
/** 一場下幾分鐘 */
const LASTS_MIN = [8, 14] as const;
/** 最小的雨有最大的幾成 */
const LIGHTEST = 0.45;
/** 從第一滴到下最大、從最大到停，各要幾分鐘 */
const EASE_MIN = { in: 0.75, out: 1.25 } as const;

/** 同一段時間、同一件事，每次問都一樣：0 – 1 */
function roll(spell: number, what: number): number {
    let h = Math.imul(spell ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(what + 1, 0xc2b2ae35);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}
const within = (v: number, [from, to]: readonly [number, number]) => v >= from && v <= to;
const smooth = (v: number) => {
    const k = Math.max(0, Math.min(1, v));
    return k * k * (3 - 2 * k);
};

/** 雨多大：0 沒下 → 1 最大 */
export function rainAt(now: Date): number {
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY_MS;
    const minute = now.getHours() * 60 + now.getMinutes() + (now.getSeconds() * 1000 + now.getMilliseconds()) / MINUTE_MS;
    const nth = Math.floor(minute / SPELL_MIN);
    const spell = day * 48 + nth;
    const stormy = within(now.getMonth(), SUMMER.months) && within(nth / 2, SUMMER.hours);
    if (roll(spell, 0) >= (stormy ? CHANCE.summer : CHANCE.usual)) return 0;
    const lasts = LASTS_MIN[0] + roll(spell, 1) * (LASTS_MIN[1] - LASTS_MIN[0]);
    const into = (minute % SPELL_MIN) - roll(spell, 2) * (SPELL_MIN - lasts);
    return (LIGHTEST + roll(spell, 3) * (1 - LIGHTEST)) * smooth(into / EASE_MIN.in) * smooth((lasts - into) / EASE_MIN.out);
}

/** 下雨的天：雲蓋滿，太陽、星星、月亮都不見，白天也暗到招牌會亮 */
export function overcast(s: Sky, rain: number): Sky {
    if (rain <= 0) return s;
    // 小雨天也是陰的
    const k = Math.min(1, rain * 2.2);
    const grey = ([r, g, b]: Rgb, dim: number): Rgb => {
        const lum = (r * 0.3 + g * 0.55 + b * 0.15) * dim;
        return [r + (lum * 0.96 - r) * k, g + (lum - g) * k, b + (lum * 1.06 - b) * k];
    };
    return {
        ...s,
        top: grey(s.top, 0.95), low: grey(s.low, 0.8), light: grey(s.light, 0.68), cloud: grey(s.cloud, 0.62),
        glow: s.glow * (1 - k), stars: s.stars * (1 - k),
        lamps: Math.max(s.lamps, 0.45 * k), spill: s.spill * (1 - 0.55 * k),
    };
}
