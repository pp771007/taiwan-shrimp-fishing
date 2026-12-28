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
const hat = (sit: Sit, draw: (b: Batch, skull: Skull) => void): Hat => ({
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
    b.add(tube(points, r, 44, 7), color);
}
const lit = (_x: number, y: number) => 0.93 + y * 0.55;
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
    b.add(ball(0.019, 12).scale(1.15, 0.9, 0.8).applyMatrix4(on.on(Math.PI, y, 0.006)), color);
    for (const s of [-1, 1]) b.add(pill(0.0125, long, 8).scale(1, 1, 0.5).translate(0, -long * 0.62, 0).rotateZ(s * 0.42).rotateX(-0.3).applyMatrix4(on.on(Math.PI, y, 0.009)), color);
}

const CAP = new Round([[0.1725, 0], [0.1765, 0.03], [0.172, 0.065], [0.155, 0.101], [0.124, 0.132], [0.082, 0.152], [0.04, 0.1605], [0.001, 0.1625]]);
/** 棒球帽。`back`：反著戴；`more`：帽子上還有別的東西 */
export const cap = (color: string, visorColor: string, back = false, mark?: string, more?: (b: Batch, on: Round) => void): Hat => hat({ up: back ? 0.068 : 0.061, tilt: back ? -0.05 : 0.19 }, (b) => {
    b.add(CAP.shell(44), color, {}, 'matte', lit);
    const seam = `#${new THREE.Color(color).multiplyScalar(0.72).getHexString()}`;
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (mark ? Math.PI / 6 : 0);
        b.add(CAP.cord([[a, 0.004], [a, 0.05], [a, 0.1], [a, 0.158]], 0.0016, { seg: 16, out: 0 }), seam);
    }
    b.add(ball(0.013, 12), visorColor, { y: 0.163, s: [1, 0.6, 1] });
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
    b.add(SCHOOL.shell(44), '#ffcf1f', {}, 'matte', lit);
    brim(b, '#ffcf1f', [[0.166, 0.003], [0.19, 0.001], [0.218, -0.007], [0.238, -0.018]]);
    b.add(SCHOOL.belt(0.006, 0.034, 0.0028, 44), '#2f5fa8');
    b.add(ball(0.011, 12), '#ffcf1f', { y: 0.161, s: [1, 0.6, 1] });
});

const BUCKET = new Round([[0.176, 0], [0.173, 0.04], [0.166, 0.082], [0.153, 0.112], [0.122, 0.13], [0.06, 0.136], [0.001, 0.137]]);
export const bucketHat: Hat = hat({ up: 0.066, tilt: 0.14 }, (b) => {
    b.add(BUCKET.shell(44), '#c8b27d', {}, 'matte', lit);
    brim(b, '#c8b27d', [[0.17, 0.003], [0.193, -0.003], [0.225, -0.017], [0.248, -0.033]]);
    b.add(BUCKET.belt(0.007, 0.036, 0.0028, 44), '#5d6b45');
});

const BAMBOO = new Round([[0.318, -0.018], [0.245, 0.016], [0.165, 0.062], [0.085, 0.112], [0.03, 0.146], [0.001, 0.153]]);
/** 斗笠：一圈一圈的篾條，裡面看得到比較暗的那一面 */
export const bambooHat: Hat = hat({ up: 0.062, tilt: 0.08 }, (b, skull) => {
    b.add(BAMBOO.shell(48), '#e2c481', {}, 'matte', lit);
    b.add(lathe([[0.02, 0.128], [0.165, 0.048], [0.245, 0.006], [0.312, -0.02]], 48), '#c9a45c', {}, 'matte', () => 0.8);
    b.add(BAMBOO.cord(circle(-0.0165), 0.0055, { loop: true, seg: 72 }), '#b98d49');
    for (const y of [0.018, 0.058, 0.1]) b.add(BAMBOO.cord(circle(y), 0.0034, { loop: true, seg: 60 }), '#a97f3e');
    chinStrap(b, skull, '#d6231c', 0.0045);
});
const circle = (y: number) => Array.from({ length: 13 }, (_, i) => [(i / 12) * Math.PI * 2, y] as const);

const CLOTH = new Round([[0.1715, 0], [0.172, 0.03], [0.165, 0.065], [0.146, 0.099], [0.113, 0.126], [0.07, 0.142], [0.034, 0.148], [0.001, 0.1495]]);
/** 廚房的頭巾，後面打結 */
export const headcloth: Hat = hat({ up: 0.055, tilt: 0.1 }, (b) => {
    b.add(CLOTH.shell(40), '#3b8bdb', {}, 'matte', lit);
    b.add(CLOTH.belt(0.001, 0.044, 0.004, 40), '#2f7fd0');
    knot(b, '#2f7fd0', CLOTH, 0.02, 0.05);
});

const TOQUE = new Round([[0.174, 0], [0.1765, 0.03], [0.1755, 0.058], [0.186, 0.078], [0.212, 0.104], [0.222, 0.138], [0.206, 0.172], [0.162, 0.196], [0.09, 0.208], [0.001, 0.211]]);
const PLEATS = 14;
/** 廚師帽：底下一圈漿得硬硬的，上面蓬起來，一褶一褶的 */
export const toque: Hat = hat({ up: 0.06, tilt: 0.1 }, (b) => {
    const cloth = '#fbfaf4';
    b.add(TOQUE.shell(56), cloth, {}, 'matte', lit);
    b.add(TOQUE.belt(0.001, 0.06, 0.004, 48), cloth);
    for (let i = 0; i < PLEATS; i++) {
        const a = (i / PLEATS) * Math.PI * 2;
        b.add(TOQUE.cord([[a, 0.062], [a, 0.1], [a, 0.14], [a, 0.182]], 0.0022, { seg: 16, out: 0 }), '#cfd0cc');
    }
});

const HELMET = new Round([[0.188, -0.004], [0.1925, 0.03], [0.188, 0.075], [0.168, 0.122], [0.132, 0.159], [0.085, 0.181], [0.04, 0.1905], [0.001, 0.1925]]);
/** 半罩安全帽 */
export const helmet = (color: string, stripe: string): Hat => hat({ up: 0.05, tilt: 0.15 }, (b, skull) => {
    b.add(HELMET.shell(48), color, {}, 'plastic');
    b.add(HELMET.belt(0.018, 0.042, 0.0022, 48), stripe, {}, 'plastic');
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
export const winBand: Hat = {
    press: (y, z) => 1.03 + Math.max(0, Math.abs(y * Math.cos(BAND_TILT) - z * Math.sin(BAND_TILT) - 0.073) - 0.024) * 6,
    put: (b) => headband(b, '#f8f5ea', 1.062, { tilt: BAND_TILT, sun: '#e02a1c' }),
};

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
        b.add(ball(0.0125, 12), i % 2 ? '#3f8cff' : '#e02a3c', out(TALL.high + 0.004, -0.002), 'plastic');
        b.add(ball(i ? 0.0095 : 0.0135, 12), i ? '#fff1c4' : '#e02a3c', { ...out(0.0165, 0.001), s: [1, 1, 0.6] }, 'plastic');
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
            b.add(ball(0.068 - t * 0.03, 20), shell[i % 2]!, { ...top(0.66 - t * 1.62, 0.006 + flip), s: [1, 0.86, 0.8] });
        }
        const end = top(-1.03, 0.068);
        for (const [x, turn] of [[-0.032, 0.62], [0.032, -0.62], [0, 0]] as const) b.add(ball(0.03, 14), '#ff6a30', { x, y: end.y + (x ? 0.004 : 0.014), z: end.z - 0.016, s: [0.72, 1.35, 0.3], rz: turn, rx: -0.55 });
        // 額頭上那根尖尖的劍
        b.add(new THREE.ConeGeometry(0.013, 0.062, 10), '#ff6a30', { ...top(0.93, 0.063), rx: 1.75 });
        for (const s of [-1, 1]) {
            b.add(ball(0.0135, 12), '#17110f', top(0.88, 0.043, s * 0.041), 'plastic');
            b.add(tube([[s * 0.021, 0.147, 0.203], [s * 0.07, 0.205, 0.265], [s * 0.155, 0.255, 0.21], [s * 0.21, 0.25, 0.1]], 0.0048, 20, 6), '#ffd9a8');
            b.add(tube([[s * 0.045, 0.13, 0.165], [s * 0.098, 0.12, 0.178], [s * 0.126, 0.139, 0.196]], 0.0105, 14, 8), '#3f8cff');
            for (const [k, dy] of [[1, 0.012], [0.72, -0.008]] as const) b.add(ball(0.019 * k, 12), '#3f8cff', { x: s * 0.133, y: 0.147 + dy, z: 0.205, s: [0.72, 0.8, 1.5], rx: -0.35 });
        }
    },
};
export const noHat: Hat = { press: FREE, put() {} };
