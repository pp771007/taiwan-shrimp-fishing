/** 腰以下：褲子、裙子、襪子。款式照真人實拍的照片做，出處在 docs/research.md */
import * as THREE from 'three';
import { DYES, PALE_SHIRTS, type BottomId, type Look, type SocksId } from '../engine/look.ts';
import { along, lap, mix, near, skirtOf, sleeve, TAU, weave } from './costumes.ts';
import { foot } from './feet.ts';
import { ball, lerp, smooth01, tube, type Batch } from './kit.ts';
import type { Cut, Lower, Outfit, Skirt, Tint } from './outfit.ts';

/** 站著的腳踝多高，`t` 是 1 的地方 */
const ANKLE = -0.46;
/** 小腿、腳踝多粗 */
const skinny = (t: number) => (t < 0.5 ? lerp(0.056, 0.045, t * 2) : lerp(0.045, 0.034, smooth01((t - 0.5) * 2)));
/** 褲管的正前面在哪一面：側邊是 0 */
const FRONT = -Math.PI / 2;

/** 固定的亂數：同一個格子永遠一樣 */
const dice = new Map<number, number>();
const hash = (x: number, y: number) => {
    const at = x * 4096 + y;
    let v = dice.get(at);
    if (v === undefined) {
        const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        dice.set(at, (v = s - Math.floor(s)));
    }
    return v;
};
const rgb = new Map<string, readonly [number, number, number]>();
const partsOf = (c: string) => {
    let v = rgb.get(c);
    if (!v) { const n = parseInt(c.slice(1), 16); rgb.set(c, (v = [n >> 16, (n >> 8) & 255, n & 255])); }
    return v;
};
/** 花布：大朵的花、葉子，`x`、`y` 一格一朵。顏色是一個點一個點上的，邊緣糊一點才不會變成鋸齒 */
export function blossom(x: number, y: number, ground: string, petals: readonly string[], leaf: string, heart: string, keep?: (x: number, y: number) => boolean): number {
    const cell = [Math.floor(x), Math.floor(y)] as const;
    let [r, g, b] = partsOf(ground);
    const over = (color: string, k: number) => {
        if (k <= 0) return;
        const [p, q, s] = partsOf(color);
        const w = Math.min(1, k);
        r += (p - r) * w;
        g += (q - g) * w;
        b += (s - b) * w;
    };
    const soft = 0.07;
    for (let pass = 0; pass < 2; pass++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const [cx, cy] = [cell[0] + dx, cell[1] + dy];
        if (keep && !keep(cx + 0.5, cy + 0.5)) continue;
        const px = x - (cx + 0.5 + (hash(cx, cy) - 0.5) * 0.3 + (cy % 2 ? 0.25 : -0.25));
        const py = y - (cy + 0.5 + (hash(cy, cx) - 0.5) * 0.3);
        const d = Math.sqrt(px * px + py * py);
        if (d > 0.62) continue;
        const a = Math.atan2(py, px);
        if (!pass) {
            over(leaf, (0.3 * (1 - (d - 0.3) * 3) - Math.abs(near(a, (cx + cy) * 1.3))) * d / soft + 0.5);
            continue;
        }
        const petal = 0.34 + 0.075 * Math.cos(a * 5 + cx);
        const which = Math.abs(cx * 3 + cy);
        over(petals[which % petals.length]!, (petal - d) / soft + 0.5);
        over(petals[(which + 1) % petals.length]!, (petal * 0.62 - d) / soft + 0.5);
        over(heart, (0.085 - d) / soft + 0.5);
    }
    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}
/** 蘇格蘭格子：直的橫的各一組線，疊到的地方更深 */
export const tartan = (x: number, y: number, c: string, dark: string, line: string) => {
    const band = (k: number) => { const f = ((k % 1) + 1) % 1; return f < 0.36 ? 1 : Math.abs(f - 0.68) < 0.035 ? 2 : 0; };
    const [p, q] = [band(x), band(y)];
    if (p === 2 || q === 2) return line;
    return p + q === 2 ? dark : p + q ? mix(c, dark, 0.5) : c;
};

type Legs = { pants: Cut | null; skirts?: readonly Skirt[]; /** 站著的時候腰上掛的 */ trim?: (b: Batch) => void };
const straight = (r: number, to = 1): Pick<Cut, 'to' | 'r' | 'lining'> => ({ to, r: () => r, lining: '#1d2027' });
/** 膝蓋、褲腳的皺褶 */
const crease = (t: number) => 0.0016 * Math.sin(t * 60) * (smooth01((t - 0.8) * 6) + 0.6 * Math.exp(-(((t - 0.5) / 0.07) ** 2)));
const seam = (t: number, a: number) => Math.abs(near(a, 0)) < 0.11 && t < 0.97;

const BOTTOMS: Record<BottomId, (c: string, pale: boolean, look: Look) => Legs> = {
    // 牛仔褲：大腿、膝蓋洗白，側邊兩道車線，褲腳反摺
    jeans: (c) => ({ pants: { ...straight(0), r: (t) => (t > 0.93 ? 0.066 : lerp(0.066, 0.06, t) + crease(t)), fine: [40, 44], lining: mix(c, '#ffffff', 0.55),
        dye: (t, a) => (t > 0.93 ? mix(c, '#ffffff', 0.45) : seam(t, a) && Math.abs(near(a, 0)) > 0.03 ? '#d99a4a' : mix(c, '#c9dcf5', 0.2 * Math.max(0, Math.cos(near(a, FRONT))) ** 2 * (Math.exp(-(((t - 0.3) / 0.16) ** 2)) + 0.7 * Math.exp(-(((t - 0.62) / 0.1) ** 2))))) } }),
    ripped: (c) => {
        const holes = [[0.34, -0.15, 0.045, 0.62], [0.55, 0.12, 0.06, 0.72], [0.74, -0.2, 0.028, 0.45]] as const;
        return { pants: { ...straight(0), r: (t) => lerp(0.066, 0.052, t) + crease(t), fine: [56, 84], lining: mix(c, '#ffffff', 0.5), dye: (t, a) => {
            for (const [at, off, h, w] of holes) {
                const [dy, dx] = [(t - at) / h, near(a, FRONT + off) / w];
                const d = dy * dy + dx * dx;
                // 破洞裡橫著幾條白紗，邊上一圈毛毛的
                if (d < 1) return Math.floor(t * 84) % 3 === 0 ? '#f3f1e8' : 'skin';
                if (d < 1.7) return mix(c, '#ffffff', 0.62);
            }
            return t > 0.965 ? mix(c, '#ffffff', 0.6) : mix(c, '#ffffff', 0.2 * Math.max(0, Math.cos(near(a, FRONT))) ** 2);
        } } };
    },
    chinos: (c) => ({ pants: { ...straight(0), r: (t) => lerp(0.067, 0.058, t) + crease(t), dye: (t, a) => (t > 0.03 && Math.abs(near(a, FRONT)) < 0.12 ? mix(c, '#ffffff', 0.08) : t > 0.965 ? mix(c, '#000000', 0.12) : c), fine: [48, 40] } }),
    shorts: (c) => ({ pants: { ...straight(0, 0.5), r: (t) => 0.068 + 0.012 * t * 2, dye: (t, a) => (t > 0.465 ? mix(c, '#000000', 0.18) : seam(t, a) ? mix(c, '#000000', 0.14) : c) } }),
    // 運動褲：側邊三條線，褲腳束起來
    track: (c, pale) => ({ pants: { ...straight(0), r: (t) => (t > 0.94 ? 0.047 : lerp(0.068, 0.062, t) + 0.004 * smooth01((t - 0.7) * 5) + crease(t)), fine: [72, 44], dye: (t, a) => {
        const k = Math.abs(near(a, 0));
        return t > 0.94 ? mix(c, '#000000', 0.25) : k < 0.09 || (k > 0.2 && k < 0.36) ? (pale ? '#20407e' : '#fffaf0') : c;
    } } }),
    // 工作褲：大腿外側一個有蓋子的大口袋
    cargo: (c) => {
        const pocket = (t: number, a: number) => t > 0.36 && t < 0.62 && Math.abs(near(a, -0.15)) < 0.72;
        return { pants: { ...straight(0), fine: [48, 60], r: (t, a) => (t > 0.95 ? 0.05 : lerp(0.07, 0.064, t) + crease(t) + (pocket(t, a) ? 0.013 : 0)), dye: (t, a) => {
            if (!pocket(t, a)) return t > 0.95 ? mix(c, '#000000', 0.25) : Math.abs(t - 0.55) < 0.008 ? mix(c, '#000000', 0.2) : c;
            if (t < 0.43) return Math.abs(near(a, -0.15)) < 0.1 && t > 0.4 ? '#e2c481' : mix(c, '#000000', 0.22);
            return Math.abs(near(a, -0.15)) < 0.09 ? mix(c, '#000000', 0.12) : mix(c, '#ffffff', 0.06);
        } } };
    },
    wide: (c) => ({ pants: { ...straight(0), fine: [60, 36], r: (t, a) => lerp(0.069, 0.093, smooth01(t * 1.15)) + 0.0035 * t * Math.cos(a * 5), dye: (t, a) => (t > 0.03 && Math.abs(near(a, FRONT)) < 0.1 ? mix(c, '#ffffff', 0.08) : t > 0.97 ? mix(c, '#000000', 0.16) : c) } }),
    // 海灘褲：葉子、大花，褲頭一條白繩
    board: (c, pale) => ({ pants: { ...straight(0, 0.55), fine: [84, 72], r: (t) => 0.069 + 0.016 * t * 2, dye: (t, a) => (t > 0.53 ? (pale ? '#20407e' : '#fffaf0') : blossom((a / TAU) * 4, t * 7.5, c, pale ? ['#e0483a', '#ff8a5c'] : ['#fffaf0', '#ffd6a0'], pale ? '#1f8f6a' : '#ffd23f', '#ffb92e')) } }),
    // 台灣花布（被單那種，常被叫成客家花布）：大紅底、牡丹，褲管寬
    floral: (c, pale) => ({ pants: { ...straight(0), fine: [84, 120], r: (t) => lerp(0.07, 0.082, t), dye: (t, a) => (t > 0.965 ? mix(c, '#000000', 0.35) : blossom((a / TAU) * 4, t * 7, c, pale ? ['#e0483a', '#ff9db4'] : ['#ffd9e2', '#ff86a8', '#fffaf0'], pale ? '#2f7a4f' : '#3fae6a', '#ffd23f')) } }),
    pleats: (c, pale) => ({ pants: null, skirts: [{ line: [[0.15, 0.045], [0.17, 0], [0.2, -0.08], [0.224, -0.18], [0.236, -0.245]], pleats: [22, 0.045], dye: (_a, v) => (v > 0.86 && v < 0.92 ? (pale ? '#20407e' : '#fffaf0') : c) }] }),
    kilt: (c, pale) => ({ pants: null, skirts: [{
        line: [[0.15, 0.045], [0.169, 0], [0.188, -0.09], [0.2, -0.19], [0.204, -0.27]], pleats: [18, 0.022],
        dye: (a, v) => (Math.abs(near(a, -0.62)) < 0.02 ? '#efe2b8' : tartan((a / TAU) * 12, v * 4.2, c, pale ? '#7a4a3a' : mix(c, '#0c1018', 0.72), pale ? '#c8362f' : '#ffe08a')),
    }], trim: (b) => {
        // 腰前面掛一個皮毛小包，三撮穗子
        b.add(ball(0.042, 16).scale(1, 1.12, 0.42), '#3a2a20', { y: -0.082, z: 0.178, rx: -0.12 });
        b.add(() => tube([[-0.034, -0.052, 0.186], [0, -0.04, 0.194], [0.034, -0.052, 0.186]], 0.0085, 12, 7), '#cfd4d6', {}, 'metal');
        for (const x of [-0.018, 0, 0.018]) b.add(ball(0.0085, 9).scale(0.8, 2.1, 0.8), '#f3efe2', { x, y: -0.104, z: 0.198 });
    } }),
};
export function bottomOf(look: Look): Legs {
    const i = look.bottomColor;
    return BOTTOMS[look.bottom](DYES[i]!, PALE_SHIRTS.includes(i) || i === 15 || i === 19, look);
}

const SOCKS: Record<Exclude<SocksId, 'none'>, (c: string, pale: boolean) => NonNullable<Lower['socks']>> = {
    ankle: (c) => ({ top: 0.86, r: 0.0035, dye: (t) => (t < 0.89 ? mix(c, '#000000', 0.1) : c) }),
    tube: (c, pale) => ({ top: 0.58, r: 0.0045, dye: (t) => ((t > 0.61 && t < 0.645) || (t > 0.67 && t < 0.705) ? (pale ? '#d8362c' : '#fffaf0') : c) }),
    argyle: (c, pale) => ({ top: 0.58, r: 0.004, dye: (t, a) => {
        if (t < 0.61) return mix(c, '#000000', 0.3);
        const [x, y] = [(a / TAU) * 4, (t - 0.61) * 9];
        const [p, q] = [((x + y) % 1 + 1) % 1, ((x - y) % 1 + 1) % 1];
        if (Math.abs(p - 0.5) < 0.05 || Math.abs(q - 0.5) < 0.05) return pale ? '#d8362c' : '#fffaf0';
        return p < 0.5 === q < 0.5 ? c : mix(c, pale ? '#3f5478' : '#ffd9a0', 0.55);
    } }),
    // 泡泡襪：一層一層堆在腳踝
    loose: (c) => ({ top: 0.58, r: 0.014, dye: (t) => mix(c, '#000000', 0.09 * (1 + Math.sin(t * 95))) }),
    // 鯊魚咬著小腿：襪口是一圈牙齒、紅紅的嘴，底下兩隻眼睛、白肚子
    shark: (c) => ({ top: 0.53, r: 0.0085, dye: (t, a) => {
        const saw = Math.abs((((a / TAU) * 9) % 1 + 1) % 1 - 0.5) * 2;
        if (t < 0.6) return (t - 0.53) / 0.07 < saw * 0.8 + 0.1 ? '#fffdf5' : '#e23b4a';
        const [x, y] = [Math.abs(near(a, FRONT)), t - 0.685];
        const eye = Math.hypot((x - 0.85) * 0.05, y);
        if (eye < 0.011) return '#17110f';
        if (eye < 0.021) return '#ffffff';
        if (x > 1.25 && x < 1.75 && Math.abs(y - 0.06 - (x - 1.5) * 0.02) < 0.028 && ((x * 6) % 1) < 0.32) return mix(c, '#000000', 0.45);
        return x > 2.35 ? '#eef3f6' : c;
    } }),
    prawn: (c) => ({ top: 0.55, r: 0.0045, dye: (t, a) => {
        if (t < 0.585) return '#ff6a3c';
        // 一隻一隻彎著的小蝦子
        const [x, y] = [(((a / TAU) * 4 + Math.floor((t - 0.585) * 9) * 0.5) % 1 + 1) % 1 - 0.5, (((t - 0.585) * 9) % 1) - 0.5];
        const [d, w] = [Math.hypot(x, y * 0.95), Math.atan2(y, x)];
        return Math.abs(d - 0.25) < 0.105 - Math.max(0, w) * 0.02 && Math.abs(near(w, -0.9)) > 0.75 ? (Math.floor(w * 3.4) % 2 ? '#ff8a5c' : '#ff6a3c') : c;
    } }),
};
export const socksOf = (look: Look): Lower['socks'] => (look.socks === 'none' ? null : SOCKS[look.socks](DYES[look.socksColor]!, PALE_SHIRTS.includes(look.socksColor)));

type P3 = readonly [number, number, number];
const curve = (points: readonly P3[]) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
/** 站著的腿，從胯下到腳踝。`dy`：走路的腿從胯下轉，原點在那裡 */
const standing = (x: number, dy = 0) => curve([[x, 0, 0], [x, ANKLE / 4, 0.001], [x, ANKLE / 2, 0.002], [x, ANKLE * 0.75, 0], [x, ANKLE - 0.008, 0]].map(([a, y, z]) => [a!, y! - dy, z!] as const));
/** 坐著的腿：膝蓋在中間 */
const sitting = (s: number) => curve([[s * 0.066, 0.036, -0.03], [s * 0.084, 0.03, 0.06], [s * 0.094, 0.026, 0.16], [s * 0.102, -0.03, 0.238], [s * 0.104, -0.12, 0.254], [s * 0.105, -0.23, 0.254], [s * 0.105, -0.345, 0.25]]);

/** 腿上畫的褲子、皮膚、襪子，加一隻鞋 */
function leg(b: Batch, o: Outfit, { pants, socks, shoes }: Lower, side: number, line: THREE.Curve<THREE.Vector3>, size: P3, at: { x?: number; y: number; z: number }, long?: number, hem = 0): void {
    const section = (from: number, to: number, seg = 14) => Array.from({ length: seg + 1 }, (_, i) => line.getPoint(lerp(from, to, i / seg)));
    const tall = shoes.id === 'rain' ? 0.56 : shoes.id === 'boots' ? 0.79 : 1;
    /** 雨鞋把褲管塞進去 */
    const tuck = pants && shoes.id === 'rain' && pants.to > 0.62;
    const cut = tuck ? { ...pants, to: 0.62, r: (t: number, a: number) => lerp(pants.r(t, a), 0.05, smooth01((t - 0.5) / 0.1)) } : pants;
    const bare = Math.max(hem, cut ? cut.to - 0.14 : 0);
    if (bare < 0.97) {
        const from = Math.max(0, bare);
        b.add(limb(line, side, from, 1, skinny, o.skin), o.skin, {}, 'skin');
        if (from > 0) b.add(() => tube(section(from, from + 0.02, 2).map((p) => p.toArray()), 0.02, 2, 8), o.skin, {}, 'skin');
    }
    if (socks) b.add(limb(line, side, socks.top, 1, (t) => skinny(t) + socks.r * (socks.r > 0.01 ? 0.7 + 0.5 * Math.sin(t * 95) : 1), '#fff', socks.dye, 72, socks.r > 0.01 ? 60 : 80), '#fff');
    if (cut) sleeve(b, line, side, { ...cut, dye: cut.dye && ((t, a) => { const c = cut.dye!(t, a); return c === 'skin' ? o.skin : c; }) }, o.trousers);
    foot(b, { shoes, skin: o.skin, sock: socks ? mix(socks.dye(1, 0), '#000', 0) : null, shaft: tall < 1 ? (r, color, to = 1) => limb(line, side, tall, to, r, color) : undefined }, side, size, at, long);
}
/** 腿上的一段：`from` 到 `to` 有多粗 */
const limb = (line: THREE.Curve<THREE.Vector3>, side: number, from: number, to: number, r: (t: number) => number, color: string, dye?: (t: number, a: number) => Tint, cols = 18, rows = 22) => {
    const ring = along(line, side, 0);
    return weave((u, v) => {
        const t = lerp(from, to, v);
        const { p, out, up } = ring(t);
        const a = u * TAU;
        return p.clone().addScaledVector(out, Math.cos(a) * r(t)).addScaledVector(up, Math.sin(a) * r(t));
    }, (u, v) => dye?.(lerp(from, to, v), u * TAU) ?? color, cols, rows, true, side < 0);
};

/** 褲頭到胯下：上面是圓的腰，往下收進兩條褲管裡面。花樣照底下那條褲管的哪一面接上去 */
export function hips(b: Batch, o: Outfit, sit: boolean): void {
    const pants = o.mine!.pants;
    // 只有裙子的，裙子自己就蓋住了
    if (!pants) return;
    const low = sit ? -0.04 : -0.052;
    const at = (u: number, v: number) => {
        const [s, c] = [Math.sin(u * TAU), Math.cos(u * TAU)];
        const k = smooth01((v - 0.2) / 0.62);
        const end = v > 0.94 ? 1 - (v - 0.94) * 12 : 1;
        const pow = lerp(1, 0.62, k);
        return new THREE.Vector3(Math.sign(s) * Math.abs(s) ** pow * lerp(0.15, 0.136, k) * end, lerp(0.05, low, Math.min(1, v / 0.97)), Math.sign(c) * Math.abs(c) ** pow * lerp(0.127, sit ? 0.09 : 0.056, k) * end);
    };
    b.add(weave(at, (u, v) => {
        if (!pants.dye) return o.trousers;
        const p = at(u, v);
        const c = pants.dye(v * 0.27 - 0.06, -Math.sign(p.z || 1) * Math.acos(Math.max(-1, Math.min(1, (Math.abs(p.x) - 0.078) / 0.068))));
        return c === 'skin' ? o.trousers : c;
    }, 84, 24, true), '#fff');
}
/** 裙子蓋到腿的哪裡，那以上不用畫 */
const hemOf = (o: Outfit) => Math.max(0, ...(o.skirts ?? []).filter((s) => !s.split).map((s) => s.line.at(-1)![1] / ANKLE - 0.16));
export const legsStand = (b: Batch, o: Outfit, side: number) => leg(b, o, o.mine!, side, standing(side * 0.078), [0.095, 0.06, 0.19], { x: side * 0.08, y: -0.49, z: 0.03 }, undefined, o.mine!.pants ? 0 : hemOf(o));
/** 走路的一條腿，原點在胯下 */
export const legWalk = (b: Batch, o: Outfit, side: number, hip: number) => leg(b, o, o.mine!, side, standing(0, hip), [0.095, 0.06, 0.19], { y: -0.49 - hip, z: 0.03 }, undefined, o.mine!.pants ? 0 : hemOf(o));
export const legSit = (b: Batch, o: Outfit, side: number, long: number, z: number) => leg(b, o, o.mine!, side, sitting(side), [0.086, 0.052, long], { x: side * 0.106, y: -0.365, z }, long, o.mine!.pants ? 0 : hemOf(o));
export const skirtsOn = (b: Batch, skirts: readonly Skirt[], sit: boolean) => {
    for (const s of skirts) (sit ? lap : skirtOf)(b, s);
};
