/** 手套。店裡看到的手是一顆球，所以手套也是：包住球、手腕上一圈 */
import * as THREE from 'three';
import type { GlovesId } from '../engine/look.ts';
import { mix, TAU, weave } from './costumes.ts';
import { ball, type Batch } from './kit.ts';

/** `line`：手臂那條線，1 是手掌；`tip`：手指往哪裡 */
export function glove(b: Batch, id: GlovesId, color: string, skin: string, line: THREE.Curve<THREE.Vector3>, side: number): void {
    const hand = line.getPoint(1);
    const way = line.getTangent(1);
    const at = { x: hand.x, y: hand.y, z: hand.z };
    const face = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), way);
    /** 手腕上的一截：從 `from` 到手掌，多粗 */
    const cuff = (from: number, r: (t: number) => number, dye: (t: number) => string, kind?: 'plastic') => b.add(weave((u, v) => {
        const t = from + (0.98 - from) * v;
        const a = u * TAU;
        return new THREE.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(r(v)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), line.getTangent(t))).add(line.getPoint(t));
    }, (_u, v) => dye(v), 24, 18, true, true), color, {}, kind);
    const palm = (r: number, dye?: (z: number) => string, kind?: 'plastic') => {
        const g = ball(r, 22).rotateX(Math.PI / 2);
        if (dye) {
            const p = g.attributes.position!;
            const c = new THREE.Color();
            g.setAttribute('dye', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => c.set(dye(p.getZ(i) / r)).toArray()).flat(), 3));
        }
        b.add(g.applyQuaternion(face), dye ? '#fff' : color, at, kind);
    };
    const dark = mix(color, '#000000', 0.3);
    switch (id) {
        case 'none':
            b.add(ball(0.04, 16), skin, at, 'skin');
            return;
        case 'cotton':
            // 工地那種：手腕鬆緊帶一圈黃線
            palm(0.0435);
            cuff(0.8, () => 0.04, (v) => (v < 0.16 ? '#ffb92e' : Math.floor(v * 14) % 2 ? mix(color, '#000000', 0.08) : color));
            return;
        case 'rubber':
            palm(0.043, undefined, 'plastic');
            cuff(0.62, (v) => 0.052 - 0.011 * v, (v) => (v < 0.08 ? mix(color, '#ffffff', 0.4) : color), 'plastic');
            return;
        case 'knit':
            palm(0.0455, (z) => (Math.abs(z - 0.1) < 0.16 ? '#fffaf0' : Math.abs(z + 0.42) < 0.09 ? '#fffaf0' : color));
            cuff(0.79, () => 0.0425, (v) => (Math.floor(v * 9) % 2 ? dark : color));
            return;
        case 'fingerless':
            b.add(ball(0.04, 16), skin, at, 'skin');
            palm(0.0432, (z) => (z > 0.38 ? skin : z > 0.28 ? dark : color));
            cuff(0.84, () => 0.0395, (v) => (v > 0.2 && v < 0.6 ? dark : color));
            return;
        case 'paw': {
            // 毛毛的貓掌：四根短短的指頭，掌心一大四小的肉球
            palm(0.054);
            cuff(0.76, (v) => 0.047 + 0.006 * Math.sin(v * Math.PI), (v) => (v < 0.22 ? mix(color, '#ffffff', 0.35) : color));
            const put = (x: number, y: number, z: number) => { const p = new THREE.Vector3(x, y, z).applyQuaternion(face).add(hand); return { x: p.x, y: p.y, z: p.z }; };
            for (const i of [-1.5, -0.5, 0.5, 1.5]) {
                const [y, z] = [i * 0.0235, 0.044 - Math.abs(i) * 0.006];
                b.add(ball(0.0185, 12), color, put(0, y, z));
                for (const s of [-1, 1]) b.add(ball(0.0095, 10), '#ff9db4', put(s * 0.0125, y, z + 0.003), 'plastic');
            }
            for (const s of [-1, 1]) b.add(ball(0.024, 14), '#ff9db4', put(s * 0.033, 0, 0.004), 'plastic');
            return;
        }
        case 'pincer': {
            // 蝦子的大螯：兩片彎的夾子，下面那片小一點
            palm(0.046, undefined, 'plastic');
            cuff(0.8, (v) => 0.043 + 0.006 * Math.sin(v * 9.4), (v) => (Math.floor(v * 3) % 2 ? mix(color, '#ffffff', 0.18) : color), 'plastic');
            for (const [s, k] of [[1, 1], [-1, 0.78]] as const) for (let i = 0; i < 7; i++) {
                const t = i / 6;
                const r = 0.026 * k * (1 - t * 0.72);
                const p = new THREE.Vector3(side * s * (0.012 + 0.022 * Math.sin(t * 2.6)), 0, 0.028 + t * 0.082 * k).applyQuaternion(face).add(hand);
                b.add(ball(r, 12), t > 0.8 ? mix(color, '#000000', 0.45) : color, { x: p.x, y: p.y, z: p.z }, 'plastic');
            }
        }
    }
}
