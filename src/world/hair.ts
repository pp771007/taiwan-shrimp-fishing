/** 頭髮：從髮旋往外梳成一束一束的殼，髮尾收尖；馬尾、辮子是一根一根的髮束。頭的中心是原點、臉朝 +z */
import * as THREE from 'three';
import type { HairId } from '../engine/look.ts';
import { ball, lerp, ring, scatter, smooth01, type Batch } from './kit.ts';
import { R, type Skull } from './skull.ts';

type P3 = readonly [number, number, number];
/** 髮尾到哪裡：正前、額角、耳朵、耳後、後腦勺各從頭頂往下幾弧度。超過 `drop` 的部分是垂下來的長度 */
type Line = readonly [number, number, number, number, number];
const AT = [0, 0.86, 1.52, 2.1, Math.PI] as const;

interface Cut {
    hem: Line;
    /** 右半邊（畫面左邊）不一樣長的話 */
    other?: Line;
    /** 髮旋往後、往旁邊偏多少 */
    whorl?: readonly [number, number];
    /** 頭頂多蓬、髮尾離頭皮多遠 */
    puff: number;
    edge?: number;
    /** 分成幾束、髮尾多尖、束和束之間多深 */
    clumps: number;
    tip: number;
    groove?: number;
    /** 前面的髮尾往旁邊撥多少 */
    sweep?: number;
    /** 從哪裡開始離開頭、直直垂下；垂下來往外翹多少 */
    drop?: number;
    flare?: number;
    /** 頭頂禿到哪裡 */
    bald?: number;
    /** 前面往上梳起來多高 */
    rise?: number;
    /** 分線在哪、多寬、露出多少額頭 */
    part?: readonly [number, number, number];
    /** 只做前面這一片，左右各到幾弧度 */
    span?: number;
    seed?: number;
    /** 束和束之間的深淺差多少 */
    streak?: number;
}
/** 帽子把頭髮壓到離頭皮多近，照高度和前後算。各頂帽子的在 `hats.ts` */
export type Press = (y: number, z: number) => number;
export const FREE: Press = () => 9;

const hemAt = (c: Cut, theta: number): number => {
    const line = theta < 0 && c.other ? c.other : c.hem;
    const a = Math.abs(theta);
    let i = 1;
    while (i < AT.length - 1 && a > AT[i]!) i++;
    const h = lerp(line[i - 1]!, line[i]!, smooth01((a - AT[i - 1]!) / (AT[i]! - AT[i - 1]!)));
    return c.part ? h - c.part[2] * Math.exp(-(((theta - c.part[0]) / c.part[1]) ** 2)) : h;
};

const TURN = Math.PI * 2;
const PER = 6;
const ROWS = 17;
const MARCH = 0.025;

function shell(b: Batch, skull: Skull, c: Cut, color: string, press: Press): void {
    const rnd = scatter(c.seed ?? 7);
    const [back, aside] = c.whorl ?? [0.3, 0];
    const up = new THREE.Vector3(Math.sin(aside), Math.cos(back) * Math.cos(aside), -Math.sin(back)).normalize();
    const ahead = new THREE.Vector3(0, 0, 1).addScaledVector(up, -up.z).normalize();
    const side = new THREE.Vector3().crossVectors(up, ahead);
    const dir = new THREE.Vector3();
    const aim = (a: number, s: number) => dir.copy(up).multiplyScalar(Math.cos(s)).addScaledVector(ahead, Math.cos(a) * Math.sin(s)).addScaledVector(side, Math.sin(a) * Math.sin(s));
    const { drop = 9, edge = 0.05, groove = 0.05, sweep = 0, flare = 0, rise = 0, bald = 0, streak = 1, span } = c;

    const bounds = Array.from({ length: c.clumps + 1 }, (_, i) => (i + (span && (i === 0 || i === c.clumps) ? 0 : (rnd() - 0.5) * 0.5)) / c.clumps);
    if (!span) bounds[c.clumps] = bounds[0]! + 1;
    const cols = c.clumps * PER + (span ? 1 : 0);
    const pos: number[] = [];
    const tone: number[] = [];
    for (let i = 0; i < cols; i++) {
        const n = Math.min(c.clumps - 1, Math.floor(i / PER));
        const u = i / PER - n;
        const way = lerp(bounds[n]!, bounds[n + 1]!, u);
        const a0 = span ? lerp(-span, span, way) : way * Math.PI * 2 - Math.PI;
        const own = scatter(n * 131 + (c.seed ?? 7) * 17 + 3);
        own();
        const [longer, out, shine] = [own() - 0.5, own() - 0.5, own() - 0.5];
        const ridge = Math.sin(Math.PI * u) ** 0.75;
        const facing = Math.exp(-((a0 / 0.95) ** 2));

        // 沿著這一束往下走，碰到髮際或開始下垂就停
        let end = 0;
        let free = 0;
        for (let s = 0; s < 3.1; s += MARCH) {
            aim(a0, s);
            const phi = Math.acos(dir.y);
            const hem = hemAt(c, Math.atan2(dir.x, dir.z));
            end = s;
            if (phi >= Math.min(hem, drop) && s > 0.2) {
                free = Math.max(0, hem - drop);
                break;
            }
        }
        const cut = c.tip * (1 - Math.sin(Math.PI * Math.min(1, Math.max(0, u + sweep * 0.12))) ** 0.8) - longer * c.tip * 0.7;
        const total = Math.max(bald + 0.01, end + free - cut);
        const tuck = span ? smooth01((span - Math.abs(a0)) / 0.3) : 1;

        const put = (s: number, t: number, thin: number, dark: number) => {
            const a = a0 + sweep * facing * t ** 1.6;
            const on = Math.min(s, end);
            const down = s - on;
            aim(a, on);
            let f = 1 + lerp(c.puff, edge, smooth01(t * 1.05)) * tuck + groove * (ridge - 0.45) * smooth01(t * 2.4) + out * 0.03 * t;
            f += rise * facing * Math.sin(Math.PI * Math.min(1, t) ** 1.7);
            if (bald) f = lerp(0.97, f, smooth01((t - 0.02) * 5));
            f = Math.min(f, press(dir.y * R, dir.z * R)) - thin;
            const puffed = skull.swell(dir.y * R);
            const wave = 1 + flare * down;
            pos.push(dir.x * R * f * puffed.x * wave, dir.y * R * f - down * R, dir.z * R * f * puffed.z * wave - 0.004);
            const band = Math.exp(-(((dir.y - 0.7 - shine * 0.16) / 0.12) ** 2)) * ridge;
            tone.push(dark * (1 + streak * (0.4 * lerp(0.75, ridge, smooth01(t * 2)) - 0.34) + band * 0.55 * streak + (down > 0 ? Math.exp(-(((down - 0.7 - shine * 0.3) / 0.3) ** 2)) * ridge * 0.3 : 0)));
        };
        for (let j = 0; j <= ROWS; j++) {
            const t = j / ROWS;
            put(lerp(bald, total, t), t, 0, 1);
        }
        // 髮尾往裡面收，才有厚度
        put(total - 0.02, 1, 0.075, 0.6);
        put(Math.max(bald, Math.min(total, end) - 0.22), 0.9, 0.16, 0.45);
    }
    const rows = ROWS + 3;
    const index: number[] = [];
    for (let i = 0; i < (span ? cols - 1 : cols); i++) {
        const next = (i + 1) % cols;
        for (let j = 0; j < rows - 1; j++) {
            const [p, q, r, s] = [i * rows + j, next * rows + j, i * rows + j + 1, next * rows + j + 1];
            index.push(p, r, q, q, r, s);
        }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('shade', new THREE.Float32BufferAttribute(tone, 1));
    geo.setIndex(index);
    geo.computeVertexNormals();
    b.add(geo, color, {}, 'hair');
}

/** 一根髮束：中間粗、尾巴尖。`fat` 是最粗的地方在哪；給 `bend` 就是一路從根部尖上去 */
export function lock(b: Batch, points: readonly P3[], r: number, color: string, { root = 0.55, fat = 0.35, tip = 0.05, flat = 1, seg = 16, bend = 0 } = {}): void {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const radial = 9;
    const geo = new THREE.TubeGeometry(curve, seg, r, radial);
    const at = geo.attributes.position as THREE.BufferAttribute;
    const tone = new Float32Array(at.count);
    const mid = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
        const t = i / seg;
        curve.getPointAt(t, mid);
        const k = bend ? lerp(1, tip, t ** bend) : t < fat ? lerp(root, 1, smooth01(t / fat)) : lerp(1, tip, smooth01((t - fat) / (1 - fat)) ** 1.15);
        for (let j = 0; j <= radial; j++) {
            const n = i * (radial + 1) + j;
            at.setXYZ(n, mid.x + (at.getX(n) - mid.x) * k, mid.y + (at.getY(n) - mid.y) * k, mid.z + (at.getZ(n) - mid.z) * k * flat);
            tone[n] = 0.86 + 0.14 * Math.sin((j / radial) * Math.PI * 6) + 0.38 * Math.exp(-(((t - 0.36) / 0.13) ** 2));
        }
    }
    geo.setAttribute('shade', new THREE.BufferAttribute(tone, 1));
    geo.computeVertexNormals();
    b.add(geo, color, {}, 'hair');
}

/** 頭皮上的一點：往左右轉 `theta`、從頭頂往下 `phi` */
const on = (theta: number, phi: number, out: number): P3 => [Math.sin(phi) * Math.sin(theta) * R * out, Math.cos(phi) * R * out, Math.sin(phi) * Math.cos(theta) * R * out - 0.004];

// ------ 各種髮型

/** 綁起來的：髮際線貼著頭皮，全部往髮旋梳，兩側蓋過耳朵 */
const TIED: Pick<Cut, 'hem' | 'edge' | 'tip' | 'groove' | 'puff' | 'clumps'> = { hem: [0.98, 1.16, 1.98, 2.16, 2.38], edge: 0.03, tip: 0, groove: 0.022, puff: 0.075, clumps: 22 };
const BANGS: Cut = { hem: [1.16, 1.42, 1.5, 1.5, 1.5], whorl: [-0.42, 0.1], puff: 0.1, edge: 0.075, clumps: 7, tip: 0.2, groove: 0.045, sweep: 0.42, span: 1.12, seed: 5 };
const HAIRLINE: Line = [0.92, 1.04, 1.3, 2.12, 2.4];

/** 阿土伯那種只有兩側有的，玩家選不到 */
type Style = HairId | 'fringe';
const CUT: Partial<Record<Style, Cut>> = {
    short: { hem: [1.17, 1.14, 1.3, 2.2, 2.5], puff: 0.11, clumps: 15, tip: 0.24, groove: 0.06, sweep: 0.36, whorl: [0.34, -0.12] },
    side: { hem: [1.1, 1.2, 1.3, 2.12, 2.4], puff: 0.13, clumps: 13, tip: 0.13, groove: 0.05, sweep: 0.62, whorl: [0.1, -0.52], part: [-0.62, 0.2, 0.2], seed: 11 },
    part: { hem: [1.2, 1.5, 1.42, 2.18, 2.45], puff: 0.13, edge: 0.075, clumps: 14, tip: 0.16, groove: 0.055, whorl: [0.02, 0], part: [0, 0.3, 0.52], seed: 4 },
    quiff: { hem: [0.95, 1.08, 1.28, 2.1, 2.36], puff: 0.08, edge: 0.014, clumps: 17, tip: 0.05, groove: 0.045, rise: 0.34, whorl: [1.05, 0], seed: 9 },
    buzz: { hem: HAIRLINE, puff: 0.042, edge: 0.014, clumps: 40, tip: 0.03, groove: 0.004, streak: 0.22, whorl: [0.4, 0.1] },
    bowl: { hem: [1.24, 1.27, 1.5, 2.1, 2.2], puff: 0.13, edge: 0.095, clumps: 24, tip: 0.018, groove: 0.026, whorl: [0.18, 0] },
    bob: { hem: [1.22, 1.3, 2.36, 2.44, 2.42], puff: 0.14, edge: 0.13, clumps: 17, tip: 0.05, groove: 0.04, sweep: 0.16, drop: 1.56, flare: -0.06, whorl: [0.22, 0.08], seed: 3 },
    wolf: { hem: [1.2, 1.36, 2.3, 2.6, 2.85], puff: 0.16, edge: 0.085, clumps: 15, tip: 0.34, groove: 0.07, sweep: 0.3, drop: 1.85, flare: 0.14, whorl: [0.3, -0.1], seed: 21 },
    long: { hem: [1.12, 1.5, 3.1, 3.3, 3.35], puff: 0.13, edge: 0.14, clumps: 17, tip: 0.2, groove: 0.045, sweep: 0.5, drop: 1.56, flare: 0.03, whorl: [0.14, -0.38], part: [-0.5, 0.2, 0.16], seed: 13 },
    /** 阿土伯：頭頂光的，兩側和後面還有 */
    fringe: { hem: [0.9, 0.95, 1.42, 2.15, 2.4], puff: 0.1, edge: 0.05, clumps: 20, tip: 0.1, groove: 0.05, bald: 1.2, whorl: [0.1, 0] },
};

/** 盤起來的丸子：一圈圈往上轉的紋路 */
function knot(b: Batch, color: string, x: number, y: number, z: number, r: number): void {
    const geo = new THREE.SphereGeometry(1, 44, 26);
    const at = geo.attributes.position as THREE.BufferAttribute;
    const tone = new Float32Array(at.count);
    for (let i = 0; i < at.count; i++) {
        const h = at.getY(i);
        const wide = Math.sqrt(1 - h * h);
        const coil = Math.abs(Math.sin(Math.atan2(at.getZ(i), at.getX(i)) * 1.5 + Math.acos(h) * 3.1));
        const k = r * (0.9 + 0.13 * coil ** 0.6 * Math.min(1, wide * 1.6));
        at.setXYZ(i, at.getX(i) * k * 1.08, h * k * 0.9, at.getZ(i) * k * 1.08);
        tone[i] = 0.7 + 0.32 * coil + 0.4 * coil * Math.exp(-(((h - 0.5) / 0.2) ** 2));
    }
    geo.setAttribute('shade', new THREE.BufferAttribute(tone, 1));
    geo.computeVertexNormals();
    b.add(geo, color, { x, y, z }, 'hair');
}
const tie = (b: Batch, color: string, x: number, y: number, z: number, r: number, rx = 0, ry = 0) => b.add(ring(r, 0.0105, 18), color, { x, y, z, rx, ry }, 'plastic');

/** 一把綁起來的頭髮：幾根髮束順著同一條線散開 */
function tail(b: Batch, color: string, path: readonly P3[], r: number, spread: number): void {
    for (const [i, [dx, dz]] of ([[0, 0], [1, 0.3], [-1, 0.2], [0.35, -1], [-0.4, 0.9]] as const).entries()) {
        lock(b, path.map(([x, y, z], n) => {
            const k = (n / (path.length - 1)) * spread;
            return [x + dx * k, y + (i ? k * 0.35 * (i % 2 ? 1 : -0.4) : 0), z + dz * k] as const;
        }), i ? r * 0.72 : r, color, { root: 0.62, fat: 0.4, tip: 0.04 });
    }
}
function braid(b: Batch, color: string, s: number): void {
    const at = (t: number): P3 => [s * (0.166 + Math.sin(t * 2.8) * 0.018), -0.03 - t * 0.185, 0.006 + t * 0.115];
    for (let i = 0; i < 7; i++) {
        const [x, y, z] = at(i / 6);
        const k = 1.08 - i * 0.055;
        for (const w of [-1, 1]) b.add(ball(0.024 * k, 12), color, { x: x + w * 0.0125 * k, y: y - (w > 0 ? 0.0145 : 0), z, s: [0.85, 1.25, 0.95], rz: w * 0.62 }, 'hair', (_x, h) => 0.92 + h * 12);
    }
    const [x, y, z] = at(1);
    tie(b, '#e8503a', x, y - 0.024, z, 0.015, Math.PI / 2);
    for (const w of [-1, 0, 1]) lock(b, [[x, y - 0.022, z], [x + w * 0.014, y - 0.05, z + 0.004], [x + w * 0.012, y - 0.082, z + 0.002]], 0.0125, color, { root: 0.7, fat: 0.4 });
}
/** 電棒燙：一圈一圈的捲子 */
function curls(b: Batch, skull: Skull, color: string, press: Press): void {
    const line: Cut = { hem: [0.98, 1.12, 1.36, 2.12, 2.4], puff: 0.05, clumps: 18, tip: 0, edge: 0.02, groove: 0.01, streak: 0.3 };
    shell(b, skull, line, color, press);
    const rnd = scatter(5);
    const total = 150;
    for (let i = 0; i < total; i++) {
        const y = 1 - (i / total) * 1.74;
        const theta = ((i * 2.39996) % (Math.PI * 2)) - Math.PI;
        const phi = Math.acos(y);
        if (phi > hemAt(line, theta) - 0.02) continue;
        const [x, h, z] = on(theta + (rnd() - 0.5) * 0.12, phi, 1.08 + rnd() * 0.05);
        const r = 0.0142 + rnd() * 0.005;
        // 看的是這一圈的上下緣：圈心在外面、邊邊頂到帽子或蓋到頭帶的也不要
        if (Math.min(press(h + r + 0.008, z), press(h - r, z)) < 1.1) continue;
        const turn = { x, y: h, z, ry: theta, rx: -(Math.PI / 2 - phi) + (rnd() - 0.5) * 0.7, rz: rnd() * 6 };
        b.add(new THREE.TorusGeometry(r, 0.0132, 6, 10), color, { ...turn, s: [1, 0.86, 1.25] }, 'hair', (_x, _y, d) => 0.95 + d * 32);
    }
}
function spikes(b: Batch, color: string, press: Press): void {
    for (let i = 0; i < 25; i++) {
        const phi = 0.12 + Math.sqrt(i / 25) * 1.5;
        const theta = ((i * 2.39996) % (Math.PI * 2)) - Math.PI;
        if (phi > 1.0 && Math.abs(theta) < 1.15) continue;
        // 頭帶勒住的那一圈豎不起來
        if (press(Math.cos(phi) * R, Math.sin(phi) * Math.cos(theta) * R) < 1.1) continue;
        const long = 0.58 - phi * 0.1;
        const [a, m, z] = [on(theta, phi, 0.96), on(theta * 0.98, phi + 0.05, 1.2), on(theta * 0.94, phi - 0.12, 1.03 + long)];
        lock(b, [a, m, z], 0.052, color, { root: 1, fat: 0, tip: 0, seg: 9, bend: 0.85 });
    }
}

/** 爆炸頭：一大顆，由一小球一小球的捲髮堆成，臉那一塊空出來 */
function afro(b: Batch, skull: Skull, color: string, covered: boolean): void {
    const size = covered ? 1.12 : 1.42;
    shell(b, skull, { hem: [0.98, 1.14, 1.9, 2.3, 2.45], puff: size - 1, edge: size - 1.12, clumps: 16, tip: 0, groove: 0, streak: 0.1, whorl: [0.2, 0] }, `#${new THREE.Color(color).multiplyScalar(0.55).getHexString()}`, FREE);
    const rnd = scatter(31);
    const n = 330;
    for (let i = 0; i < n; i++) {
        const y = 1 - ((i + 0.5) / n) * 2;
        const [theta, phi] = [((i * 2.39996) % TURN) - Math.PI, Math.acos(y)];
        const hem = lerp(1.02, 2.5, smooth01((Math.abs(theta) - 0.72) / 0.6));
        if (phi > hem) continue;
        // 靠近髮際的貼著頭，才會圓圓地收進去
        const out = lerp(1.1, size, smooth01((hem - phi) / 0.45 + 0.25)) + (rnd() - 0.5) * 0.05;
        const [px, py, pz] = on(theta, phi, out);
        const r = 0.031 + rnd() * 0.007;
        b.add(ball(r, 9), color, { x: px, y: py + 0.008, z: pz - 0.012, rx: rnd() * 6, rz: rnd() * 6, s: [1, 0.86, 1] }, 'hair', (x, h, z) => 0.92 + 0.2 * Math.sin((x + h * 1.3 + z * 0.7) * 260));
    }
}
/** 龐克頭：兩側推到貼頭皮，中間一排從額頭立到後頸，髮尾挑染 */
function mohawk(b: Batch, skull: Skull, color: string, covered: boolean): void {
    shell(b, skull, { hem: HAIRLINE, puff: 0.018, edge: 0.01, clumps: 44, tip: 0.02, groove: 0.002, streak: 0.16, whorl: [0.3, 0] }, `#${new THREE.Color(color).lerp(new THREE.Color('#b98a68'), 0.42).getHexString()}`, FREE);
    if (covered) return;
    const n = 11;
    for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        // 從額頭（往前）繞過頭頂到後頸
        const a = lerp(-0.68, 2.0, t);
        const long = 0.17 * (1 - 0.52 * Math.abs(t - 0.36) ** 1.5 - 0.35 * t * t);
        const dir = (k: number, lean: number): P3 => [0, Math.cos(a + lean) * (R + k), -Math.sin(a + lean) * (R + k)];
        for (const s of [-1, 0, 1]) {
            const from = dir(-0.012, 0);
            const [m, e] = [dir(long * 0.5, 0.03), dir(long * (s ? 0.9 : 1), 0.13)];
            lock(b, [[s * 0.022, from[1], from[2]], [s * 0.013, m[1], m[2]], [s * 0.003, e[1], e[2]]], 0.031, color, { root: 1, fat: 0, tip: 0, seg: 10, bend: 1.15 });
        }
    }
}
/** 姬髮式：瀏海齊眉、兩邊各一片剪到臉頰，後面又長又直，髮尾全部切平 */
function hime(b: Batch, skull: Skull, color: string, press: Press): void {
    shell(b, skull, { hem: [1.02, 1.36, 3.5, 3.62, 3.62], puff: 0.1, edge: 0.115, clumps: 26, tip: 0.004, groove: 0.014, drop: 1.56, flare: -0.01, whorl: [0.05, 0], seed: 17, streak: 0.8 }, color, press);
    shell(b, skull, { hem: [1.27, 1.29, 1.3, 1.3, 1.3], whorl: [-0.3, 0], puff: 0.12, edge: 0.115, clumps: 11, tip: 0.004, groove: 0.012, span: 1.12, seed: 8, streak: 0.8 }, color, press);
    for (const s of [-1, 1]) {
        const n = 4;
        for (let i = 0; i < n; i++) {
            const a = s * lerp(0.93, 1.5, i / (n - 1));
            const [top, mid] = [on(a, 0.95, 1.08), on(a, 1.45, 1.13)];
            lock(b, [top, mid, [mid[0] * 1.0, -0.05, mid[2]], [mid[0] * 0.98, -0.098, mid[2]]], 0.0225, color, { root: 0.5, fat: 0.5, tip: 0.96, seg: 14 });
            b.add(ball(0.0215, 12), color, { x: mid[0] * 0.98, y: -0.098, z: mid[2], s: [1, 0.16, 1] }, 'hair', () => 0.8);
        }
    }
}
/** 拳擊辮：兩條貼著頭皮從額頭編到後頸，再垂到胸前 */
function cornrow(b: Batch, skull: Skull, color: string, press: Press): void {
    shell(b, skull, { ...TIED, hem: [0.95, 1.08, 1.34, 2.12, 2.36], puff: 0.03, edge: 0.02, clumps: 34, groove: 0.02, whorl: [0.9, 0], part: [0, 0.07, 0.1] }, color, press);
    for (const s of [-1, 1]) {
        const path: P3[] = [on(s * 0.42, 0.9, 1.03), on(s * 0.95, 0.62, 1.07), on(s * 1.75, 0.8, 1.07), on(s * 2.3, 1.3, 1.07), on(s * 2.45, 1.85, 1.06), [s * 0.13, -0.125, -0.05], [s * 0.158, -0.165, 0.03], [s * 0.128, -0.215, 0.115], [s * 0.108, -0.3, 0.152]];
        const line = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
        const n = 34;
        const up = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
            const t = i / (n - 1);
            const p = line.getPointAt(t);
            if (press(p.y, p.z) < 1.1 && p.length() < R * 1.2) continue;
            const way = line.getTangentAt(t);
            up.copy(p).normalize();
            const side = new THREE.Vector3().crossVectors(way, up).normalize();
            const k = (t < 0.1 ? lerp(0.6, 1, t / 0.1) : 1) * lerp(1, 0.78, t);
            const turn = new THREE.Matrix4().makeBasis(side, way, new THREE.Vector3().crossVectors(side, way));
            for (const w of [-1, 1]) {
                const g = ball(0.0165 * k, 10).scale(0.8, 1.35, 0.85).rotateZ(w * 0.72).translate(w * 0.0115 * k, (w > 0 ? 0.006 : 0), 0.004).applyMatrix4(turn).translate(p.x, p.y, p.z);
                b.add(g, color, {}, 'hair', () => 0.94 + 0.12 * (i % 2));
            }
        }
        const e = path.at(-1)!;
        tie(b, '#ffd23f', e[0], e[1] - 0.004, e[2], 0.0125, Math.PI / 2);
        for (const w of [-1, 0, 1]) lock(b, [[e[0], e[1], e[2]], [e[0] + w * 0.008, e[1] - 0.02, e[2] + 0.002], [e[0] + w * 0.007, e[1] - 0.045, e[2]]], 0.0105, color, { root: 0.7, fat: 0.4 });
    }
}

/** 雷鬼辮：一根一根搓得圓圓的，前面往後撥，垂到肩膀，幾根套著珠子 */
function dreads(b: Batch, skull: Skull, color: string, press: Press): void {
    shell(b, skull, { ...TIED, hem: [0.86, 1.05, 1.3, 2.1, 2.4], puff: 0.05, edge: 0.03, clumps: 22, groove: 0.03 }, color, press);
    const rnd = scatter(23);
    for (const [ring, [n, from]] of ([[15, 0.32], [21, 0.72]] as const).entries()) for (let i = 0; i < n; i++) {
        const a = lerp(ring ? 0.98 : 0.35, Math.PI * 2 - (ring ? 0.98 : 0.35), i / (n - 1)) + (rnd() - 0.5) * 0.08;
        const back = -Math.cos(a);
        const side = Math.sin(a);
        const [long, sway] = [lerp(0.2, 0.27, rnd()) - Math.max(0, -back) * 0.03, (rnd() - 0.5) * 0.035];
        const out = 1.1 + ring * 0.05 + rnd() * 0.05;
        const edge = 1.5 + Math.max(0, back) * 0.35;
        const pull = (p: P3): P3 => { const k = Math.min(1, (press(p[1], p[2]) * R - 0.006) / Math.hypot(...p)); return [p[0] * k, p[1] * k, p[2] * k]; };
        // 前面的先往旁邊撥開，才不會蓋住臉
        const bend = a + Math.sign(side) * Math.max(0, -back) * 0.62;
        const [p0, p1, p2] = [pull(on(a, from, 1.04)), pull(on((a + bend) / 2, (from + edge) / 2, out)), pull(on(bend, edge, out + 0.02))];
        const end: P3 = [p2[0] * 1.06 + sway, p2[1] - long, p2[2] * 1.04 + sway * 0.5 - (back > 0 ? 0 : 0.01)];
        const line = new THREE.CatmullRomCurve3([p0, p1, p2, [(p2[0] + end[0]) / 2 + sway * 0.4, p2[1] - long * 0.5, (p2[2] + end[2]) / 2], end].map((p) => new THREE.Vector3(...p)));
        const r = 0.0125 + rnd() * 0.002;
        const rope = new THREE.TubeGeometry(line, 26, r, 7);
        // 搓出來的一節一節
        const at = rope.attributes.position!;
        const c = new THREE.Vector3();
        for (let k = 0; k <= 26; k++) {
            line.getPointAt(k / 26, c);
            const fat = (0.9 + 0.16 * Math.sin(k * 1.9 + i)) * (k > 24 ? 0.55 : 1);
            for (let j = 0; j <= 7; j++) { const q = k * 8 + j; at.setXYZ(q, c.x + (at.getX(q) - c.x) * fat, c.y + (at.getY(q) - c.y) * fat, c.z + (at.getZ(q) - c.z) * fat); }
        }
        rope.computeVertexNormals();
        b.add(rope, color, {}, 'hair', () => 0.86 + 0.2 * ((i * 7 + ring * 3) % 5) / 5);
        if (i % 5 === 2) {
            const q = line.getPointAt(0.86);
            b.add(ball(0.0165, 10).scale(1, 1.15, 1), i % 2 ? '#ffcf4a' : '#e0483a', { x: q.x, y: q.y, z: q.z }, 'plastic');
        }
    }
}

/** 耳朵整個被頭髮蓋住的髮型：留長的都是，綁起來的也一樣 */
const OVER_EARS: ReadonlySet<Style> = new Set<Style>(['bob', 'long', 'wolf', 'pony', 'twin', 'braid', 'bun', 'afro', 'hime', 'buns', 'dreads']);
export const hidesEars = (id: Style): boolean => OVER_EARS.has(id);

export function hair(b: Batch, skull: Skull, id: Style, color: string, press: Press = FREE): void {
    const cut = CUT[id];
    /** 髮束也要壓在帽子底下 */
    const tucked = (p: P3): P3 => {
        const k = Math.min(1, (press(p[1], p[2]) * R - 0.012) / Math.hypot(...p));
        return [p[0] * k, p[1] * k, p[2] * k];
    };
    const covered = press(0.13, 0) < 1.1;
    if (cut) shell(b, skull, cut, color, press);
    switch (id) {
        case 'spiky':
            shell(b, skull, { hem: [1.1, 1.14, 1.3, 2.15, 2.42], puff: 0.05, clumps: 16, tip: 0.26, groove: 0.05, sweep: 0.2, seed: 2 }, color, press);
            if (!covered) spikes(b, color, press);
            break;
        case 'perm': curls(b, skull, color, press); break;
        case 'bun':
            shell(b, skull, { ...TIED, whorl: covered ? [1.75, 0] : [0.28, 0] }, color, press);
            shell(b, skull, BANGS, color, press);
            if (covered) knot(b, color, 0, -0.045, -0.2, 0.055);
            else {
                knot(b, color, 0, 0.226, -0.062, 0.062);
                tie(b, '#ff4d7d', 0, 0.184, -0.052, 0.036, Math.PI / 2 + 0.28);
            }
            break;
        case 'pony':
            shell(b, skull, { ...TIED, whorl: [covered ? 1.62 : 1.25, 0] }, color, press);
            shell(b, skull, BANGS, color, press);
            tail(b, color, covered ? [[0, -0.01, -0.165], [0, -0.03, -0.225], [0.01, -0.12, -0.245], [0, -0.25, -0.205]] : [[0, 0.055, -0.16], [0, 0.085, -0.235], [0.012, -0.03, -0.275], [0, -0.21, -0.225]], 0.05, 0.026);
            tie(b, '#ffd23f', 0, covered ? -0.014 : 0.062, -0.188, 0.031, -0.25);
            break;
        case 'twin':
            shell(b, skull, { ...TIED, whorl: [0.5, 0], part: [0, 0.1, 0.08] }, color, press);
            shell(b, skull, { ...BANGS, whorl: [-0.35, 0], sweep: 0.1, hem: [1.18, 1.36, 1.5, 1.5, 1.5] }, color, press);
            // 帽圍蓋到那裡的話綁低一點，才不會從帽子上長出來
            for (const s of [-1, 1]) {
                const low = press(0.053, -0.046) < 1.1 ? 0.078 : 0;
                tail(b, color, [[s * 0.15, 0.045 - low, -0.045], [s * (0.225 - low * 0.12), 0.062 - low * 1.1, -0.05], [s * (0.262 - low * 0.2), -0.055 - low, -0.02], [s * (0.225 - low * 0.1), -0.215 - low * 0.55, 0.015]], 0.042, 0.022);
                tie(b, '#ff4d7d', s * 0.176, 0.053 - low, -0.046, 0.027, 0, Math.PI / 2 - s * 0.2);
            }
            break;
        case 'braid':
            shell(b, skull, { ...TIED, hem: [1.02, 1.24, 1.98, 2.14, 2.36], whorl: [0.02, 0], part: [0, 0.34, 0.24], puff: 0.1, edge: 0.05, clumps: 18, groove: 0.035 }, color, press);
            for (const s of [-1, 1]) braid(b, color, s);
            break;
        case 'afro': afro(b, skull, color, covered); break;
        case 'mohawk': mohawk(b, skull, color, covered); break;
        case 'hime': hime(b, skull, color, press); break;
        case 'dreads': dreads(b, skull, color, press); break;
        case 'cornrow': cornrow(b, skull, color, press); break;
        case 'buns':
            shell(b, skull, { ...TIED, whorl: [0.35, 0], part: [0, 0.08, 0.1], puff: 0.06 }, color, press);
            shell(b, skull, { ...BANGS, whorl: [-0.35, 0], sweep: 0, hem: [1.2, 1.32, 1.42, 1.42, 1.42], tip: 0.12, clumps: 9, span: 0.95 }, color, press);
            for (const s of [-1, 1]) {
                if (covered) knot(b, color, s * 0.15, -0.05, -0.1, 0.05);
                else {
                    knot(b, color, s * 0.12, 0.176, -0.03, 0.068);
                    tie(b, '#ff4d7d', s * 0.095, 0.134, -0.024, 0.04, Math.PI / 2 + 0.2, s * 0.6);
                }
                // 臉兩邊各留一撮
                lock(b, [tucked(on(s * 0.95, 1.0, 1.05)), on(s * 1.05, 1.5, 1.07), on(s * 1.05, 1.95, 1.08), on(s * 0.9, 2.35, 1.1)], 0.027, color, { root: 0.6, fat: 0.4, tip: 0.04 });
            }
            break;
        case 'quiff':
            if (!covered) {
                const up = press(0.108, 0.128) < 1.1 ? 0.024 : 0;
                for (const [x, k] of [[-0.05, 0.9], [0.002, 1.08], [0.052, 0.86]] as const) lock(b, [[x * 1.15, 0.108 + up, 0.128 - up], [x * 1.25, 0.18 + 0.012 * k + up * 0.4, 0.152 * k - up], [x * 1.2 + 0.012, 0.222 * k, 0.085 - up], [x + 0.02, 0.198, -0.01 - up]], 0.037, color, { root: 0.8, fat: 0.36, tip: 0.1 });
            }
            break;
        case 'wolf':
            for (const s of [-1, 1]) lock(b, [tucked(on(s * 0.78, 1.0, 1.1)), tucked(on(s * 1.12, 1.4, 1.13)), on(s * 1.2, 1.85, 1.15), on(s * 1.05, 2.12, 1.22)], 0.026, color, { root: 0.6, fat: 0.4, tip: 0.04 });
            break;
        case 'long':
            for (const s of [-1, 1]) lock(b, [tucked(on(s * 0.92, 1.15, 1.1)), [s * 0.168, 0.0, 0.055], [s * 0.172, -0.12, 0.052], [s * 0.15, -0.262, 0.078]], 0.03, color, { root: 0.55, fat: 0.45, tip: 0.05 });
            break;
        default:
    }
}
