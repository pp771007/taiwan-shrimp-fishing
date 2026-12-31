/** 第二批輪廓不一樣的衣服：西裝、旗袍、奧黛、唐裝、布偶裝。每一件都照真人實拍的照片做，出處在 docs/research.md */
import * as THREE from 'three';
import { PALE_SHIRTS, type Look } from '../engine/look.ts';
import { BODY, belt } from './clothes.ts';
import { glow, mix, near, TAU, weave, wrap, type Worn } from './costumes.ts';
import { ball, lerp, smooth01, type Batch } from './kit.ts';
import { blossom } from './legs.ts';

const pale = (look: Look) => PALE_SHIRTS.includes(look.topColor);
const stud = (b: Batch, a: number, y: number, r: number, color: string, out = 0.01, kind: 'plastic' | 'metal' = 'plastic') => b.add(ball(r, 10).scale(1, 1, 0.6).applyMatrix4(BODY.on(a, y, out)), color, {}, kind);
/** 立領：前面留一個小缺口 */
const mandarin = (b: Batch, color: string, edge: string) => {
    b.add(() => BODY.belt(0.362, 0.396, 0.0115, 48), color);
    b.add(() => BODY.cord(Array.from({ length: 13 }, (_, i) => [0.09 + (i / 12) * (TAU - 0.18), 0.3945] as const), 0.0042, { out: 0.012 }), edge);
    b.add(() => BODY.cord([[0, 0.36], [0, 0.378], [0, 0.396]], 0.003, { out: 0.0125, seg: 8 }), edge);
};
/** 盤扣：左右各一個圈，中間一顆結 */
const frog = (b: Batch, a: number, y: number, color: string, out = 0.009) => {
    for (const s of [-1, 1]) b.add(() => BODY.cord([[a, y], [a + s * 0.09, y + 0.005], [a + s * 0.2, y], [a + s * 0.09, y - 0.005], [a + s * 0.02, y]], 0.0032, { out, seg: 20 }), color);
    stud(b, a, y, 0.0068, color, out + 0.003);
};

/** 西裝：敞開的 V 領露出襯衫和領帶，兩片領子，胸前一條手帕 */
export function suit(b: Batch, look: Look, c: string): Worn {
    const [shirt, tie] = [look.topColor === 0 ? '#a9dcea' : '#fdfbf3', look.topColor === 2 ? '#1c3a70' : '#b3202a'];
    const open = (y: number) => 0.02 + 0.6 * smooth01((y - 0.135) / 0.25);
    b.add(wrap(0.387, 0.012, (a, y) => (Math.abs(near(a, 0)) < open(y) && y > 0.135 ? 0.003 : 0.0085), (a, y) => (Math.abs(near(a, 0)) < open(y) && y > 0.135 ? shirt : c), 120, 34), c, {}, 'matte', glow);
    // 領帶
    b.add(() => BODY.sewn((u, v) => { const y = lerp(0.15, 0.352, v); return [BODY.side((u - 0.5) * lerp(0.034, 0.022, v), y), y]; }, 0.005, { cols: 4, rows: 12, lift: 0.004 }), tie);
    for (const y of [0.2, 0.245, 0.29]) b.add(() => BODY.cord([[-0.1, y - 0.009], [0, y], [0.1, y + 0.009]], 0.0023, { out: 0.0095, seg: 6 }), mix(tie, '#ffffff', 0.55));
    b.add(ball(0.0155, 12).scale(1.05, 0.95, 0.7).applyMatrix4(BODY.on(0, 0.354, 0.008)), mix(tie, '#000000', 0.2));
    const lapel = mix(c, '#000000', 0.13);
    for (const s of [-1, 1]) {
        // 平駁領：中間往外、上面一個缺口
        b.add(() => BODY.sewn((u, v) => {
            const y = lerp(0.14, 0.33, v);
            return [s * (open(y) + lerp(0.015, 0.36, smooth01(v * 1.05)) * u), y];
        }, 0.0045, { cols: 7, rows: 16, lift: 0.009 }), lapel);
        b.add(() => BODY.sewn((u, v) => [s * lerp(0.5, Math.PI + 0.05, u), lerp(0.343 + 0.02 * smooth01(u * 3), 0.389, v)], 0.0045, { cols: 18, rows: 5, lift: 0.0095 }), lapel);
        b.add(() => BODY.sewn((u, v) => [s * lerp(0.62, 1.12, u), lerp(0.078, 0.094, v)], 0.0035, { cols: 6, rows: 3, lift: 0.0085 }), lapel);
        b.add(() => BODY.sewn((u, v) => [s * lerp(0.36, 0.6, u), lerp(0.342, 0.383, v)], 0.004, { cols: 5, rows: 4, lift: 0.004 }), shirt);
    }
    for (const y of [0.118, 0.066]) stud(b, 0.035, y, 0.0085, mix(c, '#000000', 0.55), 0.011);
    b.add(() => BODY.sewn((u, v) => [lerp(0.62, 0.92, u), lerp(0.252, 0.268 + 0.012 * Math.abs(Math.sin(u * 7)), v)], 0.004, { cols: 9, rows: 3, lift: 0.009 }), '#ffffff');
    b.add(() => BODY.cord([[0.02, 0.13], [0.03, 0.07], [0.1, 0.014]], 0.0022, { out: 0.0095, seg: 14 }), mix(c, '#000000', 0.4));
    return { top: shirt, sleeve: 'long', sleeveColor: c, cut: { to: 0.93, r: (t) => (t > 0.885 ? 0.0405 : lerp(0.049, 0.045, t)), dye: (t) => (t > 0.885 ? shirt : c), lining: shirt, joint: 0.0585 } };
}

/** 旗袍：立領、斜襟盤扣、短袖，合身到小腿、兩邊開衩 */
export function qipao(b: Batch, look: Look, c: string): Worn {
    const light = pale(look);
    const edge = light ? '#c8362f' : '#ffd76a';
    const petals = light ? ['#e0486a', '#ff8fb0'] : ['#ffe1ea', '#ff9dbb'];
    // 花只繡在一邊，往下越開越多
    const print = (a: number, y: number) => blossom(near(a, 0) * 1.72 + 7, (0.4 - y) * 9, c, petals, light ? '#2f7a4f' : '#57b06f', '#ffcf4a', (x, v) => {
        const [side, high] = [(x - 7) / 1.72, 0.4 - v / 9];
        return high < 0.325 && Math.abs(side - 0.55 + (0.3 - high) * 1.6) < 0.42 + (0.3 - high) * 0.5;
    });
    b.add(wrap(0.387, 0.02, () => 0.005, print, 200, 54), c, {}, 'plastic', glow);
    mandarin(b, c, edge);
    b.add(() => BODY.cord([[0, 0.36], [-0.18, 0.345], [-0.55, 0.325], [-1.0, 0.296], [-1.45, 0.25], [-1.55, 0.18], [-1.56, 0.06]], 0.0042, { out: 0.006, seg: 60 }), edge);
    for (const [a, y] of [[-0.02, 0.366], [-0.55, 0.325], [-1.2, 0.279], [-1.55, 0.17]] as const) frog(b, a, y, edge, 0.0095);
    const line = [[0.158, 0.13], [0.156, 0.09], [0.1665, 0.01], [0.17, -0.06]] as const;
    return {
        top: c, sleeve: 'short', pants: null,
        cut: { to: 0.3, r: (t) => 0.049 + 0.004 * t, dye: (t) => (t > 0.278 ? edge : c), lining: c, kind: 'plastic', joint: 0.0535, fine: [28, 48] },
        skirts: [
            { line, fine: [168, 30], dye: (a, v) => print(a, lerp(0.13, -0.06, v)) },
            { line: [[0.1695, -0.05], [0.168, -0.16], [0.16, -0.28], [0.156, -0.39]], split: 1.44, narrow: true, fine: [230, 72], dye: (a, v) => (v > 0.975 || Math.abs(near(a, 0)) > 1.4 && Math.abs(near(a, Math.PI)) > 1.4 ? edge : print(a, lerp(-0.05, -0.39, v))) },
        ],
    };
}

/** 奧黛：長袖合身的長衫，兩邊從腰就開衩，前後兩片飄到小腿，裡面穿長褲 */
export function aodai(b: Batch, look: Look, c: string): Worn {
    const light = pale(look);
    const petals = light ? ['#e0486a', '#ffb0c4'] : ['#fffaf0', '#ffe08a'];
    // 裙襬一大叢，往上越來越稀
    const spray = (a: number, y: number) => blossom(near(a, 0) * 1.9 + 3, y * 9 + 20, c, petals, light ? '#2f7a4f' : '#8fd6a0', '#ffb92e', (x, v) => Math.abs((x - 3) / 1.9 - 0.35) < (0.02 - (v - 20) / 9) * 2.6 + 0.1);
    b.add(wrap(0.387, 0.02, () => 0.0045, () => c, 60, 20), c, {}, 'plastic', glow);
    mandarin(b, c, mix(c, '#ffffff', 0.35));
    b.add(() => BODY.cord([[-0.1, 0.36], [-0.7, 0.322], [-1.3, 0.262], [-1.52, 0.16], [-1.53, 0.05]], 0.0026, { out: 0.005, seg: 50 }), mix(c, '#000000', 0.22));
    // 胸前也繡一枝
    for (const [x, y, k] of [[0.052, 0.262, 1], [0.076, 0.226, 0.8], [0.036, 0.228, 0.7]] as const) {
        for (let i = 0; i < 5; i++) stud(b, BODY.side(x + Math.cos(i * 1.257) * 0.0115 * k, y), y + Math.sin(i * 1.257) * 0.0115 * k, 0.0095 * k, petals[i % 2]!, 0.005);
        stud(b, BODY.side(x, y), y, 0.0055 * k, '#ffb92e', 0.009);
    }
    return {
        top: c, sleeve: 'long',
        cut: { to: 0.92, r: (t) => lerp(0.0455, 0.0415, t) + 0.01 * smooth01((t - 0.72) * 4), lining: mix(c, '#000000', 0.25), kind: 'plastic', joint: 0.0535 },
        skirts: [{ fine: [230, 84], line: [[0.1655, 0.055], [0.17, 0.01], [0.182, -0.1], [0.194, -0.25], [0.202, -0.4]], split: 1.18, dye: (a, v) => spray(a, lerp(0.055, -0.4, v)) }],
    };
}

/** 唐裝：立領、一排盤扣，布面織著團花，袖口反摺白的 */
export function tang(b: Batch, look: Look, c: string): Worn {
    const light = pale(look);
    const [gold, knot] = [light ? '#c8923a' : '#ffcf5a', light ? '#b3202a' : '#ffd76a'];
    const dark = mix(c, '#000000', 0.16);
    /** 團花：一圈框、裡面一朵 */
    const medal = (x: number, y: number) => {
        const row = Math.floor(y);
        const [px, py] = [((x + (row % 2) / 2) % 1 + 1) % 1 - 0.5, (y % 1 + 1) % 1 - 0.5];
        const [d, a] = [Math.hypot(px, py), Math.atan2(py, px)];
        return mix(d < 0.31 ? dark : c, gold, Math.max(0, Math.min(1, 1.5 - Math.abs(d - 0.34) / 0.032, 1), Math.min(1, (0.2 + 0.08 * Math.cos(a * 6) - d) / 0.05)));
    };
    b.add(wrap(0.387, 0.0, () => 0.0075, (a, y) => (Math.abs(near(a, 0)) < 0.1 || y < 0.014 || y > 0.35 ? c : medal((a / TAU) * 9, y * 9.4)), 252, 90), c, {}, 'plastic', glow);
    mandarin(b, c, gold);
    b.add(() => BODY.cord([[0.01, 0.36], [0.01, 0.2], [0.01, 0.006]], 0.0028, { out: 0.009 }), mix(c, '#000000', 0.35));
    for (const y of [0.345, 0.265, 0.185, 0.105, 0.035]) frog(b, 0.01, y, knot, 0.0095);
    for (const s of [-1, 1]) b.add(() => BODY.sewn((u, v) => [s * lerp(0.55, 1.15, u), lerp(0.05, 0.115, v)], 0.003, { cols: 6, rows: 5, lift: 0.0075 }), mix(c, '#000000', 0.12));
    return {
        top: c, sleeve: 'long',
        cut: { to: 0.93, r: (t) => (t > 0.82 ? 0.0515 : lerp(0.05, 0.0475, t)), dye: (t, a) => (t > 0.82 ? '#fffaf0' : t < 0.05 ? c : medal((a / TAU) * 3, t * 4.2)), fine: [60, 72], lining: '#fffaf0', kind: 'plastic', joint: 0.0575 },
    };
}

/** 布偶裝連在一起的帽兜：露出臉，頭髮只剩前面一點 */
export const prawnHood = (b: Batch) => {
    const open = 0.98;
    b.add(weave((u, v) => {
        const [a, t] = [u * TAU, lerp(open, Math.PI, v)];
        const r = 0.198 - 0.012 * Math.exp(-(((t - open) / 0.12) ** 2));
        return new THREE.Vector3(Math.sin(a) * Math.sin(t) * r * 0.98, Math.cos(a) * Math.sin(t) * r + 0.004, Math.cos(t) * r);
    }, (_u, v) => (v < 0.05 ? '#ec6420' : v * 5 % 1 > 0.86 && v < 0.9 ? '#ec6420' : '#ff8a3c'), 56, 40, true, true), '#fff');
    b.add(new THREE.TorusGeometry(0.153, 0.0215, 10, 52).scale(1, 1, 0.8).translate(0, 0.004, 0.1), '#ffe3bd');
};
/** 蝦蝦布偶裝：一節一節的殼、淺色的肚子，背後拖一條尾巴，手是兩隻大螯 */
export function prawnsuit(b: Batch): Worn {
    const [shell, dark, belly] = ['#ff8a3c', '#ec6420', '#ffe3bd'];
    const rings = 6;
    const seg = (y: number) => ((((0.36 - y) / 0.36) * rings) % 1 + 1) % 1;
    b.add(wrap(0.37, -0.03, (a, y) => 0.006 + 0.026 * Math.sin(Math.PI * seg(y)) ** 0.5 * (Math.abs(near(a, 0)) < 0.75 ? 0.75 : 1), (a, y) => {
        const front = Math.abs(near(a, 0)) < 0.72 * Math.sqrt(Math.max(0, 1 - ((y - 0.165) / 0.2) ** 2));
        return front ? (seg(y) > 0.9 ? '#f2bf86' : belly) : seg(y) > 0.86 ? dark : shell;
    }, 112, 84), shell, {}, 'matte', glow);
    b.add(() => BODY.cord(Array.from({ length: 13 }, (_, i) => [(i / 12) * TAU, 0.374] as const), 0.026, { loop: true, out: 0.008 }), shell);
    // 肚子上的小腳
    for (const s of [-1, 1]) for (const y of [0.09, 0.15, 0.21]) b.add(() => BODY.cord([[s * 0.62, y], [s * 0.42, y - 0.018], [s * 0.34, y - 0.045]], 0.0085, { out: 0.03 }), dark);
    // 尾巴：往後往下彎，尾端三片扇子
    for (let i = 0; i < 6; i++) b.add(ball(0.082 - i * 0.0085, 16).scale(1, 0.9, 0.8), i % 2 ? dark : shell, { y: 0.02 - i * 0.043, z: -0.155 - Math.sin(i * 0.5) * 0.075 });
    for (const [s, r] of [[-1, 0.75], [1, -0.75], [0, 0]] as const) b.add(ball(0.045, 14).scale(0.7, 1.35, 0.32), dark, { x: s * 0.042, y: -0.245 + Math.abs(s) * 0.012, z: -0.235, rz: -r, rx: -0.5 });
    belt(b, 0.352, 0.012, dark, 'matte', 0.012);
    return {
        top: shell, sleeve: 'long',
        cut: { to: 0.93, r: (t) => 0.047 + 0.012 * Math.sin(Math.PI * ((t * 5.4) % 1)) ** 0.5, dye: (t) => ((t * 5.4) % 1 > 0.86 ? dark : shell), lining: dark, joint: 0.062, fine: [28, 60] },
        pants: { to: 0.94, r: (t) => 0.066 + 0.011 * Math.sin(Math.PI * ((t * 4) % 1)) ** 0.5, dye: (t) => ((t * 4) % 1 > 0.86 ? dark : shell), lining: dark, fine: [28, 60] },
        shoes: { id: 'clogs', color: '#ec6420' }, gloves: { id: 'pincer', color: '#3f8cff' },
    };
}
