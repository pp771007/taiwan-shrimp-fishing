import { reactive, watch } from 'vue';

const KEY = 'taiwan-shrimp-fishing/settings';

export interface Settings {
    /** 0 – 1 */
    music: number;
    sound: number;
    vibrate: boolean;
    /** 省電：解析度降一級、關影子、更新很快的螢幕也只畫六十格左右 */
    saver: boolean;
}
const DEFAULTS: Settings = { music: 0.6, sound: 0.9, vibrate: true, saver: false };

function read(): Settings {
    try {
        const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
        const level = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
        return {
            music: level(s.music, DEFAULTS.music),
            sound: level(s.sound, DEFAULTS.sound),
            vibrate: s.vibrate ?? DEFAULTS.vibrate,
            saver: s.saver ?? DEFAULTS.saver,
        };
    } catch {
        return { ...DEFAULTS };
    }
}

export const settings = reactive<Settings>(read());

watch(settings, (s) => {
    try {
        localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
        // 存不了就這次有效
    }
});

export const canVibrate = 'vibrate' in navigator;

export function buzz(pattern: number | number[]): void {
    if (settings.vibrate && canVibrate) navigator.vibrate(pattern);
}
