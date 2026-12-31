/** 夾娃娃機裡那些動物的：帽子、連身布偶裝、鯊魚外套。都照真人穿戴的影片截圖做，出處在 docs/research.md */
import * as THREE from 'three';
import { PALE_SHIRTS, type Look } from '../engine/look.ts';
import { BODY, belt, neckband } from './clothes.ts';
import { glow, mix, near, TAU, weave, wrap, type Worn } from './costumes.ts';
import type { Press } from './hair.ts';
import { hat, lit, type Hat } from './hats.ts';
import { ball, lerp, smooth01, tube, type Batch } from './kit.ts';
import { Round } from './round.ts';

const INK = '#17110f';
/** 毛線帽：包到耳朵上面 */
const KNIT = new Round([[0.18, -0.012], [0.187, 0.03], [0.184, 0.075], [0.168, 0.118], [0.136, 0.153], [0.09, 0.176], [0.045, 0.186], [0.001, 0.188]]);
/** 一針一針的橫紋 */
const knit = (b: Batch, color: string) => {
    b.add(() => KNIT.shell(48), color, {}, 'matte', lit);
    for (let i = 0; i < 9; i++) {
        const y = 0.018 + i * 0.0165;
        b.add(() => KNIT.cord(Array.from({ length: 13 }, (_, k) => [(k / 12) * TAU, y] as const), 0.0052, { loop: true, seg: 56, out: 0 }), color, {}, 'matte', lit);
    }
    b.add(() => KNIT.belt(-0.012, 0.014, 0.008, 48), mix(color, '#000000', 0.12));
};
const blush = (b: Batch, on: Round, side: number, y: number, color: string) => b.add(() => ball(0.018, 12).scale(1.15, 0.72, 0.3).applyMatrix4(on.on(side, y, 0.004)), color);

/** 青蛙帽：兩顆大眼睛凸在頭頂，一條長長的笑 */
export const frogHat: Hat = hat({ up: 0.05, tilt: 0.14 }, (b) => {
    const green = '#7cc142';
    knit(b, green);
    for (const s of [-1, 1]) {
        const at = { x: s * 0.088, y: 0.182, z: 0.068, ry: s * 0.18, rx: -0.12 };
        b.add(() => ball(0.052, 20), green, at, 'matte');
        b.add(() => ball(0.042, 20).scale(1, 1, 0.55).translate(0, 0, 0.034), '#ffffff', at, 'plastic');
        b.add(() => ball(0.025, 16).scale(1, 1, 0.5).translate(-s * 0.004, 0, 0.051), INK, at, 'plastic');
        b.add(() => ball(0.008, 8).translate(0.007, 0.009, 0.061), '#ffffff', at, 'plastic');
        blush(b, KNIT, s * 0.68, 0.066, '#ff9db4');
    }
    b.add(() => KNIT.cord([[-0.52, 0.092], [-0.3, 0.066], [0, 0.058], [0.3, 0.066], [0.52, 0.092]], 0.0052, { out: 0.007 }), '#2f5a1f');
});

/** 鴨子帽：前面一張扁扁的橘嘴巴，頭頂一撮翹起來的毛 */
export const duckHat: Hat = hat({ up: 0.05, tilt: 0.14 }, (b) => {
    const [yellow, bill] = ['#ffd23f', '#ff8a1f'];
    knit(b, yellow);
    // 上下兩片，前面圓圓地翹起來
    b.add(() => ball(0.066, 24).scale(1.1, 0.26, 1), bill, { y: 0.047, z: 0.212, rx: -0.12 }, 'plastic');
    b.add(() => ball(0.056, 22).scale(1.1, 0.24, 0.95), mix(bill, '#000000', 0.18), { y: 0.027, z: 0.2, rx: 0.12 }, 'plastic');
    for (const s of [-1, 1]) {
        b.add(() => ball(0.0045, 8).scale(1, 0.6, 1.5), '#a8480a', { x: s * 0.015, y: 0.064, z: 0.214 });
        b.add(() => ball(0.021, 16).scale(0.9, 1.12, 0.5).applyMatrix4(KNIT.on(s * 0.4, 0.106, 0.005)), INK, {}, 'plastic');
        b.add(() => ball(0.0065, 8).translate(0.005, 0.008, 0.011).applyMatrix4(KNIT.on(s * 0.4, 0.106, 0.005)), '#ffffff', {}, 'plastic');
        blush(b, KNIT, s * 0.68, 0.062, '#ff9d6a');
        // 兩邊一對小翅膀
        for (const [i, k] of [1, 0.78, 0.56].entries()) b.add(() => ball(0.038 * k, 14).scale(0.35, 0.62, 1.25), i % 2 ? mix(yellow, '#ffffff', 0.35) : yellow, { x: s * (0.195 + i * 0.006), y: 0.062 - i * 0.02, z: -0.03 - i * 0.006, rx: 0.35 });
    }
    for (const [x, k, r] of [[0, 1, 0.1], [-0.012, 0.8, 0.5], [0.012, 0.8, -0.4]] as const) b.add(() => tube([[x, 0.178, 0], [x * 1.6, 0.178 + 0.034 * k, -0.004], [x * 2.4 - r * 0.02, 0.178 + 0.052 * k, 0.018]], 0.0095, 12, 8), yellow);
});

/** 兔耳帽：捏一捏耳朵會豎起來的那種。兩條長長的垂到胸前，尾端是肉球 */
export const bunnyHat: Hat = hat({ up: 0.045, tilt: 0.12 }, (b) => {
    const [fur, pink] = ['#fffaf3', '#ffb3c6'];
    const FUR = new Round([[0.187, -0.02], [0.193, 0.03], [0.19, 0.078], [0.173, 0.122], [0.14, 0.158], [0.092, 0.181], [0.045, 0.191], [0.001, 0.193]]);
    b.add(() => FUR.shell(48), fur, {}, 'matte', lit);
    b.add(() => FUR.cord(Array.from({ length: 13 }, (_, k) => [(k / 12) * TAU, -0.012] as const), 0.0155, { loop: true, seg: 60, out: 0 }), fur);
    for (const s of [-1, 1]) {
        // 右耳豎著，左耳折下來
        const line = s > 0 ? [[0.062, 0.16, 0.0], [0.082, 0.25, -0.012], [0.098, 0.345, -0.004]] as const : [[-0.062, 0.16, 0.0], [-0.088, 0.262, -0.006], [-0.142, 0.292, 0.02], [-0.178, 0.232, 0.05]] as const;
        const path = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p)));
        const n = 13;
        for (let i = 0; i <= n; i++) {
            const t = i / n;
            const [p, way] = [path.getPoint(t), path.getTangent(t)];
            const rz = Math.atan2(-way.x, way.y);
            const w = 0.031 * Math.sin(Math.PI * lerp(0.2, 0.93, t)) ** 0.6;
            b.add(() => ball(w, 12).scale(1, 1, 0.55), fur, { x: p.x, y: p.y, z: p.z, rz });
            if (i > 1 && i < n) b.add(() => ball(w * 0.62, 10).scale(1, 1.25, 0.5), pink, { x: p.x, y: p.y, z: p.z + w * 0.36, rz });
        }
        // 垂下來的兩條：貼著臉頰，再搭在胸前
        const strap = [[s * 0.182, 0.0, 0.02], [s * 0.186, -0.07, 0.052], [s * 0.158, -0.16, 0.112], [s * 0.122, -0.235, 0.162]] as const;
        b.add(() => tube(strap, 0.024, 26, 12), fur);
        const paw = { x: s * 0.116, y: -0.262, z: 0.172, rx: -0.12 };
        b.add(() => ball(0.04, 18).scale(1, 1.08, 0.72), fur, paw);
        b.add(() => ball(0.0175, 12).scale(1.15, 0.9, 0.4).translate(0, -0.006, 0.028), pink, paw);
        for (const k of [-1, 0, 1]) b.add(() => ball(0.0078, 9).scale(1, 1, 0.5).translate(k * 0.0165, 0.018 - Math.abs(k) * 0.006, 0.027), pink, paw);
        b.add(() => ball(0.013, 12).scale(0.85, 1.15, 0.5).applyMatrix4(FUR.on(s * 0.3, 0.092, 0.002)), INK, {}, 'plastic');
        blush(b, FUR, s * 0.5, 0.068, pink);
    }
    b.add(() => ball(0.0085, 10).scale(1.3, 0.85, 0.6).applyMatrix4(FUR.on(0, 0.078, 0.003)), '#ff8aa6');
    for (const s of [-1, 1]) b.add(() => FUR.cord([[0, 0.071], [s * 0.045, 0.062], [s * 0.095, 0.067]], 0.0026, { out: 0.003, seg: 10 }), INK);
});

/** 連在衣服上的帽兜，露出臉。`dye`：繞著臉的角度、從臉邊 0 到後腦 1 */
const HOOD = 0.2;
export function cowl(b: Batch, rim: string, dye: (a: number, v: number) => string): void {
    const open = 0.98;
    b.add(weave((u, v) => {
        const [a, t] = [u * TAU, lerp(open, Math.PI, v)];
        const r = HOOD - 0.012 * Math.exp(-(((t - open) / 0.12) ** 2));
        return new THREE.Vector3(Math.sin(a) * Math.sin(t) * r * 0.98, Math.cos(a) * Math.sin(t) * r + 0.004, Math.cos(t) * r);
    }, (u, v) => dye(u * TAU, v), 56, 40, true, true), '#fff');
    b.add(new THREE.TorusGeometry(0.153, 0.0215, 10, 52).scale(1, 1, 0.8).translate(0, 0.004, 0.1), rim);
}
/** 帽兜裡的頭髮：露出來的瀏海照舊，其他的都壓平 */
export const TUCKED: Press = (y, z) => (z > 0.1 && y < 0.1 ? 1.06 : 1.02);
/** 帽兜頂上的一點：往前彎多少、離中間多遠、離帽子多高 */
const crown = (bend: number, x = 0, high = 0) => {
    const r = Math.sqrt((HOOD + high) ** 2 - x * x);
    return { x, y: r * Math.cos(bend) + 0.004, z: r * Math.sin(bend), rx: bend, rz: -Math.asin(x / (HOOD + high)) };
};
/** 連身布偶裝都一樣的：寬寬的身體、袖子、褲管 */
const plush = (color: string, belly: (a: number, y: number) => string, b: Batch): Pick<Worn, 'top' | 'sleeve' | 'cut' | 'pants'> => {
    b.add(wrap(0.372, -0.03, (_a, y) => 0.012 + 0.02 * Math.max(0, Math.sin(Math.PI * Math.min(1, (0.37 - y) / 0.4))) ** 0.6, belly, 170, 96), color, {}, 'matte', glow);
    b.add(() => BODY.cord(Array.from({ length: 13 }, (_, i) => [(i / 12) * TAU, 0.374] as const), 0.026, { loop: true, out: 0.008 }), color);
    const dark = mix(color, '#000000', 0.25);
    return {
        top: color, sleeve: 'long',
        cut: { to: 0.95, r: (t) => (t > 0.88 ? 0.05 : lerp(0.058, 0.062, t)), dye: () => color, lining: dark, joint: 0.064 },
        pants: { to: 0.96, r: (t) => (t > 0.9 ? 0.064 : lerp(0.078, 0.082, smooth01(t))), dye: () => color, lining: dark },
    };
};

const BLACK = '#2b2a31';
export const bearHood = (b: Batch): void => {
    cowl(b, BLACK, () => BLACK);
    for (const s of [-1, 1]) {
        const at = crown(0.12, s * 0.118, 0.012);
        b.add(() => ball(0.05, 18).scale(1, 1, 0.5), BLACK, at);
        b.add(() => ball(0.032, 16).scale(1, 1, 0.4).translate(0, 0.002, 0.018), '#6b5648', at);
        b.add(() => ball(0.0125, 12), INK, crown(0.72, s * 0.056, 0.006), 'plastic');
        b.add(() => ball(0.004, 8), '#ffffff', { ...crown(0.74, s * 0.053, 0.017) }, 'plastic');
    }
    // 鼻子那一塊：淺棕色鼓起來
    b.add(() => ball(0.044, 20).scale(1.2, 0.62, 0.86), '#c9a276', crown(0.86, 0, 0.004));
    b.add(() => ball(0.0145, 14).scale(1.35, 0.8, 0.9), INK, crown(0.92, 0, 0.03), 'plastic');
};
/** 黑熊裝：胸口一個白色的 V，背後一顆短尾巴 */
export function bearsuit(b: Batch): Worn {
    const cream = '#fff6df';
    const base = plush(BLACK, () => BLACK, b);
    // V 字：兩邊往肩膀揚起來，尖端在胸口
    b.add(() => BODY.sewn((u, v) => {
        const a = (u - 0.5) * 2;
        return [a, 0.205 + Math.abs(a) * 0.115 + (v - 0.5) * 0.05 * (1 - Math.abs(a) ** 3 * 0.8)];
    }, 0.003, { cols: 40, rows: 4, lift: 0.0335 }), cream);
    b.add(() => ball(0.042, 16), BLACK, { y: 0.0, z: -0.19 });
    return { ...base, shoes: { id: 'bunny', color: BLACK, claws: '#e9dcc4' }, gloves: { id: 'paw', color: BLACK } };
}

const DINO = { skin: '#58b368', dark: '#3c8f52', belly: '#fff0b8', spike: '#ff9a3c' } as const;
/** 背上一片一片的棘 */
const spike = (b: Batch, r: number, at: Parameters<Batch['add']>[2]) => b.add(new THREE.ConeGeometry(r, r * 1.7, 4).rotateY(Math.PI / 4).scale(0.42, 1, 1.05).translate(0, r * 0.6, 0), DINO.spike, at);
const blot = (x: number, y: number) => Math.sin(x * 3.1 + Math.sin(y * 2.3)) + Math.sin(y * 3.7 + Math.sin(x * 1.9 + 1)) > 1.25;
export const dinoHood = (b: Batch): void => {
    cowl(b, DINO.skin, (a, v) => (v > 0.12 && blot(Math.sin(a) * 2.2 + 3, Math.cos(a) * 2.2 + v * 3) ? DINO.dark : DINO.skin));
    // 帽緣一排牙齒
    for (let i = -5; i <= 5; i++) {
        const a = i * 0.27;
        b.add(new THREE.ConeGeometry(0.0145, 0.036, 4).rotateX(Math.PI).scale(1, 1, 0.5), '#fffdf2', { x: Math.sin(a) * 0.146, y: Math.cos(a) * 0.146, z: 0.116, rz: -a }, 'plastic');
    }
    for (const s of [-1, 1]) {
        const at = crown(0.42, s * 0.092, 0.008);
        b.add(() => ball(0.037, 18), DINO.skin, at);
        const eye = { ...at, rx: 0.12, rz: 0, z: at.z + 0.014, y: at.y + 0.004 };
        b.add(() => ball(0.0285, 18).scale(1, 1, 0.7).translate(0, 0, 0.012), '#ffffff', eye, 'plastic');
        b.add(() => ball(0.0155, 14).scale(0.72, 1.1, 0.5).translate(-s * 0.003, 0, 0.029), INK, eye, 'plastic');
        b.add(() => ball(0.006, 8), DINO.dark, crown(1.0, s * 0.028, 0.004));
    }
    for (let i = 0; i < 5; i++) spike(b, 0.034 - Math.abs(i - 1.5) * 0.003, crown(0.1 - i * 0.44, 0, 0.0));
};
/** 恐龍裝：奶油色的肚子一格一格，背上一排棘，拖一條粗尾巴 */
export function dinosuit(b: Batch): Worn {
    const { skin, dark, belly } = DINO;
    const base = plush(skin, (a, y) => {
        const x = Math.abs(near(a, 0));
        if (x < 0.78 * Math.sqrt(Math.max(0, 1 - ((y - 0.15) / 0.2) ** 2))) return ((y + 1) * 21) % 1 < 0.14 ? '#ecd38a' : belly;
        return blot(Math.sin(a) * 3 + 5, y * 11 + Math.cos(a) * 2) ? dark : skin;
    }, b);
    for (const [y, r] of [[0.315, 0.032], [0.235, 0.036], [0.15, 0.038], [0.065, 0.038]] as const) spike(b, r, { y, z: -BODY.at(0, y, 0.026).z, rx: -Math.PI / 2 });
    const tail = new THREE.CatmullRomCurve3([[0, 0.03, -0.12], [0, -0.06, -0.225], [0, -0.17, -0.3], [0, -0.225, -0.41]].map((p) => new THREE.Vector3(...p as [number, number, number])));
    const n = 12;
    for (let i = 0; i <= n; i++) {
        const [t, p] = [i / n, tail.getPoint(i / n)];
        b.add(() => ball(lerp(0.098, 0.02, t ** 0.85), 16), skin, { x: p.x, y: p.y, z: p.z });
        if (i % 3 === 2) spike(b, 0.034 - t * 0.014, { y: p.y + lerp(0.082, 0.02, t) * 0.75, z: p.z - lerp(0.082, 0.02, t) * 0.55, rx: -0.7 });
    }
    return { ...base, shoes: { id: 'bunny', color: skin, claws: '#fffdf2' }, gloves: { id: 'paw', color: skin } };
}

/** 鯊魚外套：帽子垂在背後，拉鍊兩邊是一整排牙齒，背上一片鰭 */
export function sharkJacket(b: Batch, look: Look, c: string): Worn {
    const light = PALE_SHIRTS.includes(look.topColor);
    const [gum, white, dark] = ['#e23b4a', '#fffdf5', mix(c, '#000000', 0.32)];
    /** 肚子：胸口往下越來越寬的一塊白 */
    const under = (a: number, y: number) => Math.abs(near(a, 0)) < 0.34 + 0.3 * smooth01((0.24 - y) / 0.2);
    // 嘴巴橫過胸口：上下兩排尖牙咬在一起
    const jaw = (a: number) => 0.246 - 0.05 * Math.cos(near(a, 0) * 1.25);
    b.add(wrap(0.386, 0.012, () => 0.008, (a, y) => (y < jaw(a) && under(a, y) ? (light ? '#dfe7ee' : white) : c), 130, 60), c, {}, 'matte', glow);
    const [half, gape, teeth] = [1.12, 0.034, 9];
    const wide = (a: number) => gape * (1 - (Math.abs(a) / half) ** 3);
    b.add(() => BODY.sewn((u, v) => { const a = (u - 0.5) * 2 * half; return [a, jaw(a) + (v - 0.5) * 2 * wide(a)]; }, 0.002, { cols: 48, rows: 6, lift: 0.0085 }), gum);
    for (const up of [1, -1]) for (let i = 0; i < teeth; i++) {
        const [mid, w] = [((i + (up > 0 ? 0.5 : 0)) / teeth - 0.5) * 1.84 * half, (0.88 * half) / teeth];
        b.add(() => BODY.sewn((u, v) => {
            const a = mid + (u - 0.5) * 2 * w * (up > 0 ? v : 1 - v);
            return [a, jaw(a) + up * wide(a) * lerp(-0.45, 1, up > 0 ? v : 1 - v)];
        }, 0.003, { cols: 3, rows: 5, lift: 0.01 }), white, {}, 'plastic');
    }
    neckband(b, dark);
    b.add(() => BODY.cord([[0, 0.02], [0, 0.2], [0, 0.372]], 0.0044, { out: 0.011 }), '#cfd4d6', {}, 'metal');
    for (const s of [-1, 1]) {
        // 眼睛、鰓
        b.add(() => ball(0.024, 18).scale(1, 0.85, 0.4).applyMatrix4(BODY.on(s * 0.56, 0.292, 0.008)), '#ffffff', {}, 'plastic');
        b.add(() => ball(0.0125, 14).scale(1, 1, 0.5).applyMatrix4(BODY.on(s * 0.52, 0.29, 0.0145)), INK, {}, 'plastic');
        for (const i of [0, 1, 2]) b.add(() => BODY.cord([[s * (1.34 + i * 0.13), 0.17], [s * (1.39 + i * 0.13), 0.205], [s * (1.34 + i * 0.13), 0.24]], 0.0032, { out: 0.009, seg: 12 }), dark);
    }
    b.add(() => ball(0.1, 26).scale(1.05, 0.95, 0.52), c, { y: 0.325, z: -0.098, rx: -0.22 }, 'matte', (_x, y) => 0.9 + y * 0.5);
    // 背鰭：往後掃的一片
    const fin = new THREE.Shape();
    fin.moveTo(0.085, 0).quadraticCurveTo(0.052, 0.085, -0.032, 0.115).quadraticCurveTo(-0.008, 0.06, -0.05, 0).closePath();
    b.add(new THREE.ExtrudeGeometry(fin, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, -0.006).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1.25, 0), new THREE.Vector3(0, 0, -1.25), new THREE.Vector3(-1, 0, 0))), c, { y: 0.12, z: -0.138 });
    belt(b, 0.012, 0.028, dark, 'matte', 0.012);
    return { top: c, sleeve: 'long', cut: { to: 0.93, r: (t) => (t > 0.87 ? 0.0415 : lerp(0.05, 0.053, t)), dye: (t) => (t > 0.87 ? dark : c), lining: dark, joint: 0.06 } };
}
