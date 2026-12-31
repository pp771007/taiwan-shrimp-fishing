/** 掛在握把前面的小吊飾：上面一條繩子，東西吊在底下，四、五公分大 */
import * as THREE from 'three';
import type { FlairId } from '../engine/deeds.ts';
import { Batch, ball, box, cyl, lathe, pill, ring, tube } from './kit.ts';

/** 繩子多長，東西從這裡開始往下 */
export const CORD = 0.022;
type Id = Exclude<FlairId<'charm'>, 'plain'>;

const eyes = (b: Batch, x: number, y: number, z: number, r = 0.0022) => {
    for (const s of [-1, 1]) b.add(ball(r, 8), '#17110f', { x: s * x, y, z }, 'plastic');
};
/** 原點在東西的頂端 */
const MODELS: Record<Id, (b: Batch) => void> = {
    prawn(b) {
        // 捲起來的蝦子：一節一節沿著圓弧，尾巴翹在前面
        const at = (k: number) => ({ x: Math.cos(k) * 0.013, y: -0.018 + Math.sin(k) * 0.013 });
        for (let i = 0; i < 7; i++) {
            const k = 1.5 - i * 0.62;
            b.add(ball(0.0098 - i * 0.0009, 14), i % 2 ? '#ff9d52' : '#ff6f35', { ...at(k), rz: k, s: [1, 0.66, 0.95] }, 'plastic');
        }
        b.add(ball(0.0108, 16), '#ff6f35', { x: -0.008, y: -0.007, s: [1.15, 0.9, 0.95] }, 'plastic');
        for (const z of [-1, 1]) {
            b.add(ball(0.0024, 8), '#17110f', { x: -0.0165, y: -0.004, z: z * 0.006 }, 'plastic');
            b.add(tube([[-0.017, -0.006, z * 0.003], [-0.027, -0.002, z * 0.006], [-0.03, -0.018, z * 0.009]], 0.0007, 10, 5), '#e0372c', {}, 'plastic');
            b.add(ball(0.006, 10), '#e0372c', { x: -0.012, y: -0.032, z: z * 0.005, s: [1.3, 0.35, 0.7], rz: 0.4 }, 'plastic');
        }
    },
    boba(b) {
        b.add(lathe([[0, -0.042], [0.0098, -0.042], [0.0135, -0.006], [0.0138, -0.004]], 24), '#d6a273', {}, 'plastic');
        for (let i = 0; i < 11; i++) {
            const a = i * 2.4;
            b.add(ball(0.0027, 8), '#2b1610', { x: Math.cos(a) * 0.0096, y: -0.038 + (i % 3) * 0.0046, z: Math.sin(a) * 0.0096 }, 'plastic');
        }
        b.add(cyl(0.0143, 0.0143, 0.003, 24), '#fdf7ea', { y: -0.003 }, 'plastic');
        b.add(cyl(0.0021, 0.0021, 0.024, 10), '#ff5f8f', { x: 0.004, y: 0.003, rz: -0.2 }, 'plastic');
        b.add(box(0.012, 0.012, 0.002, 0.002), '#fff6d8', { y: -0.022, z: 0.0122 }, 'plastic');
        b.add(ball(0.0034, 10), '#e0372c', { y: -0.022, z: 0.0128, s: [1, 1, 0.3] }, 'plastic');
    },
    flipflop(b) {
        for (const s of [-1, 1]) {
            const at = { x: s * 0.0095, y: -0.02, rz: s * 0.08 };
            b.add(pill(0.0078, 0.024), '#2f6fd0', { ...at, s: [1, 1, 0.32] }, 'plastic');
            b.add(pill(0.007, 0.0235), '#f6f8fb', { ...at, z: 0.0022, s: [1, 1, 0.2] }, 'plastic');
            for (const t of [-1, 1]) b.add(tube([[s * 0.0095, -0.012, 0.003], [s * 0.0095 + t * 0.005, -0.016, 0.0072], [s * 0.0095 + t * 0.0072, -0.026, 0.002]], 0.0015, 10, 6), '#2f6fd0', {}, 'plastic');
        }
    },
    bear(b) {
        // 台灣黑熊：胸口一個白色的 V
        b.add(ball(0.0125, 18), '#24242a', { y: -0.012, s: [1.08, 0.95, 0.95] }, 'plastic');
        b.add(ball(0.0125, 18), '#24242a', { y: -0.032, s: [1, 1.05, 0.85] }, 'plastic');
        for (const s of [-1, 1]) {
            b.add(ball(0.0046, 12), '#24242a', { x: s * 0.0098, y: -0.002, s: [1, 1, 0.6] }, 'plastic');
            b.add(ball(0.005, 12), '#24242a', { x: s * 0.0115, y: -0.03, z: 0.003, s: [0.8, 1.35, 0.8], rz: s * 0.5 }, 'plastic');
            b.add(ball(0.0052, 12), '#24242a', { x: s * 0.0065, y: -0.0435, z: 0.004, s: [1, 0.8, 1.3] }, 'plastic');
            b.add(box(0.0028, 0.0095, 0.002, 0.001), '#fff9ea', { x: s * 0.0028, y: -0.0265, z: 0.0104, rz: s * -0.55 }, 'plastic');
        }
        b.add(ball(0.0052, 12), '#d9b98c', { y: -0.0145, z: 0.0098, s: [1.15, 0.85, 0.7] }, 'plastic');
        b.add(ball(0.0018, 8), '#17110f', { y: -0.0125, z: 0.0134, s: [1.4, 1, 0.7] }, 'plastic');
        for (const s of [-1, 1]) b.add(ball(0.0017, 8), '#fff', { x: s * 0.0048, y: -0.0095, z: 0.0107 }, 'plastic');
    },
    dumpling(b) {
        // 竹蒸籠上一顆小籠包
        b.add(cyl(0.0165, 0.0165, 0.011, 26), '#d8a55c', { y: -0.036 }, 'plastic');
        for (const y of [-0.0315, -0.0405]) b.add(ring(0.0166, 0.0012, 28), '#a8722f', { y, rx: Math.PI / 2 }, 'plastic');
        b.add(ball(0.0135, 22), '#fff6e6', { y: -0.0235, s: [1, 0.78, 1] }, 'plastic');
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            b.add(tube([[Math.cos(a) * 0.0018, -0.0098, Math.sin(a) * 0.0018], [Math.cos(a + 0.3) * 0.0062, -0.0135, Math.sin(a + 0.3) * 0.0062], [Math.cos(a + 0.45) * 0.0112, -0.0195, Math.sin(a + 0.45) * 0.0112]], 0.0009, 8, 5), '#e6d3b4', {}, 'plastic');
        }
        b.add(ball(0.0028, 10), '#fff6e6', { y: -0.0098 }, 'plastic');
        eyes(b, 0.0045, -0.024, 0.0122, 0.0016);
        for (const s of [-1, 1]) b.add(ball(0.002, 8), '#ff9db0', { x: s * 0.0078, y: -0.027, z: 0.0106, s: [1, 0.6, 0.4] }, 'plastic');
    },
    lantern(b) {
        b.add(lathe([[0.0105, -0.044], [0.0112, -0.042], [0.0155, -0.018], [0.0135, -0.006], [0.006, 0], [0, 0.001]], 24), '#ff6a3a', {}, 'plastic', (_x, y) => 1.35 + y * 14);
        b.add(ring(0.0107, 0.0011, 24), '#7a3a1c', { y: -0.044, rx: Math.PI / 2 }, 'plastic');
        b.add(ball(0.0042, 10), '#ffe95a', { y: -0.042, s: [0.8, 1.4, 0.8] }, 'glow');
        for (const x of [-0.0045, 0, 0.0045]) b.add(box(0.0013, 0.017 - Math.abs(x) * 1.2, 0.0012, 0), '#5a1a0c', { x, y: -0.02, z: 0.0148 - Math.abs(x) * 0.16 });
        for (const y of [-0.0145, -0.021]) b.add(box(0.0105, 0.0013, 0.0012, 0), '#5a1a0c', { y, z: 0.0152 });
    },
    bento(b) {
        // 木片便當：白飯、排骨、半顆滷蛋、青菜
        b.add(box(0.036, 0.028, 0.009, 0.002), '#e2bb7c', { y: -0.018 }, 'plastic');
        b.add(box(0.0325, 0.0245, 0.002, 0.001), '#fffaf0', { y: -0.018, z: 0.0045 });
        b.add(ball(0.009, 16), '#a5602a', { x: 0.006, y: -0.0135, z: 0.0052, s: [1.05, 0.72, 0.36], rz: 0.35 }, 'plastic');
        b.add(ball(0.0055, 14), '#c98a4e', { x: -0.0095, y: -0.0125, z: 0.0052, s: [1, 1, 0.4] }, 'plastic');
        b.add(ball(0.003, 12), '#ffb52e', { x: -0.0095, y: -0.0125, z: 0.0068, s: [1, 1, 0.4] }, 'plastic');
        for (let i = 0; i < 4; i++) b.add(ball(0.0034, 8), i % 2 ? '#5fae3c' : '#3f8f2e', { x: -0.011 + i * 0.0045, y: -0.0255, z: 0.0056, s: [1, 0.8, 0.5] }, 'plastic');
        b.add(ball(0.0024, 8), '#e0372c', { x: 0.0115, y: -0.0255, z: 0.0056 }, 'plastic');
    },
    bell(b) {
        b.add(lathe([[0.0125, -0.028], [0.0128, -0.0255], [0.0098, -0.018], [0.0088, -0.008], [0.0045, -0.0015], [0, 0]], 24), '#e8b93a', {}, 'metal');
        b.add(ring(0.0126, 0.0013, 26), '#b8861c', { y: -0.027, rx: Math.PI / 2 }, 'metal');
        b.add(ball(0.0034, 10), '#8a5a14', { y: -0.0285 }, 'metal');
        for (const s of [-1, 1]) b.add(ball(0.0056, 12), '#e0372c', { x: s * 0.0062, y: 0.0005, s: [1.1, 0.62, 0.5], rz: s * 0.4 }, 'plastic');
        b.add(cyl(0.0004, 0.0004, 0.012, 5), '#e0372c', { y: -0.036 });
        b.add(box(0.0085, 0.019, 0.0008, 0), '#fff2d0', { y: -0.05 });
        b.add(box(0.0085, 0.003, 0.001, 0), '#e0372c', { y: -0.0425 });
    },
};

export function charmModel(id: Id): THREE.Group {
    const b = new Batch();
    b.add(cyl(0.0009, 0.0009, CORD, 6), '#e0372c', { y: -CORD / 2 }, 'plastic');
    b.add(ring(0.0028, 0.0007, 14), '#c8ced0', { y: -CORD }, 'metal');
    MODELS[id](b.origin({ y: -CORD - 0.002 }));
    return b.build(false);
}
