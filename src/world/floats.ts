/** 浮標。水面上看得到的只有上面那一截：每一支都是一樣長的五格、最上面是紅的，看哪一支都一樣好讀 */
import * as THREE from 'three';
import type { FlairId } from '../engine/deeds.ts';
import { Batch, ball, cyl, lathe, pill, ring, tube } from './kit.ts';

export const FLOAT_TOP = 0.2;
const TALL = [0.044, 0.034, 0.034, 0.034, 0.034] as const;
const RED = '#ff3b1f';

interface FloatLook {
    /** 由上到下一格一格的顏色：沉了幾格一眼看得出來 */
    bands: readonly [string, string, string, string];
    /** 上面幾格自己會亮；`chem`：不用電，停電也亮 */
    lit: number;
    chem?: true;
    /** 肚子，還有頭上多出來的東西 */
    dress: (b: Batch) => void;
}
/** 座位在池子的四邊，兩隻眼睛放在斜的方向，從哪一邊看都是一左一右 */
const SIDES = [1, -1] as const;

const FLOATS: Record<FlairId<'float'>, FloatLook> = {
    plain: {
        bands: ['#fff6a8', '#ff7a1a', '#fff6a8', '#33c26b'], lit: 2,
        dress(b) {
            b.add(lathe([[0, -0.1], [0.006, -0.095], [0.017, -0.05], [0.0205, -0.012], [0.0165, 0.012], [0.0098, 0.024], [0, 0.026]], 18), '#22392f', {}, 'plastic');
            b.add(cyl(0.0208, 0.0208, 0.006, 18), '#ffd23f', { y: -0.012 }, 'plastic');
        },
    },
    classic: {
        bands: ['#ffffff', RED, '#ffffff', RED], lit: 2,
        dress(b) {
            const half = (from: number) => new THREE.SphereGeometry(0.027, 24, 10, 0, Math.PI * 2, from, Math.PI / 2);
            b.add(half(0), '#e02a1c', { y: -0.004 }, 'plastic');
            b.add(half(Math.PI / 2), '#fbf8ee', { y: -0.004 }, 'plastic');
            b.add(ring(0.0268, 0.0014, 30), '#1b1b1f', { y: -0.004, rx: Math.PI / 2 }, 'plastic');
            b.add(cyl(0.005, 0.0035, 0.07, 10), '#e02a1c', { y: -0.064 }, 'plastic');
        },
    },
    prawn: {
        bands: ['#ffe0b8', '#ff7a3a', '#ffe0b8', '#ff7a3a'], lit: 2,
        dress(b) {
            for (const s of SIDES) {
                const [x, z] = [s * 0.0096, s * 0.0096];
                b.add(ball(0.0052, 12), '#17110f', { x, y: FLOAT_TOP + 0.008, z }, 'plastic');
                b.add(tube([[x * 0.6, FLOAT_TOP + 0.014, z * 0.6], [x * 2.4, FLOAT_TOP + 0.019, z * 2.4], [x * 4.2, FLOAT_TOP - 0.004, z * 4.2], [x * 4.6, FLOAT_TOP - 0.036, z * 4.6]], 0.0011, 16, 5), RED, {}, 'plastic');
            }
            for (const [i, r] of [0.0185, 0.02, 0.0185, 0.016, 0.013, 0.0098].entries()) b.add(ball(r, 18), i % 2 ? '#ff9d52' : '#ff7a3a', { y: 0.008 - i * 0.0185, s: [1, 0.74, 1] }, 'plastic');
            for (const turn of [-0.75, 0, 0.75]) b.add(ball(0.012, 12), RED, { x: Math.sin(turn) * 0.0125, y: -0.1 - Math.cos(turn) * 0.009, s: [0.62, 1.25, 0.28], rz: turn }, 'plastic');
        },
    },
    marble: {
        bands: ['#f2feff', '#2b93dd', '#f2feff', '#2b93dd'], lit: 2,
        dress(b) {
            // 彈珠汽水的瓶子：脖子掐進去，彈珠卡在那裡
            b.add(lathe([[0, -0.102], [0.013, -0.102], [0.018, -0.096], [0.0185, -0.054], [0.0165, -0.046], [0.0098, -0.038], [0.0098, -0.032], [0.0165, -0.024], [0.0165, -0.004], [0.0105, 0.009], [0.0102, 0.016]], 24), '#8fe0ea', {}, 'plastic');
            b.add(ball(0.0128, 18), '#1f5fd0', { y: -0.035 }, 'plastic');
            b.add(cyl(0.0125, 0.0125, 0.012, 20), '#ff5a92', { y: 0.017 }, 'plastic');
            b.add(cyl(0.0189, 0.0189, 0.018, 24), '#fbf8ee', { y: -0.074 }, 'plastic');
            b.add(cyl(0.0191, 0.0191, 0.006, 24), '#ff5a92', { y: -0.074 }, 'plastic');
        },
    },
    glow: {
        bands: ['#f0ff8a', '#4dff86', '#f0ff8a', '#4dff86'], lit: 5, chem: true,
        dress(b) {
            b.add(pill(0.0145, 0.072, 20), '#4dff86', { y: -0.04 }, 'chem');
            b.add(pill(0.0062, 0.06, 12), '#eaffc0', { y: -0.04, z: 0.0092 }, 'chem');
            b.add(cyl(0.0158, 0.0158, 0.014, 20), '#1b6b42', { y: 0.014 }, 'plastic');
            b.add(ring(0.006, 0.0016, 18), '#1b6b42', { y: -0.096 }, 'plastic');
        },
    },
};

export function floatModel(id: FlairId<'float'>): THREE.Group {
    const { bands, lit, chem, dress } = FLOATS[id];
    const light = chem ? 'chem' : 'glow';
    const b = new Batch();
    let y = FLOAT_TOP;
    for (const [i, color] of [RED, ...bands].entries()) {
        const h = TALL[i]!;
        b.add(cyl(0.0092 + i * 0.0006, 0.0098 + i * 0.0006, h, 14), color, { y: y - h / 2 }, i < lit ? light : 'plastic');
        b.add(cyl(0.0099 + i * 0.0006, 0.0099 + i * 0.0006, 0.0042, 14), '#1b1b1f', { y: y - h }, 'plastic');
        y -= h;
    }
    b.add(ball(0.0145, 16), RED, { y: FLOAT_TOP + 0.004 }, light);
    dress(b);
    // 比繃緊的線細，線穿過去才不會跟它搶著畫
    b.add(cyl(0.0014, 0.0014, 0.09, 6), '#c8d2d2', { y: -0.14 }, 'metal');
    return b.build(false);
}
