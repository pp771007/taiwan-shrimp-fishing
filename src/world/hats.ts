/** 帽子。每一頂都照頭髮壓下去之後的大小做，帽圍貼著頭，不會像蓋一個碗 */
import * as THREE from 'three';
import { FREE, type Press } from './hair.ts';
import { ball, box, lathe, lerp, pill, ring, tube, type Batch } from './kit.ts';
import { Round } from './round.ts';
import { R, type Skull } from './skull.ts';

export interface Hat {
    /** 把頭髮壓成什麼樣 */
    press: Press;
    put: (b: Batch, skull: Skull) => void;
}

/** 頭髮被帽子壓到離頭皮多近 */
const FLATTENED = 1.045;
/** 帽圍在頭上哪裡：離頭的中心多高、前面翹起來多少（弧度） */
interface Sit {
    up: number;
    tilt: number;
}
/** 帽圍以上壓平，以下可以蓬出來 */
const under = ({ up, tilt }: Sit): Press => (y, z) => FLATTENED + Math.max(0, up + z * Math.sin(tilt) - y * Math.cos(tilt)) * 3;
/** 戴上去：`draw` 裡面的座標以帽圍的中心為原點、帽子的正上方是 +y */
export const hat = (sit: Sit, draw: (b: Batch, skull: Skull) => void): Hat => ({
    press: under(sit),
    put(b, skull) {
        b.origin({ y: sit.up * Math.cos(sit.tilt), z: -sit.up * Math.sin(sit.tilt), rx: -sit.tilt });
        draw(b, skull);
        b.origin();
    },
});
/** 帽帶：貼著臉，從耳朵前面繞到下巴底下 */
function chinStrap(b: Batch, skull: Skull, color: string, r: number): void {
    b.origin();
    const from = new THREE.Vector3(0, 0, 0.03);
    const n = 18;
    const points = Array.from({ length: n + 1 }, (_, i) => {
        const a = lerp(-Math.PI / 2 - 0.42, Math.PI / 2 + 0.42, i / n);
        return skull.reach(from, new THREE.Vector3(Math.sin(a), -Math.cos(a), 0.1 * Math.cos(a)), r * 0.6).toArray();
    });
    b.add(() => tube(points, r, 44, 7), color);
}
export const lit = (_x: number, y: number) => 0.93 + y * 0.55;
const BRIM_UNDER = 0.74;

/** 前面那片帽簷：兩邊往下彎，底下暗一點。`r`：帽圍的半徑 */
function visor(r: number, wide: number, long: number, arch: number, drop: number, thick = 0.0042): THREE.BufferGeometry {
    const cols = 26;
    /** 從帽圍走到最外面，再從底下走回來 */
    const loop = [[0, 1], [0.3, 1], [0.6, 1], [0.85, 1], [0.965, 0.75], [1, 0], [0.965, -0.75], [0.85, -1], [0.6, -1], [0.3, -1], [0, -1]] as const;
    const pos: number[] = [];
    const tone: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= cols; i++) {
        const u = (i / cols) * 2 - 1;
        const a = u * wide;
        const reach = 0.012 + long * (1 - Math.abs(u) ** 2.6) ** 0.62;
        const way = new THREE.Vector2(Math.sin(a) * 0.5, 1).normalize();
        for (const [j, [v, side]] of loop.entries()) {
            const x = (r - 0.012) * Math.sin(a) + way.x * reach * v;
            pos.push(x, -arch * (x / r) ** 2 * Math.min(1, v * 1.8) - drop * v * (reach / long) + side * thick, (r - 0.012) * Math.cos(a) + way.y * reach * v);
            tone.push(side < 0 ? BRIM_UNDER : 1);
            if (!i || !j) continue;
            const p = i * loop.length + j;
            index.push(p - loop.length - 1, p - 1, p, p - loop.length - 1, p, p - loop.length);
        }
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index.reverse());
    geo.setAttribute('shade', new THREE.Float32BufferAttribute(tone, 1));
    geo.computeVertexNormals();
    return geo;
}
/** 一整圈的帽簷，`line` 是從帽圍到最外面：半徑、高度 */
function brim(b: Batch, color: string, line: readonly (readonly [number, number])[], thick = 0.004): void {
    const [r, y] = line.at(-1)!;
    const above = new THREE.SplineCurve(line.map(([a, h]) => new THREE.Vector2(a, h))).getPoints(12).map((p) => [p.x, p.y] as const);
    b.add(lathe([[r + thick * 0.4, y], ...above.map(([a, h]) => [a, h + thick] as const).reverse()], 44), color);
    b.add(lathe([...above.map(([a, h]) => [a, h - thick] as const), [r + thick * 0.4, y]], 44), color, {}, 'matte', () => BRIM_UNDER);
}
/** 圓圓鼓鼓的徽章 */
const badge = (on: Round, y: number, r: number, side = 0) => ball(r, 20).scale(1, 1, 0.26).applyMatrix4(on.on(side, y, -0.0015));
/** 後腦勺打的結：一顆結、兩條尾巴 */
function knot(b: Batch, color: string, on: Round, y: number, long: number): void {
    b.add(() => ball(0.019, 12).scale(1.15, 0.9, 0.8).applyMatrix4(on.on(Math.PI, y, 0.006)), color);
    for (const s of [-1, 1]) b.add(pill(0.0125, long, 8).scale(1, 1, 0.5).translate(0, -long * 0.62, 0).rotateZ(s * 0.42).rotateX(-0.3).applyMatrix4(on.on(Math.PI, y, 0.009)), color);
}

const CAP = new Round([[0.1725, 0], [0.1765, 0.03], [0.172, 0.065], [0.155, 0.101], [0.124, 0.132], [0.082, 0.152], [0.04, 0.1605], [0.001, 0.1625]]);
/** 棒球帽。`back`：反著戴；`more`：帽子上還有別的東西 */
export const cap = (color: string, visorColor: string, back = false, mark?: string, more?: (b: Batch, on: Round) => void): Hat => hat({ up: back ? 0.068 : 0.061, tilt: back ? -0.05 : 0.19 }, (b) => {
    b.add(() => CAP.shell(44), color, {}, 'matte', lit);
    const seam = `#${new THREE.Color(color).multiplyScalar(0.72).getHexString()}`;
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (mark ? Math.PI / 6 : 0);
        b.add(() => CAP.cord([[a, 0.004], [a, 0.05], [a, 0.1], [a, 0.158]], 0.0016, { seg: 16, out: 0 }), seam);
    }
    b.add(() => ball(0.013, 12), visorColor, { y: 0.163, s: [1, 0.6, 1] });
    b.add(visor(0.1725, 1.02, 0.098, 0.024, 0.015), visorColor, { y: 0.002, ry: back ? Math.PI : 0 });
    if (mark) b.add(badge(CAP, 0.064, 0.03), mark);
    more?.(b, CAP);
});
/** 推到帽子上的偏光鏡，鬆緊帶繞到後面 */
export const goggles = (lens: string, band: string) => (b: Batch, on: Round) => {
    b.add(on.belt(0.042, 0.053, 0.0022, 44), band);
    for (const s of [-1, 1]) {
        b.add(box(0.082, 0.048, 0.012, 0.006, 3).applyMatrix4(on.on(s * 0.255, 0.05, 0.0065)), band, {}, 'plastic');
        b.add(box(0.07, 0.037, 0.012, 0.006, 3).applyMatrix4(on.on(s * 0.255, 0.05, 0.0095)), lens, {}, 'plastic');
    }
};

const SCHOOL = new Round([[0.1735, 0], [0.1755, 0.028], [0.17, 0.064], [0.153, 0.1], [0.122, 0.13], [0.08, 0.15], [0.04, 0.1585], [0.001, 0.1605]]);
/** 小學生的黃帽子 */
export const schoolHat: Hat = hat({ up: 0.056, tilt: 0.12 }, (b) => {
    b.add(() => SCHOOL.shell(44), '#ffcf1f', {}, 'matte', lit);
    brim(b, '#ffcf1f', [[0.166, 0.003], [0.19, 0.001], [0.218, -0.007], [0.238, -0.018]]);
    b.add(() => SCHOOL.belt(0.006, 0.034, 0.0028, 44), '#2f5fa8');
    b.add(() => ball(0.011, 12), '#ffcf1f', { y: 0.161, s: [1, 0.6, 1] });
});

const BUCKET = new Round([[0.176, 0], [0.173, 0.04], [0.166, 0.082], [0.153, 0.112], [0.122, 0.13], [0.06, 0.136], [0.001, 0.137]]);
export const bucketHat = (color = '#c8b27d', band = '#5d6b45'): Hat => hat({ up: 0.066, tilt: 0.14 }, (b) => {
    b.add(() => BUCKET.shell(44), color, {}, 'matte', lit);
    brim(b, color, [[0.17, 0.003], [0.193, -0.003], [0.225, -0.017], [0.248, -0.033]]);
    b.add(() => BUCKET.belt(0.007, 0.036, 0.0028, 44), band);
});

const BAMBOO = new Round([[0.318, -0.018], [0.245, 0.016], [0.165, 0.062], [0.085, 0.112], [0.03, 0.146], [0.001, 0.153]]);
/** 斗笠：一圈一圈的篾條，裡面看得到比較暗的那一面 */
export const bambooHat: Hat = hat({ up: 0.062, tilt: 0.08 }, (b, skull) => {
    b.add(() => BAMBOO.shell(48), '#e2c481', {}, 'matte', lit);
    b.add(lathe([[0.02, 0.128], [0.165, 0.048], [0.245, 0.006], [0.312, -0.02]], 48), '#c9a45c', {}, 'matte', () => 0.8);
    b.add(() => BAMBOO.cord(circle(-0.0165), 0.0055, { loop: true, seg: 72 }), '#b98d49');
    for (const y of [0.018, 0.058, 0.1]) b.add(() => BAMBOO.cord(circle(y), 0.0034, { loop: true, seg: 60 }), '#a97f3e');
    chinStrap(b, skull, '#d6231c', 0.0045);
});
const circle = (y: number) => Array.from({ length: 13 }, (_, i) => [(i / 12) * Math.PI * 2, y] as const);

const CLOTH = new Round([[0.1715, 0], [0.172, 0.03], [0.165, 0.065], [0.146, 0.099], [0.113, 0.126], [0.07, 0.142], [0.034, 0.148], [0.001, 0.1495]]);
/** 廚房的頭巾，後面打結 */
export const headcloth = (color = '#3b8bdb', dark = '#2f7fd0'): Hat => hat({ up: 0.055, tilt: 0.1 }, (b) => {
    b.add(() => CLOTH.shell(40), color, {}, 'matte', lit);
    b.add(() => CLOTH.belt(0.001, 0.044, 0.004, 40), dark);
    knot(b, dark, CLOTH, 0.02, 0.05);
});

const TOQUE = new Round([[0.174, 0], [0.1765, 0.03], [0.1755, 0.058], [0.186, 0.078], [0.212, 0.104], [0.222, 0.138], [0.206, 0.172], [0.162, 0.196], [0.09, 0.208], [0.001, 0.211]]);
const PLEATS = 14;
/** 廚師帽：底下一圈漿得硬硬的，上面蓬起來，一褶一褶的 */
export const toque: Hat = hat({ up: 0.06, tilt: 0.1 }, (b) => {
    const cloth = '#fbfaf4';
    b.add(() => TOQUE.shell(56), cloth, {}, 'matte', lit);
    b.add(() => TOQUE.belt(0.001, 0.06, 0.004, 48), cloth);
    for (let i = 0; i < PLEATS; i++) {
        const a = (i / PLEATS) * Math.PI * 2;
        b.add(() => TOQUE.cord([[a, 0.062], [a, 0.1], [a, 0.14], [a, 0.182]], 0.0022, { seg: 16, out: 0 }), '#cfd0cc');
    }
});

const HELMET = new Round([[0.188, -0.004], [0.1925, 0.03], [0.188, 0.075], [0.168, 0.122], [0.132, 0.159], [0.085, 0.181], [0.04, 0.1905], [0.001, 0.1925]]);
/** 半罩安全帽 */
export const helmet = (color: string, stripe: string): Hat => hat({ up: 0.05, tilt: 0.15 }, (b, skull) => {
    b.add(() => HELMET.shell(48), color, {}, 'plastic');
    b.add(() => HELMET.belt(0.018, 0.042, 0.0022, 48), stripe, {}, 'plastic');
    b.add(visor(0.188, 0.95, 0.058, 0.014, 0.008), '#2c2f38', { y: 0.004 }, 'plastic');
    chinStrap(b, skull, '#17181c', 0.0062);
});

/** 綁一圈的頭帶：貼著頭髮的弧度，不是一個圓筒。`fat`：從頭的中心量，頭髮壓到幾倍 */
export function headband(b: Batch, color: string, fat: number, { y = 0.073, h = 0.044, tilt = 0.1, sun }: { y?: number; h?: number; tilt?: number; sun?: string } = {}): void {
    const r = R * fat;
    const line = new Round(Array.from({ length: 7 }, (_, i) => {
        const at = y + ((i / 6) * 2 - 1) * h * 0.75;
        return [Math.sqrt(r * r - at * at), at] as const;
    }));
    b.origin({ rx: -tilt });
    b.add(line.belt(y - h / 2, y + h / 2, 0.0045, 44, 0.016), color);
    knot(b, color, line, y, 0.06);
    if (sun) b.add(badge(line, y, 0.0185).translate(0, 0, 0.0035), sun);
    b.origin();
}
const BAND_TILT = 0.1;
/** 頭髮在頭帶底下勒進去，上下再蓬出來 */
export const winBand = (color = '#f8f5ea', sun = '#e02a1c'): Hat => ({
    press: (y, z) => 1.03 + Math.max(0, Math.abs(y * Math.cos(BAND_TILT) - z * Math.sin(BAND_TILT) - 0.073) - 0.024) * 6,
    put: (b) => headband(b, color, 1.062, { tilt: BAND_TILT, sun }),
});

const PEAKS = 7;
const TALL = { low: 0.036, high: 0.082 };
/** 皇冠是一整片剪成鋸齒的金片，裡外兩面加上緣的厚度 */
function ringOfPeaks(r: number, inside: boolean): THREE.BufferGeometry {
    const cols = PEAKS * 12;
    const pos: number[] = [];
    const index: number[] = [];
    const rows = 6;
    for (let i = 0; i <= cols; i++) {
        const a = (i / cols) * Math.PI * 2;
        const near = Math.abs((((i / 12) % 1) + 1) % 1 - 0.5) * 2;
        const top = lerp(TALL.low, TALL.high, near ** 1.25);
        for (let j = 0; j <= rows; j++) {
            const y = (top * j) / rows;
            const wide = r + y * 0.2;
            pos.push(Math.sin(a) * wide, y, Math.cos(a) * wide);
            if (!i || !j) continue;
            const p = i * (rows + 1) + j;
            const q = p - rows - 1;
            index.push(...(inside ? [q - 1, p, p - 1, q - 1, q, p] : [q - 1, p - 1, p, q - 1, p, q]));
        }
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index);
    geo.computeVertexNormals();
    return geo;
}
export const crown: Hat = hat({ up: 0.126, tilt: 0.1 }, (b) => {
    const gold = '#ffc62e';
    const r = 0.119;
    b.add(ringOfPeaks(r, false), gold, {}, 'metal');
    b.add(ringOfPeaks(r - 0.004, true), '#c98a12', {}, 'metal');
    b.add(ring(r + 0.001, 0.0072, 48), '#ffe07a', { y: 0.002, rx: Math.PI / 2 }, 'metal');
    b.add(ring(r + 0.005, 0.0042, 48), '#ffe07a', { y: 0.03, rx: Math.PI / 2 }, 'metal');
    for (let i = 0; i < PEAKS; i++) {
        const a = (i / PEAKS) * Math.PI * 2;
        const out = (y: number, more = 0) => ({ x: Math.sin(a) * (r + y * 0.2 + more), y, z: Math.cos(a) * (r + y * 0.2 + more), ry: a });
        b.add(() => ball(0.0125, 12), i % 2 ? '#3f8cff' : '#e02a3c', out(TALL.high + 0.004, -0.002), 'plastic');
        b.add(() => ball(i ? 0.0095 : 0.0135, 12), i ? '#fff1c4' : '#e02a3c', { ...out(0.0165, 0.001), s: [1, 1, 0.6] }, 'plastic');
    }
});

/** 蝦蝦帽：一隻絨毛蝦順著頭頂趴著，尾巴翹在後面 */
export const prawnHat: Hat = {
    press: under({ up: 0.08, tilt: 0.05 }),
    put(b) {
        /** 頭頂上的一點：往前（後）彎多少、離頭多高 */
        const top = (bend: number, high = 0, x = 0) => ({ x, y: (0.183 + high) * Math.cos(bend), z: (0.183 + high) * Math.sin(bend), rx: bend });
        const shell = ['#ff8a3c', '#ff9d52'];
        const n = 9;
        for (let i = n - 1; i >= 0; i--) {
            const t = i / (n - 1);
            const flip = Math.max(0, t - 0.72) * 0.17;
            b.add(() => ball(0.068 - t * 0.03, 20), shell[i % 2]!, { ...top(0.66 - t * 1.62, 0.006 + flip), s: [1, 0.86, 0.8] });
        }
        const end = top(-1.03, 0.068);
        for (const [x, turn] of [[-0.032, 0.62], [0.032, -0.62], [0, 0]] as const) b.add(() => ball(0.03, 14), '#ff6a30', { x, y: end.y + (x ? 0.004 : 0.014), z: end.z - 0.016, s: [0.72, 1.35, 0.3], rz: turn, rx: -0.55 });
        // 額頭上那根尖尖的劍
        b.add(new THREE.ConeGeometry(0.013, 0.062, 10), '#ff6a30', { ...top(0.93, 0.063), rx: 1.75 });
        for (const s of [-1, 1]) {
            b.add(() => ball(0.0135, 12), '#17110f', top(0.88, 0.043, s * 0.041), 'plastic');
            b.add(() => tube([[s * 0.021, 0.147, 0.203], [s * 0.07, 0.205, 0.265], [s * 0.155, 0.255, 0.21], [s * 0.21, 0.25, 0.1]], 0.0048, 20, 6), '#ffd9a8');
            b.add(() => tube([[s * 0.045, 0.13, 0.165], [s * 0.098, 0.12, 0.178], [s * 0.126, 0.139, 0.196]], 0.0105, 14, 8), '#3f8cff');
            for (const [k, dy] of [[1, 0.012], [0.72, -0.008]] as const) b.add(() => ball(0.019 * k, 12), '#3f8cff', { x: s * 0.133, y: 0.147 + dy, z: 0.205, s: [0.72, 0.8, 1.5], rx: -0.35 });
        }
    },
};
const BEANIE = new Round([[0.177, 0], [0.18, 0.03], [0.179, 0.07], [0.165, 0.112], [0.135, 0.148], [0.09, 0.172], [0.045, 0.183], [0.001, 0.186]]);
/** 毛帽：一條一條的羅紋、反摺的邊、頭頂一顆毛球 */
export const beanie = (color: string, trim: string): Hat => hat({ up: 0.05, tilt: 0.16 }, (b) => {
    b.add(() => BEANIE.shell(48), color, {}, 'matte', lit);
    const n = 26;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        b.add(() => BEANIE.cord([[a, 0.045], [a, 0.09], [a, 0.14], [a, 0.18]], 0.0062, { seg: 12, out: -0.001 }), color, {}, 'matte', lit);
        b.add(() => BEANIE.cord([[a + 0.12, 0.002], [a + 0.12, 0.026], [a + 0.12, 0.05]], 0.0092, { seg: 6, out: 0.005 }), trim, {}, 'matte', lit);
    }
    b.add(() => BEANIE.belt(-0.002, 0.052, 0.009, 48), trim);
    for (let i = 0; i < 46; i++) {
        const [t, a] = [Math.acos(1 - (2 * (i + 0.5)) / 46), i * 2.39996];
        b.add(() => ball(0.0135, 8), trim, { x: Math.sin(t) * Math.cos(a) * 0.036, y: 0.218 + Math.cos(t) * 0.036, z: Math.sin(t) * Math.sin(a) * 0.036 }, 'matte', () => 0.92 + 0.12 * (i % 3) / 2);
    }
});

/** 貝雷帽：一塊圓餅往一邊垂，中間一根小尾巴 */
export const beret = (color: string): Hat => hat({ up: 0.085, tilt: 0.2 }, (b) => {
    const disc = new Round([[0.162, -0.012], [0.176, 0.008], [0.21, 0.03], [0.222, 0.055], [0.2, 0.084], [0.145, 0.102], [0.07, 0.109], [0.001, 0.111]]);
    b.add(disc.shell(48).rotateZ(-0.2).translate(-0.014, -0.004, -0.01), color, {}, 'matte', lit);
    b.add(ring(0.161, 0.0085, 44), color, { y: -0.004, rx: Math.PI / 2, s: [1, 1, 1] }, 'matte', () => 0.78);
    b.add(() => tube([[0.004, 0.112, -0.012], [0.008, 0.128, -0.012], [0.016, 0.138, -0.014]], 0.0045, 8, 6), color, {}, 'matte', () => 0.85);
});

/** 韓國的黑笠：高高的筒、又寬又平的簷，兩邊垂一條珠串 */
export const gat: Hat = hat({ up: 0.105, tilt: 0.04 }, (b) => {
    const black = '#1b1a1e';
    b.add(lathe([[0.14, 0], [0.128, 0.06], [0.112, 0.135], [0.106, 0.142], [0.001, 0.146]], 44), black, {}, 'plastic');
    brim(b, '#232228', [[0.12, 0.004], [0.2, 0.002], [0.29, -0.008], [0.345, -0.022]], 0.0028);
    // 細細的竹絲：一圈一圈
    for (const [r, y] of [[0.18, 0.0065], [0.24, 0.001], [0.3, -0.0085], [0.345, -0.02]] as const) b.add(ring(r, 0.0016, 64), '#5a5862', { y: y + 0.0015, rx: Math.PI / 2 });
    b.add(ring(0.14, 0.006, 44), '#4a4852', { y: 0.008, rx: Math.PI / 2 });
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
        const t = i / 12;
        b.add(() => ball(i % 4 === 3 ? 0.0088 : 0.0062, 9), i % 4 === 3 ? '#e2503a' : '#f2c14e', { x: s * lerp(0.172, 0.05, t ** 1.6), y: -0.02 - Math.sin(t * Math.PI * 0.62) * 0.29, z: 0.06 + 0.1 * t }, 'plastic');
    }
});

/** 墨西哥草帽：簷往上翻，繡一圈尖尖的花瓣，邊上一圈小毛球 */
export const sombrero: Hat = hat({ up: 0.066, tilt: 0.1 }, (b, skull) => {
    const [felt, gold, red, green] = ['#1f2f63', '#ffcf4a', '#e8432e', '#1f9c6a'];
    b.add(lathe([[0.176, 0], [0.17, 0.06], [0.148, 0.125], [0.115, 0.178], [0.07, 0.212], [0.03, 0.222], [0.001, 0.223]], 48), felt, {}, 'matte', lit);
    const curve = new THREE.SplineCurve([[0.17, 0.004], [0.23, 0.0], [0.3, 0.022], [0.345, 0.07]].map(([x, y]) => new THREE.Vector2(x, y)));
    brim(b, felt, [[0.17, 0.004], [0.23, 0.0], [0.3, 0.022], [0.345, 0.07]], 0.005);
    const at = (t: number, a: number, up: number) => { const p = curve.getPoint(t); return [Math.sin(a) * p.x, p.y + up, Math.cos(a) * p.x] as const; };
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const color = [gold, red, green][i % 3]!;
        // 一片花瓣：左右兩條邊在尖端會合
        for (const k of [1, 0.55]) for (const s of [-1, 1]) b.add(() => tube([at(0.1, a, 0.009), at(0.42, a + s * 0.19 * k, 0.009), at(0.62, a + s * 0.12 * k, 0.009), at(0.6 + 0.24 * k, a, 0.009)], 0.0042, 14, 5), k < 1 ? '#fff3d6' : color);
    }
    b.add(() => tube(Array.from({ length: 49 }, (_, i) => at(1, (i / 48) * Math.PI * 2, 0.002)), 0.0075, 96, 6), gold);
    for (let i = 0; i < 30; i++) { const [x, y, z] = at(1, (i / 30) * Math.PI * 2, 0.012); b.add(() => ball(0.0125, 8), [red, '#fff3d6', green][i % 3]!, { x: x * 1.02, y, z: z * 1.02 }); }
    b.add(ring(0.172, 0.0085, 48), red, { y: 0.018, rx: Math.PI / 2 });
    b.add(ring(0.1695, 0.0062, 48), gold, { y: 0.034, rx: Math.PI / 2 });
    chinStrap(b, skull, '#fff3d6', 0.0042);
});

/** 舞獅的頭：大眼睛、額頭一面鏡子、鼻子上捲捲的，整圈鑲白毛 */
export const lionHat: Hat = hat({ up: 0.05, tilt: 0.16 }, (b) => {
    const [red, gold, fur] = ['#e0301e', '#ffc93c', '#fffaf0'];
    const HEAD = new Round([[0.184, -0.006], [0.196, 0.03], [0.2, 0.075], [0.188, 0.125], [0.152, 0.168], [0.095, 0.194], [0.045, 0.203], [0.001, 0.205]]);
    b.add(() => HEAD.shell(48), red, {}, 'matte', lit);
    /** 一撮一撮的毛 */
    const tuft = (side: number, y: number, r: number, color = fur) => b.add(() => ball(r, 9).applyMatrix4(HEAD.on(side, y, r * 0.35)), color, {}, 'matte', () => 0.95);
    for (let i = 0; i < 44; i++) tuft((i / 44) * Math.PI * 2, 0.006 + (i % 2) * 0.012, 0.0215);
    // 背後一道鬃毛
    for (let i = 0; i < 12; i++) for (const s of [-1, 0, 1]) tuft(Math.PI + s * 0.17, 0.05 + i * 0.0125, 0.019, i % 3 === 1 ? gold : fur);
    for (const s of [-1, 1]) {
        const eye = HEAD.on(s * 0.42, 0.082, 0.012);
        for (const [r, z, color] of [[0.047, 0, fur], [0.038, 0.012, gold], [0.0315, 0.02, '#ffffff'], [0.0185, 0.036, '#17110f']] as const) b.add(() => ball(r, 20).scale(1, 1, 0.55).translate(0, 0, z).applyMatrix4(eye), color, {}, r < 0.035 ? 'plastic' : 'matte');
        b.add(() => ball(0.006, 8).translate(0.007, 0.008, 0.046).applyMatrix4(eye), '#ffffff', {}, 'plastic');
        // 眉毛往上翹
        for (let i = 0; i < 6; i++) tuft(s * (0.2 + i * 0.1), 0.135 + Math.sin(i * 0.65) * 0.014, 0.0155, i % 2 ? gold : fur);
        // 耳朵
        b.add(() => ball(0.045, 14).scale(0.62, 1.05, 0.34), gold, { x: s * 0.187, y: 0.142, z: -0.02, rz: s * -0.75 });
        b.add(() => ball(0.031, 12).scale(0.62, 1.05, 0.36), red, { x: s * 0.189, y: 0.142, z: -0.012, rz: s * -0.75 });
    }
    b.add(() => ball(0.033, 16).scale(1.35, 0.85, 0.9).applyMatrix4(HEAD.on(0, 0.044, 0.02)), gold);
    for (const s of [-1, 1]) b.add(() => ball(0.0095, 9).applyMatrix4(HEAD.on(s * 0.09, 0.037, 0.045)), '#17110f');
    b.add(() => ball(0.0245, 18).scale(1, 1, 0.34).applyMatrix4(HEAD.on(0, 0.142, 0.004)), '#dff1f6', {}, 'metal');
    b.add(ring(0.0245, 0.0062, 26).applyMatrix4(HEAD.on(0, 0.142, 0.005)), gold, {}, 'metal');
    b.add(new THREE.ConeGeometry(0.0225, 0.085, 14), gold, { y: 0.232, z: 0.03, rx: 0.3 }, 'plastic');
    b.add(() => ball(0.0165, 10), '#1f9c86', { y: 0.274, z: 0.043 });
});

/** 粽子帽：粽葉包成三角，綁一條棉線，兩顆眼睛 */
export const zongziHat: Hat = hat({ up: 0.052, tilt: 0.1 }, (b) => {
    const [leaf, deep] = ['#6f9a45', '#4f7a35'];
    const cols = 48;
    const rows = 22;
    const pos: number[] = [];
    const dye: number[] = [];
    const index: number[] = [];
    const c = new THREE.Color();
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
        const [a, v] = [(i / cols) * Math.PI * 2, j / rows];
        // 切開來是圓圓的三角形
        const corner = 1 + 0.085 * Math.cos(a * 3);
        const r = 0.19 * corner * (1 - v ** 1.7) ** 0.78 * (1 + 0.05 * Math.sin(v * Math.PI));
        pos.push(Math.sin(a) * r, 0.235 * v, Math.cos(a) * r);
        const vein = Math.abs((((a * 5.4 + v * 5) % 1) + 1) % 1 - 0.5) < 0.09;
        const fold = Math.abs((((a / (Math.PI * 2)) * 3 + v * 0.55) % 1 + 1) % 1 - 0.5) < 0.03;
        dye.push(...c.set(fold ? '#35582a' : vein ? deep : leaf).toArray());
        if (i < cols && j < rows) { const p = j * (cols + 1) + i; index.push(p, p + 1, p + cols + 1, p + 1, p + cols + 2, p + cols + 1); }
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index);
    geo.setAttribute('dye', new THREE.Float32BufferAttribute(dye, 3));
    geo.computeVertexNormals();
    b.add(geo, '#fff', {}, 'plastic');
    const wide = (a: number, y: number, out = 0.004) => { const v = y / 0.235; const r = 0.19 * (1 + 0.085 * Math.cos(a * 3)) * (1 - v ** 1.7) ** 0.78 * (1 + 0.05 * Math.sin(v * Math.PI)) + out; return [Math.sin(a) * r, y, Math.cos(a) * r] as const; };
    for (const y of [0.125, 0.139]) b.add(() => tube(Array.from({ length: 37 }, (_, i) => wide((i / 36) * Math.PI * 2, y + 0.012 * Math.sin((i / 36) * Math.PI * 2 + 1))), 0.0052, 90, 6), '#fff3d6');
    const [kx, ky, kz] = wide(0.9, 0.142, 0.008);
    b.add(() => ball(0.013, 10), '#fff3d6', { x: kx, y: ky, z: kz });
    for (const s of [-1, 1]) {
        b.add(() => tube([[kx, ky, kz], [kx + 0.024 + s * 0.012, ky + 0.018 * s + 0.004, kz + 0.02], [kx + 0.03 + s * 0.02, ky - 0.03, kz + 0.018]], 0.0045, 12, 6), '#fff3d6');
        const [x, y, z] = wide(s * 0.27, 0.074, 0.001);
        b.add(() => ball(0.0135, 12).scale(0.8, 1.1, 0.5), '#17110f', { x, y, z }, 'plastic');
        b.add(() => ball(0.0044, 8), '#ffffff', { x: x + 0.004, y: y + 0.006, z: z + 0.006 }, 'plastic');
        const [cx, cy, cz] = wide(s * 0.46, 0.05, 0.001);
        b.add(() => ball(0.0135, 12).scale(1.1, 0.65, 0.35), '#ff9d8a', { x: cx, y: cy, z: cz, ry: s * 0.46 });
    }
    b.add(() => tube([wide(-0.075, 0.062), wide(0, 0.055, 0.005), wide(0.075, 0.062)], 0.0032, 10, 6), '#17110f');
});

/** 中秋節剝下來的柚子皮：五瓣往外翻，頂上留著蒂頭 */
export const pomeloHat: Hat = hat({ up: 0.074, tilt: 0.12 }, (b) => {
    const [rind, pith] = ['#b9cf45', '#fbf7dc'];
    const petals = 5;
    for (const inside of [false, true]) {
        const cols = petals * 14;
        const rows = 18;
        const pos: number[] = [];
        const index: number[] = [];
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
            const [u, v] = [i / cols, j / rows];
            // 兩瓣中間割開，越往下縫越大
            const f = ((u * petals) % 1) - 0.5;
            const gap = Math.max(0, v - 0.42) / 0.58;
            const a = ((Math.floor(Math.min(petals - 0.001, u * petals)) + 0.5 + f * (1 - 0.42 * gap ** 1.5) + (i === cols ? 0.0 : 0)) / petals) * Math.PI * 2;
            const phi = lerp(0.04, 1.56, v);
            const flip = 0.055 * Math.max(0, v - 0.72) ** 1.4 * 8;
            const r = 0.186 * Math.sin(phi) + flip - (inside ? 0.011 : 0);
            pos.push(Math.sin(a) * r, 0.142 * Math.cos(phi) + 0.022 * Math.exp(-((v / 0.16) ** 2)) + flip * 0.35 - (inside ? 0.011 : 0), Math.cos(a) * r);
            if (i < cols && j < rows && !((i + 1) % 14 === 0 && v > 0.42)) { const p = j * (cols + 1) + i; index.push(...(inside ? [p, p + 1, p + cols + 1, p + 1, p + cols + 2, p + cols + 1] : [p, p + cols + 1, p + 1, p + 1, p + cols + 1, p + cols + 2])); }
        }
        const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index);
        geo.computeVertexNormals();
        b.add(geo, inside ? pith : rind, {}, inside ? 'matte' : 'plastic', inside ? undefined : lit);
    }
    b.add(() => tube([[0, 0.158, 0], [0.004, 0.18, 0.002], [0.014, 0.196, 0.004]], 0.0085, 8, 7), '#7a6a38');
    for (const [a, k] of [[0.6, 1], [2.6, 0.8]] as const) b.add(() => ball(0.034 * k, 12).scale(1.45, 0.16, 0.7), '#4f8a3a', { x: Math.sin(a) * 0.045, y: 0.176, z: Math.cos(a) * 0.045, ry: a - Math.PI / 2, rz: 0.3 });
});
export const noHat: Hat = { press: FREE, put() {} };
