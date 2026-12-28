/** 人身上的零件：帽子、眼鏡、衣服上的東西。頭部的座標都以頭的中心為原點、臉朝 +z */
import * as THREE from 'three';
import { eyeAt, type Features } from './face.ts';
import { ball, box, cyl, lathe, pill, ring, tube, type Batch, type Finish } from './kit.ts';
import { R, type Skull } from './skull.ts';

export interface Outfit {
    skin: string;
    /** 身高、胖瘦 */
    tall: number;
    wide: number;
    top: string;
    sleeve: 'none' | 'short' | 'long';
    trousers: string;
    /** 鞋子的顏色。`null`：光腳穿藍白拖，跟走路的聲音一樣 */
    shoes: string | null;
    /** 眉毛的顏色 */
    brow: string;
    /** 沒寫的就是最普通的那張臉 */
    face: Partial<Features>;
    dress: (b: Bodies) => void;
}
export interface Bodies {
    head: Batch;
    body: Batch;
    skull: Skull;
    f: Features;
}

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
const temples = (b: Batch, color: string, from: number, y: number, z: number, k: number) => {
    const ear = Math.min(y + 0.012, 0.035);
    for (const s of [-1, 1]) b.add(tube([[s * from, y + 0.006, z - 0.005], [s * 0.147 * k, (y + ear) / 2 + 0.006, 0.1], [s * 0.171 * k, ear, 0.012]], 0.005, 14, 6), color, {}, 'plastic');
};
/** 方框：四個角是圓的 */
const frame = (w: number, h: number, r: number) => {
    const [x, y] = [w / 2, h / 2];
    const at = [[-x + 0.014, y], [x - 0.014, y], [x - 0.002, y - 0.006], [x - 0.003, -y + 0.014], [x - 0.017, -y], [-x + 0.017, -y], [-x + 0.003, -y + 0.014], [-x + 0.002, y - 0.006]] as const;
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at.map((p) => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.4), 40, r, 7, true);
};
/** 眼鏡跟著眼睛的位置走。`up`：推到頭頂上的多高 */
export function glasses(b: Batch, skull: Skull, f: Features, { color, lens, square = false, up }: { color: string; lens?: string; square?: boolean; up?: number }): void {
    const eye = eyeAt(f);
    const x = up === undefined ? Math.max(0.05, Math.min(0.064, eye.x / 1000)) : 0.058;
    const y = up ?? eye.y / 1000 + 0.003;
    const z = up === undefined ? skull.front(x, y) + 0.0095 : 0.158;
    temples(b, color, x + 0.038, y, z, up === undefined ? skull.half(y) / R : 1);
    for (const s of [-1, 1]) {
        const at = { x: s * x, y, z, ry: s * 0.24 };
        b.add(square ? frame(0.082, 0.062, 0.0058) : ring(0.041, 0.0056, 30), color, at, 'plastic');
        if (lens) b.add(square ? box(0.078, 0.057, 0.005, 0.0024) : cyl(0.04, 0.04, 0.005, 24), lens, square ? at : { ...at, rx: Math.PI / 2 }, 'plastic');
    }
    b.add(tube([[-x + 0.037, y + 0.007, z + 0.008], [0, y + 0.0115, z + 0.013], [x - 0.037, y + 0.007, z + 0.008]], 0.0048, 10, 6), color, {}, 'plastic');
}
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
/** 花襯衫的花與領子 */
export const flowers = (b: Batch, collar: string, petals: readonly [string, string, string]) => {
    const at: [number, number, number, number][] = [[-0.09, 0.28, 0.108, 0], [0.095, 0.2, 0.118, 1], [-0.055, 0.14, 0.142, 2], [0.05, 0.31, 0.112, 2], [-0.13, 0.17, 0.07, 1], [0.13, 0.29, 0.062, 0], [0.03, 0.09, 0.148, 0]];
    for (const [x, y, z, c] of at) {
        for (let i = 0; i < 5; i++) b.add(ball(0.015, 7), petals[c]!, { x: x + Math.cos(i * 1.2566) * 0.017, y: y + Math.sin(i * 1.2566) * 0.017, z, s: [1, 1, 0.45] });
        b.add(ball(0.009, 6), '#7a3a10', { x, y, z: z + 0.007 });
    }
    for (const s of [-1, 1]) b.add(box(0.075, 0.03, 0.05, 0.01), collar, { x: s * 0.052, y: 0.366, z: 0.068, rz: s * -0.45, rx: 0.5 });
};
