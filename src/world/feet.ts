/** 鞋子，跟光腳穿的藍白拖 */
import * as THREE from 'three';
import type { ShoesId } from '../engine/look.ts';
import { mix, TAU, weave } from './costumes.ts';
import { ball, box, cyl, lerp, smooth01, tube, type Batch, type Work } from './kit.ts';
import type { Lower, Outfit } from './outfit.ts';

/** 拖鞋底離地多高的地方是鞋墊 */
const PAD = 0.025;

/** 腳底的形狀：前後都是圓的，腳跟窄一點 */
function sole(w: number, l: number, h: number): THREE.BufferGeometry {
    const r = 0.004;
    const s = new THREE.Shape();
    s.absarc(0, w / 2 - l / 2, w / 2 - r, Math.PI, Math.PI * 2, false).absarc(0, l / 2 - w / 2, w * 0.45 - r, 0, Math.PI, false).closePath();
    return new THREE.ExtrudeGeometry(s, { depth: h - r * 2, bevelSize: r, bevelThickness: r, bevelSegments: 1, curveSegments: 9 }).rotateX(-Math.PI / 2).translate(0, r - h / 2, 0);
}

/** 腳背離鞋墊多高，從腳跟到腳尖 */
const INSTEP: readonly (readonly [z: number, h: number])[] = [[-0.103, 0.044], [-0.05, 0.06], [0, 0.05], [0.045, 0.034], [0.075, 0.026], [0.1, 0.022]];
function instep(z: number): number {
    const i = INSTEP.findIndex(([at], n) => n > 0 && (at >= z || n === INSTEP.length - 1));
    const [[a, from], [b, to]] = [INSTEP[i - 1]!, INSTEP[i]!];
    return lerp(from, to, smooth01((z - a) / (b - a)));
}

/** 五根腳趾，從大拇趾數過來：中間在哪裡、半寬、伸到多前面 */
const TOES = [[-0.0275, 0.016, 0.101], [-0.0035, 0.0082, 0.0965], [0.0122, 0.0077, 0.0925], [0.0266, 0.0071, 0.0862], [0.0392, 0.0063, 0.0775]] as const;
/** 從小趾那一側繞過腳跟，回到大拇趾 */
const HEEL = [[0.0455, 0.058], [0.0455, 0.035], [0.041, 0.002], [0.035, -0.036], [0.0325, -0.068], [0.026, -0.089], [0.014, -0.1], [0, -0.103], [-0.014, -0.1], [-0.026, -0.089], [-0.0325, -0.068], [-0.034, -0.036], [-0.0365, 0.002], [-0.042, 0.038], [-0.044, 0.065]] as const;
/** 從外緣往裡收：剩幾成、多高（腳背的幾成） */
const RINGS = [[0.94, 0], [1, 0.36], [0.975, 0.68], [0.92, 0.9], [0.84, 0.985], [0.7, 1], [0.4, 1], [0, 1]] as const;
/** 腳趾之間的凹痕：往腳背收到剩幾成的地方就看不見了、最深凹下去幾成 */
const CREASE = { from: 0.7, to: 0.97, deep: 0.4 };

/** 一圈一圈的點接成面；`loop` 是一圈有幾點 */
function skin(at: number[], loop: number, flip = false): THREE.BufferGeometry {
    const index: number[] = [];
    for (let a = loop; a < at.length / 3; a++) {
        const b = (a + 1) % loop ? a + 1 : a + 1 - loop;
        const [c, d] = [a - loop, b - loop];
        index.push(...(flip ? [c, a, d, d, a, b] : [c, d, a, d, b, a]));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
}

/** 光著的腳是一整塊，腳趾只是前緣的幾道凹：一根一根分開做，看起來像一串珠子。`side`：大拇趾在兩腳中間那一側 */
function bare(side: number): THREE.BufferGeometry {
    const rim: { x: number; z: number; gap: number }[] = [];
    for (const [i, [x, w, tip]] of TOES.entries()) {
        for (const deg of i ? [-64, -34, 0, 34, 64] : [-64, -42, -16, 14, 40, 64]) {
            const a = (deg * Math.PI) / 180;
            // 最外面的兩邊是腳的側面，不是凹痕
            const edge = (!i && deg < 0) || (i === TOES.length - 1 && deg > 0);
            rim.push({ x: x + w * Math.sin(a), z: tip - w * 1.15 * (1 - Math.cos(a)), gap: edge ? 0 : (deg / 64) ** 2 });
        }
    }
    rim.push(...HEEL.map(([x, z]) => ({ x, z, gap: 0 })));
    const at = RINGS.flatMap(([keep, up]) => rim.flatMap((p) => {
        const spine = Math.max(-0.06, Math.min(0.035, p.z));
        const [x, z] = [p.x * keep, spine + (p.z - spine) * keep];
        const crease = 1 - p.gap * CREASE.deep * smooth01((keep - CREASE.from) / (CREASE.to - CREASE.from));
        return [x * side, instep(z) * up * crease * (1 - 0.22 * (x / 0.045) ** 2), z];
    }));
    return skin(at, rim.length, side < 0);
}

/** 拖鞋那條寬帶子：前後到哪裡、多寬的一半、從鞋底側面的哪裡開始、離腳背多遠 */
const BAND = { back: -0.006, front: 0.057, half: 0.0495, low: 0.012, gap: 0.0035, arc: 16 };
/** 照著腳背的高度彎過去：不照著的話，腳背會從帶子後面穿出來 */
function band(): THREE.BufferGeometry {
    const { back, front, half, low, gap, arc } = BAND;
    // 切開來的樣子：前後、離腳背多遠
    const cut = [[front, 0], [front + 0.0016, 0.003], [front - 0.002, 0.006], [(front + back) / 2, 0.0068], [back + 0.002, 0.006], [back - 0.0016, 0.003], [back, 0]] as const;
    const at = Array.from({ length: arc + 1 }, (_, i) => {
        const [c, s] = [Math.cos((Math.PI * i) / arc), Math.max(0, Math.sin((Math.PI * i) / arc))];
        return cut.flatMap(([z, out]) => [(half + out) * Math.sign(c) * Math.abs(c) ** 0.62, (instep(z) + PAD - low + gap + out) * s ** 0.62, z]);
    });
    return skin(at.flat(), cut.length);
}

/** 玩家自己的鞋子要知道的：襪子什麼顏色、鞋筒套在小腿的哪一段 */
export interface Shod {
    shoes: Outfit['shoes'] | Lower['shoes'];
    skin: string;
    sock?: string | null;
    shaft?: ((r: (t: number) => number, color: string, to?: number) => Work<THREE.BufferGeometry>) | undefined;
}

/** 鞋底的輪廓：腳跟窄、前面圓。`a`：0 是腳尖 */
const rimOf = (w: number, l: number) => (a: number): readonly [x: number, z: number] => {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    return [(w / 2) * Math.sign(s) * Math.abs(s) ** 0.72 * (0.93 + 0.07 * c), (l / 2) * Math.sign(c) * Math.abs(c) ** 0.8];
};
/** 鞋面多高：腳尖低、腳背高、腳跟再低一點 */
const lastOf = (toe: number, mid: number) => (k: number) => (k > 0 ? lerp(mid, toe, smooth01(k * 1.25)) : lerp(mid, mid * 0.94, smooth01(-k)));
type ShoeDye = (side: number, k: number, up: number) => string;
/** 鞋面：順著輪廓圍一圈往上收。`dye`：`side` 往外側是正的、`k` 腳跟 -1 到腳尖 1、`up` 鞋底 0 到最上面 1 */
function upper(side: number, w: number, l: number, h: (k: number) => number, dye: ShoeDye, y = 0): Work<THREE.BufferGeometry> {
    const rim = rimOf(w, l);
    const spot = (u: number, v: number) => {
        const a = v * (Math.PI / 2);
        const keep = Math.cos(a) ** 0.5;
        const [x, z] = rim(u * TAU);
        return { x: x * keep, z: z * keep, up: Math.sin(a) ** 0.85 };
    };
    return weave((u, v) => {
        const { x, z, up } = spot(u, v);
        return new THREE.Vector3(x, y + h((z / l) * 2) * up * (1 - 0.25 * (x / (w / 2)) ** 2 * up), z);
    }, (u, v) => { const { x, z, up } = spot(u, v); return dye((x / (w / 2)) * side, (z / l) * 2, up); }, 56, 22, true, true);
}
const slab = (w: number, l: number, h: number, y = 0) => sole(w, l, h).translate(0, y + h / 2, 0);

type Cobbler = (b: Batch, c: string, side: number, o: Shod, at: (y?: number, z?: number, x?: number) => { x: number; y: number; z: number; s: number }) => void;
/** 每一種鞋。大小照 19 公分長的做，鞋底在 y = 0；`at` 換到腳的位置 */
const SHOES: Record<Exclude<ShoesId, 'slippers'>, Cobbler> = {
    canvas(b, c, side, _o, at) {
        b.add(slab(0.103, 0.2, 0.017), '#f6f1e2', at());
        b.add(slab(0.1045, 0.201, 0.003, 0.011), mix(c, '#000000', 0.15), at());
        b.add(upper(side, 0.097, 0.192, lastOf(0.034, 0.062), (_s, k, up) => (k > 0.62 && up < 0.97 ? '#fbf6e8' : c), 0.014), c, at());
        laces(b, at, '#ffffff');
        b.add(collar(0.047, 0.03), c, at(0.082, -0.03));
        b.add(cyl(0.012, 0.012, 0.004, 14), '#fbf6e8', { ...at(0.078, -0.026, side * 0.047), rz: Math.PI / 2 });
    },
    runner(b, c, side, _o, at) {
        // 厚底：前後翹，中間夾一條顏色
        b.add(slab(0.111, 0.208, 0.013), '#2a2b32', at());
        b.add(slab(0.112, 0.21, 0.02, 0.009), '#ffffff', at(), 'plastic');
        b.add(slab(0.105, 0.19, 0.008, 0.026), mix(c, '#ffffff', 0.55), at());
        b.add(upper(side, 0.098, 0.193, lastOf(0.036, 0.06), (s, k, up) => (up < 0.8 && Math.abs(s) > 0.5 && k > -0.45 && k < 0.42 && Math.abs((((k * 3.2 + up * 0.9) % 1) + 1) % 1 - 0.5) < 0.17 ? '#ffffff' : k > 0.55 || k < -0.72 ? mix(c, '#000000', 0.3) : c), 0.03), c, at());
        laces(b, at, '#ffffff', 0.016);
        b.add(collar(0.046, 0.016), mix(c, '#000000', 0.3), at(0.09, -0.034));
    },
    rain(b, c, side, o, at) {
        b.add(slab(0.108, 0.205, 0.018), '#f3ead0', at(), 'plastic');
        b.add(upper(side, 0.101, 0.196, lastOf(0.044, 0.07), (_s, k, up) => (k > 0.72 && up < 0.6 ? mix(c, '#ffffff', 0.25) : c), 0.014), c, at(), 'plastic');
        b.add(o.shaft!((t) => 0.052 + 0.006 * smooth01((0.8 - t) * 4), c), c, {}, 'plastic');
        b.add(o.shaft!(() => 0.0605, '#f3ead0', 0.61), c, {}, 'plastic');
    },
    clogs(b, c, side, o, at) {
        b.add(slab(0.112, 0.204, 0.022), mix(c, '#ffffff', 0.25), at(), 'plastic');
        b.add(bare(side).scale(0.84, 0.8, 0.9), o.sock ?? o.skin, at(0.02, -0.004), 'skin');
        // 前面一個圓圓的罩子，上面一排洞
        b.add(upper(side, 0.108, 0.2, (k) => (k > -0.12 ? lerp(0.064, 0.05, smooth01(k)) : lerp(0.064, 0.014, smooth01((-0.12 - k) * 6))), (s, k, up) => {
            if (up < 0.72 || k < 0.02) return c;
            const [x, z] = [s * 3.1, k * 6.5];
            return Math.hypot(x - Math.round(x), (z - Math.round(z)) * 0.8) < 0.3 ? mix(c, '#000000', 0.62) : c;
        }, 0.016), c, at(), 'plastic');
        b.add(new THREE.TorusGeometry(0.05, 0.0075, 6, 20, Math.PI).rotateX(-Math.PI / 2 - 0.12).scale(1, 1, 1.35), mix(c, '#000000', 0.12), at(0.055, -0.03), 'plastic');
        for (const s of [-1, 1]) b.add(cyl(0.009, 0.009, 0.006, 14), '#ffffff', { ...at(0.054, -0.028, s * 0.053), rz: Math.PI / 2 }, 'plastic');
    },
    geta(b, c, side, o, at) {
        const wood = '#c98f52';
        b.add(box(0.098, 0.013, 0.215, 0.006), wood, at(0.028));
        for (const z of [-0.045, 0.04]) b.add(box(0.096, 0.024, 0.02, 0.003), '#a8713a', at(0.011, z));
        b.add(bare(side), o.sock ?? o.skin, { ...at(0.034), s: at().s * 0.96 }, 'skin');
        for (const s of [-1, 1]) b.add(() => tube([[s * 0.044, 0.036, -0.012], [s * 0.034, 0.082, 0.012], [s * 0.012, 0.075, 0.044], [-0.012 * side, 0.052, 0.066]], 0.0068, 18, 8), c, at());
        b.add(ball(0.009, 10), mix(c, '#ffffff', 0.3), at(0.058, 0.064, -0.012 * side));
    },
    leather(b, c, side, _o, at) {
        const dark = mix(c, '#000000', 0.55);
        b.add(slab(0.098, 0.2, 0.01), dark, at());
        b.add(box(0.076, 0.018, 0.06, 0.006), dark, at(0.009, -0.064));
        b.add(upper(side, 0.092, 0.196, lastOf(0.034, 0.062), (_s, k, up) => (Math.abs(k - 0.42) < 0.035 && up < 0.99 ? dark : up < 0.1 ? dark : c), 0.01), c, at(), 'plastic');
        laces(b, at, dark, 0, 3);
        b.add(collar(0.046, 0.012), c, at(0.07, -0.034), 'plastic');
    },
    boots(b, c, side, o, at) {
        const dark = mix(c, '#000000', 0.6);
        b.add(slab(0.109, 0.206, 0.024), '#23211f', at());
        for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) b.add(box(0.01, 0.014, 0.013, 0.003), '#23211f', at(0.009, i * 0.022, s * 0.0475));
        b.add(slab(0.107, 0.203, 0.003, 0.022), '#e6b84a', at());
        b.add(upper(side, 0.1, 0.194, lastOf(0.043, 0.066), () => c, 0.022), c, at(), 'plastic');
        b.add(o.shaft!((t) => 0.05 + 0.003 * smooth01((0.9 - t) * 10), c), c, {}, 'plastic');
        laces(b, at, dark, 0.012, 5);
    },
    // 毛毛的兔子拖鞋：包住前腳，兩隻耳朵往後倒
    bunny(b, c, side, o, at) {
        const [fur, pink] = [mix(c, '#ffffff', 0.12), '#ffb3c6'];
        b.add(slab(0.122, 0.216, 0.018), mix(c, '#000000', 0.25), at());
        b.add(upper(side, 0.124, 0.22, lastOf(0.066, 0.08), () => fur, 0.012), fur, at());
        // 一撮一撮的毛
        for (let i = 0; i < 46; i++) {
            const [a, v] = [i * 2.39996, 0.12 + 0.8 * ((i * 0.618) % 1)];
            const [x, z] = [Math.sin(a) * 0.056 * Math.sqrt(1 - v * v), 0.048 + Math.cos(a) * 0.058 * Math.sqrt(1 - v * v)];
            b.add(ball(0.0145, 7), i % 3 ? fur : mix(fur, '#ffffff', 0.3), at(0.016 + v * 0.068, z, x));
        }
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.add(ball(0.015, 8), i % 2 ? fur : mix(fur, '#ffffff', 0.3), at(0.088, -0.034 + Math.cos(a) * 0.044, Math.sin(a) * 0.043)); }
        const { claws } = o.shoes as Lower['shoes'];
        if (claws) {
            for (const x of [-0.034, 0, 0.034]) b.add(new THREE.ConeGeometry(0.0095, 0.032, 10).rotateX(Math.PI / 2 + 0.25), claws, at(0.026, 0.118 - Math.abs(x) * 0.25, x), 'plastic');
            return;
        }
        for (const s of [-1, 1]) {
            const ear = { ...at(0.108, 0.012, s * 0.026), rx: -0.95, rz: s * -0.24 };
            b.add(ball(0.021, 12).scale(0.85, 2.1, 0.42), fur, ear);
            b.add(ball(0.013, 10).scale(0.85, 2.3, 0.4).translate(0, 0.002, 0.0055), pink, ear);
            b.add(ball(0.0072, 9), '#17110f', at(0.066, 0.108, s * 0.026), 'plastic');
        }
        b.add(ball(0.0085, 10).scale(1.3, 0.85, 0.8), pink, at(0.052, 0.119));
    },
    embroidered(b, c, side, o, at) {
        b.add(slab(0.096, 0.198, 0.012), '#f6f1e2', at());
        b.add(bare(side).scale(0.82, 0.74, 0.88), o.sock ?? o.skin, at(0.012, -0.004), 'skin');
        const gold = '#ffd76a';
        // 鞋頭繡一朵牡丹，鞋口包一圈邊
        b.add(upper(side, 0.095, 0.196, (k) => (k > 0.12 ? lerp(0.052, 0.042, smooth01(k)) : lerp(0.052, 0.034, smooth01((0.12 - k) * 5))), (s, k, up) => {
            const [x, z] = [s * 0.9, (k - 0.52) * 1.9];
            const [d, a] = [Math.hypot(x, z), Math.atan2(z, x)];
            if (up > 0.25) {
                if (d < 0.1) return gold;
                if (d < 0.34 + 0.07 * Math.cos(a * 5)) return d < 0.22 ? '#ff86a8' : '#ffd9e2';
                if (d < 0.62 && Math.abs(Math.sin(a * 2.5)) > 0.93) return '#57b06f';
            }
            return up < 0.12 ? gold : c;
        }, 0.01), c, at());
        b.add(new THREE.TorusGeometry(0.041, 0.004, 5, 28).rotateX(Math.PI / 2 - 0.12).scale(1, 1, 1.45), gold, at(0.048, -0.034));
    },
};
/** 鞋口那一圈 */
const collar = (r: number, h: number) => cyl(r, r * 1.04, h, 24, true);
function laces(b: Batch, at: Parameters<Cobbler>[4], color: string, lift = 0, n = 4): void {
    for (let i = 0; i < n; i++) {
        const z = 0.052 - i * 0.0165;
        b.add(() => tube([[-0.02, -0.004, 0], [0, 0.002, 0.002], [0.02, -0.004, 0]], 0.0034, 8, 6), color, { ...at(0.06 + lift + i * 0.0055, z), rx: 0.3 });
    }
}

/** 一隻腳。`side` 是左腳還是右腳、`[w, h, l]` 是鞋子多大、`p` 是鞋子的正中間；拖鞋長 `slipper`，腳跟跟鞋子對齊 */
export function foot(b: Batch, o: Shod, side: number, [w, h, l]: readonly [number, number, number], p: { x?: number; y: number; z: number }, slipper = 0.226): void {
    if (typeof o.shoes === 'string') {
        b.add(box(w, h, l, h * 0.465, 3), o.shoes, p, 'plastic');
        return;
    }
    if (o.shoes && o.shoes.id !== 'slippers') {
        const s = l / 0.19;
        SHOES[o.shoes.id](b, o.shoes.color, side, o, (y = 0, z = 0, x = 0) => ({ x: (p.x ?? 0) + x * s, y: p.y - h / 2 + y * s, z: p.z + z * s, s }));
        return;
    }
    const c = o.shoes?.color ?? '#2f7fd0';
    const k = slipper / 0.226;
    const at = (y: number, z = 0) => ({ x: p.x ?? 0, y: p.y - h / 2 + y * k, z: p.z + (slipper - l) / 2 + z * k, s: k });
    b.add(sole(0.108, 0.226, 0.014), c, at(0.007), 'plastic');
    b.add(sole(0.106, 0.224, 0.012), '#f6f3e8', at(0.019), 'plastic');
    b.add(bare(side), o.sock ?? o.skin, at(PAD), 'skin');
    // 腳踝：接到褲管或小腿裡面。自己的腿是一整條畫到腳踝的，不用接
    if (!o.shoes) b.add(cyl(0.058, 0.035, 0.085, 14, true), o.sock ?? o.skin, at(0.0925, -0.046), 'skin');
    b.add(band(), mix(c, '#000000', 0.08), at(BAND.low), 'plastic');
}
