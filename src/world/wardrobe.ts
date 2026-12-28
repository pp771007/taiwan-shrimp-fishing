/** 玩家自己的造型 → 一套衣服。店裡其他人的在 people.ts */
import * as THREE from 'three';
import { HAIR_COLORS, PALE_SHIRTS, SHIRTS, SKINS, type BeardId, type HatId, type Look } from '../engine/look.ts';
import { PRESS, hair, lock, type Press } from './hair.ts';
import { Batch, ball, box, cyl, lathe, lerp, pill, ring, smooth01, tube } from './kit.ts';
import { apron, cap, flowers, glasses, headcloth, helmet, jersey, schoolHat, wrap, type Bodies, type Outfit } from './outfit.ts';
import { R, type Skull } from './skull.ts';

/** 每一頂帽子把頭髮壓成什麼樣 */
const PRESSED: Record<HatId, Press> = {
    none: PRESS.none, crown: PRESS.none, prawn: PRESS.none, band: PRESS.band,
    cap: PRESS.cover, back: PRESS.cover, bucket: PRESS.cover, bamboo: PRESS.cover, towel: PRESS.cover, helmet: PRESS.cover, school: PRESS.cover,
};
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

export function beard(b: Batch, skull: Skull, id: BeardId, c: string): void {
    const at = (x: number, y: number, out: number) => [x, y, skull.front(x, y) + out] as const;
    if (id === 'mustache' || id === 'full') for (const s of [-1, 1]) lock(b, [at(s * 0.002, -0.0455, 0.006), at(s * 0.022, -0.0505, 0.0075), at(s * 0.042, -0.0585, 0.006), at(s * 0.056, -0.0525, 0.007)], 0.0115, c, { root: 0.72, fat: 0.35, tip: 0.05, seg: 12 });
    if (id === 'goatee') for (const [x, k] of [[-0.017, 0.8], [0.017, 0.8], [0, 1]] as const) lock(b, [at(x, -0.102, 0), at(x * 0.95, -0.124, 0.009), [x * 0.6, -0.15 - k * 0.014, skull.front(0, -0.12) + 0.012], [x * 0.2, -0.17 - k * 0.026, skull.front(0, -0.12) + 0.014]], 0.0165 * k, c, { root: 0.6, fat: 0.4, tip: 0.06, seg: 12 });
    if (id !== 'full') return;
    // 下巴一整排往下長、兩邊接到鬢角，嘴巴露出來
    const top = (u: number) => lerp(-0.103, 0.024, smooth01((Math.abs(u) - 0.3) / 0.7) ** 1.5);
    const end = (u: number) => lerp(-0.166, -0.052, smooth01((Math.abs(u) - 0.25) / 0.75));
    b.add(skull.patch((s) => [top(s), Math.max(-0.15, end(s))], 0.2, 0.006, 40, 10), c, {}, 'hair', () => 0.84);
    const around = (u: number, y: number, out: number) => {
        const x = skull.half(Math.max(y, -0.145)) * Math.sin(u * 1.4);
        return at(x, y, 0).map((v, i) => (i === 2 ? skull.front(x, Math.max(y, -0.135)) + out : v * (i ? 1 : 1 + out * 3))) as unknown as readonly [number, number, number];
    };
    // 從鬢角往下巴梳：越旁邊的越往前斜
    const n = 9;
    for (let i = -n; i <= n; i++) {
        const u = i / n;
        const long = i % 2 ? 0.012 : 0;
        const lean = 1 - 0.3 * Math.abs(u);
        lock(b, [around(u, top(u) - 0.002, -0.004), around(u * (1 + lean) * 0.5, lerp(top(u), end(u), 0.55), 0.003), around(u * lean, lerp(end(u), end(u * lean), 0.7) - 0.004 - long, 0.004)], 0.021, c, { root: 0.6, fat: 0.5, tip: 0.05, seg: 12 });
    }
}

function clothes(b: Batch, look: Look, c: string): Pick<Outfit, 'top' | 'sleeve' | 'trousers'> & Partial<Pick<Outfit, 'shoes'>> {
    const pale = PALE_SHIRTS.includes(look.topColor);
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
            return { top: look.topColor === 0 ? '#2f6fd0' : '#fbf8ee', sleeve: 'short', trousers: c, shoes: '#2a2b32' };
        default:
            b.add(ring(0.075, 0.009, 24), trim, { y: 0.366, rx: Math.PI / 2 - 0.2, z: 0.01 });
            return { top: c, sleeve: 'short', trousers: jeans };
    }
}

const SPECS = { round: { color: '#8a5a2a' }, square: { color: '#20222a', square: true }, shades: { color: '#17181d', lens: '#17181d', square: true } } as const;

export function outfitOf(look: Look): Outfit {
    const c = HAIR_COLORS[look.hairColor]!;
    const wear = clothes(new Batch(), look, SHIRTS[look.topColor]!);
    return {
        skin: SKINS[look.skin]!, tall: 1, wide: 1, shoes: null, brow: c,
        ...wear,
        face: look,
        dress({ head, body, skull, f }: Bodies) {
            hair(head, skull, look.hair, c, PRESSED[look.hat]);
            HAT[look.hat](head);
            beard(head, skull, look.beard, c);
            if (look.glasses !== 'none') glasses(head, skull, f, SPECS[look.glasses]);
            clothes(body, look, SHIRTS[look.topColor]!);
        },
    };
}
