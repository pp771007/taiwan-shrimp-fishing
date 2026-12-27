/** 貼紙感的小圖：粗墨線、平塗、一塊亮面。白邊由 Icon.vue 統一加 */
import type { BaitId, DrinkId, HookId, RigId, RodId } from '../engine/balance.ts';

const INK = '#3b2219';
/** 有墨線的一塊 */
const p = (d: string, fill: string, w = 2.6) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** 只有線 */
const l = (d: string, color = INK, w = 2.6) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** 沒有墨線的色塊：亮面、花紋 */
const s = (d: string, fill: string, o = 1) => `<path d="${d}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
const c = (x: number, y: number, r: number, fill: string, w = 2.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="${w}"/>`;
const dot = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

/** 小蝦：彎著的身體、尾扇、鬚 */
const shrimp = (body: string, tail: string) =>
    l('M33 16c5-3 8-8 9-11M34 18c5 0 8-2 10-5', INK, 1.8) +
    p('M12 35l-7 1 3 5 1 4 6-4z', tail, 2.2) +
    p('M36 17c-2-6-10-8-17-4C9 18 7 28 11 36c2 3 6 2 6-1-1-5 1-9 6-11 6-1 13-2 13-7z', body) +
    l('M15 17c3 1 5 4 5 7M10 24c4 0 7 1 9 4M10 31c3-1 6-1 8 1', INK, 1.8) + dot(31, 16, 1.9, INK);

const bottle = (glass: string, label: string, cap: string, mark: string) =>
    p('M20 5h8v6c0 3 5 5 5 11v17c0 3-2 5-5 5h-8c-3 0-5-2-5-5V22c0-6 5-8 5-11z', glass) + p('M19 4h10v4H19z', cap, 2.2) +
    s('M16.3 23h15.4v13H16.3z', label) + mark + s('M18 21c.5-3 3-5 4-8l1 .5c-1 4-3 5-3 9v14h-2z', '#fff', 0.5);

export const DRINK_ICONS: Record<DrinkId, string> = {
    tea: p('M12 13l4-5h20v30l-4 6H12z', '#c1502c') + p('M12 13h20v31H12z', '#e2703a') + p('M12 13l4-5h20l-4 5z', '#f6a86a', 2.2) + l('M26 9l3-6 6 1', '#fff', 3) + l('M26 9l3-6 6 1', INK, 1.4) +
        s('M15 20h14v13H15z', '#fff3cf') + s('M17 25c2-3 8-3 10 0-1 4-3 5-5 5s-4-1-5-5z', '#b5432a') + s('M14 15h2v26h-2z', '#fff', 0.45),
    sarsaparilla: bottle('#6b3a20', '#f4e4bd', '#d9b23c', s('M24 25l1.6 3.2 3.4.4-2.5 2.3.7 3.4-3.2-1.7-3.2 1.7.7-3.4-2.5-2.3 3.4-.4z', '#c02c22')),
    sport: bottle('#a9dff5', '#2f7fd0', '#fff', s('M25.5 24l-6 6.5h4l-1.5 5 6-6.500h-4z', '#fff')),
    energy: p('M17 16c0-3 14-3 14 0l2 6v18c0 3-2 4-4 4H19c-2 0-4-1-4-4V22z', '#a8611b') + p('M18 6h12v9H18z', '#ffd23f') + s('M16.300 25h15.400v11H16.300z', '#c22a22') + s('M24 26.500l1.200 2.500 2.800.3-2 2 .5 2.700-2.500-1.300-2.500 1.300.5-2.700-2-2 2.800-.3z', '#ffd23f') + s('M18 20h2.500v21H18z', '#fff', 0.4),
    ramune: p('M20 5h8v7c0 2-2 3-1 5 1 3 6 5 6 10v13c0 3-2 5-5 5h-8c-3 0-5-2-5-5V27c0-5 5-7 6-10 1-2-1-3-1-5z', '#7fe3e6') + p('M19 3h10v5H19z', '#3aa7ff', 2.200) + c(24, 16.500, 2.600, '#eafcff', 1.800) +
        s('M16.300 28h15.400v10H16.300z', '#fff', 0.9) + dot(20.500, 33, 1.900, '#ff6f91') + dot(25, 31, 1.500, '#ffd23f') + dot(28.500, 34.500, 1.700, '#5fd07a') + s('M18.500 27c.5-2 2-3 3-5l1 .6c-1 2.400-2 3.400-2 6v12h-2z', '#fff', 0.7),
};

export const BAIT_ICONS: Record<BaitId, string> = {
    dry: [[15, 17, -20], [31, 15, 25], [23, 27, 0], [13, 35, 30], [34, 32, -25]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${p('M-7 2c0-6 9-8 13-4-2 0-4 1-4 3s-2 4-5 4c-2 0-4-1-4-3z', '#f3a764', 2)}${l('M4-2l4-2', INK, 1.4)}</g>`).join(''),
    liver: p('M8 26c-2-9 6-17 15-15 5 1 6-2 11 0 7 3 8 12 5 18-3 7-11 6-15 9-6 4-14-3-16-12z', '#8d2a2a') + s('M13 24c0-5 4-9 9-9 1 0 1 2 0 2-4 1-6 4-7 8-1 1-2 0-2-1z', '#e07a72', 0.85) + l('M24 20c3 1 5 4 5 8', '#5c1518', 2.200),
    pork: p('M7 15l24-7 3 7-24 7z', '#ffb3a8') + p('M10 26l26-6 2 7-26 6z', '#ff9c94') + p('M9 37l25-6 2 7-25 5z', '#ffb3a8') + l('M12 17l18-5M14 29l19-4.500M13 40l18-4', '#fff1ec', 2.600),
    greenTail: `<g transform="translate(-1 2)">${shrimp('#d8f0e4', '#5fc9a0')}</g>`,
    gut: l('M9 15c8-8 14 5 21-2s10 2 6 7-14 1-19 5-10 9-4 12 10-5 16-3 8 6 5 8', INK, 9) + l('M9 15c8-8 14 5 21-2s10 2 6 7-14 1-19 5-10 9-4 12 10-5 16-3 8 6 5 8', '#e7b9a4', 5) + l('M10 13.500c7-6 13 5 20-1', '#fff3ec', 1.600),
    shrimpMeat: p('M12 34c-6-9 0-22 13-24 9-1 15 5 13 11-2 5-8 3-10 7-2 5 1 9-4 11-5 1-9-1-12-5z', '#ffe7d6') + l('M17 18c4 1 6 4 6 7M13 26c4-1 7 0 9 3M25 12c2 2 2 5 1 8', '#ff8a5c', 3.400) + l('M34 14c1 1 1 3 0 4', '#fff', 2.200),
};

const rod = (grip: string, body: string, tip: string, extra = '') =>
    l('M9 41L40 8', INK, 7.500) + l('M9 41L18 31.500', grip, 4) + l('M18 31.500L33 15.500', body, 3.600) + l('M33 15.500L40 8', tip, 2.800) + l('M40 8c2 8 1 16 0 22', INK, 1.300) + c(40, 33, 3.200, '#ff4a2e', 1.800) + extra;
export const ROD_ICONS: Record<RodId, string> = {
    public: rod('#7a4a2a', '#4c9a63', '#efe6c8', l('M21 25l5 5', '#fff', 3.200) + l('M21 25l5 5', INK, 1.200)),
    soft: rod('#d98a4a', '#4aa8e0', '#fff'),
    hard: rod('#2b2b33', '#e0372c', '#ffd23f'),
    carbon: rod('#1c1c22', '#55555f', '#ffd23f', l('M22 27.500l2 2M27 22l2 2', '#ffd23f', 2.200)),
};
const hook = (color: string, extra = '') => l('M27 8v20c0 13-17 13-17 1 0-2 1-4 2-5', INK, 7.500) + l('M27 8v20c0 13-17 13-17 1 0-2 1-4 2-5', color, 3.400) + c(27, 8, 3.600, color, 2.200) + p('M12 24l6 1-6.500 5z', color, 1.800) + extra;
export const HOOK_ICONS: Record<HookId, string> = {
    public: hook('#a9a196'),
    sharp: hook('#dfeaf2', l('M35 13l5-5M36 20h6', '#8fb7cc', 2.200)),
    master: hook('#ffd23f', s('M37 9l1.800 4 4.200 1.800-4.200 1.800L37 21l-1.800-4.400L31 14.800l4.200-1.800z', '#fff')),
};
const rig = (span: number, bar: string) =>
    l('M24 4v9', INK, 2) + p('M20 12h8l-1.500 7h-5z', '#8b949c', 2.200) + l(`M${24 - span} 21Q24 14 ${24 + span} 21`, INK, 5.500) + l(`M${24 - span} 21Q24 14 ${24 + span} 21`, bar, 2.400) +
    [-1, 1].map((k) => l(`M${24 + k * span} 21v12c0 6-${k > 0 ? 7 : 7} 6-7 0`, INK, 2.400) + dot(24 + k * span, 21, 2.200, '#ff4a2e')).join('');
export const RIG_ICONS: Record<RigId, string> = {
    pair: l('M24 4v9', INK, 2) + p('M20 12h8l-1.500 7h-5z', '#8b949c', 2.200) + l('M23 19l-6 11c-1 7-8 6-7-1M25 19l5 18c1 7-6 8-7 2', INK, 2.600),
    balance15: rig(10, '#ffd23f'),
    balance22: rig(14, '#5fd0e0'),
    balance30: rig(18, '#ff7a5c'),
};

export const ICONS: Record<string, string> = {
    coin: c(24, 24, 18, '#ffc72e') + `<circle cx="24" cy="24" r="12.500" fill="#ffdf6b" stroke="#c98a0c" stroke-width="2"/>` + l('M19 18h10M17 24h14M21.500 24c0 5-2 6-4 7M26.500 24v5c0 2 4 2 4.500-.5', '#a5650a', 2.400) + s('M12 17c2-4 5-6 9-7l.5 2c-3 1-6 3-7.500 6z', '#fff', 0.9),
    gear: p('M21 4h6l1 5 4 1.700 4.300-3 4.200 4.200-3 4.300L39.200 20l5 1v6l-5 1-1.700 4 3 4.300-4.200 4.200-4.300-3-4 1.700-1 5h-6l-1-5-4-1.700-4.300 3-4.200-4.200 3-4.300L8.800 28l-5-1v-6l5-1 1.700-4-3-4.300 4.200-4.200 4.300 3L20 9z', '#cfd8dc') + c(24, 24, 7, '#fff8e7'),
    net: l('M31 17L42 5', INK, 7) + l('M31 17L42 5', '#c98b4e', 3.400) + p('M7 19c0 14 6 25 13 25s13-11 13-25z', '#e6f7ee') + l('M12 21c1 9 3 16 6 21M20 21v22M28 21c-1 9-3 16-6 21M8.500 27h23M11 35h18', '#7fb9a4', 1.800) + p('M5 19c0-5 7-8 15-8s15 3 15 8-7 7-15 7-15-2-15-7z', '#2f7fd0', 2.600) + s('M10 19c0-3 5-4.500 10-4.500S30 16 30 19s-5 4-10 4-10-1-10-4z', '#d9f0e6'),
    rod: ROD_ICONS.soft,
    bait: p('M6 19h36l-3 20c0 2-2 4-4 4H13c-2 0-4-2-4-4z', '#fff8e7') + p('M4 13h40v7H4z', '#ff6a4d') + l('M14 27h20M15 34h18', '#e0c9a4', 2.200) + p('M17 9c2-4 12-4 14 0v4H17z', '#ffd23f', 2.200),
    hook: HOOK_ICONS.sharp,
    dex: p('M7 8h30c3 0 5 2 5 5v29H12c-3 0-5-2-5-5z', '#e0372c') + p('M12 36h30v6H12c-4 0-4-6 0-6z', '#fff8e7', 2.200) + `<g transform="translate(13 9) scale(.5)">${shrimp('#ffd9a8', '#ffb15c')}</g>`,
    // 香腸攤打的三顆骰子
    dice: p('M16 4h17v17H16z', '#fff8e7') + p('M5 24h18v18H5z', '#fff8e7') + p('M25 24h18v18H25z', '#fff8e7') + dot(24.500, 12.500, 4, '#e0372c') + [[10, 29], [18, 37], [18, 29], [10, 37], [30, 29], [38, 29], [34, 33], [30, 37], [38, 37]].map(([x, y]) => dot(x!, y!, 2.200, INK)).join(''),
    crown: p('M6 14l9 8 9-15 9 15 9-8-4 25H10z', '#ffc72e') + p('M10 34h28v6H10z', '#e0372c') + dot(24, 27, 3, '#e0372c') + dot(15, 28, 2, '#2f7fd0') + dot(33, 28, 2, '#2f7fd0') + s('M12 21l4 4-1 6-2-.5z', '#fff', 0.6),
    fire: p('M24 4c2 8 12 12 12 24 0 9-6 15-12 15S12 37 12 29c0-5 3-7 4-12 2 2 3 4 3 6 3-4 5-10 5-19z', '#ff6a2e') + s('M24 22c1 5 6 7 6 13 0 4-3 6-6 6s-6-2-6-6c0-5 5-7 6-13z', '#ffd23f'),
    grill: `<g transform="translate(4 -3) scale(.84)">${shrimp('#ff8a4a', '#e0522a')}</g>` + l('M5 36h38', INK, 5.500) + l('M5 36h38', '#b9c2c6', 2.400) + p('M13 40c1 3 3 4 5 4s4-1 5-4M25 40c1 3 3 4 5 4s4-1 5-4', '#ff6a2e', 2),
    clock: c(24, 25, 18, '#fff8e7') + l('M24 14v11l8 5', '#e0372c', 3.400) + dot(24, 25, 2.400, INK) + l('M24 9.500v2M24 38.500v2M8.500 25h2M37.500 25h2', INK, 2.200),
    door: p('M9 5h22v38H9z', '#1f8a63') + p('M13 9h14v14H13z', '#bfe9dc', 2) + dot(26.500, 28, 2, '#ffd23f') + l('M34 25h9M39 20l5 5-5 5', '#e0372c', 4),
    back: l('M31 8L14 24l17 16', INK, 8),
    drink: DRINK_ICONS.tea,
    lock: l('M16 22v-7c0-11 16-11 16 0v7', INK, 7.500) + l('M16 22v-7c0-11 16-11 16 0v7', '#cfd8dc', 3) + p('M9 21h30v22H9z', '#ffc72e') + dot(24, 30, 3.200, INK) + l('M24 31v6', INK, 3),
    star: p('M24 4l6 13 14 1.500-10.500 9.500 3 14L24 35l-12.500 7 3-14L4 18.500 18 17z', '#ffc72e') + s('M22 11l-3 8-8 1.500 0-1.500 6-1.500z', '#fff', 0.7),
    starOff: p('M24 4l6 13 14 1.500-10.500 9.500 3 14L24 35l-12.500 7 3-14L4 18.500 18 17z', '#d9cbb0'),
    check: l('M9 26l10 10 21-24', INK, 11) + l('M9 26l10 10 21-24', '#5fc94a', 6),
    music: l('M17 36V11l21-5v24', INK, 4.500) + p('M17 11l21-5v7l-21 5z', '#2f7fd0', 2.400) + p('M17 36c0 4-3 7-7 7s-5-2-5-5 3-6 7-6c3 0 5 1 5 4z', '#2f7fd0') + p('M38 30c0 4-3 7-7 7s-5-2-5-5 3-6 7-6c3 0 5 1 5 4z', '#2f7fd0'),
    sound: p('M5 18h9l12-10v32L14 30H5z', '#1f8a63') + l('M32 17c4 4 4 10 0 14M37 11c8 7 8 19 0 26', '#1f8a63', 3.600),
    phone: p('M15 5h18c2 0 3 1 3 3v32c0 2-1 3-3 3H15c-2 0-3-1-3-3V8c0-2 1-3 3-3z', '#3b3f4a') + s('M15 10h18v24H15z', '#9fe3d2') + l('M6 16v16M42 16v16', '#ff6a4d', 3.200),
    leaf: p('M41 6C20 5 7 14 8 29c0 8 7 12 14 11C36 38 42 25 41 6z', '#6cc551') + l('M8 43c3-12 11-20 22-25', INK, 2.400),
    scale: p('M6 29h36v10c0 3-2 4-4 4H10c-2 0-4-1-4-4z', '#e8eef0') + p('M4 20c4 7 36 7 40 0z', '#ff9d92') + l('M24 25v5', INK, 3) + s('M16 33h16v6H16z', '#12331f') + l('M20 36h8', '#6dff8d', 2.200),
    brush: l('M31 17L42 5', INK, 8) + l('M31 17L42 5', '#ffb03a', 4) + p('M12 21l16 11 5-9-13-10z', '#2f7fd0') + p('M12 21l16 11-4 12L5 31z', '#fff8e7', 2.400) + l('M12 26l-3 6M17 29l-3 7M22 33l-3 7', '#c8b694', 2),
    medal: p('M13 3h9l4 15-7 5zM35 3h-9l-4 15 7 5z', '#e0372c', 2.4) + c(24, 31, 13, '#ffc72e') + `<circle cx="24" cy="31" r="8.500" fill="#ffdf6b" stroke="#c98a0c" stroke-width="2"/>` + s('M24 24.500l2 4.300 4.700.6-3.500 3.200 1 4.600-4.200-2.300-4.200 2.300 1-4.600-3.500-3.200 4.700-.6z', '#e0372c'),
    trophy: l('M12 11H5c0 9 4 13 9 13M36 11h7c0 9-4 13-9 13', INK, 6.500) + l('M12 11H5c0 9 4 13 9 13M36 11h7c0 9-4 13-9 13', '#ffc72e', 2.600) + p('M12 5h24v14c0 9-5 14-12 14S12 28 12 19z', '#ffc72e') + p('M20 32h8v6h-8z', '#ffb03a', 2.200) + p('M13 38h22v6H13z', '#a3482a', 2.400) + s('M16 9h4v12c0 3 1 5 2 7-4-2-6-6-6-10z', '#fff', 0.6),
    remote: `<g transform="rotate(24 24 24)">${p('M16 3h16c2 0 3 1 3 3v36c0 2-1 3-3 3H16c-2 0-3-1-3-3V6c0-2 1-3 3-3z', '#34343c')}${dot(19, 11, 2.600, '#ff4a2e')}${[18, 25, 32, 39].map((y, i) => dot(19, y, 2.300, i % 2 ? '#ffd23f' : '#e9e9ee') + dot(29, y, 2.300, '#e9e9ee')).join('')}</g>`,
    install: p('M15 5h18c2 0 3 1 3 3v32c0 2-1 3-3 3H15c-2 0-3-1-3-3V8c0-2 1-3 3-3z', '#3b3f4a') + s('M15 10h18v24H15z', '#9fe3d2') + l('M24 12v17M17 23l7 7 7-7', INK, 8) + l('M24 12v17M17 23l7 7 7-7', '#ffd23f', 4),
    /** 這兩個照手機系統選單上的長相畫，玩家要拿去對 */
    renew: l('M39 21A16 16 0 0 0 11 15M9 27a16 16 0 0 0 28 6M11 5v11h11M37 43V32H26', INK, 9) + l('M39 21A16 16 0 0 0 11 15M9 27a16 16 0 0 0 28 6M11 5v11h11M37 43V32H26', '#5fc94a', 4.600),
    share: l('M17 18h-6v25h26V18h-6', INK, 3.600) + l('M24 30V6M16 13l8-8 8 8', '#2f7fd0', 3.600),
    toHome: p('M12 6h24c4 0 6 2 6 6v24c0 4-2 6-6 6H12c-4 0-6-2-6-6V12c0-4 2-6 6-6z', '#fff', 3.400) + l('M24 15v18M15 24h18', INK, 3.600),
    more: dot(10, 24, 4.500, INK) + dot(24, 24, 4.500, INK) + dot(38, 24, 4.500, INK),
    hand: p('M20 25V9c0-5 7-5 7 0v11l11 3c4 1 5 4 4 8l-2 8c-1 4-4 6-8 6h-7c-4 0-6-1-8-4l-9-12c-3-4 2-8 6-5z', '#ffd9b3') + l('M27 20v6M33 22v5', INK, 2) + s('M22 9c0-2 2-2 2 0v8h-2z', '#fff', 0.8),
};
