/** 外面現在是什麼天色。照牆上那個鐘（玩家手機的時間）算太陽多高，夏天天黑得晚、冬天早 */

const DEG = Math.PI / 180;
/** 台灣中間的緯度；太陽在鐘上幾點最高 */
const LATITUDE = 24 * DEG;
const NOON = 11.93;
const DAY_MS = 864e5;
/** 月亮圓缺一輪幾天、某一次新月是什麼時候 */
const MOON = { days: 29.530588853, from: Date.UTC(2000, 0, 6, 18, 14) };

export type Rgb = readonly [number, number, number];
export interface Sky {
    /** 天頂、地平線的顏色 */
    top: Rgb;
    low: Rgb;
    /** 照在房子和路上的光 */
    light: Rgb;
    /** 雲的顏色 */
    cloud: Rgb;
    /** 太陽剛要出來、剛下去的時候，地平線那團光多亮 */
    glow: number;
    /** 路燈、招牌、窗戶亮了幾成 */
    lamps: number;
    /** 星星和月亮看得到幾成 */
    stars: number;
    /** 從門口照進來的光多強 */
    spill: number;
    /** 月亮：0 新月、0.5 滿月、1 又是新月 */
    moon: number;
}

/** 太陽離地平線幾度，負的是在地平線下 */
export function sunHeight(now: Date): number {
    const day = (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 1)) / DAY_MS;
    const tilt = -23.44 * DEG * Math.cos((2 * Math.PI * (day + 11)) / 365.25);
    const hour = (now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600 - NOON) * 15 * DEG;
    return Math.asin(Math.sin(LATITUDE) * Math.sin(tilt) + Math.cos(LATITUDE) * Math.cos(tilt) * Math.cos(hour)) / DEG;
}

interface Stop { at: number; top: string; low: string; dawn: string; light: string; cloud: string }
/** 太陽在幾度的時候天空長怎樣，中間的用漸層。`dawn`：早上的地平線，比傍晚粉一點 */
const STOPS: readonly Stop[] = [
    { at: -16, top: '#070c22', low: '#1d2350', dawn: '#1d2350', light: '#2a2f55', cloud: '#1a1f42' },
    { at: -9, top: '#101a45', low: '#4a3a72', dawn: '#3d4480', light: '#3b3f6c', cloud: '#2c2d5a' },
    { at: -4, top: '#263a78', low: '#d9695a', dawn: '#d58a9c', light: '#6d6486', cloud: '#7a4d78' },
    { at: 0, top: '#4668a8', low: '#ff9f4d', dawn: '#ffb89a', light: '#c9a08c', cloud: '#f08a66' },
    { at: 6, top: '#5b97d6', low: '#ffd89a', dawn: '#ffe2c0', light: '#f2d9b6', cloud: '#ffe3bd' },
    { at: 18, top: '#4b9fe4', low: '#cdeaf6', dawn: '#cdeaf6', light: '#fff8ea', cloud: '#ffffff' },
    { at: 50, top: '#3b93e6', low: '#d3eefa', dawn: '#d3eefa', light: '#ffffff', cloud: '#ffffff' },
];
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Rgb;
const mix = (a: string, b: string, k: number): Rgb => {
    const [x, y] = [rgb(a), rgb(b)];
    return x.map((v, i) => v + (y[i]! - v) * k) as unknown as Rgb;
};
const ramp = (v: number, from: number, to: number) => {
    const k = Math.max(0, Math.min(1, (v - from) / (to - from)));
    return k * k * (3 - 2 * k);
};

export function skyAt(now: Date): Sky {
    const sun = sunHeight(now);
    const next = STOPS.findIndex((s) => s.at > sun);
    const b = STOPS[next < 0 ? STOPS.length - 1 : next]!;
    const a = STOPS[next < 0 ? STOPS.length - 1 : Math.max(0, next - 1)]!;
    const k = a === b ? 0 : (sun - a.at) / (b.at - a.at);
    const horizon = now.getHours() < NOON ? 'dawn' : 'low';
    return {
        top: mix(a.top, b.top, k),
        low: mix(a[horizon], b[horizon], k),
        light: mix(a.light, b.light, k),
        cloud: mix(a.cloud, b.cloud, k),
        glow: ramp(sun, -9, -1) * ramp(sun, 14, 3),
        lamps: ramp(sun, 2, -5),
        stars: ramp(sun, -5, -13),
        spill: ramp(sun, -3, 14),
        moon: (((now.getTime() - MOON.from) / DAY_MS / MOON.days) % 1 + 1) % 1,
    };
}
