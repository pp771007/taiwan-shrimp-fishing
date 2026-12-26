/** 人身上的零件：五官、頭髮、帽子、眼鏡。頭部的座標都以頭的中心為原點、臉朝 +z */
import * as THREE from 'three';
import type { BrowId, EyeId, MouthId } from '../engine/look.ts';
import { Batch, ball, box, cyl, lathe, pill, ring, tube, type Finish } from './kit.ts';

export interface Outfit {
    skin: string;
    /** 身高、胖瘦 */
    tall: number;
    wide: number;
    top: string;
    sleeve: 'none' | 'short' | 'long';
    trousers: string;
    shoes: string;
    mouth: MouthId;
    brow: string;
    /** 沒寫的就是最普通的那張臉 */
    face?: { w: number; h: number; eyes: EyeId; eyeSize: number; eyeGap: number; brow: BrowId };
    dress: (b: Bodies) => void;
}
export interface Bodies {
    head: Batch;
    body: Batch;
}
/** 頭的半徑 */
export const R = 0.165;
export const EYE_Y = 0.008;
export const EYE_X = 0.058;
const INK = '#1c1210';

/** 臉上這一點的表面在多前面 */
const front = (x: number, y: number) => 0.98 * Math.sqrt(Math.max(0, R * R - x * x - (y / 0.96) ** 2));

export const hair = (b: Batch, color: string, parts: readonly (readonly [number, number, number, number, number, number])[]) => {
    for (const [x, y, z, sx, sy, sz] of parts) b.add(ball(R, 18), color, { x, y, z, s: [sx, sy, sz] }, 'matte');
};
/** `up`：往上推一點，不要壓到眉毛 */
export const cap = (b: Batch, color: string, brim: string, back = false, up = 0) => {
    b.add(new THREE.SphereGeometry(R * 1.09, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.47), color, { y: 0.028 + up, rx: back ? 0.1 : -0.1 - up * 4 });
    const s = back ? -1 : 1;
    b.add(cyl(0.12, 0.125, 0.014, 24), brim, { y: 0.05 + up * (back ? 1 : 1.7), z: s * 0.135, rx: s * 0.18 - up * 4, s: [1, 1, 0.92] });
    b.add(ball(0.014, 8), brim, { y: 0.205 + up, z: back ? 0.02 : -0.02 });
};
/** 小學生的黃帽子 */
export const schoolHat = (b: Batch) => {
    b.add(new THREE.SphereGeometry(R * 1.12, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.44), '#ffcf1f', { y: 0.045 });
    b.add(cyl(R * 1.42, R * 1.5, 0.016, 30), '#ffcf1f', { y: 0.075 });
    hoop(b, 0.09, R * 1.12, 0.03, '#2f5fa8');
};
/** 半罩安全帽 */
export const helmet = (b: Batch, shell: string, stripe: string) => {
    b.add(new THREE.SphereGeometry(R * 1.2, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), shell, { y: 0.025, rx: -0.12 }, 'plastic');
    b.add(cyl(R * 1.215, R * 1.215, 0.022, 28, true), stripe, { y: 0.05, rx: -0.12 }, 'plastic');
    b.add(cyl(0.13, 0.135, 0.012, 24), '#2c2f38', { y: 0.075, z: 0.12, rx: 0.1 }, 'plastic');
    for (const s of [-1, 1]) b.add(tube([[s * 0.17, 0.0, 0.01], [s * 0.135, -0.1, 0.06], [s * 0.03, -0.158, 0.09]], 0.007, 12, 6), '#17181c');
};
/** 廚房的藍頭巾，後面打結 */
export const headcloth = (b: Batch) => {
    b.add(cyl(R * 1.04, R * 1.06, 0.06, 28, true), '#2f7fd0', { y: 0.085, rx: -0.08 });
    b.add(new THREE.SphereGeometry(R * 1.045, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), '#3b8bdb', { y: 0.082, rx: -0.08, s: [1, 0.72, 1] });
    for (const s of [-1, 1]) b.add(pill(0.014, 0.06, 6), '#2f7fd0', { x: s * 0.03, y: 0.05, z: -0.19, rz: s * 0.6, rx: 0.3 });
};
/** 隊服：斜條、贊助商 */
export const jersey = (b: Batch, stripe: string) => {
    for (const s of [-1, 1]) b.add(box(0.05, 0.27, 0.02, 0.006), stripe, { x: s * 0.105, y: 0.24, z: 0.098, rz: s * 0.16, ry: s * 0.6 });
    hoop(b, 0.32, 0.133, 0.022, '#ffffff');
    for (const [x, y, c] of [[-0.035, 0.27, '#ffffff'], [0.035, 0.27, '#ffd23f'], [-0.035, 0.22, '#7dff9a'], [0.035, 0.22, '#ffffff'], [0, 0.17, '#ff5a5a']] as const) b.add(box(0.05, 0.03, 0.01, 0.003), c, { x, y, z: 0.126 });
};
export const apron = (b: Batch, color: string) => {
    b.add(box(0.23, 0.24, 0.02, 0.01), color, { y: 0.16, z: 0.14, rx: -0.06 });
    for (const s of [-1, 1]) b.add(tube([[s * 0.08, 0.27, 0.14], [s * 0.07, 0.36, 0.08], [s * 0.04, 0.38, -0.02]], 0.008, 10, 6), color);
};
/** 鏡腳：從鏡框外緣貼著臉繞到耳朵上。推到頭頂上的，尾端一樣勾在耳朵 */
export const temples = (b: Batch, color: string, y: number, from = 0.097) => {
    const ear = Math.min(y + 0.012, 0.035);
    for (const s of [-1, 1]) b.add(tube([[s * from, y + 0.006, 0.153], [s * 0.147, (y + ear) / 2 + 0.006, 0.1], [s * 0.171, ear, 0.012]], 0.005, 14, 6), color, {}, 'plastic');
};
export const glasses = (b: Batch, color: string, lens?: string, y = 0.012) => {
    temples(b, color, y);
    for (const s of [-1, 1]) {
        b.add(ring(0.04, 0.0065, 20), color, { x: s * 0.058, y, z: 0.158, ry: s * 0.2 }, 'plastic');
        if (lens) b.add(cyl(0.039, 0.039, 0.006, 18), lens, { x: s * 0.058, y, z: 0.158, ry: s * 0.2, rx: Math.PI / 2 }, 'plastic');
    }
    b.add(cyl(0.005, 0.005, 0.03, 6), color, { y: y + 0.006, z: 0.17, rz: Math.PI / 2 }, 'plastic');
};
/** 身體的輪廓：半徑、高度。前後比左右扁 */
export const TORSO = [[0.155, 0], [0.166, 0.06], [0.158, 0.16], [0.142, 0.26], [0.112, 0.34], [0.062, 0.385]] as const;
export const TORSO_FLAT = 0.82;
/** 順著身體輪廓貼一圈布 */
export const wrap = (b: Batch, from: number, to: number, out: number, color: string, kind: Finish = 'matte') => {
    const at = (y: number): [number, number] => {
        const i = Math.max(1, TORSO.findIndex(([, h]) => h >= y));
        const [r0, y0] = TORSO[i - 1]!, [r1, y1] = TORSO[i]!;
        return [r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) + out, y];
    };
    const inner = TORSO.filter(([, h]) => h > from && h < to).map(([, h]) => at(h));
    b.add(lathe([at(from), ...inner, at(to)], 26), color, { s: [1, 1, TORSO_FLAT] }, kind);
};
/** 衣服上的橫條 */
export const hoop = (b: Batch, y: number, r: number, h: number, color: string, kind: Finish = 'matte') => b.add(cyl(r, r, h, 24, true), color, { y, s: [1, 1, 0.8] }, kind);
/** 電棒燙：一顆一顆的捲子。戴帽子時只剩帽子底下的 */
export const curls = (b: Batch, color: string, hatted = false) => {
    for (let i = 0; i < 26; i++) {
        const a = i * 2.4;
        const h = i / 26;
        const r = Math.sqrt(1 - (h * 0.92) ** 2) * 0.155;
        const z = Math.sin(a) * r - 0.028;
        if ((z > 0.055 && h < 0.5) || (hatted && h > 0.25)) continue;
        b.add(ball(0.05, 10), color, { x: Math.cos(a) * r, y: 0.03 + h * 0.14, z });
    }
};
/** 花襯衫的花與領子 */
export const flowers = (b: Batch, collar: string, petals: readonly [string, string, string]) => {
    const at: [number, number, number, number][] = [[-0.09, 0.28, 0.108, 0], [0.095, 0.2, 0.118, 1], [-0.055, 0.14, 0.142, 2], [0.05, 0.31, 0.112, 2], [-0.13, 0.17, 0.07, 1], [0.13, 0.29, 0.062, 0], [0.03, 0.09, 0.148, 0]];
    for (const [x, y, z, c] of at) {
        for (let i = 0; i < 5; i++) b.add(ball(0.015, 7), petals[c]!, { x: x + Math.cos(i * 1.2566) * 0.017, y: y + Math.sin(i * 1.2566) * 0.017, z, s: [1, 1, 0.45] });
        b.add(ball(0.009, 6), '#7a3a10', { x, y, z: z + 0.007 });
    }
    for (const s of [-1, 1]) b.add(box(0.075, 0.03, 0.05, 0.01), collar, { x: s * 0.052, y: 0.366, z: 0.068, rz: s * -0.45, rx: 0.5 });
};

const BROW_TILT: Record<Exclude<BrowId, 'none'>, number> = { soft: 0.13, thick: 0.1, worry: 0.42, angry: -0.34 };

/** 五官。回傳閉眼時蓋下來的眼皮多大；本來就閉著的回 0 */
export function face(b: Batch, o: Outfit): number {
    const f = o.face ?? { w: 1, h: 1, eyes: 'dot', eyeSize: 1, eyeGap: 1, brow: 'soft' };
    const k = f.eyeSize;
    const x = EYE_X * f.eyeGap;
    const y = EYE_Y;
    const z = front(x, y) - 0.0042;
    const shine = (s: number, r: number, out: number, dx = 0.006, dy = 0.012) => b.add(ball(r * k, 8), '#ffffff', { x: s * x + dx * k, y: y + dy * k, z: z + out * k }, 'glow');
    for (const s of [-1, 1]) {
        const at = { x: s * x, y, z };
        switch (f.eyes) {
            case 'big':
                b.add(ball(0.031 * k, 18), '#fffdf8', { ...at, z: z - 0.002, s: [0.94, 1.16, 0.5] }, 'plastic');
                b.add(ball(0.0195 * k, 14), INK, { ...at, x: s * (x - 0.003), z: z + 0.0065 * k, s: [0.94, 1.16, 0.5] }, 'plastic');
                shine(s, 0.0072, 0.0165, s * -0.003 + 0.006, 0.011);
                break;
            case 'smile':
                b.add(ring(0.022 * k, 0.0046, 14, Math.PI), INK, { ...at, y: y - 0.008 * k, z: z + 0.005, rx: -0.05 }, 'plastic');
                break;
            case 'fierce':
                b.add(ball(0.027 * k, 16), '#fffdf8', { ...at, z: z - 0.001, s: [1.12, 0.74, 0.5], rz: s * 0.2 }, 'plastic');
                b.add(ball(0.0098 * k, 12), INK, { ...at, z: z + 0.0095 * k, s: [1, 1.1, 0.5] }, 'plastic');
                b.add(pill(0.0038, 0.05 * k, 6), INK, { ...at, y: y + 0.0185 * k, z: z + 0.007, rz: Math.PI / 2 + s * 0.2 }, 'plastic');
                break;
            default:
                b.add(ball(0.0215 * k, 14), INK, { ...at, s: [0.86, 1.28, 0.55] }, 'plastic');
                shine(s, 0.0066, 0.0135);
                if (f.eyes === 'lash') {
                    for (const [i, a] of [0.35, 0.8, 1.25].entries()) {
                        b.add(pill(0.0027, 0.013 * k, 5), INK, { x: s * (x + (0.013 + i * 0.0045) * k), y: y + (0.029 - i * 0.0075) * k, z: z + 0.003 - i * 0.004, rz: -s * a }, 'plastic');
                    }
                } else if (f.eyes === 'sleepy') {
                    b.add(ball(0.0255 * k, 14), o.skin, { ...at, y: y + 0.0165 * k, z: z + 0.0015, s: [1.02, 0.78, 0.64] }, 'skin', () => 0.95);
                    b.add(pill(0.0032, 0.036 * k, 6), INK, { ...at, y: y + 0.001, z: z + 0.0125 * k, rz: Math.PI / 2 }, 'plastic');
                }
        }
        b.add(ball(0.023, 10), '#ee7f63', { x: s * 0.094, y: -0.042, z: 0.124, s: [1, 0.62, 0.3] }, 'skin');
        if (f.brow !== 'none') {
            const by = 0.053 + (k - 1) * 0.022 + (f.eyes === 'big' ? 0.006 : 0);
            const bold = f.brow === 'thick';
            b.add(pill(bold ? 0.0105 : 0.0062, bold ? 0.034 : 0.03, 6), o.brow, { x: s * x, y: by, z: front(x, by) + 0.0106, rz: Math.PI / 2 - s * BROW_TILT[f.brow] });
        }
    }
    b.add(ball(0.0155, 10), o.skin, { y: -0.022, z: 0.166, s: [1, 0.85, 0.8] }, 'skin', () => 1.03);
    mouth(b, o.mouth);
    return f.eyes === 'smile' || f.eyes === 'sleepy' ? 0 : k * (f.eyes === 'big' ? 1.34 : f.eyes === 'fierce' ? 1.2 : 1);
}

function mouth(b: Batch, kind: MouthId): void {
    const lip = '#7a2f25';
    switch (kind) {
        case 'open':
            b.add(ball(0.022, 12), '#8c2a22', { y: -0.074, z: 0.144, s: [1.15, 0.85, 0.4] });
            break;
        case 'flat':
            b.add(pill(0.0048, 0.036, 6), lip, { y: -0.074, z: 0.1505, rz: Math.PI / 2 });
            break;
        case 'cat':
            for (const s of [-1, 1]) b.add(ring(0.0145, 0.0046, 12, Math.PI), lip, { x: s * 0.0145, y: -0.063, z: 0.1535, rz: Math.PI, rx: 0.15 });
            break;
        case 'grin':
            b.add(box(0.072, 0.03, 0.02, 0.0135, 3), lip, { y: -0.073, z: 0.1425, rx: 0.3 });
            b.add(box(0.061, 0.019, 0.02, 0.009, 3), '#fffdf6', { y: -0.0735, z: 0.1455, rx: 0.3 }, 'plastic');
            for (const x of [-0.0155, 0, 0.0155]) b.add(box(0.0016, 0.018, 0.02, 0), '#cbbfae', { x, y: -0.0735, z: 0.1459, rx: 0.3 });
            break;
        default: {
            const wry = kind === 'smirk';
            b.add(ring(0.031, 0.005, 14, Math.PI * (wry ? 0.62 : 0.8)), lip, { y: -0.05, z: 0.1495, rz: Math.PI * (wry ? 1.32 : 1.1), rx: 0.2 });
        }
    }
}
