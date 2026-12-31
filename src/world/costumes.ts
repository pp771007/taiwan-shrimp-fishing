/** 輪廓跟一般上衣不一樣的衣服：袍子、寬袖、裙子、敞開的外套。每一件都照真人實拍的照片做，出處在 docs/research.md */
import * as THREE from 'three';
import { PALE_SHIRTS, SKINS, type Look } from '../engine/look.ts';
import { BODY, belt, highCollar, neckband, shrimpPrint, zip } from './clothes.ts';
import { POINTS_A_STEP, ball, box, cyl, lerp, ring, rush, smooth01, type Batch, type Work } from './kit.ts';
import type { Cut, Lower, Outfit, Skirt, Tint } from './outfit.ts';
import { Round, type Spot } from './round.ts';

/** 跟一般上衣一樣：越上面越亮，裙子接下去不會有一條界線 */
export const glow = (_x: number, y: number) => (y > 0 ? 0.84 + y * 0.52 : 0.84 + y * 0.06);
export type Dye = (u: number, v: number) => Tint;
/** 一件上衣要寫的。把下半身一起佔掉的，`pants`、`shoes`、`gloves` 由它決定 */
export type Worn = Pick<Outfit, 'top' | 'sleeve'> & Partial<Pick<Outfit, 'cut' | 'skirts' | 'piping' | 'sleeveColor' | 'rings' | 'cuff'>> & Partial<Pick<Lower, 'pants' | 'shoes' | 'gloves'>>;

/** 螢幕上的 0–255 → 算光用的亮度 */
const LINEAR = Float64Array.from({ length: 256 }, (_, i) => THREE.ColorManagement.colorSpaceToWorking(new THREE.Color(i / 255, 0, 0), THREE.SRGBColorSpace).r);
/** 跟 `into.set(color)` 一樣，但快很多：一件花衣服要上好幾千個點的顏色 */
function tintOf(color: Tint, into: THREE.Color): THREE.Color {
    const n = typeof color === 'number' ? color : color.length === 7 && color[0] === '#' ? parseInt(color.slice(1), 16) : NaN;
    if (Number.isNaN(n)) return into.set(color);
    into.r = LINEAR[(n >> 16) & 255]!;
    into.g = LINEAR[(n >> 8) & 255]!;
    into.b = LINEAR[n & 255]!;
    return into;
}
const [from, toward] = [new THREE.Color(), new THREE.Color()];
export const mix = (a: Tint, b: Tint, k: number) => `#${tintOf(a, from).lerp(tintOf(b, toward), k).getHexString()}`;
export const TAU = Math.PI * 2;
/** 差幾弧度，-π 到 π */
export const near = (a: number, to: number) => Math.atan2(Math.sin(a - to), Math.cos(a - to));

/** 一格一格的點接成一片布，顏色一點一點上。`loop`：左右接成一圈。幾千個點，分好幾格做 */
export function* weave(at: (u: number, v: number) => THREE.Vector3, dye: Dye, cols: number, rows: number, loop = false, flip = false): Work<THREE.BufferGeometry> {
    const wide = loop ? cols : cols + 1;
    const points = wide * (rows + 1);
    const [pos, tones, normal] = [new Float32Array(points * 3), new Float32Array(points * 3), new Float32Array(points * 3)];
    const index = new (points > 65535 ? Uint32Array : Uint16Array)(cols * rows * 6);
    const c = new THREE.Color();
    let k = 0;
    for (let j = 0; j <= rows; j++) {
        for (let i = 0; i < wide; i++) {
            const [u, v] = [i / cols, j / rows];
            at(u, v).toArray(pos, k);
            tintOf(dye(u, v), c).toArray(tones, k);
            k += 3;
        }
        yield;
    }
    k = 0;
    for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
            const [p, q] = [j * wide + i, j * wide + ((i + 1) % wide)];
            for (const n of [p, p + wide, q, q, p + wide, q + wide]) index[k++] = n;
        }
        if (j % 8 === 7) yield;
    }
    if (flip) index.reverse();
    yield;
    // 朝哪一面：旁邊幾片加起來。three 自己的 `computeVertexNormals` 算的一樣，慢好幾倍
    for (let i = 0; i < index.length; i += 3) {
        if (i && i % (POINTS_A_STEP * 3) === 0) yield;
        const [p, q, r] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
        const [ax, ay, az] = [pos[r]! - pos[q]!, pos[r + 1]! - pos[q + 1]!, pos[r + 2]! - pos[q + 2]!];
        const [bx, by, bz] = [pos[p]! - pos[q]!, pos[p + 1]! - pos[q + 1]!, pos[p + 2]! - pos[q + 2]!];
        const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
        for (const n of [p, q, r]) {
            normal[n]! += x;
            normal[n + 1]! += y;
            normal[n + 2]! += z;
        }
    }
    for (let i = 0; i < normal.length; i += 3) {
        if (i % (POINTS_A_STEP * 3) === 0) yield;
        const long = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!) || 1;
        for (let j = i; j < i + 3; j++) normal[j]! /= long;
    }
    return new THREE.BufferGeometry()
        .setAttribute('position', new THREE.BufferAttribute(pos, 3))
        .setAttribute('normal', new THREE.BufferAttribute(normal, 3))
        .setAttribute('dye', new THREE.BufferAttribute(tones, 3))
        .setIndex(new THREE.BufferAttribute(index, 1));
}
export const cloth = (...how: Parameters<typeof weave>) => rush(weave(...how));
/** 記得上一次的答案：一圈的點都在同一個地方，不用每個點重算 */
export function last<T>(make: (t: number) => T): (t: number) => T {
    let [at, made] = [NaN, null as T];
    return (t) => {
        if (t !== at) [at, made] = [t, make(t)];
        return made;
    };
}
/** 順著一條線走到 `t`：中心在哪、哪一邊是外面（`lean`：往上斜多少）、哪一邊是上面 */
export const along = (line: THREE.Curve<THREE.Vector3>, side: number, lean: number) => last((t) => {
    const way = line.getTangent(t);
    const out = new THREE.Vector3(side, lean, 0).projectOnPlane(way).normalize();
    return { p: line.getPoint(t), out, up: new THREE.Vector3().crossVectors(way, out).multiplyScalar(-side) };
});
/** 套在身體外面的一整圈。`v` 0 在上面；`out`：離身體多遠 */
export const wrap = (top: number, bottom: number, out: (a: number, y: number) => number, dye: (a: number, y: number) => Tint, cols = 96, rows = 40) => {
    const y = (v: number) => lerp(top, bottom, v);
    return weave((u, v) => BODY.at(u * TAU, y(v), out(u * TAU, y(v))), (u, v) => dye(u * TAU, y(v)), cols, rows, true);
};

/** 袖子：順著手臂一圈一圈，袖口往裡面捲，看得到裡布 */
export function sleeve(b: Batch, line: THREE.Curve<THREE.Vector3>, side: number, { to, r, hang, dye, lining, kind, fine: [cols, rows] = [28, 34] }: Cut, color: string): void {
    const ring = along(line, side, 0.3);
    const at = (t: number, a: number, k: number) => {
        const { p: middle, out, up } = ring(t);
        const p = middle.clone().addScaledVector(out, Math.cos(a) * r(t, a) * k).addScaledVector(up, Math.sin(a) * r(t, a) * k);
        const low = Math.max(0, -(out.y * Math.cos(a) + up.y * Math.sin(a)));
        p.y -= (hang?.(t) ?? 0) * low * k;
        return p;
    };
    const turn = (u: number) => u * TAU;
    // 左右手是鏡像，布的正反面跟著反
    const [p, du, dv] = [at(0.4, 0, 1), at(0.4, 0.1, 1), at(0.45, 0, 1)];
    const flip = dv.sub(p).cross(du.sub(p)).dot(p.clone().sub(line.getPoint(0.4))) < 0;
    b.add(weave((u, v) => at(v * to, turn(u), 1), (u, v) => dye?.(v * to, turn(u)) ?? color, cols, rows, true, flip), color, {}, kind, glow);
    b.add(weave((u, v) => at(to - Math.max(0, v - 0.25) * 0.2, turn(u), v < 0.25 ? 1 - v * 0.4 : lerp(0.9, 0.3, (v - 0.25) / 0.75)), () => lining, 28, 5, true, flip), lining, {}, 'matte');
}

/** 裙子一圈一圈接起來；開衩的只接前後兩片，裡外兩面都看得到 */
function drape(b: Batch, at: (a: number, v: number, k?: number) => THREE.Vector3, { dye, pleats: [n] = [0, 0], split, fine }: Skirt, long: number, shade?: typeof glow): void {
    const rows = fine?.[1] ?? long;
    if (split) {
        for (const from of [0, Math.PI]) for (const back of [false, true]) {
            const way = (u: number) => from + (u - 0.5) * 2 * split;
            b.add(weave((u, v) => at(way(u), v, back ? 0.992 : 1), (u, v) => dye(way(u), v), fine ? Math.round((fine[0] * split) / Math.PI) : 40, rows, false, back), '#fff', {}, 'matte', shade);
        }
        return;
    }
    b.add(weave((u, v) => at(u * TAU, v), (u, v) => dye(u * TAU, v), fine?.[0] ?? (n ? n * 8 : 96), rows, true), '#fff', {}, 'matte', shade);
    // 下襬往裡面收，才有厚度
    b.add(weave((u, v) => at(u * TAU, 1 - v * 0.08, 1 - v * 0.2), (u) => mix(dye(u * TAU, 1), '#000000', 0.35), 48, 1, true), '#fff');
}
/** 站著、走路的裙子 */
export function skirtOf(b: Batch, skirt: Skirt): void {
    const { line, pleats: [n, deep] = [0, 0] } = skirt;
    const curve = new THREE.SplineCurve(line.map(([r, y]) => new THREE.Vector2(r, y)));
    const spot = last((v) => curve.getPoint(v));
    drape(b, (a, v, k = 1) => {
        const p = spot(v);
        const r = p.x * k * (1 + deep * Math.cos(a * n) * smooth01(v * 2));
        return new THREE.Vector3(Math.sin(a) * r, p.y, Math.cos(a) * r * 0.84);
    }, skirt, 72, glow);
}
/** 坐著的裙子順著這條走：從胸下往下、過了大腿、從膝蓋垂下來。`TOP`：這條的起點多高 */
const SEAT_LINE = new THREE.CatmullRomCurve3(([[0, 0.24, 0], [0, 0.13, 0.002], [0, 0.055, 0.03], [0, 0.028, 0.1], [0, 0.018, 0.18], [0, -0.03, 0.245], [0, -0.12, 0.262], [0, -0.22, 0.262], [0, -0.335, 0.262]] as const).map((p) => new THREE.Vector3(...p)));
const SEAT_LONG = SEAT_LINE.getLength();
const TOP = 0.24;
/** 坐著：同一件裙子，照離腰多遠擺到那條線上；大腿、小腿都包在裡面 */
export function lap(b: Batch, skirt: Skirt): void {
    const { line, pleats: [n, deep] = [0, 0] } = skirt;
    const curve = new THREE.SplineCurve(line.map(([r, y]) => new THREE.Vector2(r, y)));
    const right = new THREE.Vector3(1, 0, 0);
    const spot = last((v) => {
        const p = curve.getPoint(v);
        const s = Math.min(1, (TOP - p.y) / SEAT_LONG);
        return { p, at: SEAT_LINE.getPointAt(s), way: SEAT_LINE.getTangentAt(s) };
    });
    drape(b, (a, v, k = 1) => {
        const { p, at, way } = spot(v);
        /** 過了腰就離開身體，改成包住兩條腿 */
        const on = smooth01((0.1 - p.y) / 0.13);
        const fold = 1 + deep * Math.cos(a * n) * smooth01(v * 2);
        const wide = lerp(p.x, Math.min(0.235, Math.max(0.178, p.x * 0.86)), on) * k * fold;
        const thick = lerp(p.x * 0.84, 0.079, on) * k * fold;
        const up = new THREE.Vector3().crossVectors(right, way).negate();
        // 兩條腿併在一起是扁的，不是橢圓
        const flat = (x: number) => lerp(x, Math.sign(x) * Math.abs(x) ** 0.6, on);
        return at.clone().addScaledVector(right, flat(Math.sin(a)) * wide).addScaledVector(up, flat(Math.cos(a)) * thick);
    }, skirt, 84);
}

/** 交領：左邊的一定疊在右邊上面（反過來是往生的人穿的） */
function crossed(b: Batch, color: string, inner: string, low: number, w = 0.026): void {
    const over = (s: number): Spot[] => [[s * Math.PI, 0.384], [s * 2.2, 0.386], [s * 1.35, 0.382], [s * 0.72, 0.352], [s * 0.18, 0.302], [s * -0.32, (0.302 + low) / 2], [s * -0.7, low]];
    for (const [s, lift] of [[-1, 0.004], [1, 0.0085]] as const) {
        b.add(() => BODY.ribbon(over(s).map(([a, y]) => [a, y + 0.0065] as const), w * 0.75, 0.004, lift - 0.001), inner);
        b.add(() => BODY.ribbon(over(s), w, 0.005, lift), color);
    }
}
/** 交領中間露出來的脖子 */
const bare = (a: number, y: number) => y > 0.3 && Math.abs(near(a, 0)) < ((y - 0.3) / 0.087) * 0.95;

/** 腰帶、裙帶要跟衣服跳得開 */
const ACCENT = ['#c8362f', '#e2b04a', '#f0c860', '#1f4f9a', '#f2c14e', '#f2b33d', '#7a3a78', '#f0c860', '#1c3a70', '#a8352c', '#1c4f6e', '#e8d2a0', '#e6a23c', '#e2b04a'] as const;
const accent = (look: Look) => ACCENT[look.topColor]!;
const pale = (look: Look) => PALE_SHIRTS.includes(look.topColor);

/** 浴衣：直條紋、袋子袖、腰上一條寬帶子在背後打結 */
export function yukata(b: Batch, look: Look, c: string): Worn {
    const thread = pale(look) ? '#27457f' : '#f4f0e2';
    const obi = accent(look);
    // 一組三條，中間那條粗
    const stripe = (x: number) => { const k = ((x % 1) + 1) % 1; return Math.abs(k - 0.5) < 0.09 || Math.abs(k - 0.24) < 0.04 || Math.abs(k - 0.76) < 0.04 ? thread : c; };
    const skin = SKINS[look.skin]!;
    b.add(wrap(0.387, 0.02, () => 0.004, (a, y) => (bare(a, y) ? skin : stripe((a / TAU) * 14)), 224, 26), c, {}, 'matte', glow);
    crossed(b, mix(c, '#000000', 0.22), '#fffdf4', 0.17);
    b.add(() => BODY.belt(0.098, 0.186, 0.012, 48), obi);
    for (const y of [0.11, 0.167]) belt(b, y, 0.007, '#fff6dc', 'matte', 0.0135);
    // 文庫結：兩片往下垂的翅膀，中間一顆結
    for (const s of [-1, 1]) {
        b.add(box(0.105, 0.075, 0.036, 0.017, 3), obi, { x: s * 0.055, y: 0.158, z: -0.166, rz: s * -0.3 });
        b.add(box(0.05, 0.1, 0.014, 0.006, 2), mix(obi, '#000000', 0.12), { x: s * 0.03, y: 0.088, z: -0.166, rz: s * 0.16 });
    }
    b.add(box(0.038, 0.066, 0.05, 0.014, 3), mix(obi, '#ffffff', 0.18), { y: 0.158, z: -0.171 });
    return {
        top: c, sleeve: 'long', pants: null,
        cut: { to: 0.86, joint: 0.05, r: (t) => lerp(0.059, 0.064, t), hang: (t) => 0.105 * smooth01((t - 0.18) / 0.4), dye: (t) => stripe(t * 5 + 0.1), lining: mix(c, '#000000', 0.45) },
        skirts: [{ line: [[0.158, 0.11], [0.169, 0.02], [0.172, -0.14], [0.164, -0.3], [0.158, -0.425]], narrow: true, dye: (a) => (Math.abs(near(a, -0.42)) < 0.022 ? mix(c, '#000000', 0.4) : stripe((a / TAU) * 14)) }],
    };
}

/** 韓服：短上衣、胸口一條長長的衣帶、從胸下就開始蓬的大裙子 */
export function hanbok(b: Batch, look: Look, c: string): Worn {
    const coat = look.topColor === 0 ? '#f7c3d0' : '#fffaf0';
    const sash = accent(look);
    const skin = SKINS[look.skin]!;
    b.add(wrap(0.387, 0.2, () => 0.007, (a, y) => (bare(a, y) ? skin : coat), 112, 22), coat, {}, 'matte', (_x, y) => 0.9 + y * 0.2);
    const skirt = new Round([[0.33, -0.44], [0.322, -0.32], [0.29, -0.16], [0.24, 0], [0.195, 0.12], [0.163, 0.215], [0.15, 0.24]], 0.84);
    crossed(b, sash, '#ffffff', 0.212, 0.024);
    b.add(() => BODY.belt(0.196, 0.207, 0.0095, 48), mix(coat, '#000000', 0.08));
    // 衣帶綁在自己的右胸：一個圈往左、兩條尾巴垂到裙子上
    const [x, y] = [-0.028, 0.254];
    b.add(ball(0.0125, 12).scale(1.1, 0.9, 0.6).applyMatrix4(BODY.on(BODY.side(x, y), y, 0.017)), sash);
    b.add(new THREE.TorusGeometry(0.021, 0.0065, 7, 20).scale(1.35, 0.62, 0.7).rotateZ(-0.12).applyMatrix4(BODY.on(BODY.side(x + 0.03, y), y + 0.003, 0.018)), sash);
    for (const [a0, a1, low, tone] of [[-0.17, -0.2, -0.13, 0], [-0.24, -0.36, -0.06, 0.14]] as const) {
        b.add(() => BODY.ribbon([[a0, 0.25], [a0, 0.225], [a0, 0.2]], 0.021, 0.004, 0.0135), mix(sash, '#000000', tone));
        b.add(skirt.ribbon([[a0, 0.215], [(a0 + a1) / 2, 0.08], [a1, low]], 0.021, 0.004, 0.011), mix(sash, '#000000', tone));
    }
    const gold = pale(look) ? '#b8862c' : '#f3d27a';
    return {
        top: coat, sleeve: 'long', pants: null,
        cut: { to: 0.9, joint: 0.05, r: (t) => 0.056 + 0.014 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** 0.8, hang: (t) => 0.035 * Math.sin(Math.min(1, t * 1.1) * Math.PI), dye: (t) => (t > 0.8 ? sash : t > 0.775 ? '#ffffff' : coat), lining: '#e9dcc8' },
        skirts: [{
            line: [[0.153, 0.236], [0.166, 0.21], [0.205, 0.1], [0.248, -0.02], [0.292, -0.18], [0.32, -0.33], [0.328, -0.44]], pleats: [26, 0.035],
            // 下襬一圈金箔的花
            dye: (a, v) => {
                if (v > 0.965) return mix(c, '#000000', 0.18);
                if ((v > 0.945 && v < 0.955) || (v > 0.775 && v < 0.785)) return gold;
                if (v < 0.8 || v > 0.93) return c;
                // 一朵一朵的花：五片花瓣
                const [x, y] = [((((a / TAU) * 16) % 1) + 1) % 1 - 0.5, (v - 0.865) * 7.4];
                const d = Math.hypot(x, y);
                return d < 0.09 ? '#ffffff' : d < 0.27 + 0.11 * Math.cos(Math.atan2(y, x) * 5) ? gold : c;
            },
        }],
    };
}

/** 客家藍衫：領口斜斜開到右邊腋下，鑲三道邊，袖口反摺；下襬蓋到大腿 */
export function lanshan(b: Batch, look: Look, c: string): Worn {
    const [white, dark] = [pale(look) ? '#20407e' : '#fbf6e8', pale(look) ? '#d8362c' : '#16233f'];
    b.add(wrap(0.387, 0.02, () => 0.006, () => c, 48, 16), c, {}, 'matte', glow);
    const edge: Spot[] = [[0.06, 0.372], [-0.12, 0.352], [-0.42, 0.328], [-0.85, 0.302], [-1.25, 0.262], [-1.5, 0.21], [-1.54, 0.12], [-1.55, 0.03]];
    const band = (drop: number, w: number, color: string, lift: number) => b.add(() => BODY.ribbon(edge.map(([a, y], i) => [a + (i > 4 ? drop * 5 : drop * 1.5), y - (i > 4 ? 0 : drop)] as const), w, 0.003, lift), color);
    band(0, 0.021, dark, 0.0075);
    band(0.018, 0.015, white, 0.007);
    band(0.0325, 0.009, '#7fb4e8', 0.007);
    b.add(() => BODY.belt(0.371, 0.39, 0.009, 40), dark);
    // 布扣：一顆結、一條橫的
    for (const [a, y] of [[0.02, 0.368], [-0.5, 0.323], [-1.18, 0.27], [-1.54, 0.16]] as const) {
        b.add(ball(0.0078, 10).applyMatrix4(BODY.on(a, y, 0.013)), '#e2b04a');
        b.add(() => BODY.cord([[a - 0.17, y - 0.006], [a, y], [a + 0.17, y + 0.004]], 0.0036, { out: 0.0115, seg: 12 }), white);
    }
    return {
        top: c, sleeve: 'long', 
        cut: { to: 0.76, joint: 0.05, r: (t) => lerp(0.057, 0.076, smooth01(t * 1.25)), hang: (t) => 0.02 * t, dye: (t) => (t > 0.7 ? dark : t > 0.645 ? white : t > 0.615 ? c : t > 0.595 ? '#7fb4e8' : c), lining: white },
        skirts: [{ line: [[0.169, 0.04], [0.179, -0.03], [0.188, -0.11], [0.192, -0.17]], dye: (a, v) => (v > 0.86 ? dark : v > 0.74 ? white : Math.abs(near(a, -1.55)) < 0.05 || Math.abs(near(a, 1.55)) < 0.05 ? dark : c) }],
    };
}

/** 墨西哥斗篷：一整塊織的彩條布，前後尖尖的垂下來，邊上一圈鬚 */
export function poncho(b: Batch, _look: Look, c: string): Worn {
    neckband(b, '#fbf8ee');
    const outline = new THREE.SplineCurve([[0.066, 0.392], [0.1, 0.372], [0.172, 0.33], [0.232, 0.255], [0.272, 0.165], [0.3, 0.08]].map(([r, y]) => new THREE.Vector2(r, y)));
    const at = (u: number, v: number, out = 0) => {
        const a = u * TAU;
        const p = outline.getPoint(v);
        const fold = 1 + 0.02 * Math.sin(a * 9) * v * v;
        return new THREE.Vector3(Math.sin(a) * (p.x * fold + out), p.y - 0.085 * v * v * Math.cos(a * 2), Math.cos(a) * (p.x * fold * lerp(0.86, 1 + 0.22 * Math.max(0, Math.cos(a)), v) + out));
    };
    const [d, w] = [mix(c, '#000000', 0.45), '#fff3d6'];
    /** 從領口往外的彩條：寬度、顏色 */
    const bands = [[3, c], [1, d], [1, '#ffcf3a'], [2, '#e8432e'], [1, w], [2, '#1f9c86'], [1, d], [3, c], [1, w], [1, '#e85a9a'], [2, '#ffcf3a'], [1, d], [2, '#e8432e'], [1, w], [3, c], [1, '#1f9c86'], [1, d]] as const;
    const all = bands.reduce((s, [n]) => s + n, 0);
    const line = bands.flatMap(([n, color]) => Array.from({ length: n }, () => color));
    b.add(weave(at, (u, v) => {
        const row = Math.min(all - 1, Math.floor(v * all));
        const color = line[row]!;
        // 中間那道主色織一排菱形
        if (row >= 11 && row <= 13) return Math.abs((((u * 22) % 1) + 1) % 1 - 0.5) * 3 + Math.abs(v * all - 12.5) < 1.3 ? w : color;
        return color;
    }, 132, 84, true), c);
    b.add(cloth((u, v) => at(u, 1 - v * 0.6, -0.007 - v * 0.004), () => mix(c, '#000000', 0.45), 48, 6, true).scale(1, 1, 1), d);
    for (let i = 0; i < 66; i++) {
        const p = at(i / 66, 1, -0.002);
        b.add(cyl(0.0042, 0.0026, 0.04, 5), i % 2 ? w : c, { x: p.x, y: p.y - 0.017, z: p.z, rz: Math.sin(i * 7) * 0.12 });
    }
    return { top: '#fbf8ee', sleeve: 'short' };
}

/** 立起來的羅紋領、袖口、下襬 */
const ribs = (b: Batch, color: string, line: string) => {
    highCollar(b, color);
    b.add(() => BODY.belt(0.012, 0.052, 0.012, 48), color);
    for (const y of [0.02, 0.036]) belt(b, y, 0.007, line, 'matte', 0.0135);
};
/** 橫須賀那種緞面刺繡外套：正面兩個小的，背後一大片繡著蝦子翻浪 */
export function sukajan(b: Batch, look: Look, c: string): Worn {
    const arm = pale(look) ? '#24365f' : '#f6ecd2';
    const rib = pale(look) ? '#24365f' : mix(c, '#000000', 0.55);
    b.add(wrap(0.38, 0.03, (a, y) => 0.006 + 0.002 * Math.sin(y * 50) * Math.sin(a * 4), () => c, 72, 24), c, {}, 'plastic');
    ribs(b, rib, arm);
    zip(b, '#e6c25a', 'metal', 0.03, 0.376);
    const gold = '#ffce4a';
    shrimpPrint(b, '#ff7a45', '#ffd0a0', [-0.072, 0.262, 0.46], 0.006);
    // 另一邊一朵牡丹
    const bloom = (x: number, y: number, k: number, color: string) => {
        for (let i = 0; i < 6; i++) b.add(new THREE.SphereGeometry(1, 9, 6).scale(0.013 * k, 0.011 * k, 0.0035).applyMatrix4(BODY.on(BODY.side(x + Math.cos(i * 1.047) * 0.013 * k, y), y + Math.sin(i * 1.047) * 0.013 * k, 0.009)), i % 2 ? color : mix(color, '#ffffff', 0.25));
        b.add(ball(0.0075 * k, 9).scale(1, 1, 0.6).applyMatrix4(BODY.on(BODY.side(x, y), y, 0.012)), gold);
    };
    bloom(0.074, 0.262, 1.15, '#ff5c86');
    // 背後
    const back = (x: number, y: number) => Math.PI + BODY.side(x, y);
    b.add(() => BODY.sewn((u, v) => {
        // 太陽：圓的一片
        const [px, py] = [(u - 0.5) * 2, (v - 0.5) * 2];
        const k = 0.088 * Math.sqrt(1 - Math.min(1, (py * py) / 2));
        const y = 0.215 + py * 0.088 * Math.sqrt(1 - (px * px) / 2);
        return [back(px * k, y), y];
    }, 0.002, { cols: 18, rows: 18, lift: 0.0105 }), '#ffdf9a');
    b.origin({ ry: Math.PI });
    // 蝦子比底下的太陽再高一點
    shrimpPrint(b, '#e23b2c', '#ff7a45', [0.004, 0.215, 1.12], 0.0125);
    for (const [row, [y, tone]] of ([[0.128, '#2f7fd0'], [0.106, '#ffffff'], [0.084, '#2f7fd0'], [0.066, '#ffffff']] as const).entries()) for (let i = -4; i <= 4; i++) {
        const x = (i + (row % 2) / 2) * 0.031;
        if (Math.abs(x) > 0.115) continue;
        for (const [r, color] of [[0.0165, tone], [0.0105, gold]] as const) b.add(new THREE.TorusGeometry(r, 0.0024, 5, 12, Math.PI).applyMatrix4(BODY.on(BODY.side(x, y), y, 0.0135)), color);
    }
    bloom(-0.085, 0.3, 1.1, '#ff5c86');
    bloom(0.088, 0.305, 0.95, '#ffffff');
    b.origin();
    return {
        top: c, sleeve: 'long', sleeveColor: arm,
        cut: { to: 0.93, r: (t) => (t > 0.86 ? 0.0405 : 0.046 + 0.004 * Math.sin(t * 34)), dye: (t, a) => (t > 0.86 ? (Math.floor((t - 0.86) * 60) % 2 ? arm : rib) : Math.abs(near(a, 0)) < 0.22 ? c : arm), lining: rib, joint: 0.057, kind: 'plastic' },
    };
}
/** 羽絨外套：一節一節鼓起來，亮面 */
export function puffer(b: Batch, look: Look, c: string): Worn {
    const [top, low, n] = [0.352, 0.012, 6];
    const line = pale(look) ? '#20407e' : '#f6efdc';
    b.add(wrap(top, low, (_a, y) => 0.008 + 0.024 * Math.abs(Math.sin(((top - y) / (top - low)) * n * Math.PI)) ** 0.55, () => c, 56, 60), c, {}, 'plastic');
    // 領子也是兩節鼓的
    for (const [y, r, k] of [[0.366, 0.094, 0.031], [0.399, 0.088, 0.027]] as const) b.add(ring(r, k, 36).rotateX(Math.PI / 2 + 0.06).scale(1, 0.9, 0.9), c, { y }, 'plastic');
    b.add(() => BODY.sewn((u, v) => { const y = lerp(0.02, 0.35, v); return [BODY.side((u - 0.5) * 0.02, y), y]; }, 0.006, { cols: 3, rows: 14, lift: 0.029 }), line);
    for (const s of [-1, 1]) b.add(() => BODY.cord([[s * 0.5, 0.075], [s * 0.62, 0.105], [s * 0.72, 0.14]], 0.004, { out: 0.034 }), line);
    return {
        top: c, sleeve: 'long',
        cut: { to: 0.93, r: (t) => 0.043 + 0.021 * Math.abs(Math.sin((t / 0.93) * 6 * Math.PI)) ** 0.6, lining: line, joint: 0.069, kind: 'plastic' },
    };
}

/** 騎士皮衣：斜拉鍊、兩片大翻領、腰上一條皮帶 */
export function biker(b: Batch, look: Look, c: string): Worn {
    const [steel, dark] = ['#dfe4e6', mix(c, '#000000', 0.35)];
    const tee = look.topColor === 0 ? '#2a2b32' : '#fbf8ee';
    neckband(b, tee);
    /** 開口的左右兩邊：右邊那片蓋過中間 */
    const open = (y: number) => lerp(0.0, 0.62, smooth01((y - 0.13) / 0.24));
    const edge = (s: number, y: number) => (s > 0 ? open(y) + lerp(0.34, 0.02, smooth01((y - 0.03) / 0.2)) : -open(y) + lerp(0.34, 0, smooth01((y - 0.03) / 0.2)));
    b.add(() => BODY.sewn((u, v) => { const y = lerp(0.03, 0.372, v); return [lerp(edge(1, y), TAU + edge(-1, y), u), y]; }, 0.0085, { cols: 56, rows: 20 }), c, {}, 'plastic', (_x, y) => 0.86 + y * 0.4);
    for (const s of [-1, 1]) {
        // 翻領：從脖子到胸口往外翻，尖角扣一顆釦子
        b.add(() => BODY.sewn((u, v) => {
            const y = lerp(0.168, 0.352, v);
            const w = v < 0.72 ? lerp(0.02, 0.5, (v / 0.72) ** 0.85) : lerp(0.5, 0.2, (v - 0.72) / 0.28);
            return [edge(s, y) + s * w * u, y];
        }, 0.0055, { cols: 8, rows: 18, lift: 0.0095 }), mix(c, '#ffffff', 0.1), {}, 'plastic');
        b.add(ball(0.0062, 9).scale(1, 1, 0.6).applyMatrix4(BODY.on(edge(s, 0.3) + s * 0.36, 0.3, 0.0165)), steel, {}, 'metal');
        // 領子
        b.add(() => BODY.sewn((u, v) => [s * lerp(lerp(0.5, 0.62, v), Math.PI + 0.05, u), lerp(0.345 - 0.03 * Math.exp(-((u / 0.16) ** 2)), 0.394, v)], 0.0055, { cols: 18, rows: 5, lift: 0.011 }), mix(c, '#ffffff', 0.1), {}, 'plastic');
        // 口袋的斜拉鍊
        b.add(() => BODY.cord([[s * 0.78 + 0.1, 0.1], [s * 0.95 + 0.1, 0.13], [s * 1.12 + 0.1, 0.165]], 0.0042, { out: 0.011 }), steel, {}, 'metal');
        // 肩章
        b.add(box(0.034, 0.008, 0.062, 0.004), dark, { x: s * 0.128, y: 0.372, rz: s * -0.55 }, 'plastic');
        b.add(ball(0.0055, 8), steel, { x: s * 0.121, y: 0.381, z: 0.02 }, 'metal');
    }
    b.add(() => BODY.cord(Array.from({ length: 9 }, (_, i) => { const y = lerp(0.034, 0.36, i / 8); return [edge(-1, y), y] as const; }), 0.0046, { out: 0.0095 }), steel, {}, 'metal');
    b.add(() => BODY.cord(Array.from({ length: 7 }, (_, i) => { const y = lerp(0.2, 0.36, i / 6); return [edge(1, y), y] as const; }), 0.0046, { out: 0.0095 }), steel, {}, 'metal');
    b.add(() => BODY.belt(0.022, 0.05, 0.0135, 48), dark, {}, 'plastic');
    b.add(new THREE.TorusGeometry(0.0185, 0.0036, 4, 4).rotateZ(Math.PI / 4).scale(1.25, 1.05, 1).applyMatrix4(BODY.on(0.34, 0.036, 0.018)), steel, {}, 'metal');
    return {
        top: tee, sleeve: 'long', sleeveColor: c,
        cut: { to: 0.93, r: (t) => 0.0435 + 0.0018 * Math.sin(t * 40), lining: dark, joint: 0.057, kind: 'plastic' },
    };
}
