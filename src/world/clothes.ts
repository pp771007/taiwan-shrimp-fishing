/** 身體與衣服上的東西。每一樣都問 `BODY` 表面在哪，跟著身體彎（見 `round.ts`） */
import * as THREE from 'three';
import { ball, box, lerp, pill, type Batch, type Finish } from './kit.ts';
import { Round, type Spot } from './round.ts';

/** 衣襬到脖子。衣襬蓋在褲腰外面，兩邊不能一樣寬，不然會互相穿出來變成鋸齒 */
export const BODY = new Round([[0.1635, 0.02], [0.1655, 0.06], [0.158, 0.16], [0.143, 0.25], [0.117, 0.325], [0.088, 0.368], [0.062, 0.387]], 0.82);
/** 越上面越亮，衣服同色的配件也照這個 */
export const lit = (_x: number, y: number) => 0.8 + y * 0.62;

export const belt = (b: Batch, y: number, h: number, color: string, kind: Finish = 'matte', thick = 0.0026) => b.add(() => BODY.belt(y, y + h, thick), color, {}, kind);
/** 領口那一圈滾邊：前面低一點 */
const collarLine = (dip: number): Spot[] => Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return [a, 0.384 - dip * Math.max(0, Math.cos(a)) ** 1.5] as const;
});
export const neckband = (b: Batch, color: string) => b.add(() => BODY.cord(collarLine(0.0035), 0.0095, { loop: true, out: 0.001 }), color);
/** 運動外套立起來的領子 */
export const highCollar = (b: Batch, color: string) => b.add(() => BODY.cord(collarLine(0.004), 0.0165, { loop: true, out: 0.004 }), color, {}, 'matte', () => 1.03);
/** 汗衫：領口挖得比較低，露出一塊皮膚 */
export const tankNeck = (b: Batch, skin: string, trim: string) => {
    const low = (a: number) => 0.386 - 0.05 * Math.max(0, Math.cos(a * 1.25));
    b.add(() => BODY.sewn((u, v) => {
        const a = lerp(-1.2, 1.2, u);
        return [a, lerp(low(a), 0.388, v)];
    }, 0.0012, { cols: 18, rows: 4 }), skin, {}, 'skin', () => 0.94);
    b.add(() => BODY.cord(Array.from({ length: 17 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const near = a > Math.PI ? a - Math.PI * 2 : a;
        return [a, Math.abs(near) < 1.25 ? low(near) : 0.386] as const;
    }), 0.0062, { loop: true, seg: 60 }), trim);
};
/** 翻下來的襯衫領，前面兩個尖角 */
export const shirtCollar = (b: Batch, color: string, tip = 0.038) => {
    for (const s of [-1, 1]) {
        b.add(() => BODY.sewn((u, v) => {
            const a = lerp(lerp(0.52, 0.1, v), Math.PI + 0.05, u);
            return [s * a, lerp(0.35 - tip * Math.exp(-((u / 0.14) ** 2)), 0.392, v)];
        }, 0.0045, { cols: 18, rows: 5, lift: 0.0055 }), color, {}, 'matte', (_x, y) => lit(0, y) + 0.05);
    }
};
export const zip = (b: Batch, color: string, kind: Finish = 'metal', from = 0.03, to = 0.372) => b.add(() => BODY.cord([[0, from], [0, (from + to) / 2], [0, to]], 0.0048), color, {}, kind);
/** 掛在脖子上的鍊子、繩子：前面垂到 `low` 那麼低，`out` 把它墊在領子外面 */
export const chain = (b: Batch, color: string, low: number, r: number, kind: Finish = 'matte') => {
    const drop = 0.385 - low;
    b.add(() => BODY.cord(Array.from({ length: 17 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const near = Math.min(a, Math.PI * 2 - a);
        return [a, 0.385 - drop * Math.max(0, 1 - near / 1.45) ** (drop > 0.12 ? 0.8 : 1.3)] as const;
    }), r, { loop: true, seg: 64 }), color, {}, kind);
};
/** 掛在胸前的一小塊 */
export const pendant = (b: Batch, geo: THREE.BufferGeometry, y: number, color: string, side = 0, out = 0.005, kind: Finish = 'metal') => b.add(geo.applyMatrix4(BODY.on(side, y, out)), color, {}, kind);
/** 胸前（背後）貼一塊 */
export const patch = (b: Batch, x: number, y: number, w: number, h: number, color: string, thick = 0.0024, kind: Finish = 'matte') => b.add(() => BODY.patch(x, y, w, h, thick), color, {}, kind);
/** 背帶、肩上披的毛巾：從胸前翻過肩膀到背後。`lift`：疊在別的東西上面 */
export const strap = (b: Batch, color: string, x: number, w: number, front: number, back: number, thick = 0.006, lift = 0) => b.add(() => BODY.ribbon(BODY.over(x, front, back), w, thick, lift), color);

/** 花襯衫：哪一邊、多高、第幾種顏色。背後也有 */
const BLOOMS = [
    [-0.56, 0.262, 0], [0.5, 0.266, 2], [0.78, 0.196, 1], [-0.12, 0.215, 1], [-0.72, 0.155, 2], [0.3, 0.142, 0], [-0.3, 0.095, 0], [0.74, 0.085, 2],
    [2.62, 0.285, 1], [3.5, 0.315, 0], [3.3, 0.2, 2], [2.5, 0.165, 0], [4.02, 0.24, 1], [3.86, 0.115, 0], [2.95, 0.09, 1],
] as const;
export const flowers = (b: Batch, petals: readonly [string, string, string]) => {
    for (const [side, y, c] of BLOOMS) {
        const k = BODY.at(side, y).setY(0).length();
        for (let i = 0; i < 5; i++) {
            const turn = i * 1.2566 + side;
            const [dx, dy] = [Math.cos(turn) * 0.0165, Math.sin(turn) * 0.0165];
            b.add(new THREE.SphereGeometry(0.0145, 9, 5).scale(1, 1, 0.3).applyMatrix4(BODY.on(side + dx / k, y + dy)), petals[c]!);
        }
        b.add(new THREE.SphereGeometry(0.0088, 9, 5).scale(1, 1, 0.55).applyMatrix4(BODY.on(side, y, 0.0025)), '#7a3a10');
    }
};
/** 隊服：兩側的斜條、贊助商，背後一塊大的 */
export const jersey = (b: Batch, stripe: string) => {
    for (const s of [-1, 1]) {
        for (const from of [0, Math.PI]) {
            const turn = from ? -s : s;
            b.add(() => BODY.sewn((u, v) => [from + turn * (lerp(1.02, 0.6, v ** 0.8) + (u - 0.5) * 0.3), lerp(0.024, 0.352, v)], 0.0026, { cols: 4, rows: 14 }), stripe);
        }
    }
    neckband(b, '#ffffff');
    for (const [x, y, c] of [[-0.034, 0.272, '#ffffff'], [0.034, 0.272, '#ffd23f'], [-0.034, 0.222, '#7dff9a'], [0.034, 0.222, '#ffffff'], [0, 0.172, '#ff5a5a']] as const) patch(b, x, y, 0.05, 0.03, c);
    b.add(() => BODY.sewn((u, v) => [Math.PI + lerp(-0.5, 0.5, u), lerp(0.2, 0.26, v)], 0.0026, { cols: 8, rows: 4 }), '#ffffff');
};
/** 圍裙：胸前一大片，帶子繞過脖子，腰上那條在背後打蝴蝶結 */
export const apron = (b: Batch, color: string) => {
    b.add(() => BODY.sewn((u, v) => [lerp(-1, 1, u) * lerp(1.02, 0.5, Math.max(0, (v - 0.42) / 0.58) ** 0.7), lerp(0.03, 0.29, v)], 0.0062, { cols: 16, rows: 14 }), color);
    for (const s of [-1, 1]) b.add(() => BODY.cord([[s * 0.47, 0.276], [s * 0.62, 0.335], [s * 1.3, 0.378], [s * 2.4, 0.386], [s * 3.2, 0.386]], 0.0062, { out: 0.004 }), color);
    belt(b, 0.138, 0.018, color);
    for (const s of [-1, 1]) {
        b.add(ball(0.024, 12).scale(1.2, 0.72, 0.42).rotateZ(s * 0.35).applyMatrix4(BODY.on(Math.PI + s * 0.18, 0.152, 0.006)), color);
        b.add(pill(0.0085, 0.05, 8).scale(1, 1, 0.5).rotateZ(s * 0.3).applyMatrix4(BODY.on(Math.PI + s * 0.09, 0.112, 0.003)), color);
    }
    b.add(ball(0.0115, 10).applyMatrix4(BODY.on(Math.PI, 0.148, 0.007)), color);
};
/** 下水用的青蛙裝：下半身一整件、胸前一片、兩條吊帶 */
export const waders = (b: Batch, color: string) => {
    const [front, back, x] = [0.268, 0.2, 0.062];
    for (const s of [-1, 1]) strap(b, '#2a2b32', s * x, 0.022, front, back, 0.005, 0.004);
    b.add(() => BODY.belt(0.006, 0.214, 0.006), color, {}, 'plastic');
    b.add(() => BODY.sewn((u, v) => {
        const y = lerp(0.19, 0.29, v);
        return [BODY.side(lerp(-0.08, 0.08, u) * lerp(1.12, 1, v), y), y];
    }, 0.0085, { cols: 10, rows: 6 }), color, {}, 'plastic');
    for (const s of [-1, 1]) patch(b, s * x, 0.276, 0.028, 0.019, '#cfd4d6', 0.0125, 'metal');
};
/** 領帶：上面一顆結，下面越來越寬、最後收成尖的 */
export const necktie = (b: Batch, color: string, dark: string) => {
    const [top, tip] = [0.345, 0.115];
    b.add(() => BODY.sewn((u, v) => {
        const wide = lerp(0.0125, 0.0205, Math.min(1, v * 1.2));
        const y = lerp(top, tip + Math.abs(u - 0.5) * 2 * 0.022, v);
        return [BODY.side((u * 2 - 1) * wide, y), y];
    }, 0.0052, { cols: 4, rows: 14 }), color);
    b.add(box(0.034, 0.03, 0.02, 0.009, 3).applyMatrix4(BODY.on(0, 0.352, 0.008)), dark);
};
/** 書包：貼在背上，背帶從肩膀繞到腋下再回到書包底 */
export const satchel = (b: Batch, color: string, strapColor: string) => {
    b.add(box(0.2, 0.24, 0.1, 0.034, 3), color, { y: 0.215, z: -0.151, rx: 0.1 }, 'plastic');
    b.add(box(0.15, 0.085, 0.03, 0.013, 3), color, { y: 0.162, z: -0.206, rx: 0.1 }, 'plastic', () => 0.88);
    for (const s of [-1, 1]) {
        const down = BODY.over(s * 0.076, 0.21, 0.3).reverse();
        b.add(() => BODY.ribbon([...down, [s * 0.68, 0.15], [s * 1.1, 0.11], [s * 1.8, 0.1], [s * 2.5, 0.11]], 0.022, 0.0065), strapColor);
    }
};

/** 貼在布上的扁圓點 */
const dab = (b: Batch, x: number, y: number, w: number, h: number, color: string, turn = 0, out = 0.0005) =>
    b.add(new THREE.SphereGeometry(1, 14, 8).scale(w, h, 0.0034).rotateZ(turn).applyMatrix4(BODY.on(BODY.side(x, y), y, out)), color);
/** 胸前一隻彎著身體的蝦子 */
export const shrimpPrint = (b: Batch, color: string, dark: string, [px, py, k]: readonly [x: number, y: number, size: number] = [0.006, 0.2, 1], lift = 0) => {
    /** 圖上的座標（公尺，中間是 0）→ 身上 */
    const put = (x: number, y: number, w: number, h: number, c: string, turn = 0, out = 0) => dab(b, px + x * k, py + y * k, w * k, h * k, c, turn, lift + out);
    const R = 0.052;
    const at = (t: number, far = 1) => [Math.cos(t) * R * far, Math.sin(t) * R * far] as const;
    const n = 7;
    for (let i = 0; i < n; i++) {
        const t = 2.35 - i * 0.56;
        const [x, y] = at(t);
        const size = lerp(0.029, 0.0145, i / (n - 1));
        put(x, y, size * 0.78, size, i % 2 ? dark : color, t - Math.PI / 2, 0.0004 + i * 0.0002);
    }
    const [tx, ty] = at(2.35 - n * 0.56);
    for (const a of [-0.5, 0, 0.5]) put(tx - 0.007, ty + a * 0.017, 0.017, 0.008, color, a * -0.9, 0.001);
    const [hx, hy] = at(2.8);
    put(hx, hy - 0.002, 0.021, 0.027, color, 0.5, 0.0012);
    put(hx - 0.006, hy + 0.003, 0.0042, 0.0042, '#17110f', 0, 0.0045);
    const line = (pts: readonly (readonly [number, number])[], r: number) => b.add(() => BODY.cord(pts.map(([x, y]) => [BODY.side(px + x * k, py + y * k), py + y * k] as const), r * k, { seg: 20, out: lift + r * k * 0.4 }), color);
    line([[hx - 0.004, hy + 0.012], [hx - 0.018, hy + 0.045], [hx + 0.018, hy + 0.068]], 0.0019);
    line([[hx - 0.008, hy + 0.01], [hx - 0.03, hy + 0.03], [hx - 0.026, hy + 0.058]], 0.0019);
    for (let i = 1; i < 5; i++) {
        const t = 2.45 - i * 0.56;
        const [a, c] = [at(t, 0.66), at(t - 0.12, 0.36)];
        line([a, c], 0.0024);
    }
};
export const dots = (b: Batch, color: string) => {
    for (let row = 0; row < 7; row++) for (let i = 0; i < 12; i++) {
        const y = 0.055 + row * 0.047;
        b.add(new THREE.SphereGeometry(0.0125, 12, 6).scale(1, 1, 0.22).applyMatrix4(BODY.on(((i + (row % 2) / 2) / 12) * Math.PI * 2, y)), color);
    }
};
/** 迷彩：大小不一的斑，兩三塊疊成一團 */
export const camo = (b: Batch, tones: readonly string[]) => {
    for (let i = 0; i < 46; i++) {
        const [a, y] = [(i * 2.399) % (Math.PI * 2), 0.045 + (i / 45) * 0.3];
        for (const [dx, dy, k] of [[0, 0, 1], [0.13, 0.009, 0.7], [-0.11, -0.011, 0.62]] as const)
            b.add(new THREE.SphereGeometry(1, 12, 6).scale(0.026 * k, 0.0145 * k, 0.0021 + (i % tones.length) * 0.0007).rotateZ(Math.sin(i * 5) * 0.4).applyMatrix4(BODY.on(a + dx, Math.min(0.355, y + dy))), tones[i % tones.length]!);
    }
};
/** 前襟：一條布加幾顆扣子 */
export const placket = (b: Batch, color: string, button: string, from: number, to: number, n: number) => {
    b.add(() => BODY.sewn((u, v) => { const y = lerp(from, to, v); return [BODY.side((u - 0.5) * 0.026, y), y]; }, 0.0036, { cols: 3, rows: 12 }), color, {}, 'matte', (_x, y) => lit(0, y) + 0.04);
    for (let i = 0; i < n; i++) b.add(new THREE.SphereGeometry(0.0056, 10, 6).scale(1, 1, 0.45).applyMatrix4(BODY.on(0, lerp(from + 0.02, to - 0.022, n > 1 ? i / (n - 1) : 0.5), 0.0036)), button, {}, 'plastic');
};
/** 格子：橫的粗細各一組，直的繞一圈 */
export const checks = (b: Batch, dark: string, thin: string) => {
    for (const y of [0.06, 0.135, 0.21, 0.285]) { belt(b, y, 0.026, dark, 'matte', 0.0016); belt(b, y + 0.0475, 0.0055, thin, 'matte', 0.0018); }
    for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * Math.PI * 2;
        const up = (at: number, w: number, thick: number, color: string) => b.add(() => BODY.sewn((u, v) => [at + (u - 0.5) * w, lerp(0.024, 0.366, v)], thick, { cols: 2, rows: 14 }), color);
        up(a, 0.16, 0.0021, dark);
        up(a + 0.26, 0.036, 0.0023, thin);
    }
};
/** 帽 T：帽子攤在背後、胸前兩條繩子、肚子一個大口袋、下襬一圈羅紋 */
export const hood = (b: Batch, color: string, cord: string) => {
    b.add(() => BODY.cord(collarLine(0.02), 0.021, { loop: true, out: 0.008 }), color, {}, 'matte', () => 1.02);
    b.add(ball(0.1, 26).scale(1.05, 0.95, 0.52), color, { y: 0.325, z: -0.098, rx: -0.22 }, 'matte', (_x, y) => 0.9 + y * 0.5);
    b.add(() => BODY.sewn((u, v) => { const y = lerp(0.055, 0.15, v); return [BODY.side((u - 0.5) * lerp(0.21, 0.135, v ** 1.4), y), y]; }, 0.0075, { cols: 12, rows: 8 }), color, {}, 'matte', () => 0.93);
    belt(b, 0.021, 0.026, color, 'matte', 0.004);
    for (const s of [-1, 1]) {
        b.add(() => BODY.cord([[s * 0.2, 0.352], [s * 0.25, 0.3], [s * 0.235, 0.255 + s * 0.008]], 0.0042, { out: 0.006 }), cord);
        b.add(ball(0.0062, 8).applyMatrix4(BODY.on(s * 0.235, 0.253 + s * 0.008, 0.005)), cord, {}, 'metal');
    }
};
/** 釣魚背心：前面敞開，左右各兩個有蓋子的口袋 */
export const fishingVest = (b: Batch, color: string, dark: string) => {
    b.add(() => BODY.sewn((u, v) => { const y = lerp(0.03, 0.352, v); const gap = lerp(0.2, 0.44, v ** 2); return [lerp(gap, Math.PI * 2 - gap, u), y]; }, 0.0078, { cols: 34, rows: 14 }), color);
    for (const s of [-1, 1]) {
        b.add(() => BODY.cord([[s * 0.21, 0.034], [s * 0.25, 0.17], [s * 0.45, 0.352], [s * 0.9, 0.374]], 0.0055, { out: 0.007 }), dark);
        for (const [y, h, w] of [[0.102, 0.078, 0.078], [0.232, 0.056, 0.06]] as const) {
            b.add(() => BODY.patch(s * 0.083, y, w, h, 0.0095, 0.007), color, {}, 'matte', () => 0.94);
            b.add(() => BODY.patch(s * 0.083, y + h * 0.36, w + 0.005, h * 0.34, 0.0045, 0.0155), dark);
            b.add(new THREE.SphereGeometry(0.0048, 8, 5).applyMatrix4(BODY.on(BODY.side(s * 0.083, y), y + h * 0.3, 0.02)), '#d7dcde', {}, 'metal');
        }
    }
};
/** 吊帶褲：高腰、胸前一片有口袋，兩條背帶 */
export const overalls = (b: Batch, color: string, stitch: string) => {
    const x = 0.06;
    for (const s of [-1, 1]) strap(b, color, s * x, 0.026, 0.27, 0.17, 0.005, 0.003);
    b.add(() => BODY.belt(0.006, 0.168, 0.006), color);
    b.add(() => BODY.sewn((u, v) => { const y = lerp(0.15, 0.288, v); return [BODY.side(lerp(-0.082, 0.082, u) * lerp(1.12, 1, v), y), y]; }, 0.0085, { cols: 10, rows: 6 }), color);
    b.add(() => BODY.patch(0, 0.215, 0.078, 0.062, 0.0045, 0.0075), color, {}, 'matte', () => 0.9);
    b.add(() => BODY.patch(0, 0.241, 0.08, 0.007, 0.003, 0.0115), stitch);
    belt(b, 0.158, 0.007, stitch, 'matte', 0.0085);
    for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(0.0105, 12, 7).scale(1, 1, 0.5).applyMatrix4(BODY.on(BODY.side(s * x, 0.268), 0.268, 0.012)), '#ffcf4a', {}, 'metal');
};
/** 棒球外套：領口下襬的羅紋兩條線、按扣、胸前的小蝦子在 `shrimpPrint` */
export const varsity = (b: Batch, color: string, line: string) => {
    highCollar(b, color);
    b.add(() => BODY.cord(collarLine(0.004), 0.0062, { loop: true, out: 0.0155 }), line);
    belt(b, 0.021, 0.034, color, 'matte', 0.0045);
    for (const y of [0.026, 0.041]) belt(b, y, 0.008, line, 'matte', 0.006);
    placket(b, color, '#ffffff', 0.05, 0.372, 5);
};
