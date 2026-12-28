/** 鞋子，跟光腳穿的藍白拖 */
import * as THREE from 'three';
import { box, cyl, lerp, smooth01, type Batch } from './kit.ts';
import type { Outfit } from './outfit.ts';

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

/** 一隻腳。`side` 是左腳還是右腳、`[w, h, l]` 是鞋子多大、`p` 是鞋子的正中間；拖鞋長 `slipper`，腳跟跟鞋子對齊 */
export function foot(b: Batch, o: Pick<Outfit, 'shoes' | 'skin'>, side: number, [w, h, l]: readonly [number, number, number], p: { x?: number; y: number; z: number }, slipper = 0.226): void {
    if (o.shoes) {
        b.add(box(w, h, l, h * 0.465, 3), o.shoes, p, 'plastic');
        return;
    }
    const k = slipper / 0.226;
    const at = (y: number, z = 0) => ({ x: p.x ?? 0, y: p.y - h / 2 + y * k, z: p.z + (slipper - l) / 2 + z * k, s: k });
    b.add(sole(0.108, 0.226, 0.014), '#2f7fd0', at(0.007), 'plastic');
    b.add(sole(0.106, 0.224, 0.012), '#f6f3e8', at(0.019), 'plastic');
    b.add(bare(side), o.skin, at(PAD), 'skin');
    // 腳踝：接到褲管或小腿裡面
    b.add(cyl(0.058, 0.035, 0.085, 14, true), o.skin, at(0.0925, -0.046), 'skin');
    b.add(band(), '#2a74cc', at(BAND.low), 'plastic');
}
