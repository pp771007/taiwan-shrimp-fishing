/** 玩家自己的造型 → 一套衣服。店裡其他人的在 people.ts */
import * as THREE from 'three';
import { HAIR_COLORS, SHIRTS, SKINS, type HairId, type HatId, type Look } from '../engine/look.ts';
import { Batch, ball, box, cyl, lathe, pill, ring, tube } from './kit.ts';
import { R, apron, cap, curls, flowers, glasses, hair, headcloth, helmet, jersey, schoolHat, wrap, type Bodies, type Outfit } from './outfit.ts';

/** 帽子蓋住頭頂的時候，頭髮只留貼著頭的這一層 */
const FLAT = [0, 0.022, -0.035, 1.04, 0.94, 0.99] as const;
const FRINGE = [0, 0.112, 0.06, 0.92, 0.34, 0.58] as const;
const SOFT = [[0, 0.028, -0.032, 1.08, 1.02, 1.03], [0.075, 0.074, 0.075, 0.56, 0.5, 0.6], [-0.062, 0.084, 0.085, 0.62, 0.42, 0.52]] as const;

const HAIR: Record<HairId, (b: Batch, c: string, hatted: boolean) => void> = {
    none() {},
    short: (b, c, hatted) => hair(b, c, hatted ? [FLAT] : [FLAT, FRINGE]),
    side: (b, c, hatted) => hair(b, c, hatted ? [FLAT] : [[0.05, 0.05, -0.035, 0.98, 0.94, 0.98], [-0.035, 0.112, 0.06, 0.92, 0.34, 0.58]]),
    bowl(b, c, hatted) {
        hair(b, c, [FLAT]);
        // 後腦勺剪齊，前面一刀平
        b.add(new THREE.SphereGeometry(R * 1.1, 24, 12, Math.PI * 0.98, Math.PI * 1.04, 0, Math.PI * 0.6), c, { y: 0.004, z: -0.004 });
        if (hatted) {
            b.add(cyl(R * 1.03, R * 1.05, 0.035, 26, true), c, { y: 0.05, z: 0.002 });
            return;
        }
        b.add(new THREE.SphereGeometry(R * 1.12, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), c, { y: 0.004 });
        b.add(ring(R * 1.075, 0.0095, 34), c, { y: 0.05, rx: Math.PI / 2 });
    },
    spiky(b, c, hatted) {
        hair(b, c, [FLAT]);
        if (hatted) return;
        for (let i = 0; i < 22; i++) {
            const tilt = 0.18 + Math.sqrt(i / 22) * 1.12;
            const a = i * 2.4;
            const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(a), Math.cos(tilt), Math.sin(tilt) * Math.sin(a) - 0.12).normalize();
            if (dir.z > 0.62) continue;
            const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
            b.add(new THREE.ConeGeometry(0.042, 0.1, 9), c, { x: dir.x * 0.176, y: 0.022 + dir.y * 0.172, z: -0.025 + dir.z * 0.176, rx: turn.x, ry: turn.y, rz: turn.z });
        }
    },
    perm: (b, c, hatted) => curls(b, c, hatted),
    bun(b, c, hatted) {
        hair(b, c, hatted ? [FLAT] : SOFT);
        const at = hatted ? { y: -0.05, z: -0.2 } : { y: 0.225, z: -0.045 };
        b.add(ball(0.066, 18), c, { ...at, s: [1.05, 0.92, 1.05] });
        b.add(ring(0.04, 0.0095, 18), '#ff4d7d', hatted ? { y: -0.045, z: -0.158 } : { y: 0.178, z: -0.045, rx: Math.PI / 2 }, 'plastic');
    },
    pony(b, c, hatted) {
        hair(b, c, hatted ? [FLAT] : SOFT);
        b.add(tube([[0, 0.055, -0.165], [0, 0.05, -0.235], [0.012, -0.05, -0.262], [0, -0.17, -0.225]], 0.043, 18, 10), c);
        b.add(ball(0.036, 12), c, { y: -0.185, z: -0.218, s: [0.9, 1.3, 0.9] });
        b.add(ring(0.035, 0.011, 16), '#ffd23f', { y: 0.055, z: -0.185 }, 'plastic');
    },
    twin(b, c, hatted) {
        hair(b, c, hatted ? [FLAT] : SOFT);
        for (const s of [-1, 1]) {
            b.add(tube([[s * 0.155, 0.045, -0.02], [s * 0.235, 0.035, -0.015], [s * 0.245, -0.07, 0.0], [s * 0.215, -0.17, 0.02]], 0.036, 16, 9), c);
            b.add(ball(0.031, 12), c, { x: s * 0.212, y: -0.18, z: 0.022, s: [0.9, 1.3, 0.9] });
            b.add(ball(0.027, 12), '#ff4d7d', { x: s * 0.183, y: 0.048, z: -0.018, s: [0.6, 1.1, 1.1] }, 'plastic');
        }
    },
    long(b, c, hatted) {
        hair(b, c, hatted ? [FLAT] : SOFT);
        hair(b, c, [[0, -0.13, -0.09, 0.98, 0.95, 0.5]]);
        for (const s of [-1, 1]) b.add(tube([[s * 0.145, 0.02, 0.0], [s * 0.172, -0.1, 0.02], [s * 0.15, -0.22, 0.03], [s * 0.16, -0.29, 0.045]], 0.037, 16, 9), c);
    },
};

/** 蓋住頭頂的帽子 */
const COVERS: Record<HatId, boolean> = { none: false, band: false, crown: false, prawn: false, cap: true, back: true, bucket: true, bamboo: true, towel: true, helmet: true, school: true };
const HAT: Record<HatId, (b: Batch) => void> = {
    none() {},
    cap(b) {
        cap(b, '#d43f34', '#a3261f', false, 0.022);
        b.add(cyl(0.03, 0.03, 0.01, 20), '#fff6dc', { y: 0.143, z: 0.155, rx: Math.PI / 2 - 0.56 });
    },
    back: (b) => cap(b, '#2f6fd0', '#f4efe2', true, 0.03),
    bucket(b) {
        b.add(lathe([[0.17, 0.03], [0.255, -0.022], [0.268, -0.02], [0.262, -0.012], [0.178, 0.05], [0.142, 0.15], [0.09, 0.168], [0, 0.17]], 30), '#c8b27d', { y: 0.045, z: -0.012, rx: -0.06 });
        b.add(cyl(0.168, 0.181, 0.026, 30, true), '#5d6b45', { y: 0.11, z: -0.016, rx: -0.06 });
    },
    bamboo(b) {
        b.add(lathe([[0, 0.13], [0.15, 0.055], [0.3, -0.018], [0.32, -0.022], [0.315, -0.012], [0.16, 0.075], [0.03, 0.155], [0, 0.17]], 34), '#e2c481', { y: 0.075, z: -0.01, rx: -0.05 });
        for (const [r, y] of [[0.1, 0.1165], [0.18, 0.0665], [0.262, 0.021]] as const) b.add(ring(r, 0.0045, 34), '#a97f3e', { y: y + 0.0755, z: -0.013, rx: Math.PI / 2 - 0.05 });
        for (const s of [-1, 1]) b.add(tube([[s * 0.17, 0.05, 0], [s * 0.15, -0.08, 0.05], [s * 0.03, -0.158, 0.085]], 0.005, 12, 6), '#d6231c');
    },
    towel: headcloth,
    school: schoolHat,
    band(b) {
        b.add(cyl(R * 1.08, R * 1.095, 0.042, 30, true), '#f8f5ea', { y: 0.074, rx: -0.08 });
        b.add(ball(0.0235, 14), '#e02a1c', { y: 0.088, z: 0.1765, s: [1, 1, 0.22], rx: -0.1 });
        for (const s of [-1, 1]) b.add(pill(0.013, 0.07, 6), '#f8f5ea', { x: s * 0.03, y: 0.03, z: -0.2, rz: s * 0.5, rx: 0.3 });
    },
    helmet: (b) => helmet(b, '#f4efe2', '#d43f34'),
    crown(b) {
        const tilt = { y: 0.172, z: -0.01, rx: -0.1 };
        b.add(cyl(0.118, 0.108, 0.05, 30, true), '#ffc62e', tilt, 'metal');
        b.add(cyl(0.106, 0.114, 0.05, 30, true).scale(-1, 1, 1), '#c98a12', tilt, 'metal');
        for (const y of [0.148, 0.197]) b.add(ring(0.113, 0.0065, 32), '#ffe07a', { ...tilt, y, rx: Math.PI / 2 - 0.1 }, 'metal');
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2 + Math.PI / 2;
            const [x, z] = [Math.cos(a) * 0.114, Math.sin(a) * 0.114];
            b.add(new THREE.ConeGeometry(0.027, 0.062, 4), '#ffc62e', { x, y: 0.226 + z * 0.1, z: z - 0.014, ry: -a }, 'metal');
            b.add(ball(0.0125, 10), i % 2 ? '#3f8cff' : '#e02a3c', { x: x * 1.02, y: 0.262 + z * 0.1, z: z * 1.02 - 0.016 }, 'plastic');
        }
        b.add(ball(0.019, 14), '#e02a3c', { y: 0.186, z: 0.106, s: [1, 1, 0.6] }, 'plastic');
    },
    prawn(b) {
        // 一隻絨毛蝦趴在頭頂，尾巴翹在後面
        const shell = ['#ff8a3c', '#ff9d52'];
        const spine = (t: number) => ({ y: 0.205 + Math.sin(t * 2.5 + 0.55) * 0.036 + Math.max(0, t - 0.7) * 0.34, z: 0.155 - t * 0.32 });
        for (let i = 0; i < 7; i++) {
            const t = i / 6;
            b.add(ball(0.066 - t * 0.024, 18), shell[i % 2]!, { ...spine(t), s: [1, 0.86, 0.72] });
        }
        for (const s of [-1, 1]) {
            b.add(ball(0.03, 12), '#ff6a30', { x: s * 0.032, y: 0.295, z: -0.205, s: [0.9, 1.5, 0.4], rz: -s * 0.55, rx: -0.4 });
            b.add(ball(0.0125, 10), '#17110f', { x: s * 0.037, y: 0.262, z: 0.178 }, 'plastic');
            b.add(tube([[s * 0.02, 0.235, 0.205], [s * 0.07, 0.3, 0.27], [s * 0.16, 0.33, 0.2], [s * 0.21, 0.3, 0.09]], 0.0052, 18, 6), '#ffd9a8');
            b.add(tube([[s * 0.05, 0.19, 0.15], [s * 0.105, 0.185, 0.175], [s * 0.125, 0.205, 0.205]], 0.011, 12, 7), '#3f8cff');
            b.add(ball(0.021, 12), '#3f8cff', { x: s * 0.13, y: 0.216, z: 0.218, s: [0.75, 1, 1.35] });
        }
    },
};

function beard(b: Batch, look: Look, c: string): void {
    if (look.beard === 'mustache' || look.beard === 'full') for (const s of [-1, 1]) b.add(pill(0.0115, 0.026, 8), c, { x: s * 0.021, y: -0.0535, z: 0.157, rz: Math.PI / 2 - s * 0.32, ry: s * 0.18 });
    if (look.beard === 'goatee') b.add(ball(0.024, 14), c, { y: -0.128, z: 0.098, s: [0.95, 1.35, 0.8], rx: 0.5 });
    if (look.beard !== 'full') return;
    // 下巴一片、兩邊接到鬢角，嘴巴露出來
    b.add(new THREE.SphereGeometry(R * 1.05, 26, 8, 0, Math.PI, Math.PI * 0.69, Math.PI * 0.31), c, { s: [1, 1, 1.02] });
    for (const from of [-0.04, 0.8]) b.add(new THREE.SphereGeometry(R * 1.05, 8, 8, Math.PI * from, Math.PI * 0.24, Math.PI * 0.5, Math.PI * 0.24), c, { s: [1, 1, 1.02] });
}

function clothes(b: Batch, look: Look, c: string): Pick<Outfit, 'top' | 'sleeve' | 'trousers'> {
    const pale = look.topColor === 0 || look.topColor === 3 || look.topColor === 6;
    const trim = pale ? '#20407e' : '#fffaf0';
    const jeans = '#3f5478';
    switch (look.top) {
        case 'stripe':
            for (const y of [0.07, 0.14, 0.21, 0.28]) wrap(b, y, y + 0.032, 0.0035, trim);
            return { top: c, sleeve: 'short', trousers: jeans };
        case 'vest':
            b.add(ring(0.082, 0.012, 22), trim, { y: 0.365, rx: Math.PI / 2 - 0.25, z: 0.015 });
            return { top: c, sleeve: 'none', trousers: jeans };
        case 'flower':
            flowers(b, c, [pale ? '#e0483a' : '#ff8a5c', pale ? '#1f8f6a' : '#ffd23f', pale ? '#2f6fd0' : '#ffffff']);
            return { top: c, sleeve: 'short', trousers: '#ddd2b4' };
        case 'jacket':
            for (const s of [-1, 1]) b.add(tube([[s * 0.152, 0.1, 0.01], [s * 0.147, 0.23, 0.012], [s * 0.115, 0.34, 0.01]], 0.009, 14, 6), trim);
            b.add(tube([[0, 0.05, 0.139], [0, 0.17, 0.131], [0, 0.27, 0.114], [0, 0.34, 0.086]], 0.0055, 16, 6), '#cfd4d6', {}, 'metal');
            b.add(ring(0.069, 0.017, 24), c, { y: 0.372, rx: Math.PI / 2 - 0.12, z: 0.004 });
            return { top: c, sleeve: 'long', trousers: c };
        case 'team':
            jersey(b, trim);
            return { top: c, sleeve: 'short', trousers: '#23252d' };
        case 'apron':
            apron(b, c);
            return { top: look.topColor === 0 ? '#3b8bdb' : '#fbf8ee', sleeve: 'short', trousers: jeans };
        case 'waders':
            // 下水用的青蛙裝：胸前一片、兩條吊帶
            wrap(b, 0, 0.215, 0.007, c, 'plastic');
            b.add(box(0.15, 0.1, 0.022, 0.01), c, { y: 0.245, z: 0.112, rx: -0.2 }, 'plastic');
            for (const s of [-1, 1]) {
                b.add(tube([[s * 0.062, 0.285, 0.11], [s * 0.07, 0.36, 0.05], [s * 0.06, 0.365, -0.04], [s * 0.05, 0.21, -0.128]], 0.011, 16, 6), '#2a2b32');
                b.add(box(0.026, 0.022, 0.012, 0.004), '#cfd4d6', { x: s * 0.06, y: 0.28, z: 0.123, rx: -0.2 }, 'metal');
            }
            return { top: look.topColor === 0 ? '#2f6fd0' : '#fbf8ee', sleeve: 'short', trousers: c };
        default:
            b.add(ring(0.075, 0.009, 24), trim, { y: 0.366, rx: Math.PI / 2 - 0.2, z: 0.01 });
            return { top: c, sleeve: 'short', trousers: jeans };
    }
}

const lens = { round: undefined, shades: '#17181d' } as const;

export function outfitOf(look: Look): Outfit {
    const c = HAIR_COLORS[look.hairColor]!;
    const wear = clothes(new Batch(), look, SHIRTS[look.topColor]!);
    return {
        skin: SKINS[look.skin]!, tall: 1, wide: 1, shoes: '#f0f0f0', mouth: look.mouth, brow: look.hair === 'none' && look.hairColor === 0 ? '#2b1d17' : c,
        ...wear,
        face: {
            w: 0.88 + look.faceW * 0.24, h: 0.88 + look.faceH * 0.24,
            eyes: look.eyes, eyeSize: 0.72 + look.eyeSize * 0.56, eyeGap: 0.76 + look.eyeGap * 0.48, brow: look.brow,
        },
        dress({ head, body }: Bodies) {
            HAIR[look.hair](head, c, COVERS[look.hat]);
            HAT[look.hat](head);
            beard(head, look, c);
            if (look.glasses === 'square') {
                for (const s of [-1, 1]) {
                    for (const [w, h, x, y] of [[0.08, 0.009, 0, 0.026], [0.08, 0.006, 0, -0.026], [0.006, 0.056, 0.038, 0], [0.006, 0.056, -0.038, 0]] as const) head.add(box(w, h, 0.008, 0.003), '#20222a', { x: s * 0.058 + x, y: 0.01 + y, z: 0.166 - (x * s > 0 ? 0.012 : x ? -0.002 : 0.005), ry: x ? 0 : s * 0.18 }, 'plastic');
                    head.add(cyl(0.005, 0.005, 0.13, 6), '#20222a', { x: s * 0.128, y: 0.024, z: 0.09, rx: Math.PI / 2, ry: s * 0.35 }, 'plastic');
                }
                head.add(box(0.036, 0.007, 0.008, 0.003), '#20222a', { y: 0.026, z: 0.169 }, 'plastic');
            } else if (look.glasses !== 'none') glasses(head, look.glasses === 'round' ? '#8a5a2a' : '#17181d', lens[look.glasses]);
            clothes(body, look, SHIRTS[look.topColor]!);
        },
    };
}
