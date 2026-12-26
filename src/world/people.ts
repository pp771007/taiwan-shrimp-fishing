/** 店裡的人：同一副 Q 版骨架，靠髮型、衣服、配件認人 */
import * as THREE from 'three';
import type { NpcId } from '../engine/game.ts';
import { FLOOR_Y, STOOL_Y } from './layout.ts';
import { Batch, ball, box, chase, cyl, lathe, pill, ring, snapshot, tube, type Finish } from './kit.ts';

export type PersonId = NpcId | 'boss' | 'accountant';

interface Outfit {
    skin: string;
    /** 身高、胖瘦 */
    tall: number;
    wide: number;
    top: string;
    sleeve: 'none' | 'short' | 'long';
    trousers: string;
    shoes: string;
    mouth: 'smile' | 'flat' | 'open' | 'smirk';
    brow: string;
    dress: (b: Bodies) => void;
}
interface Bodies {
    head: Batch;
    body: Batch;
}
/** 頭的半徑；頭部零件的座標都以頭的中心為原點、臉朝 +z */
const R = 0.165;

const hair = (b: Batch, color: string, parts: [number, number, number, number, number, number][]) => {
    for (const [x, y, z, sx, sy, sz] of parts) b.add(ball(R, 18), color, { x, y, z, s: [sx, sy, sz] }, 'matte');
};
const cap = (b: Batch, color: string, brim: string, back = false) => {
    b.add(new THREE.SphereGeometry(R * 1.09, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.47), color, { y: 0.028, rx: back ? 0.1 : -0.1 });
    const s = back ? -1 : 1;
    b.add(cyl(0.12, 0.125, 0.014, 24), brim, { y: 0.05, z: s * 0.135, rx: s * 0.18, s: [1, 1, 0.92] });
    b.add(ball(0.014, 8), brim, { y: 0.205, z: back ? 0.02 : -0.02 });
};
const glasses = (b: Batch, color: string, lens?: string, y = 0.012) => {
    for (const s of [-1, 1]) {
        b.add(ring(0.04, 0.0065, 20), color, { x: s * 0.058, y, z: 0.158, ry: s * 0.2 }, 'plastic');
        if (lens) b.add(cyl(0.039, 0.039, 0.006, 18), lens, { x: s * 0.058, y, z: 0.158, ry: s * 0.2, rx: Math.PI / 2 }, 'plastic');
        b.add(cyl(0.005, 0.005, 0.13, 6), color, { x: s * 0.125, y: y + 0.005, z: 0.09, rx: Math.PI / 2, ry: s * 0.35 }, 'plastic');
    }
    b.add(cyl(0.005, 0.005, 0.03, 6), color, { y: y + 0.006, z: 0.17, rz: Math.PI / 2 }, 'plastic');
};
/** 衣服上的橫條 */
const hoop = (b: Batch, y: number, r: number, h: number, color: string, kind: Finish = 'matte') => b.add(cyl(r, r, h, 24, true), color, { y, s: [1, 1, 0.8] }, kind);

const OUTFITS: Record<PersonId, Outfit> = {
    uncle: {
        skin: '#d99e72', tall: 0.97, wide: 1.06, top: '#f6f5ee', sleeve: 'none', trousers: '#4d5a6b', shoes: '#2f7fd0', mouth: 'smirk', brow: '#dcdcd6',
        dress({ head, body }) {
            // 頭頂光的、兩側白髮、白鬍子
            hair(head, '#eceae2', [[0.112, 0.0, -0.045, 0.42, 0.55, 0.72], [-0.112, 0.0, -0.045, 0.42, 0.55, 0.72], [0, -0.012, -0.115, 0.82, 0.5, 0.42]]);
            head.add(pill(0.014, 0.05, 8), '#eceae2', { y: -0.052, z: 0.16, rz: Math.PI / 2 });
            head.add(box(0.31, 0.04, 0.02, 0.008), '#e8503a', { y: 0.075, z: 0.0, s: [1, 1, 1] }, 'matte');
            head.add(cyl(R * 1.015, R * 1.03, 0.045, 28, true), '#e8503a', { y: 0.068, rx: -0.08 });
            // 汗衫的領口與肩上的毛巾
            body.add(ring(0.082, 0.012, 22), '#dcdacd', { y: 0.365, rx: Math.PI / 2 - 0.25, z: 0.015 });
            body.add(tube([[0.1, 0.18, 0.12], [0.115, 0.32, 0.1], [0.11, 0.38, 0], [0.11, 0.3, -0.12], [0.105, 0.17, -0.14]], 0.03, 22, 8), '#9ed3e6', {});
            body.add(tube([[0.128, 0.19, 0.125], [0.142, 0.325, 0.1], [0.137, 0.385, 0]], 0.0075, 16, 6), '#ffffff', {});
        },
    },
    kid: {
        skin: '#f1c39c', tall: 0.74, wide: 0.88, top: '#ffd23f', sleeve: 'short', trousers: '#2f5fa8', shoes: '#ffffff', mouth: 'open', brow: '#2b1d17',
        dress({ head, body }) {
            hair(head, '#2b1d17', [[0, 0.03, -0.03, 1.05, 0.98, 1.0], [0, 0.075, 0.08, 0.86, 0.36, 0.52]]);
            // 小學生的黃帽子
            head.add(new THREE.SphereGeometry(R * 1.12, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.44), '#ffcf1f', { y: 0.045 });
            head.add(cyl(R * 1.42, R * 1.5, 0.016, 30), '#ffcf1f', { y: 0.075 });
            hoop(head, 0.09, R * 1.12, 0.03, '#2f5fa8');
            hoop(body, 0.24, 0.151, 0.04, '#ffffff');
            hoop(body, 0.17, 0.158, 0.03, '#ff6b4a');
            body.add(box(0.21, 0.25, 0.1, 0.035, 3), '#e2463c', { y: 0.24, z: -0.16 }, 'plastic');
            for (const s of [-1, 1]) body.add(tube([[s * 0.075, 0.36, -0.1], [s * 0.085, 0.37, 0.06], [s * 0.085, 0.22, 0.125], [s * 0.09, 0.13, 0.02]], 0.014, 16, 6), '#b8322a');
        },
    },
    him: {
        skin: '#e8b48a', tall: 1.02, wide: 0.98, top: '#25262c', sleeve: 'short', trousers: '#5b6f96', shoes: '#f0f0f0', mouth: 'smile', brow: '#1d1512',
        dress({ head, body }) {
            hair(head, '#1d1512', [[0, 0.02, -0.035, 1.05, 0.94, 1.0]]);
            cap(head, '#d43f34', '#d43f34', true);
            // 反戴的帽子，瀏海從帽帶下面露出來
            for (const [x, w] of [[-0.05, 0.05], [0.005, 0.042], [0.055, 0.034]] as const) head.add(ball(w, 12), '#1d1512', { x, y: 0.062, z: 0.128, s: [1, 0.5, 0.6], rz: x * 5 }, 'matte');
            body.add(box(0.1, 0.07, 0.012, 0.005), '#ffffff', { y: 0.27, z: 0.122 });
            body.add(ring(0.075, 0.0055, 26), '#e6e6e6', { y: 0.352, rx: Math.PI / 2 - 0.35, z: 0.02 }, 'metal');
        },
    },
    her: {
        skin: '#f6cfae', tall: 0.94, wide: 0.9, top: '#ff9ab8', sleeve: 'short', trousers: '#f4efe6', shoes: '#ff7ba4', mouth: 'smile', brow: '#4a2a1c',
        dress({ head, body }) {
            hair(head, '#5a3220', [[0, 0.028, -0.032, 1.09, 1.03, 1.04], [0.078, 0.07, 0.075, 0.55, 0.52, 0.6], [-0.06, 0.082, 0.085, 0.62, 0.42, 0.52]]);
            for (const s of [-1, 1]) head.add(tube([[s * 0.145, 0.02, 0.0], [s * 0.172, -0.1, 0.02], [s * 0.15, -0.22, 0.03], [s * 0.165, -0.3, 0.045]], 0.037, 16, 9), '#5a3220');
            hair(head, '#5a3220', [[0, -0.13, -0.09, 0.95, 0.85, 0.5]]);
            for (const s of [-1, 1]) head.add(ball(0.027, 10), '#ff4d7d', { x: 0.13 + s * 0.026, y: 0.115, z: 0.055, s: [1, 0.8, 0.6] }, 'plastic');
            head.add(ball(0.012, 8), '#ffd23f', { x: 0.13, y: 0.115, z: 0.07 }, 'plastic');
            hoop(body, 0.115, 0.165, 0.03, '#ffffff');
        },
    },
    pro: {
        skin: '#cf9468', tall: 1.04, wide: 1, top: '#1747a8', sleeve: 'short', trousers: '#23252d', shoes: '#ff7a1a', mouth: 'flat', brow: '#17110f',
        dress({ head, body }) {
            hair(head, '#17110f', [[0, 0.022, -0.035, 1.04, 0.94, 0.99]]);
            cap(head, '#ff7a1a', '#17110f');
            // 帽簷上的偏光鏡
            for (const s of [-1, 1]) head.add(box(0.075, 0.042, 0.016, 0.014, 3), '#39d6c6', { x: s * 0.044, y: 0.125, z: 0.168, rx: -0.5, ry: s * 0.24 }, 'plastic');
            // 隊服：斜條、贊助商
            for (const s of [-1, 1]) body.add(box(0.05, 0.27, 0.02, 0.006), '#ff7a1a', { x: s * 0.105, y: 0.24, z: 0.098, rz: s * 0.16, ry: s * 0.6 });
            hoop(body, 0.32, 0.133, 0.022, '#ffffff');
            for (const [x, y, c] of [[-0.035, 0.27, '#ffffff'], [0.035, 0.27, '#ffd23f'], [-0.035, 0.22, '#7dff9a'], [0.035, 0.22, '#ffffff'], [0, 0.17, '#ff5a5a']] as const) body.add(box(0.05, 0.03, 0.01, 0.003), c, { x, y, z: 0.126 });
        },
    },
    rider: {
        skin: '#dba57a', tall: 1, wide: 1.02, top: '#f0b41c', sleeve: 'long', trousers: '#2a2c33', shoes: '#33363d', mouth: 'open', brow: '#211713',
        dress({ head, body }) {
            hair(head, '#211713', [[0, 0.0, -0.03, 1.02, 0.95, 0.98]]);
            // 半罩安全帽
            head.add(new THREE.SphereGeometry(R * 1.2, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), '#2c2f38', { y: 0.025, rx: -0.12 }, 'plastic');
            head.add(cyl(R * 1.215, R * 1.215, 0.022, 28, true), '#f0b41c', { y: 0.05, rx: -0.12 }, 'plastic');
            head.add(cyl(0.13, 0.135, 0.012, 24), '#2c2f38', { y: 0.075, z: 0.12, rx: 0.1 }, 'plastic');
            for (const s of [-1, 1]) head.add(tube([[s * 0.17, 0.0, 0.01], [s * 0.135, -0.1, 0.06], [s * 0.03, -0.158, 0.09]], 0.007, 12, 6), '#17181c');
            hoop(body, 0.2, 0.162, 0.03, '#e9edf0', 'metal');
            body.add(box(0.012, 0.28, 0.01, 0.002), '#2c2f38', { y: 0.22, z: 0.13 });
        },
    },
    teacher: {
        skin: '#cf9870', tall: 1.03, wide: 1.04, top: '#d8362c', sleeve: 'long', trousers: '#d8362c', shoes: '#ffffff', mouth: 'flat', brow: '#8f8f8b',
        dress({ head, body }) {
            hair(head, '#8f8f8b', [[0, 0.045, -0.04, 1.03, 0.92, 0.96], [0, 0.118, 0.055, 0.8, 0.32, 0.6]]);
            for (const s of [-1, 1]) body.add(tube([[s * 0.152, 0.1, 0.01], [s * 0.147, 0.23, 0.012], [s * 0.115, 0.34, 0.01]], 0.009, 14, 6), '#ffffff');
            body.add(tube([[0.06, 0.37, 0.07], [0.045, 0.27, 0.132], [0, 0.2, 0.145], [-0.045, 0.27, 0.132], [-0.06, 0.37, 0.07]], 0.005, 20, 6), '#ffd23f');
            body.add(box(0.045, 0.026, 0.024, 0.008), '#dfe6e6', { y: 0.19, z: 0.152 }, 'metal');
        },
    },
    chef: {
        skin: '#dca377', tall: 0.99, wide: 1.2, top: '#f7f7f2', sleeve: 'short', trousers: '#2b2d35', shoes: '#26262a', mouth: 'smile', brow: '#1a1310',
        dress({ head, body }) {
            hair(head, '#1a1310', [[0, 0.02, -0.035, 1.03, 0.94, 0.98]]);
            head.add(cyl(R * 1.04, R * 1.06, 0.06, 28, true), '#2f7fd0', { y: 0.085, rx: -0.08 });
            head.add(new THREE.SphereGeometry(R * 1.045, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), '#3b8bdb', { y: 0.082, rx: -0.08, s: [1, 0.72, 1] });
            for (const s of [-1, 1]) head.add(pill(0.014, 0.06, 6), '#2f7fd0', { x: s * 0.03, y: 0.05, z: -0.19, rz: s * 0.6, rx: 0.3 });
            head.add(pill(0.01, 0.045, 6), '#1a1310', { y: -0.1, z: 0.138, rz: Math.PI / 2 });
            // 圍裙
            body.add(box(0.23, 0.24, 0.02, 0.01), '#2a3b57', { y: 0.16, z: 0.14, rx: -0.06 });
            for (const s of [-1, 1]) body.add(tube([[s * 0.08, 0.27, 0.14], [s * 0.07, 0.36, 0.08], [s * 0.04, 0.38, -0.02]], 0.008, 10, 6), '#2a3b57');
        },
    },
    accountant: {
        skin: '#ecc39d', tall: 1, wide: 0.94, top: '#eef3fa', sleeve: 'long', trousers: '#3b4256', shoes: '#26262a', mouth: 'flat', brow: '#2a211e',
        dress({ head, body }) {
            hair(head, '#2a211e', [[0.05, 0.05, -0.035, 0.98, 0.94, 0.98], [-0.035, 0.112, 0.06, 0.92, 0.34, 0.58]]);
            glasses(head, '#23262f');
            body.add(box(0.032, 0.2, 0.012, 0.005), '#b3202a', { y: 0.235, z: 0.136, rx: -0.12 });
            body.add(box(0.036, 0.034, 0.016, 0.006), '#8d1820', { y: 0.345, z: 0.1 });
            for (const s of [-1, 1]) body.add(box(0.06, 0.03, 0.04, 0.008), '#ffffff', { x: s * 0.042, y: 0.362, z: 0.076, rz: s * -0.45, rx: 0.5 });
            body.add(box(0.045, 0.05, 0.012, 0.004), '#dfe8f4', { x: 0.075, y: 0.26, z: 0.118, ry: 0.5 });
            body.add(cyl(0.0045, 0.0045, 0.06, 6), '#2f7fd0', { x: 0.078, y: 0.285, z: 0.126 }, 'plastic');
        },
    },
    boss: {
        skin: '#d8a075', tall: 1.06, wide: 1.2, top: '#1f8f8a', sleeve: 'short', trousers: '#3a3f4a', shoes: '#e2463c', mouth: 'smile', brow: '#231712',
        dress({ head, body }) {
            // 電棒燙、墨鏡架頭上、金項鍊、花襯衫
            const curls: [number, number, number][] = [];
            for (let i = 0; i < 26; i++) {
                const a = i * 2.4;
                const h = i / 26;
                const r = Math.sqrt(1 - (h * 0.92) ** 2) * 0.155;
                const z = Math.sin(a) * r - 0.028;
                if (z > 0.055 && h < 0.5) continue;
                curls.push([Math.cos(a) * r, 0.03 + h * 0.14, z]);
            }
            for (const [x, y, z] of curls) head.add(ball(0.05, 10), '#231712', { x, y, z });
            glasses(head, '#c79a3a', '#3a2a18', 0.125);
            head.add(pill(0.0115, 0.055, 6), '#231712', { y: -0.05, z: 0.161, rz: Math.PI / 2 });
            const flowers: [number, number, number, string][] = [[-0.09, 0.28, 0.108, '#ff6b4a'], [0.095, 0.2, 0.118, '#ffd23f'], [-0.055, 0.14, 0.142, '#ffffff'], [0.05, 0.31, 0.112, '#ffffff'], [-0.13, 0.17, 0.07, '#ffd23f'], [0.14, 0.3, 0.02, '#ff6b4a'], [0.1, 0.1, 0.12, '#ff6b4a']];
            for (const [x, y, z, c] of flowers) {
                for (let i = 0; i < 5; i++) body.add(ball(0.015, 7), c, { x: x + Math.cos(i * 1.2566) * 0.017, y: y + Math.sin(i * 1.2566) * 0.017, z, s: [1, 1, 0.45] });
                body.add(ball(0.009, 6), '#7a3a10', { x, y, z: z + 0.007 });
            }
            body.add(ring(0.092, 0.0095, 28), '#ffc93c', { y: 0.342, rx: Math.PI / 2 - 0.45, z: 0.03 }, 'metal');
            body.add(box(0.03, 0.035, 0.01, 0.004), '#ffc93c', { y: 0.292, z: 0.124 }, 'metal');
            for (const s of [-1, 1]) body.add(box(0.075, 0.03, 0.05, 0.01), '#1f8f8a', { x: s * 0.052, y: 0.366, z: 0.068, rz: s * -0.45, rx: 0.5 });
        },
    },
};

export class Person {
    readonly root = new THREE.Group();
    readonly id: PersonId;
    private readonly head: THREE.Group;
    private readonly torso: THREE.Group;
    private readonly arms: THREE.Group;
    private readonly lids: THREE.Group;
    private readonly catch: THREE.Group;
    private readonly phase: number;
    private pull = 0;
    private look = 0;
    private nod = 0;
    private wantLook = 0;
    private nextLook = 0;
    private blink = 2;
    /** 講話、驚訝：頭一直點 */
    talk = 0;

    constructor(id: PersonId, standing = false) {
        this.id = id;
        const o = OUTFITS[id];
        this.phase = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
        const parts: Bodies = { head: new Batch(), body: new Batch() };
        const { head, body } = parts;
        const skin = (_x: number, y: number) => 0.97 + y * 0.25;

        // 頭
        head.add(ball(R, 30), o.skin, { s: [1, 0.96, 0.98] }, 'skin', skin);
        for (const s of [-1, 1]) {
            head.add(ball(0.036, 12), o.skin, { x: s * 0.162, y: -0.008, z: -0.005, s: [0.5, 1, 0.8] }, 'skin', () => 0.94);
            head.add(ball(0.0215, 14), '#1c1210', { x: s * 0.058, y: 0.008, z: 0.147, s: [0.86, 1.28, 0.55] }, 'plastic');
            head.add(ball(0.0066, 8), '#ffffff', { x: s * 0.058 + 0.006, y: 0.02, z: 0.1605 }, 'glow');
            head.add(ball(0.023, 10), '#ee7f63', { x: s * 0.094, y: -0.042, z: 0.124, s: [1, 0.62, 0.3] }, 'skin');
            head.add(pill(0.0062, 0.03, 6), o.brow, { x: s * 0.058, y: 0.053, z: 0.152, rz: Math.PI / 2 - s * 0.13 });
        }
        head.add(ball(0.0155, 10), o.skin, { y: -0.022, z: 0.166, s: [1, 0.85, 0.8] }, 'skin', () => 1.03);
        if (o.mouth === 'open') head.add(ball(0.022, 12), '#8c2a22', { y: -0.074, z: 0.144, s: [1.15, 0.85, 0.4] });
        else if (o.mouth === 'flat') head.add(pill(0.0048, 0.036, 6), '#7a2f25', { y: -0.074, z: 0.1505, rz: Math.PI / 2 });
        else head.add(ring(0.031, 0.005, 14, Math.PI * (o.mouth === 'smirk' ? 0.62 : 0.8)), '#7a2f25', { y: -0.05, z: 0.1495, rz: Math.PI * (o.mouth === 'smirk' ? 1.32 : 1.1), rx: 0.2 });

        // 身體
        body.add(lathe([[0, 0], [0.155, 0], [0.166, 0.06], [0.158, 0.16], [0.142, 0.26], [0.112, 0.34], [0.062, 0.385], [0, 0.39]], 26), o.top, { s: [1, 1, 0.82] }, 'matte', (_x, y) => 0.8 + y * 0.62);
        body.add(cyl(0.052, 0.058, 0.09, 14), o.skin, { y: 0.4 }, 'skin', () => 0.86);
        body.add(lathe([[0, 0], [0.14, 0], [0.168, 0.05], [0.16, 0.1], [0, 0.1]], 22), o.trousers, { y: -0.045, s: [1, 1, 0.88] });
        for (const s of [-1, 1]) {
            if (standing) {
                body.add(pill(0.066, 0.36, 12), o.trousers, { x: s * 0.078, y: -0.25 });
                body.add(box(0.095, 0.06, 0.19, 0.028, 3), o.shoes, { x: s * 0.08, y: -0.49, z: 0.03 }, 'plastic');
            } else {
                body.add(pill(0.064, 0.2, 12), o.trousers, { x: s * 0.088, y: 0.03, z: 0.14, rx: Math.PI / 2 - 0.05, ry: s * 0.12 });
                body.add(pill(0.048, 0.24, 12), id === 'uncle' ? o.skin : o.trousers, { x: s * 0.104, y: -0.17, z: 0.255 });
                body.add(box(0.086, 0.052, 0.175, 0.024, 3), o.shoes, { x: s * 0.106, y: -0.365, z: 0.29 }, 'plastic');
            }
        }
        // 手：袖子到哪裡、皮膚到哪裡
        const arms = new Batch();
        for (const s of [-1, 1]) {
            const shoulder: [number, number, number] = [s * 0.142, 0.315, 0];
            const elbow: [number, number, number] = standing ? [s * 0.215, 0.17, 0.05] : [s * 0.198, 0.165, 0.09];
            const hand: [number, number, number] = standing ? [s * 0.12, 0.105, 0.225] : s > 0 ? [0.045, 0.165, 0.27] : [-0.04, 0.13, 0.215];
            const cloth = o.sleeve === 'none' ? o.skin : o.top;
            arms.add(ball(0.054, 14), cloth, { x: shoulder[0] * 0.94, y: shoulder[1] - 0.012, z: shoulder[2] }, 'matte', () => 0.96);
            arms.add(tube([shoulder, [s * 0.19, 0.25, 0.03], elbow], 0.043, 12, 10), cloth, {}, 'matte');
            arms.add(tube([elbow, [(elbow[0] + hand[0]) / 2 + s * 0.012, (elbow[1] + hand[1]) / 2 - 0.012, (elbow[2] + hand[2]) / 2 + 0.01], hand], 0.034, 12, 10), o.sleeve === 'long' ? o.top : o.skin, {}, o.sleeve === 'long' ? 'matte' : 'skin');
            arms.add(ball(0.04, 14), o.skin, { x: hand[0], y: hand[1], z: hand[2] }, 'skin');
        }

        o.dress(parts);
        this.head = head.build();
        this.torso = new THREE.Group();
        this.torso.add(body.build());
        this.arms = arms.build();
        this.head.position.y = 0.55;
        this.torso.add(this.head, this.arms);

        // 眨眼：一片膚色蓋下來
        const lids = new Batch();
        for (const s of [-1, 1]) lids.add(ball(0.0265, 12), o.skin, { x: s * 0.058, y: 0.008, z: 0.1465, s: [1, 1.22, 0.62] }, 'skin', () => 0.93);
        this.lids = lids.build(false);
        this.lids.visible = false;
        this.head.add(this.lids);

        // 竿子與釣上來的那隻
        this.catch = new THREE.Group();
        if (!standing) {
            const rod = new Batch();
            rod.add(cyl(0.004, 0.0115, 1.42, 8), '#2d2d33', { y: 0.36, z: 0.92, rx: Math.PI / 2 - 0.36 }, 'plastic');
            rod.add(cyl(0.0155, 0.0155, 0.2, 10), '#b98a5a', { y: 0.16, z: 0.27, rx: Math.PI / 2 - 0.36 });
            this.arms.add(rod.build(false));
            const c = new Batch();
            c.add(cyl(0.0018, 0.0018, 0.42, 4), '#dfeef0', { y: -0.21 }, 'plastic');
            c.add(ball(0.03, 10), '#6d96a8', { y: -0.46, s: [0.9, 1.6, 0.9] }, 'plastic');
            for (let i = 0; i < 4; i++) c.add(ball(0.026 - i * 0.003, 8), i % 2 ? '#517a8c' : '#6d96a8', { y: -0.51 - i * 0.026, z: i * i * 0.007 }, 'plastic');
            c.add(ball(0.028, 8), '#e07a4a', { y: -0.605, z: 0.085, s: [1.1, 0.3, 0.8] }, 'plastic');
            for (const s of [-1, 1]) c.add(tube([[s * 0.02, -0.44, 0], [s * 0.07, -0.5, 0.03], [s * 0.05, -0.61, 0.05]], 0.0075, 10, 6), '#3f74c4', {}, 'plastic');
            this.catch.add(c.build(false));
            this.catch.position.set(0, 0.61, 1.58);
            this.catch.visible = false;
            this.arms.add(this.catch);
        }

        this.torso.position.y = standing ? FLOOR_Y + 0.52 * o.tall : STOOL_Y + 0.045;
        this.torso.scale.set(o.tall * o.wide, o.tall, o.tall * (0.5 + o.wide / 2));
        // 胖瘦只影響身體，頭不要跟著變形
        this.head.scale.set(1 / o.wide, 1, 1 / (0.5 + o.wide / 2));
        if (id === 'kid') this.head.scale.multiplyScalar(1.16);
        this.root.add(this.torso);
    }

    /** 頭頂在哪裡（世界座標），對話泡泡用 */
    top(out: THREE.Vector3): THREE.Vector3 {
        return this.head.getWorldPosition(out).add(new THREE.Vector3(0, 0.26, 0));
    }

    tick(dt: number, t: number, pulling: boolean): void {
        const p = t + this.phase;
        this.pull = chase(this.pull, pulling ? 1 : 0, pulling ? 7 : 4, dt);
        this.nextLook -= dt;
        if (this.nextLook <= 0) {
            this.wantLook = Math.sin(p * 7.3) * 0.55;
            this.nextLook = 2.5 + (Math.sin(p * 3.1) + 1) * 2.6;
        }
        this.look = chase(this.look, this.wantLook * (1 - this.pull), 3.2, dt);
        this.nod = chase(this.nod, this.talk > 0 ? 1 : 0, 8, dt);
        this.talk = Math.max(0, this.talk - dt);
        this.head.rotation.set(0.14 - this.pull * 0.25 + Math.sin(p * 1.3) * 0.02 + this.nod * Math.sin(t * 15) * 0.055, this.look, Math.sin(p * 0.7) * 0.03 + this.nod * Math.sin(t * 6) * 0.05);
        this.torso.rotation.x = 0.05 - this.pull * 0.13;
        this.arms.position.y = Math.sin(p * 1.6) * 0.0035;
        this.arms.rotation.x = -this.pull * 0.42 + Math.sin(p * 0.9) * 0.008;
        this.catch.visible = this.pull > 0.4;
        if (this.catch.visible) this.catch.rotation.set(this.arms.rotation.x * -1 + Math.sin(t * 17) * 0.12, 0, Math.sin(t * 13) * 0.22);
        this.blink -= dt;
        if (this.blink < 0) this.blink = 2.2 + ((Math.sin(p * 11) + 1) * 2);
        this.lids.visible = this.blink < 0.11;
    }

    dispose(): void {
        this.root.traverse((o) => {
            if (o instanceof THREE.Mesh) o.geometry.dispose();
        });
        this.root.removeFromParent();
    }
}

/** 大頭照：榜單、對話泡泡用 */
export function portrait(renderer: THREE.WebGLRenderer, id: PersonId, size = 160): string {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#d9c7ae', 2.4));
    const key = new THREE.DirectionalLight('#fff4e0', 1.9);
    key.position.set(1, 1.6, 2.4);
    scene.add(key);
    const person = new Person(id, true);
    scene.add(person.root);
    person.tick(0.016, 0.2, false);
    const at = person.top(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 10);
    cam.position.set(at.x + 0.35, at.y - 0.2, 1.72);
    cam.lookAt(at.x, at.y - 0.3, 0);
    const url = snapshot(renderer, scene, cam, size);
    person.dispose();
    return url;
}

/** 門口那隻躺著的土狗 */
export class Dog {
    readonly root = new THREE.Group();
    private readonly tail: THREE.Group;
    private readonly chest: THREE.Group;

    constructor() {
        const fur = '#c98a4b';
        const b = new Batch();
        b.add(pill(0.115, 0.27, 16), fur, { y: 0.115, rx: Math.PI / 2 }, 'matte', (_x, _y, z) => 0.93 + z * 0.3);
        b.add(ball(0.092, 14), '#f0d9b5', { y: 0.075, z: 0.16, s: [1, 0.8, 1] });
        for (const s of [-1, 1]) {
            b.add(pill(0.032, 0.17, 10), fur, { x: s * 0.075, y: 0.036, z: 0.31, rx: Math.PI / 2 });
            b.add(ball(0.036, 10), '#f0d9b5', { x: s * 0.075, y: 0.034, z: 0.42, s: [1, 0.8, 1.2] });
            b.add(pill(0.055, 0.1, 12), fur, { x: s * 0.105, y: 0.075, z: -0.12, rx: 1.1 });
            b.add(pill(0.028, 0.11, 8), fur, { x: s * 0.135, y: 0.03, z: -0.03, rx: Math.PI / 2 });
        }
        this.chest = b.build();
        const h = new Batch();
        h.add(ball(0.098, 20), fur, { s: [1, 0.94, 1] });
        h.add(ball(0.055, 14), '#f0d9b5', { y: -0.028, z: 0.082, s: [0.95, 0.78, 1.2] });
        h.add(ball(0.019, 10), '#17110f', { y: -0.004, z: 0.146, s: [1.2, 0.85, 0.8] }, 'plastic');
        for (const s of [-1, 1]) {
            h.add(new THREE.ConeGeometry(0.036, 0.085, 12), '#a86a33', { x: s * 0.064, y: 0.098, z: -0.012, rz: s * -0.24 });
            // 睡著的眼睛：一條彎線
            h.add(ring(0.0165, 0.0036, 10, Math.PI), '#3a2417', { x: s * 0.042, y: 0.02, z: 0.0865, rz: Math.PI });
        }
        const head = h.build();
        head.position.set(0, 0.125, 0.33);
        head.rotation.set(0.28, 0.35, 0.1);
        const t = new Batch();
        t.add(tube([[0, 0, 0], [0, 0.03, -0.09], [0.06, 0.05, -0.16], [0.13, 0.05, -0.15]], 0.021, 16, 8), fur);
        this.tail = t.build();
        this.tail.position.set(0, 0.1, -0.23);
        this.root.add(this.chest, head, this.tail);
    }

    tick(t: number): void {
        const breath = 1 + Math.sin(t * 1.5) * 0.022;
        this.chest.scale.set(breath, breath, 1);
        const wag = Math.max(0, Math.sin(t * 0.23)) ** 6;
        this.tail.rotation.y = Math.sin(t * 9) * 0.45 * wag;
    }
}
