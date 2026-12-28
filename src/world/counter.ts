/** 櫃台：玻璃櫃、收銀機、電子秤、餌盤、公用竿、招財貓；回蝦的時候老闆秤蝦、收走、開抽屜、把錢遞過來 */
import * as THREE from 'three';
import type { ColorId } from '../engine/balance.ts';
import type { Catch } from '../engine/fishing.ts';
import { Digits } from './digits.ts';
import { Batch, ball, box, canvasTexture, cyl, finish, lathe, lerp, matte, pill, placed, ring, scatter, smooth01, texturedPlane, tube, type Place } from './kit.ts';
import { COUNTER, FLOOR_Y, PALLETS } from './layout.ts';
import type { Person } from './people.ts';
import { shoalGeometry } from './shrimp.ts';
import { FONT } from './signs.ts';

/** 走到哪裡才上下一階：腳尖伸得到階梯裡面，太早下去、太晚上來都會插進木頭 */
const STEP_M = { clear: 0.2, over: 0.12 };
/** 櫃台後面 `x` 那裡，腳踩的地方比地板高多少 */
export function deck(x: number): number {
    const down = (edge: number) => smooth01((x - edge - STEP_M.clear) / STEP_M.over);
    return PALLETS.h * (2 - down(PALLETS.top) - down(PALLETS.out));
}
/** 櫃台連老闆站的地方，點到哪裡都算點到櫃台 */
const DESK = new THREE.Box3(
    new THREE.Vector3(COUNTER.x - COUNTER.w / 2, FLOOR_Y, PALLETS.z - PALLETS.d / 2),
    new THREE.Vector3(COUNTER.x + COUNTER.w / 2, FLOOR_Y + 1.52, COUNTER.z + COUNTER.d / 2),
);
export const onCounter = (eye: THREE.Vector3, way: THREE.Vector3): boolean => new THREE.Ray(eye, way).intersectsBox(DESK);
const BOSS_X = COUNTER.x + 0.02;
/** 老闆站的地方。多高是從踩的東西算出來的 */
export const BOSS_AT = { x: BOSS_X, y: deck(BOSS_X), z: COUNTER.z - 0.56 };
/** 桌面多高 */
const TOP = FLOOR_Y + COUNTER.h + 0.005;
/**
 * 桌上的東西擺哪裡，從櫃台正中間算。直的手機只看得到中間一公尺出頭，收銀機和秤都要在裡面。
 * 收銀機的按鍵和抽屜朝老闆，客人看背面那片數字：正面朝客人的話，老闆得把手繞過機器去按
 */
const TILL = { x: -0.385, z: -0.09, ry: Math.PI - 0.22 };
/** 背面那片數字轉幾弧度、往上仰幾弧度，才正對著客人的眼睛 */
const GUEST = { turn: 0.3, tilt: -0.42 };
const SCALE = { x: 0.37, z: -0.02 };
const BAIT = { x: -0.01, z: 0.2 };
const CAT = { x: 0.8, z: -0.03 };
const RODS = { x: -0.95, z: 0.06 };
/** 把錢遞到哪裡 */
const GIVE = { x: 0.06, y: 0.19, z: -0.04 };
/** 老闆弄收銀機的時候身體轉過去幾弧度 */
const TWIST = 0.42;
/** 收銀機的面板往前斜幾弧度 */
const SLOPE = 0.532;
const PAN_Y = 0.115;
const BASKET = { r: 0.135, h: 0.085 };
/** 籃子裡最多擺幾隻，再多也是一籃 */
const HEAP = 16;
/** 數字最多幾位 */
const PLACES = 5;

/** 回蝦的每一步在第幾秒 */
const CUE = { drop: 0.42, read: 1.05, grab: 1.2, away: 1.5, gone: 1.66, ring: 1.6, take: 1.95, pay: 2.45, shut: 2.8, end: 3.1 } as const;
export type Beat = 'drop' | 'read' | 'ring' | 'pay' | 'shut' | 'end';
const BEATS: readonly Beat[] = ['drop', 'read', 'ring', 'pay', 'shut', 'end'];
export interface Deal {
    /** 空的：不用秤，直接給錢 */
    net: readonly Catch[];
    g: number;
    total: number;
}

/** 照著 [時間, 數值] 順順地走過去 */
function along(k: number, keys: readonly (readonly [number, number])[]): number {
    const i = keys.findIndex(([at]) => at > k);
    if (i < 1) return (i < 0 ? keys.at(-1)! : keys[0]!)[1];
    const [[a, from], [b, to]] = [keys[i - 1]!, keys[i]!];
    return lerp(from, to, smooth01((k - a) / (b - a)));
}

const TINT: Record<ColorId, string> = { white: '#ffffff', pink: '#ffb3cb', black: '#4a4f5c', gold: '#ffd05a' };

/** 印著字的小牌子 */
function label(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, px = 900): THREE.Mesh {
    const [pw, ph] = [Math.round(w * px), Math.round(h * px)];
    return texturedPlane(w, h, canvasTexture(pw, ph, (g) => {
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        draw(g, pw, ph);
    }));
}
const put = (o: THREE.Object3D, p: Place): THREE.Object3D => {
    o.applyMatrix4(placed(p));
    return o;
};

/** 木頭櫃台，前面是玻璃櫃：浮標、釣鉤、線、零食 */
function body(b: Batch, group: THREE.Group): void {
    const { w, d, h } = COUNTER;
    const wood = (x: number) => 0.88 + 0.12 * Math.sin(x * 34) * Math.sin(x * 9);
    const [low, high] = [0.44, h - 0.1];
    const deep = 0.23;
    b.origin({ x: COUNTER.x, y: FLOOR_Y, z: COUNTER.z });
    b.add(box(w, low, d, 0.02), '#b5774a', { y: low / 2 }, 'matte', wood);
    b.add(box(w, h - high - 0.04, d, 0.015), '#b5774a', { y: (high + h - 0.04) / 2 }, 'matte', wood);
    b.add(box(w, high - low + 0.02, d - deep, 0), '#e8f1ec', { y: (low + high) / 2, z: -deep / 2 });
    b.add(box(w - 0.12, 0.26, 0.03, 0.01), '#8d5632', { y: 0.22, z: d / 2 });
    b.add(box(w + 0.02, 0.07, d + 0.02, 0.01), '#5d3a22', { y: 0.035 });
    b.add(box(w + 0.08, 0.05, d + 0.08, 0.02), '#f2ead6', { y: h - 0.02 }, 'plastic');
    b.add(box(w + 0.085, 0.014, d + 0.085, 0.006), '#c0392b', { y: h - 0.035 }, 'plastic');
    // 玻璃櫃的框、隔層、上面那條燈
    const face = d / 2 - 0.008;
    for (const x of [-w / 2 + 0.03, -0.4, 0.4, w / 2 - 0.03]) b.add(box(Math.abs(x) > 1 ? 0.06 : 0.022, high - low, Math.abs(x) > 1 ? deep : 0.022, 0.004), '#c9d2d2', { x, y: (low + high) / 2, z: Math.abs(x) > 1 ? d / 2 - deep / 2 : face }, 'metal');
    for (const y of [low + 0.008, high - 0.008]) b.add(box(w, 0.022, 0.024, 0.004), '#c9d2d2', { y, z: face }, 'metal');
    b.add(box(w - 0.12, 0.012, 0.02, 0), '#fff8e2', { y: high - 0.012, z: d / 2 - 0.05 }, 'glow');
    const mid = (low + high) / 2 + 0.01;
    b.add(box(w - 0.12, 0.008, deep - 0.05, 0), '#bfe0dc', { y: mid, z: d / 2 - deep / 2 }, 'plastic');

    const rnd = scatter(23);
    const back = d / 2 - deep;
    const pick = <T>(list: readonly T[]) => list[Math.floor(rnd() * list.length)]!;
    // 左邊：一排立著的浮標、掛著的釣鉤
    for (let i = 0; i < 9; i++) {
        const [x, c] = [-1.02 + i * 0.066, ['#e2463c', '#f0b52b', '#2f9a63', '#2f7fd0'][i % 4]!];
        b.add(pill(0.012, 0.03, 8), c, { x, y: mid + 0.062, z: back + 0.12 }, 'plastic');
        b.add(cyl(0.0122, 0.0122, 0.01, 12), '#fffaf0', { x, y: mid + 0.066, z: back + 0.12 }, 'plastic');
        b.add(cyl(0.0022, 0.0022, 0.13, 6), '#fffaf0', { x, y: mid + 0.075, z: back + 0.12 }, 'plastic');
        b.add(ball(0.006, 8), c, { x, y: mid + 0.142, z: back + 0.12 }, 'plastic');
    }
    b.add(box(0.62, 0.02, 0.05, 0.006), '#8d5632', { x: -0.756, y: mid + 0.014, z: back + 0.12 });
    for (let i = 0; i < 8; i++) {
        const x = -1.02 + i * 0.077;
        b.add(box(0.062, 0.1, 0.006, 0.003), ['#f7c93a', '#fffaf0', '#e2463c', '#2f7fd0'][i % 4]!, { x, y: low + 0.07, z: back + 0.11, rx: -0.12 });
        b.add(box(0.044, 0.052, 0.004, 0), '#eaf3f3', { x, y: low + 0.058, z: back + 0.1155, rx: -0.12 }, 'plastic');
        b.add(ring(0.011, 0.0022, 12, Math.PI * 1.25), '#6d7a80', { x, y: low + 0.054, z: back + 0.12, rz: -2.6 }, 'metal');
        b.add(cyl(0.0022, 0.0022, 0.022, 6), '#6d7a80', { x: x + 0.011, y: low + 0.068, z: back + 0.12 }, 'metal');
    }
    // 釣鉤一包一包插在木條的溝裡
    b.add(box(0.62, 0.03, 0.05, 0.006), '#8d5632', { x: -0.756, y: low + 0.013, z: back + 0.104 });
    // 中間：零食和泡麵
    for (let i = 0; i < 6; i++) {
        const [x, c] = [-0.31 + i * 0.124, ['#e2463c', '#f0a02b', '#7fb63a', '#e2463c', '#8a5bc0', '#2f9fd0'][i]!];
        b.add(ball(0.05, 12), c, { x, y: mid + 0.076, z: back + 0.1, rx: -0.14, rz: (rnd() - 0.5) * 0.16, s: [0.98, 1.34, 0.5] }, 'plastic');
        for (const s of [-1, 1]) b.add(box(0.078, 0.013, 0.007, 0.002), c, { x, y: mid + 0.077 + s * 0.066, z: back + 0.1 - s * 0.009 }, 'plastic');
        b.add(ball(0.026, 8), '#fff6d8', { x, y: mid + 0.08, z: back + 0.1235, rx: -0.14, s: [1.05, 0.9, 0.16] });
    }
    for (let i = 0; i < 7; i++) {
        const [x, c] = [-0.33 + i * 0.11, ['#d6382c', '#f0b52b', '#2f9a63'][i % 3]!];
        for (let k = 0; k < (i % 3 === 1 ? 1 : 2); k++) {
            b.add(cyl(0.046, 0.036, 0.07, 14), '#fffaf0', { x, y: low + 0.035 + k * 0.076, z: back + 0.1 }, 'plastic');
            b.add(cyl(0.0445, 0.0405, 0.034, 14), c, { x, y: low + 0.035 + k * 0.076, z: back + 0.1012 }, 'plastic');
            b.add(cyl(0.048, 0.048, 0.006, 14), '#e6e0d0', { x, y: low + 0.072 + k * 0.076, z: back + 0.1 }, 'plastic');
        }
    }
    // 右邊：線軸、鉛錘罐、手套、小電池燈
    for (let i = 0; i < 6; i++) {
        const [x, c] = [0.5 + i * 0.1, pick(['#4fc3d9', '#f0b52b', '#f28bb1', '#8fd06a'])];
        b.add(cyl(0.026, 0.026, 0.05, 18), c, { x, y: mid + 0.046, z: back + 0.11, rx: Math.PI / 2 }, 'plastic');
        for (const s of [-1, 1]) b.add(cyl(0.04, 0.04, 0.007, 20), '#2b3138', { x, y: mid + 0.046, z: back + 0.11 + s * 0.027, rx: Math.PI / 2 }, 'plastic');
        b.add(cyl(0.014, 0.014, 0.004, 14), '#fffaf0', { x, y: mid + 0.046, z: back + 0.1435, rx: Math.PI / 2 }, 'plastic');
    }
    for (let i = 0; i < 5; i++) {
        const x = 0.51 + i * 0.12;
        b.add(cyl(0.04, 0.04, 0.074, 18), '#dfeeee', { x, y: low + 0.037, z: back + 0.1 }, 'plastic');
        b.add(cyl(0.0405, 0.0405, 0.034, 18), ['#e2463c', '#2f7fd0', '#f0b52b'][i % 3]!, { x, y: low + 0.033, z: back + 0.1 }, 'plastic');
        b.add(cyl(0.043, 0.043, 0.018, 18), '#39424a', { x, y: low + 0.081, z: back + 0.1 }, 'plastic');
    }
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, high - low), matte({
        transparent: true, depthWrite: false, map: canvasTexture(512, 88, (g) => {
            g.fillStyle = 'rgba(200,238,236,.13)';
            g.fillRect(0, 0, 512, 88);
            g.fillStyle = 'rgba(255,255,255,.26)';
            for (const [x, wide] of [[34, 26], [70, 8], [214, 34], [260, 9], [392, 28], [430, 8]] as const) {
                g.beginPath();
                g.moveTo(x + 40, 0);
                g.lineTo(x + 40 + wide, 0);
                g.lineTo(x + wide, 88);
                g.lineTo(x, 88);
                g.fill();
            }
        }),
    }));
    glass.position.set(COUNTER.x, FLOOR_Y + (low + high) / 2, COUNTER.z + d / 2 + 0.004);
    group.add(glass);
}

/** 一塊木棧板，`x` 從哪裡到哪裡：上面五條板子，底下三排墩子 */
function pallet(b: Batch, from: number, to: number, y: number, seed: number): void {
    const { h, d, z } = PALLETS;
    const rnd = scatter(seed);
    const w = to - from;
    const [plank, block] = [0.022, h - 0.066];
    const wood = () => ['#d2a56c', '#c99a60', '#dab07a', '#c39157'][Math.floor(rnd() * 4)]!;
    b.origin({ x: (from + to) / 2, y: FLOOR_Y + y, z });
    const grain = (x: number, _y: number, at: number) => 0.94 + 0.06 * Math.sin(x * 9 + at * 130);
    for (let i = 0; i < 5; i++) b.add(box(w, plank, d / 5 - 0.016, 0.004), wood(), { y: h - plank / 2, z: ((i - 2) * d) / 5 }, 'matte', grain);
    for (const s of [-1, 0, 1]) {
        const x = s * (w / 2 - 0.05);
        b.add(box(0.09, plank, d - 0.01, 0.004), wood(), { x, y: h - plank * 1.5 }, 'matte', () => 0.9);
        for (const k of [-1, 0, 1]) b.add(box(0.09, block, 0.09, 0.004), wood(), { x, y: plank + block / 2, z: k * (d / 2 - 0.053) }, 'matte', () => 0.84);
    }
    for (const k of [-1, 0, 1]) b.add(box(w - 0.004, plank, 0.09, 0.004), wood(), { y: plank / 2, z: k * (d / 2 - 0.053) }, 'matte', () => 0.84);
}

/** 收銀機背面給客人看的那片，往外 `out` 公尺 */
const guest = (out: number): Place => {
    const turn = Math.PI + GUEST.turn;
    const flat = Math.cos(GUEST.tilt) * out;
    return { x: Math.sin(turn) * flat - 0.04, y: 0.36 - Math.sin(GUEST.tilt) * out, z: -0.15 + Math.cos(turn) * flat, ry: turn, rx: GUEST.tilt };
};
/** 收銀機的機身，斜面上兩排數字鍵、一排彩色鍵 */
function register(b: Batch): void {
    const red = '#d9503e';
    const dark = '#2b3138';
    b.add(box(0.36, 0.1, 0.33, 0.014), '#8b2f27', { y: 0.052 }, 'plastic');
    b.add(box(0.325, 0.07, 0.012, 0), '#17120f', { y: 0.054, z: 0.161 });
    // 側面看是一個斜坡加後面一塊高的
    const side = new THREE.Shape();
    ([[-0.15, 0], [0.15, 0], [0.15, 0.2], [0.03, 0.2], [0.012, 0.135], [-0.15, 0.034]] as const).forEach(([x, y], i) => (i ? side.lineTo(x, y) : side.moveTo(x, y)));
    const wedge = new THREE.ExtrudeGeometry(side, { depth: 0.31, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3, curveSegments: 2 }).translate(0, 0, -0.155).rotateY(Math.PI / 2);
    b.add(wedge, red, { y: 0.11 }, 'plastic');
    // 螢幕的黑框、出單口
    b.add(box(0.27, 0.075, 0.014, 0.006), dark, { y: 0.272, z: -0.014, rx: -0.1 }, 'plastic');
    b.add(box(0.13, 0.01, 0.04, 0.004), dark, { x: 0.075, y: 0.322, z: -0.09 }, 'plastic');
    // 背面：散熱孔、給客人看的數字、一張「滿」
    for (let i = 0; i < 5; i++) b.add(box(0.1, 0.006, 0.006, 0), dark, { x: 0.075, y: 0.135 + i * 0.013, z: -0.161 });
    b.add(box(0.05, 0.05, 0.05, 0.01), dark, { y: 0.318, z: -0.13 }, 'plastic');
    b.add(box(0.276, 0.082, 0.03, 0.01), dark, guest(0), 'plastic');
    // 吐出來的發票，越上面越往後捲
    let [y, z] = [0.322, -0.09];
    for (let i = 0; i < 6; i++) {
        const lean = -0.08 - i * 0.2;
        b.add(box(0.075, 0.024, 0.002, 0), '#fffdf5', { x: 0.075, y: y + Math.cos(lean) * 0.012, z: z + Math.sin(lean) * 0.012, rx: lean });
        if (i > 0) b.add(box(i % 2 ? 0.05 : 0.036, 0.003, 0.0012, 0), '#7a7f86', { x: 0.071, y: y + Math.cos(lean) * 0.012, z: z + Math.sin(lean) * 0.012 + 0.0018, rx: lean });
        y += Math.cos(lean) * 0.023;
        z += Math.sin(lean) * 0.023;
    }
    // 斜面：往下是 (0, -sin, cos)，往外是 (0, cos, sin)
    const [sin, cos] = [Math.sin(SLOPE), Math.cos(SLOPE)];
    const on = (x: number, down: number, out: number): Place => ({ x, y: 0.208 - sin * down + cos * out, z: 0.068 + cos * down + sin * out, rx: SLOPE });
    b.add(box(0.294, 0.008, 0.156, 0.003), dark, on(0, 0, 0.004), 'plastic');
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 6; col++) {
            const pay = col === 5 && row >= 2;
            if (pay && row === 3) continue;
            const color = col < 3 ? '#fbf5e4' : col === 3 ? '#f7c93a' : col === 4 ? '#5fb7d9' : pay ? '#3fae5c' : '#f08a5a';
            b.add(box(0.036, 0.016, pay ? 0.068 : 0.028, 0.005), color, on(-0.112 + col * 0.045, -0.056 + row * 0.0375 + (pay ? 0.0187 : 0), 0.013), 'plastic');
        }
    }
    b.add(cyl(0.012, 0.012, 0.01, 16), '#e8c25a', { x: 0.155, y: 0.15, z: 0.112, rx: Math.PI / 2 }, 'metal');
}

/** 會彈出來的抽屜：前面一片、裡面一格一格的錢 */
function drawer(): THREE.Group {
    const b = new Batch();
    b.add(box(0.335, 0.078, 0.016, 0.006), '#b23b30', { y: 0.054, z: 0.172 }, 'plastic');
    b.add(box(0.11, 0.014, 0.018, 0.006), '#e6ecec', { y: 0.066, z: 0.185 }, 'metal');
    b.add(cyl(0.01, 0.01, 0.008, 14), '#e8c25a', { x: 0.125, y: 0.056, z: 0.181, rx: Math.PI / 2 }, 'metal');
    b.add(box(0.31, 0.008, 0.2, 0), '#3b3f45', { y: 0.024, z: 0.066 });
    for (const x of [-0.152, -0.076, 0, 0.076, 0.152]) b.add(box(0.005, 0.044, 0.2, 0), '#565c63', { x, y: 0.046, z: 0.066 });
    ['#e08a78', '#7fa6dc', '#c9a06a', '#8fc48a'].forEach((c, i) => {
        for (let k = 0; k < 3; k++) b.add(box(0.064, 0.005, 0.12, 0.001), c, { x: -0.114 + i * 0.076, y: 0.032 + k * 0.007, z: 0.08, ry: (k - 1) * 0.03 });
    });
    return b.build(false);
}

function scale(b: Batch): void {
    b.add(box(0.34, 0.066, 0.29, 0.024, 3), '#eef2f0', { y: 0.043 }, 'plastic');
    for (const x of [-0.13, 0.13]) for (const z of [-0.1, 0.1]) b.add(cyl(0.018, 0.02, 0.012, 12), '#2b3138', { x, y: 0.006, z });
    b.add(cyl(0.03, 0.045, 0.04, 18), '#c3cccd', { y: 0.088 }, 'metal');
    // 給客人看的那一面：斜的黑面板，數字旁邊三顆鈕
    b.add(box(0.31, 0.07, 0.05, 0.012, 3), '#dfe6e3', { y: 0.046, z: 0.148, rx: -0.34 }, 'plastic');
    b.add(box(0.284, 0.052, 0.006, 0.003), '#141c1a', { y: 0.0545, z: 0.1735, rx: -0.34 }, 'plastic');
    // 老闆那一面也有一排數字
    b.add(box(0.21, 0.05, 0.012, 0.004), '#141c1a', { y: 0.046, z: -0.146 }, 'plastic');
}

/** 白鐵盤。用會反光的金屬，招牌的紅整片映上來會變成粉紅色 */
function pan(): THREE.Group {
    return new Batch()
        .add(lathe([[0, 0], [0.05, 0], [0.165, 0.004], [0.187, 0.02], [0.194, 0.022], [0.194, 0.027], [0.184, 0.026], [0.162, 0.01], [0, 0.007]], 40), '#b9c3c5')
        .add(ring(0.1, 0.0016, 40), '#98a4a7', { y: 0.0085, rx: Math.PI / 2 })
        .build(false);
}

/** 裝蝦的塑膠籃 */
function basket(): THREE.Group {
    const b = new Batch();
    const { r, h } = BASKET;
    const c = '#f4bd2e';
    b.add(cyl(r * 0.76, r * 0.76, 0.006, 28), c, { y: 0.006 }, 'plastic');
    for (const [y, k] of [[0.01, 0.77], [h * 0.5, 0.89], [h, 1.0]] as const) b.add(ring(r * k, y === h ? 0.007 : 0.004, 32), c, { y, rx: Math.PI / 2 }, 'plastic');
    for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const [x, z] = [Math.cos(a), Math.sin(a)];
        b.add(tube([[x * r * 0.77, 0.008, z * r * 0.77], [x * r * 0.89, h * 0.5, z * r * 0.89], [x * r, h, z * r]], 0.0036, 3, 5), c, {}, 'plastic');
    }
    for (const s of [-1, 1]) b.add(ring(0.034, 0.006, 14, Math.PI), c, { x: s * (r + 0.004), y: h, rx: Math.PI / 2, rz: -s * Math.PI / 2 }, 'plastic');
    return b.build(false);
}

/** 餌：碎冰上三個小白盒，看得到裡面裝什麼 */
function bait(b: Batch): void {
    const rnd = scatter(6);
    b.add(box(0.36, 0.012, 0.17, 0.005), '#2f7fd0', { y: 0.007 }, 'plastic');
    for (const s of [-1, 1]) {
        b.add(box(0.36, 0.036, 0.01, 0.004), '#2f7fd0', { y: 0.02, z: s * 0.083 }, 'plastic');
        b.add(box(0.01, 0.036, 0.17, 0.004), '#2f7fd0', { x: s * 0.176, y: 0.02 }, 'plastic');
    }
    for (let i = 0; i < 60; i++) b.add(new THREE.OctahedronGeometry(0.009 + rnd() * 0.006), rnd() > 0.5 ? '#eef8fb' : '#cfe6ef', { x: (rnd() - 0.5) * 0.33, y: 0.018, z: (rnd() - 0.5) * 0.15, rx: rnd() * 3, ry: rnd() * 3 }, 'plastic');
    ([['#8c3b2e', '#a34a38'], ['#f0a58c', '#ffd0bb'], ['#d9973f', '#efbd6a']] as const).forEach((colors, i) => {
        const x = (i - 1) * 0.113;
        b.add(box(0.1, 0.008, 0.122, 0.003), '#fbfaf4', { x, y: 0.026 }, 'plastic');
        for (const s of [-1, 1]) {
            b.add(box(0.1, 0.034, 0.005, 0.002), '#fbfaf4', { x, y: 0.041, z: s * 0.059 }, 'plastic');
            b.add(box(0.005, 0.034, 0.122, 0.002), '#fbfaf4', { x: x + s * 0.048, y: 0.041 }, 'plastic');
        }
        for (let k = 0; k < 14; k++) {
            const at: Place = { x: x + ((k % 3) - 1) * 0.028 + (rnd() - 0.5) * 0.008, y: 0.043 + (k > 8 ? 0.012 : 0) + rnd() * 0.004, z: (Math.floor(k / 3) % 4 - 1.5) * 0.027, ry: rnd() * 3 };
            // 雞肝一塊一塊、蝦肉彎彎的、乾蝦米小小一堆
            if (i === 0) b.add(ball(0.018, 10), colors[k % 2]!, { ...at, s: [1.15, 0.62, 0.85] }, 'plastic');
            else if (i === 1) b.add(ring(0.013, 0.0072, 12, Math.PI * 1.25), colors[k % 2]!, { ...at, rx: Math.PI / 2 }, 'plastic');
            else b.add(ring(0.009, 0.0045, 9, Math.PI * 1.3), colors[k % 2]!, { ...at, rx: Math.PI / 2 + (rnd() - 0.5) * 0.7 });
        }
    });
}

/** 一桶公用竿 */
function rods(b: Batch): void {
    b.add(lathe([[0, 0], [0.105, 0], [0.112, 0.01], [0.134, 0.29], [0.144, 0.294], [0.144, 0.306], [0.126, 0.306], [0.104, 0.02], [0, 0.02]], 28), '#2f7fd0', {}, 'plastic');
    for (const y of [0.05, 0.25]) b.add(ring(0.109 + y * 0.09, 0.003, 28), '#1f5f9f', { y, rx: Math.PI / 2 }, 'plastic');
    const rnd = scatter(9);
    for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const lean = { rx: Math.sin(a) * 0.15 + (rnd() - 0.5) * 0.04, rz: -Math.cos(a) * 0.15 + (rnd() - 0.5) * 0.04 };
        const model = new Batch();
        const c = ['#1f8a5b', '#d4492e', '#2d2d33', '#c79a3a'][i % 4]!;
        model.add(cyl(0.0125, 0.0125, 0.2, 10), '#c9955f', { y: 0.32 });
        model.add(cyl(0.0135, 0.0135, 0.014, 10), '#2d2d33', { y: 0.225 }, 'plastic');
        model.add(cyl(0.0132, 0.0132, 0.02, 10), c, { y: 0.43 }, 'plastic');
        model.add(cyl(0.0034, 0.0095, 0.56, 8), c, { y: 0.72 }, 'plastic');
        for (const y of [0.56, 0.74, 0.92]) model.add(ring(0.008, 0.0016, 10), '#dfe6e6', { y, z: 0.012, rx: Math.PI / 2 }, 'metal');
        b.stamp(model, { x: RODS.x + COUNTER.x + Math.cos(a) * 0.024, y: TOP - 0.17, z: RODS.z + COUNTER.z + Math.sin(a) * 0.024, ...lean });
    }
}

/** 招財貓坐在紅墊子上，回傳會招的那隻手 */
function fortuneCat(group: THREE.Group): THREE.Group {
    const white = '#fffaf0';
    const cat = new Batch();
    cat.add(ball(0.115, 24), '#c8322b', { y: 0.012, s: [1, 0.2, 0.95] });
    cat.add(ring(0.112, 0.006, 32), '#ffcf33', { y: 0.012, rx: Math.PI / 2, s: [1, 0.95, 1] });
    cat.origin({ y: 0.026 });
    cat.add(lathe([[0, 0], [0.085, 0], [0.097, 0.03], [0.095, 0.06], [0.08, 0.12], [0.05, 0.15], [0, 0.155]], 28), white, {}, 'plastic');
    cat.add(ball(0.078, 26), white, { y: 0.2, s: [1.08, 0.92, 0.95] }, 'plastic');
    for (const s of [-1, 1]) {
        cat.add(new THREE.ConeGeometry(0.03, 0.05, 16), white, { x: s * 0.048, y: 0.265, rz: s * -0.3 }, 'plastic');
        cat.add(new THREE.ConeGeometry(0.018, 0.034, 12), '#e2463c', { x: s * 0.046, y: 0.263, z: 0.014, rz: s * -0.3 });
        cat.add(ball(0.0095, 12), '#1b1b1b', { x: s * 0.028, y: 0.208, z: 0.07, s: [1, 1.4, 0.5] });
        cat.add(ball(0.003, 8), '#ffffff', { x: s * 0.028 + 0.003, y: 0.214, z: 0.0748 }, 'plastic');
        cat.add(ball(0.013, 12), '#ffb3a8', { x: s * 0.05, y: 0.186, z: 0.0565, s: [1, 0.65, 0.35] });
        for (const k of [-1, 0, 1]) cat.add(cyl(0.0011, 0.0011, 0.036, 5), '#5a4a40', { x: s * 0.072, y: 0.191 + k * 0.008, z: 0.047, rz: Math.PI / 2 + s * k * 0.16, ry: s * 0.75 });
        cat.add(pill(0.02, 0.03, 12), white, { x: s * 0.045, y: 0.016, z: 0.075, rx: Math.PI / 2 }, 'plastic');
        cat.add(tube([[0, 0.182, 0.0745], [s * 0.007, 0.177, 0.0745], [s * 0.014, 0.181, 0.0735]], 0.0015, 8, 5), '#5a4a40');
    }
    cat.add(ball(0.006, 10), '#e2463c', { y: 0.187, z: 0.0755, s: [1.3, 0.9, 0.7] });
    cat.add(ring(0.06, 0.011, 28), '#e2263c', { y: 0.148, rx: Math.PI / 2 });
    cat.add(ball(0.016, 14), '#ffcf33', { y: 0.136, z: 0.068 }, 'metal');
    cat.add(cyl(0.05, 0.05, 0.012, 28), '#ffcf33', { y: 0.066, z: 0.094, rx: Math.PI / 2 - 0.2, s: [0.78, 1, 1] }, 'plastic');
    cat.add(ring(0.046, 0.0028, 28), '#d99a1c', { y: 0.0675, z: 0.1, rx: -0.2, s: [0.78, 1, 1] }, 'plastic');
    cat.add(pill(0.021, 0.05, 12), white, { x: 0.07, y: 0.075, z: 0.062, rx: 1.15, rz: 0.3 }, 'plastic');
    const root = cat.build();
    root.position.set(COUNTER.x + CAT.x, TOP, COUNTER.z + CAT.z);
    root.rotation.y = -0.2;
    const coin = label(0.05, 0.06, (g, w, h) => {
        g.fillStyle = '#ffcf33';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#a3261c';
        g.font = `900 ${h * 0.72}px ${FONT.sign}`;
        g.fillText('福', w / 2, h / 2 + 2);
    }, 1600);
    root.add(put(coin, { y: 0.0935, z: 0.1015, rx: -0.2 }));
    const paw = new Batch().add(pill(0.021, 0.07, 12), white, { y: 0.045 }, 'plastic').add(ball(0.028, 16), white, { y: 0.1 }, 'plastic');
    for (const s of [-1, 0, 1]) paw.add(ball(0.0065, 8), '#ffb3a8', { x: s * 0.011, y: 0.112 - Math.abs(s) * 0.004, z: 0.0245, s: [1, 1, 0.5] });
    paw.add(ball(0.01, 10), '#ffb3a8', { y: 0.096, z: 0.0255, s: [1.2, 0.85, 0.4] });
    const arm = paw.build();
    arm.position.set(-0.075, 0.156, 0.01);
    root.add(arm);
    group.add(root);
    return arm;
}

export class Counter {
    readonly root = new THREE.Group();
    onBeat: (beat: Beat) => void = () => {};
    /** 秤的數字在跳：0 剛開始 → 1 到了 */
    onCount: (v: number) => void = () => {};
    private readonly paw: THREE.Group;
    private readonly pan = pan();
    private readonly weight = new Digits(0.186, 0.04, PLACES, '#63ff96');
    private readonly price = new Digits(0.236, 0.052, PLACES, '#ffb648');
    private readonly drawer = drawer();
    private readonly basket = basket();
    private readonly heap: THREE.InstancedMesh;
    private readonly bills: THREE.Group;
    private deal: Deal | null = null;
    private clock = 0;
    private paid = false;
    private counted = 0;

    constructor() {
        const { root } = this;
        const still = new Batch();
        body(still, root);
        const { h, left, top, out } = PALLETS;
        const half = (left + out) / 2;
        pallet(still, left, half - 0.005, 0, 3);
        pallet(still, half + 0.005, out, 0, 8);
        pallet(still, left + 0.03, top, h, 14);
        const here = (p: { x: number; z: number; ry?: number }): Place => ({ x: COUNTER.x + p.x, y: TOP, z: COUNTER.z + p.z, ry: p.ry ?? 0 });
        register(still.origin(here(TILL)));
        scale(still.origin(here(SCALE)));
        bait(still.origin(here(BAIT)));
        rods(still.origin(here(RODS)));
        // 估價單和筆、紅白塑膠袋
        still.origin(here({ x: 0.72, z: 0.21, ry: -0.24 }));
        ['#b5dbe8', '#f6b9c6', '#fbeaa8'].forEach((c, i) => still.add(box(0.13, 0.006, 0.17, 0.001), c, { x: -i * 0.002, y: 0.004 + i * 0.006, z: i * 0.002 }));
        still.add(box(0.13, 0.021, 0.018, 0.002), '#2b4a9a', { y: 0.011, z: -0.078 });
        for (let i = 0; i < 5; i++) still.add(box(0.09, 0.0005, 0.0018, 0), '#d6231c', { x: -0.004, y: 0.0193, z: -0.045 + i * 0.024 });
        still.add(cyl(0.005, 0.005, 0.13, 10), '#2f6fd0', { x: 0.035, y: 0.026, z: 0.02, rz: Math.PI / 2, ry: 0.9 }, 'plastic');
        still.add(new THREE.ConeGeometry(0.005, 0.016, 10), '#e6ecec', { x: -0.0104, y: 0.026, z: 0.0772, rz: Math.PI / 2, ry: 0.9 }, 'metal');
        still.origin({ x: COUNTER.x + COUNTER.w / 2 + 0.06, y: FLOOR_Y + 0.62, z: COUNTER.z + 0.12 });
        for (let i = 0; i < 9; i++) still.add(box(0.012, 0.36 - Math.abs(i - 4) * 0.01, 0.04, 0.004), i % 2 ? '#f5f1ec' : '#e2463c', { z: (i - 4) * 0.035, x: Math.cos((i - 4) * 0.4) * 0.024 });
        // 兩個提把各掛一支釘在櫃台側面的鉤子，鉤子前端往上翹
        for (const s of [-1, 1]) {
            still.add(tube([[0.01, 0.17, s * 0.13], [0.02, 0.27, s * 0.09], [0.012, 0.27, s * 0.05], [0.014, 0.17, s * 0.045]], 0.008, 16, 6), '#e2463c');
            still.add(tube([[-0.062, 0.264, s * 0.07], [0.02, 0.262, s * 0.07], [0.044, 0.268, s * 0.07], [0.05, 0.292, s * 0.07]], 0.0062, 12, 8), '#c9d2d2', {}, 'metal');
            still.add(cyl(0.017, 0.017, 0.006, 14), '#c9d2d2', { x: -0.057, y: 0.264, z: s * 0.07, rz: Math.PI / 2 }, 'metal');
        }
        root.add(still.build());
        this.paw = fortuneCat(root);

        const till = new THREE.Group();
        till.applyMatrix4(placed(here(TILL)));
        // 同一個數字兩面都有：老闆看斜面上面那片，客人看背後那片
        till.add(this.drawer, put(this.price.mesh.clone(), { y: 0.273, z: -0.0045, rx: -0.1 }), put(this.price.mesh, guest(0.0165)));
        const full = label(0.078, 0.078, (g, w, h) => {
            g.fillStyle = '#f7c93a';
            g.fillRect(0, 0, w, h);
            g.strokeStyle = '#c22a1c';
            g.lineWidth = w * 0.05;
            g.strokeRect(w * 0.07, h * 0.07, w * 0.86, h * 0.86);
            g.translate(w / 2, h / 2);
            g.rotate(Math.PI / 4);
            g.fillStyle = '#c22a1c';
            g.font = `900 ${h * 0.6}px ${FONT.sign}`;
            g.fillText('滿', 0, 2);
        }, 2000);
        till.add(put(full, { x: -0.075, y: 0.205, z: -0.1605, ry: Math.PI, rz: Math.PI / 4 }));
        const weigher = new THREE.Group();
        weigher.applyMatrix4(placed(here(SCALE)));
        const unit = label(0.05, 0.026, (g, w, h) => {
            g.fillStyle = '#141c1a';
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#eef2f0';
            g.font = `900 ${h * 0.86}px ${FONT.sign}`;
            g.fillText('公克', w / 2, h / 2 + 2);
        }, 2200);
        weigher.add(this.pan, put(this.weight.mesh.clone(), { y: 0.046, z: -0.1535, ry: Math.PI }), put(this.weight.mesh, { x: -0.036, y: 0.0558, z: 0.177, rx: -0.34 }), put(unit, { x: 0.096, y: 0.0558, z: 0.177, rx: -0.34 }));
        const tub = label(0.15, 0.08, (g, w, h) => {
            g.fillStyle = '#fffaf0';
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#d6231c';
            g.font = `900 ${h * 0.68}px ${FONT.sign}`;
            g.fillText('公用竿', w / 2, h / 2 + 3);
        });
        root.add(put(tub, { x: COUNTER.x + RODS.x + 0.045, y: TOP + 0.15, z: COUNTER.z + RODS.z + 0.124, ry: 0.34, rx: 0.06 }));
        root.add(till, weigher);
        this.pan.position.y = PAN_Y;

        this.heap = new THREE.InstancedMesh(shoalGeometry(), finish('plastic'), HEAP);
        this.heap.frustumCulled = false;
        for (let i = 0; i < HEAP; i++) this.heap.setColorAt(i, new THREE.Color('#ffffff'));
        this.basket.add(this.heap);
        const cash = new Batch();
        ['#e08a78', '#7fa6dc', '#e08a78'].forEach((c, i) => {
            const at: Place = { x: i * 0.012 - 0.012, y: 0.05 + i * 0.004, z: -i * 0.003, rz: (1 - i) * 0.16 };
            cash.add(box(0.07, 0.13, 0.0024, 0.001), c, at);
            cash.add(box(0.05, 0.1, 0.0032, 0.001), '#fff3e2', at);
            cash.add(cyl(0.017, 0.017, 0.004, 16), c, { ...at, rx: Math.PI / 2 });
        });
        this.bills = cash.build(false);
        this.basket.visible = this.bills.visible = false;
        root.add(this.basket, this.bills);
    }

    get busy(): boolean {
        return this.deal !== null;
    }
    set power(k: number) {
        this.weight.power = this.price.power = k;
    }
    /** 錢從哪裡飛出去：老闆遞過來的地方 */
    get cash(): THREE.Vector3 {
        return new THREE.Vector3(COUNTER.x + GIVE.x, TOP + GIVE.y + 0.06, COUNTER.z + GIVE.z);
    }

    begin(deal: Deal): void {
        this.deal = deal;
        // 不用秤的，先高興一下再去開抽屜
        this.clock = deal.net.length ? 0 : CUE.grab - 0.3;
        this.paid = false;
        this.counted = 0;
        this.weight.show(0);
        this.price.show(0);
        const many = Math.min(HEAP, deal.net.length);
        this.heap.count = many;
        deal.net.slice(0, many).forEach((c, i) => this.heap.setColorAt(i, tone(c)));
        this.heap.instanceColor!.needsUpdate = true;
        this.shake(0);
    }

    /** 不看了：錢馬上給 */
    skip(): void {
        if (!this.deal || this.paid) return;
        this.clock = CUE.shut;
        this.pay();
    }
    /** 人走了：東西收好 */
    stop(boss: Person): void {
        if (!this.deal) return;
        this.deal = null;
        this.rest(boss);
    }

    private pay(): void {
        this.paid = true;
        this.onBeat('pay');
    }
    private rest(boss: Person): void {
        this.basket.visible = this.bills.visible = false;
        this.drawer.position.z = 0;
        this.pan.position.y = PAN_Y;
        this.weight.show(0);
        boss.root.position.x = BOSS_AT.x;
        boss.root.rotation.y = 0;
        boss.lean = boss.dip = 0;
        boss.reach(0, null);
        boss.reach(1, null);
    }

    /** 蝦在籃子裡亂動 */
    private shake(t: number): void {
        for (let i = 0; i < this.heap.count; i++) {
            const layer = i < 7 ? 0 : i < 13 ? 1 : 2;
            const a = i * 2.4 + layer;
            const out = i === 0 ? 0 : 0.045 - layer * 0.012;
            const kick = Math.max(0, Math.sin(t * (7 + (i % 5)) + i * 1.9)) ** 6;
            this.heap.setMatrixAt(i, placed({ x: Math.cos(a) * out, y: 0.03 + layer * 0.029 + kick * 0.024, z: Math.sin(a) * out, ry: a + 0.9 + kick * 0.3, rz: kick * 0.5, s: 0.6 }));
        }
        this.heap.instanceMatrix.needsUpdate = true;
    }

    tick(dt: number, t: number, boss: Person): void {
        this.paw.rotation.x = -0.25 + Math.sin(t * 3.2) * 0.5;
        const { deal } = this;
        if (!deal) return;
        const before = this.clock;
        const now = (this.clock += dt);
        for (const beat of BEATS) {
            if (before >= CUE[beat] || now < CUE[beat]) continue;
            if (beat === 'pay') this.pay();
            else if (beat === 'end') {
                this.deal = null;
                this.rest(boss);
                this.onBeat(beat);
                return;
            } else this.onBeat(beat);
        }
        if (deal.net.length) this.weigh(now, t, deal);
        this.price.show(now < CUE.ring ? 0 : deal.total);
        this.drawer.position.z = along(now, [[CUE.ring, 0], [CUE.ring + 0.1, 0.135], [CUE.ring + 0.18, 0.122], [CUE.shut - 0.12, 0.122], [CUE.shut, 0]]);
        this.act(now, boss, deal.net.length > 0);
    }

    /** 籃子從客人這邊放上去、秤的數字往上跳、被老闆拿到櫃台後面 */
    private weigh(now: number, t: number, deal: Deal): void {
        const { basket } = this;
        basket.visible = now < CUE.gone;
        const load = now < CUE.drop ? 0 : now < CUE.grab ? 1 : 0;
        const bounce = load ? Math.exp(-(now - CUE.drop) * 7) * Math.cos((now - CUE.drop) * 26) : 0;
        this.pan.position.y = PAN_Y - load * 0.013 * (1 - bounce);
        const fly = smooth01(now / CUE.drop);
        const away = [[CUE.grab, 0], [CUE.gone, 1]] as const;
        const k = along(now, away);
        basket.position.set(
            COUNTER.x + SCALE.x + lerp(0.16, 0, fly) + k * 0.12,
            TOP + this.pan.position.y + 0.02 + (1 - fly) * 0.16 + Math.sin(fly * Math.PI) * 0.12 + along(now, [[CUE.grab, 0], [CUE.grab + 0.1, 0.045], [CUE.away, 0], [CUE.gone, -0.5]]),
            COUNTER.z + SCALE.z + lerp(0.95, 0, fly) - along(now, [[CUE.grab, 0], [CUE.away, 0.44]]),
        );
        // 落定的時候一邊提把轉到老闆手邊，他的手臂才不用橫過秤盤
        basket.rotation.set((1 - fly) * -0.35 + k * 0.12, 0.4 - fly * 1.25, 0);
        this.shake(t);
        const v = Math.min(1, Math.max(0, (now - CUE.drop - 0.06) / (CUE.read - CUE.drop - 0.1)));
        const shown = Math.round(deal.g * (1 - (1 - v) ** 2.2));
        this.weight.show(now < CUE.grab + 0.1 ? shown : 0);
        if (v > this.counted && v < 1 && Math.floor(v * 12) !== Math.floor(this.counted * 12)) this.onCount(v);
        this.counted = Math.max(this.counted, v);
    }

    private act(now: number, boss: Person, shrimps: boolean): void {
        const at = (p: { x: number; z: number }, x: number, y: number, z: number) => new THREE.Vector3(COUNTER.x + p.x + x, TOP + y, COUNTER.z + p.z + z);
        const early = shrimps ? 1 : 0;
        boss.root.position.x = BOSS_AT.x + along(now, [[0, 0], [0.5, 0.06 * early], [CUE.gone - 0.2, 0.05 * early], [CUE.ring, -0.04], [CUE.take, -0.03], [CUE.pay, 0], [CUE.end, 0]]);
        // 按收銀機、關抽屜的時候身體轉過去，手才是往前伸
        boss.root.rotation.y = along(now, [[CUE.away - 0.2, 0], [CUE.ring, -TWIST], [CUE.take, -TWIST], [CUE.pay - 0.1, 0], [CUE.pay + 0.1, 0], [CUE.shut - 0.1, -TWIST], [CUE.shut, -TWIST], [CUE.end, 0]]);
        boss.lean = along(now, [[0, 0], [CUE.drop, 0.1 * early], [0.75, 0.24 * early], [CUE.grab + 0.1, 0.2 * early], [CUE.ring, 0.16], [CUE.take, 0.12], [CUE.pay - 0.15, 0.3], [CUE.pay + 0.2, 0.05], [CUE.end, 0]]);
        // 低頭看秤，數字停了點兩下頭
        boss.dip = along(now, [[0, 0], [CUE.drop, 0.16 * early], [0.7, 0.3 * early], [CUE.read, 0.26 * early], [CUE.read + 0.09, 0.42 * early], [CUE.read + 0.2, 0.18 * early], [CUE.ring, 0.2], [CUE.take, 0.3], [CUE.pay - 0.2, 0], [CUE.end, 0]]);
        const eye = now < CUE.grab + 0.2 && shrimps ? at(SCALE, 0, 0, 0.5) : now < CUE.take ? at(TILL, 0.1, 0, 0.4) : at({ x: 0, z: 0 }, 0.06, 0, 2);
        boss.watch(eye, 0.4);
        // 沒在忙的手按在桌上不動，身體轉過去的時候才不會壓進桌子裡。還沒開始忙就放開，他才舉得起來高興
        const desk = (side: number) => (shrimps || now > CUE.grab) && now < CUE.end - 0.1 ? at({ x: 0.02, z: -0.25 }, side * 0.125, 0.058, 0) : null;
        boss.reach(1, shrimps && now > CUE.read + 0.02 && now < CUE.away + 0.03 ? this.basket.localToWorld(new THREE.Vector3(-BASKET.r - 0.02, BASKET.h + 0.018, 0)) : desk(1));
        // 從收銀機正中間往它的前面 `far`、右邊 `side`，桌面上 `y`
        const [ahead, aside] = [Math.sin(TILL.ry), Math.cos(TILL.ry)];
        const till = (far: number, y: number, side = 0.02) => at(TILL, ahead * far + aside * side, y, aside * far - ahead * side);
        // 錢先收回胸前再遞出去，直直過去會從收銀機裡面穿過去
        const money = () => till(0.235, 0.14)
            .lerp(at({ x: -0.06, z: -0.27 }, 0, 0.2, 0), along(now, [[CUE.take, 0], [CUE.take + 0.18, 1]]))
            .lerp(at(GIVE, 0, GIVE.y, 0), along(now, [[CUE.take + 0.14, 0], [CUE.pay - 0.1, 1]]));
        const goal = now < CUE.ring - 0.42 ? desk(-1)
            // 先抬高、到機器前面再按下去
            : now < CUE.ring - 0.34 ? at({ x: -0.12, z: -0.36 }, 0, 0.26, 0)
            : now < CUE.ring - 0.24 ? till(0.27, 0.27)
            // 連按三下
            : now < CUE.ring + 0.04 ? till(0.075, 0.25 + Math.abs(Math.sin((now - CUE.ring) * 26)) * 0.03, 0.02 + (now - CUE.ring) * 0.15)
            // 先離開面板再往下拿，直直過去會擦到面板的下緣
            : now < CUE.ring + 0.15 ? till(0.27, 0.25)
            : now < CUE.take ? till(0.235, 0.14)
            : now < CUE.pay + 0.08 ? money()
            : now < CUE.pay + 0.2 ? at({ x: -0.1, z: -0.36 }, 0, 0.2, 0)
            // 手掌推著抽屜的面板回去
            : now < CUE.shut + 0.02 ? till(0.235 + this.drawer.position.z, 0.09)
            : desk(-1);
        boss.reach(0, goal);
        this.bills.visible = now > CUE.take - 0.1 && !this.paid;
        if (!this.bills.visible) return;
        boss.palm(0, this.bills.position);
        this.bills.position.z += 0.03;
        this.bills.rotation.set(-0.35, 0.12, 0.1);
    }
}

const ink = new THREE.Color();
const tone = (c: Catch): THREE.Color => ink.set(c.color ? TINT[c.color] : c.species === 'male' ? '#a9c6ff' : c.species === 'soft' ? '#ffd9d2' : '#ffffff');
