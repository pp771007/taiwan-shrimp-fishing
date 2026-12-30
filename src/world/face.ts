/**
 * 五官：眼睛、眉毛、嘴巴、臉上的小地方都是畫在一張透明的圖上，再順著臉貼上去；鼻子和耳朵才是立體的。
 * 畫的時候單位是公釐，原點在頭的中心，x 往右、y 往上。
 */
import * as THREE from 'three';
import { EYE_COLORS, PLAIN, type BrowId, type EyeId, type Look } from '../engine/look.ts';
import { Batch, ball, penOf } from './kit.ts';
import { Skull } from './skull.ts';

export type Features = Pick<
    Look,
    'shape' | 'eyes' | 'brow' | 'mouth' | 'nose' | 'mark' | 'eyeColor' | 'faceW' | 'faceH' | 'eyeSize' | 'eyeGap' | 'eyeY' | 'eyeTilt' | 'browY' | 'noseSize' | 'mouthSize' | 'mouthY'
>;
export const FEATURES: readonly (keyof Features)[] = ['shape', 'eyes', 'brow', 'mouth', 'nose', 'mark', 'eyeColor', 'faceW', 'faceH', 'eyeSize', 'eyeGap', 'eyeY', 'eyeTilt', 'browY', 'noseSize', 'mouthSize', 'mouthY'];
export const featuresOf = (some: Partial<Features> = {}): Features => ({ ...PLAIN, ...some });

/** 拉桿 0–1 → 倍率或位移，0.5 是不變 */
const times = (v: number, most: number) => 1 + (v - 0.5) * 2 * most;
const move = (v: number, most: number) => (v - 0.5) * 2 * most;
export const eyeAt = (f: Features) => ({ x: 59 * times(f.eyeGap, 0.24), y: 1 + move(f.eyeY, 14), k: 1.16 * times(f.eyeSize, 0.3), tilt: move(f.eyeTilt, 0.3) });

/** 貼圖涵蓋的範圍：左右各 136，上到 107、下到 -165 */
const SPAN = 272;
const TOP = 107;
type G = CanvasRenderingContext2D;
type Dot = readonly [number, number];

const INK = '#23150f';
const LIP = '#7f3026';
const DEEP_MOUTH = '#6e1c1b';
const TONGUE = '#ee7f76';

const mixer = new THREE.Color();
const other = new THREE.Color();
const mix = (a: string, b: string, t: number) => `#${mixer.set(a).lerp(other.set(b), t).getHexString()}`;
const fade = (hex: string, a: number) => {
    mixer.set(hex);
    const rgb = mixer.getHex(THREE.SRGBColorSpace);
    return `rgba(${rgb >> 16},${(rgb >> 8) & 255},${rgb & 255},${a})`;
};

function line(g: G, width: number, color: string, from: Dot, ...curves: (readonly [number, number, number, number] | readonly [number, number, number, number, number, number])[]): void {
    g.beginPath();
    g.moveTo(...from);
    for (const c of curves) {
        if (c.length === 4) g.quadraticCurveTo(...c);
        else g.bezierCurveTo(...c);
    }
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
}
function oval(g: G, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient, turn = 0): void {
    g.beginPath();
    g.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
}
/** 中間濃、往外散掉的一團 */
function haze(g: G, x: number, y: number, rx: number, ry: number, color: string, a: number): void {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, fade(color, a));
    grad.addColorStop(0.5, fade(color, a * 0.62));
    grad.addColorStop(1, fade(color, 0));
    g.fillStyle = grad;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
}

// ------ 眼睛

/** 眼眶的形狀：半寬、上緣多高、下緣多低、內外眼角的高度、眼珠多大、眼皮多厚、眼尾拉多長 */
interface Lids {
    hw: number;
    up: number;
    down: number;
    inner: number;
    outer: number;
    iris: number;
    drop?: number;
    lid: number;
    wing: number;
    lashes?: boolean;
    crease?: number;
}
const LIDS: Record<Exclude<EyeId, 'dot' | 'star' | 'smile'>, Lids> = {
    big: { hw: 25, up: 27, down: 24, inner: -3, outer: 1, iris: 20.5, lid: 5, wing: 2, crease: 7 },
    lash: { hw: 25, up: 25, down: 20, inner: -4, outer: 4, iris: 19.5, lid: 6, wing: 7, lashes: true, crease: 7 },
    almond: { hw: 28, up: 17, down: 13, inner: -6, outer: 8, iris: 16, lid: 5.4, wing: 9, crease: 7 },
    droop: { hw: 25, up: 21, down: 17, inner: 4, outer: -8, iris: 18, lid: 5, wing: 3, crease: 7 },
    sleepy: { hw: 25, up: 8, down: 21, inner: 1, outer: 0, iris: 18, drop: -4, lid: 5.6, wing: 3, crease: 11 },
    slim: { hw: 27, up: 9.5, down: 7, inner: -3, outer: 2, iris: 12.5, lid: 5, wing: 4 },
    fierce: { hw: 26, up: 14, down: 13, inner: -9, outer: 9, iris: 9.5, lid: 6.4, wing: 4 },
};

function shine(g: G, side: number, r: number, y: number): void {
    oval(g, side * r * 0.32, y + r * 0.44, r * 0.31, r * 0.34, '#ffffff');
    oval(g, -side * r * 0.36, y - r * 0.42, r * 0.14, r * 0.14, 'rgba(255,255,255,.82)');
}
function iris(g: G, side: number, r: number, y: number, color: string): void {
    const grad = g.createRadialGradient(0, y - r * 0.34, r * 0.08, 0, y, r);
    grad.addColorStop(0, mix(color, '#fff1d6', 0.42));
    grad.addColorStop(0.5, color);
    grad.addColorStop(0.82, mix(color, INK, 0.62));
    grad.addColorStop(1, INK);
    oval(g, 0, y, r, r * 1.06, grad);
    oval(g, 0, y + r * 0.04, r * 0.48, r * 0.52, '#120a08');
    shine(g, side, r, y);
}

/** 眼珠子又黑又圓的那種；`star` 的反光是星星 */
function bead(g: G, side: number, color: string, star: boolean): void {
    const [w, h] = star ? [20.5, 27.5] : [17.5, 26];
    const grad = g.createLinearGradient(0, h, 0, -h);
    grad.addColorStop(0, '#120a08');
    grad.addColorStop(0.42, INK);
    grad.addColorStop(1, mix(color, INK, 0.12));
    oval(g, 0, 0, w, h, grad);
    g.save();
    g.clip();
    haze(g, 0, -h * 0.72, w * 1.05, h * 0.62, mix(color, '#ffe6bd', 0.45), 0.85);
    g.restore();
    if (star) {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
            const r = i % 2 ? 3.6 : 9.4;
            g.lineTo(side * 5.5 + Math.cos(a) * r, 9 + Math.sin(a) * r);
        }
        g.fillStyle = '#ffffff';
        g.fill();
        oval(g, -side * 7, -9, 3, 3.2, 'rgba(255,255,255,.9)');
        oval(g, side * 4, -16, 1.9, 1.9, 'rgba(255,255,255,.75)');
    } else {
        oval(g, side * 5.4, 10.5, 6, 7, '#ffffff');
        oval(g, -side * 5.8, -11.5, 2.7, 3, 'rgba(255,255,255,.8)');
    }
}

function lidded(g: G, side: number, e: Lids, color: string, dusk: string): void {
    const upper = (lift: number) => [-e.hw * 0.62, e.inner * 0.35 + e.up * 1.3 + lift, e.hw * 0.55, e.outer * 0.35 + e.up * 1.3 + lift, e.hw, e.outer] as const;
    const outline = () => {
        g.beginPath();
        g.moveTo(-e.hw, e.inner);
        g.bezierCurveTo(...upper(0));
        g.bezierCurveTo(e.hw * 0.62, -e.down * 1.28, -e.hw * 0.55, -e.down * 1.28, -e.hw, e.inner);
        g.closePath();
    };
    outline();
    g.fillStyle = '#fffdf8';
    g.fill();
    g.save();
    g.clip();
    iris(g, side, e.iris, e.drop ?? 0, color);
    // 眼皮在眼白上的影子
    const shade = g.createLinearGradient(0, e.up, 0, e.up * 0.1);
    shade.addColorStop(0, 'rgba(70,30,40,.42)');
    shade.addColorStop(1, 'rgba(70,30,40,0)');
    g.fillStyle = shade;
    g.fillRect(-40, 0, 80, 40);
    shine(g, side, e.iris, e.drop ?? 0);
    g.restore();

    line(g, 2, fade(dusk, 0.6), [e.hw * 0.86, e.outer - e.down * 0.42], [e.hw * 0.4, -e.down * 1.06, -e.hw * 0.5, -e.down * 0.92]);
    // 上眼皮：中間厚、眼尾拉出去
    g.beginPath();
    g.moveTo(-e.hw - 1.5, e.inner - 1);
    g.bezierCurveTo(...upper(0));
    g.lineTo(e.hw + e.wing, e.outer + e.wing * 0.62);
    g.bezierCurveTo(e.hw * 0.62, e.outer * 0.35 + e.up * 1.3 + e.lid * 1.5, -e.hw * 0.68, e.inner * 0.35 + e.up * 1.3 + e.lid * 1.35, -e.hw - 1.5, e.inner - 1);
    g.fillStyle = INK;
    g.fill();
    if (e.lashes) {
        for (const [x, y, dx, dy] of [[e.hw * 0.98, e.outer + 3, 12, 5], [e.hw * 0.78, e.outer + 9.5, 10.5, 10], [e.hw * 0.5, e.outer + 15.5, 7, 12]] as const) {
            g.beginPath();
            g.moveTo(x - 3.4, y + 1.6);
            g.quadraticCurveTo(x + dx * 0.55, y + dy * 0.35, x + dx, y + dy);
            g.quadraticCurveTo(x + dx * 0.4, y + dy * 0.75, x - 1.4, y + 5);
            g.fill();
        }
    }
    if (e.crease) line(g, 2.4, fade(dusk, 0.75), [-e.hw * 0.72, e.inner + e.up * 0.62 + e.crease], [-e.hw * 0.3, e.up + e.crease + 3, e.hw * 0.5, e.up + e.crease + 3, e.hw * 0.98, e.outer + e.up * 0.42 + e.crease]);
}

function eye(g: G, side: number, f: Features, dusk: string, shut: boolean): void {
    const { x, y, k, tilt } = eyeAt(f);
    const color = EYE_COLORS[f.eyeColor]!;
    haze(g, side * x, y + 4, 40 * k, 36 * k, dusk, 0.2);
    g.save();
    g.translate(side * x, y);
    // 翻過去畫另一邊，x 往外是正的
    g.scale(side * k, k);
    g.rotate(tilt);
    if (f.eyes === 'smile') line(g, 6.4, INK, [-20, -7], [-13, 13, 13, 13, 20, -7]);
    else if (shut) {
        const w = f.eyes === 'dot' || f.eyes === 'star' ? 19 : LIDS[f.eyes].hw * 0.92;
        line(g, 5, INK, [-w, 0], [-w * 0.5, -10, w * 0.5, -10, w, 0]);
        if (f.eyes === 'lash') for (const s of [0.55, 0.95]) line(g, 3.4, INK, [w * s, -4.5 + s * 4], [w * s + 5, -7, w * s + 8, -9]);
    } else if (f.eyes === 'dot' || f.eyes === 'star') bead(g, side, color, f.eyes === 'star');
    else lidded(g, side, LIDS[f.eyes], color, dusk);
    g.restore();
}

// ------ 眉毛

/** 長度、內側多粗、外側多粗、拱多高、內外兩端的高度 */
const BROW: Record<Exclude<BrowId, 'none'>, readonly [number, number, number, number, number, number]> = {
    soft: [40, 8, 4, 5, 0, -3],
    thick: [46, 15, 8, 5, 0, -2],
    arch: [48, 7, 2.6, 10, -4, -3],
    flat: [42, 11, 8, 1.5, 0, 0],
    short: [17, 13, 13, 1, 0, 0],
    worry: [40, 9, 5, 4, 9, -9],
    angry: [44, 11, 5.5, 3, -10, 7],
};
function brow(g: G, side: number, f: Features, color: string): void {
    if (f.brow === 'none') return;
    const [len, inner, outer, arch, yi, yo] = BROW[f.brow];
    const { x, y, k } = eyeAt(f);
    const high = f.eyes === 'big' || f.eyes === 'lash' ? 46 : f.eyes === 'slim' || f.eyes === 'smile' ? 35 : 41;
    g.save();
    g.translate(side * (x + 1), y + high * (0.5 + 0.5 * k) + move(f.browY, 11));
    g.scale(side * 1.12, 1.12);
    const [a, b] = [-len / 2, len / 2];
    g.beginPath();
    g.moveTo(a, yi - inner / 2);
    g.quadraticCurveTo(a - inner * 0.42, yi, a, yi + inner / 2);
    g.quadraticCurveTo(len * 0.12, Math.max(yi, yo) + arch * 1.6 + inner * 0.4, b, yo + outer / 2);
    g.quadraticCurveTo(b + outer * 0.6, yo, b, yo - outer / 2);
    g.quadraticCurveTo(len * 0.1, (yi + yo) / 2 + arch * 1.5 - outer * 0.7, a, yi - inner / 2);
    g.fillStyle = color;
    g.fill();
    g.restore();
}

// ------ 嘴巴

const jaw = (g: G, w: number, top: number, sag: number, deep: number) => {
    g.beginPath();
    g.moveTo(-w, top);
    g.quadraticCurveTo(0, top - sag, w, top);
    g.bezierCurveTo(w * 0.86, -deep, -w * 0.86, -deep, -w, top);
    g.closePath();
};
/** 張開的嘴：裡面深色、上排牙、舌頭 */
function agape(g: G, w: number, top: number, sag: number, deep: number, teeth: number): void {
    jaw(g, w, top, sag, deep);
    g.fillStyle = DEEP_MOUTH;
    g.fill();
    g.save();
    g.clip();
    oval(g, 0, -deep * 0.86, w * 0.62, deep * 0.42, TONGUE);
    if (teeth) {
        g.beginPath();
        g.moveTo(-w, top + 4);
        g.lineTo(w, top + 4);
        g.lineTo(w, top - teeth * 0.7);
        g.quadraticCurveTo(0, top - sag * 0.6 - teeth, -w, top - teeth * 0.7);
        g.fillStyle = '#fffef9';
        g.fill();
    }
    g.restore();
    jaw(g, w, top, sag, deep);
    g.lineWidth = 3.4;
    g.strokeStyle = LIP;
    g.stroke();
}
const dimples = (g: G, w: number, y: number) => {
    for (const s of [-1, 1]) line(g, 3.6, LIP, [s * (w - 3), y - 5], [s * (w + 3.5), y - 1.5, s * (w + 1), y + 4.5]);
};
function mouth(g: G, f: Features, dusk: string, talking: boolean): void {
    g.save();
    g.translate(0, -76 + move(f.mouthY, 11));
    const k = 1.2 * times(f.mouthSize, 0.36);
    g.scale(k, k);
    if (talking && f.mouth !== 'grin') agape(g, f.mouth === 'open' || f.mouth === 'pout' ? 17 : 21, 4, 6, 27, 5);
    else {
        const under = (y: number, w: number) => line(g, 3, fade(dusk, 0.5), [-w, y], [0, y - 4, w, y]);
        switch (f.mouth) {
            case 'smile':
                under(-19, 9);
                line(g, 5.6, LIP, [-25, 5], [-14, -13, 14, -13, 25, 5]);
                dimples(g, 25, 5);
                break;
            case 'grin':
                if (talking) agape(g, 28, 7, 10, 36, 9);
                else agape(g, 32, 8, 11, 27, 10);
                dimples(g, 32, 8);
                break;
            case 'cat':
                line(g, 5.4, LIP, [-27, 5], [-24, -13, -3, -13, 0, 3], [3, -13, 24, -13, 27, 5]);
                break;
            case 'smirk':
                under(-17, 8);
                line(g, 5.6, LIP, [-20, -4], [-6, -11, 14, -10, 27, 8]);
                line(g, 4, LIP, [22.5, 13], [29, 11, 31, 4]);
                break;
            case 'open':
                oval(g, 0, -3, 14, 15.5, LIP);
                oval(g, 0, -3, 11.4, 13, DEEP_MOUTH);
                g.save();
                g.beginPath();
                g.ellipse(0, -3, 11.4, 13, 0, 0, Math.PI * 2);
                g.clip();
                oval(g, 0, -15, 9.5, 8, TONGUE);
                g.restore();
                break;
            case 'flat':
                under(-14, 8);
                line(g, 5.4, LIP, [-18, -0.5], [0, 2.5, 18, -0.5]);
                break;
            case 'pout':
                oval(g, 0, 5, 13, 8, '#d9685e');
                oval(g, 0, -6, 15, 9, '#e67f73');
                line(g, 3.8, '#8d3229', [-13, 0], [0, -4.4, 13, 0]);
                oval(g, 4, -7, 5, 2.3, 'rgba(255,255,255,.5)');
                break;
            case 'tongue':
                g.beginPath();
                g.moveTo(1, -5);
                g.bezierCurveTo(0, -29, 22, -29, 20, -2);
                g.closePath();
                g.fillStyle = TONGUE;
                g.fill();
                g.lineWidth = 3;
                g.strokeStyle = '#b9483f';
                g.stroke();
                line(g, 2.2, '#c95a50', [10.8, -7], [11.4, -12, 11, -16]);
                line(g, 5.6, LIP, [-25, 5], [-14, -12, 14, -12, 25, 5]);
                dimples(g, 25, 5);
                break;
            case 'fang':
                agape(g, 27, 6, 7, 19, 0);
                g.beginPath();
                g.moveTo(8, 1.5);
                g.quadraticCurveTo(12.5, -13, 18, 3.6);
                g.fillStyle = '#fffef9';
                g.fill();
                dimples(g, 27, 6);
                break;
            case 'lips': {
                const red = '#cf3444';
                g.beginPath();
                g.moveTo(-26, 0);
                g.bezierCurveTo(-15, 11, -7, 13, 0, 7);
                g.bezierCurveTo(7, 13, 15, 11, 26, 0);
                g.bezierCurveTo(14, -20, -14, -20, -26, 0);
                g.fillStyle = red;
                g.fill();
                line(g, 3, '#7d1526', [-23, 0], [-10, -4.5, 10, -4.5, 23, 0]);
                haze(g, 5, -9, 11, 4, '#ffffff', 0.6);
                break;
            }
        }
    }
    g.restore();
}

// ------ 臉上的小地方

function marks(g: G, f: Features, skin: string, dusk: string): void {
    const cheek = { x: 90, y: -43 };
    for (const s of [-1, 1]) haze(g, s * cheek.x, cheek.y, 34, 25, '#ff4a3a', f.mark === 'rosy' ? 0.8 : 0.36);
    const freckle = mix(skin, '#7a3d1c', 0.62);
    switch (f.mark) {
        case 'rosy':
            for (const s of [-1, 1]) oval(g, s * cheek.x + 8, cheek.y + 8, 4.6, 3.2, 'rgba(255,255,255,.55)', -0.4);
            break;
        case 'shy':
            for (const s of [-1, 1]) for (const i of [-1, 0, 1]) line(g, 3.6, 'rgba(222,62,52,.72)', [s * cheek.x + i * 11 - 3, cheek.y - 8], [s * cheek.x + i * 11, cheek.y, s * cheek.x + i * 11 + 4, cheek.y + 8]);
            break;
        case 'freckle':
            for (const s of [-1, 1]) for (const [x, y, r] of [[52, -31, 2.7], [63, -24, 2.2], [66, -38, 3], [77, -29, 2.5], [80, -42, 2.1], [90, -33, 2.4]] as const) oval(g, s * x + (s > 0 ? 2 : 0), y + (s > 0 ? 1.5 : 0), r, r * 0.86, fade(freckle, 0.85));
            break;
        case 'mole':
            oval(g, 33, -54, 3.7, 3.7, '#3b2119');
            oval(g, 34, -53, 1.1, 1.1, 'rgba(255,255,255,.4)');
            break;
        case 'wrinkle': {
            const fold = fade(dusk, 0.95);
            for (const s of [-1, 1]) {
                line(g, 3.4, fold, [s * 27, -36], [s * 43, -46, s * 43, -66]);
                line(g, 2.8, fold, [s * 40, -25], [s * 58, -33, s * 74, -23]);
                line(g, 2.6, fold, [s * 93, 16], [s * 100, 19, s * 105, 24]);
                line(g, 2.6, fold, [s * 94, 6], [s * 102, 6, s * 107, 5]);
            }
            line(g, 3, fold, [-34, 82], [0, 88, 34, 82]);
            break;
        }
        case 'plaster':
            g.save();
            g.translate(74, -36);
            g.rotate(0.42);
            g.fillStyle = '#efc68d';
            g.strokeStyle = '#c99755';
            g.lineWidth = 1.8;
            g.beginPath();
            g.roundRect(-25, -9, 50, 18, 9);
            g.fill();
            g.stroke();
            g.fillStyle = '#fbe6c4';
            g.fillRect(-8.5, -8, 17, 16);
            for (const x of [-17.5, 17.5]) for (const y of [-3.4, 3.4]) oval(g, x, y, 1.5, 1.5, '#c99755');
            g.restore();
            break;
        case 'none':
    }
}

/** 睜眼、閉眼 × 閉嘴、講話，四格排成一張 */
const FRAMES = 2;

export class Face {
    readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    private readonly map: THREE.CanvasTexture<HTMLCanvasElement>;
    private readonly cells: number;

    /** `px`：一格多大。`still` 只畫一格，拍照用。`twin`：跟他同一張臉，圖共用。眨眼也會一起眨，所以只給不會同時出現的兩個身體用 */
    constructor(skull: Skull, f: Features, private readonly skin: string, private readonly hair: string, private readonly px: number, still = false, twin?: Face) {
        const cells = (this.cells = still ? 1 : FRAMES);
        if (twin) this.map = twin.map;
        else {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = px * cells;
            this.map = new THREE.CanvasTexture(canvas);
            this.map.colorSpace = THREE.SRGBColorSpace;
            this.map.anisotropy = 8;
            this.map.repeat.set(1 / cells, 1 / cells);
            this.paint(f);
        }

        const geo = skull.patch(() => [0.104, -0.15], 0.13, 0, 40, 30);
        const at = geo.attributes.position as THREE.BufferAttribute;
        const uv = geo.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) * 1000) / SPAN + 0.5, (at.getY(i) * 1000 - TOP + SPAN) / SPAN);
        this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.map, transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        this.mesh.receiveShadow = true;
        this.show(false, false);
    }

    paint(f: Features): void {
        const { cells, px, skin, hair } = this;
        const canvas = this.map.image;
        const g = penOf(canvas);
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, canvas.width, canvas.height);
        const dusk = mix(skin, '#8c2f1e', 0.42);
        for (let shut = 0; shut < cells; shut++) {
            for (let talk = 0; talk < cells; talk++) {
                const k = px / SPAN;
                g.setTransform(k, 0, 0, -k, (shut + 0.5) * px, talk * px + TOP * k);
                g.save();
                g.beginPath();
                g.rect(-SPAN / 2, TOP - SPAN, SPAN, SPAN);
                g.clip();
                g.lineCap = g.lineJoin = 'round';
                marks(g, f, skin, dusk);
                mouth(g, f, dusk, talk === 1);
                for (const s of [-1, 1]) {
                    eye(g, s, f, dusk, shut === 1);
                    brow(g, s, f, hair);
                }
                g.restore();
            }
        }
        this.map.needsUpdate = true;
    }

    show(shut: boolean, talking: boolean): void {
        if (this.cells > 1) this.map.offset.set(shut ? 0.5 : 0, talking ? 0 : 0.5);
    }

    /** 材質刻意不收：收掉最後一個，顯示卡上的著色程式會跟著丟掉，換一張臉就要重編一次、畫面頓一下 */
    dispose(): void {
        this.map.dispose();
    }
}

export function nose(skull: Skull, f: Features, skin: string): THREE.Group {
    const b = new Batch();
    const k = times(f.noseSize, 0.4);
    const lump = (r: number, y: number, out: number, s: readonly [number, number, number], x = 0, light = 1.03) =>
        b.add(ball(r * k, 18), skin, { x: x * k, y, z: skull.front(x * k, y) + out * k, s }, 'skin', (_x, h) => light + h * 3);
    switch (f.nose) {
        case 'tiny': lump(0.0088, -0.022, 0.001, [1.1, 0.85, 0.8]); break;
        case 'high':
            lump(0.0125, -0.004, 0.0005, [0.78, 2.3, 0.75]);
            lump(0.0135, -0.026, 0.0045, [1, 0.88, 0.95]);
            break;
        case 'wide':
            lump(0.0172, -0.021, 0.0035, [1.08, 0.86, 0.85]);
            for (const s of [-1, 1]) lump(0.0112, -0.027, 0.0005, [1, 0.8, 0.8], s * 0.0175, 0.99);
            break;
        case 'long':
            lump(0.0122, -0.01, 0.002, [0.8, 1.9, 0.9]);
            lump(0.0138, -0.03, 0.0085, [0.95, 0.9, 1.35]);
            break;
        default: lump(0.0152, -0.022, 0.003, [1.06, 0.88, 0.82]);
    }
    return b.build(false);
}
export function ears(b: Batch, skull: Skull, skin: string): void {
    const x = skull.half(-0.008);
    for (const s of [-1, 1]) {
        b.add(ball(0.037, 18), skin, { x: s * (x - 0.001), y: -0.006, z: -0.006, s: [0.44, 1, 0.76], ry: s * -0.35 }, 'skin', () => 0.96);
        b.add(ball(0.0235, 14), skin, { x: s * (x + 0.0075), y: -0.004, z: 0.001, s: [0.4, 1, 0.72], ry: s * -0.35 }, 'skin', () => 0.78);
        b.add(ball(0.0135, 12), skin, { x: s * (x + 0.001), y: -0.036, z: 0.002, s: [0.55, 0.9, 0.8] }, 'skin', () => 0.98);
    }
}
