/** 頭的形狀：上半是球，下半照臉型收窄或放寬。五官、鬍子、眼鏡都靠 `front` 貼在臉上。頭的中心是原點、臉朝 +z */
import * as THREE from 'three';
import type { ShapeId } from '../engine/look.ts';
import { smooth01 } from './kit.ts';

/** 頭的半徑 */
export const R = 0.165;
const TALL = 0.96;
const DEEP = 0.98;

/** 臉頰多鼓、下顎多寬（負的是尖）、下巴多長 */
const SHAPES: Record<ShapeId, { cheek: number; jaw: number; chin: number }> = {
    round: { cheek: 0.045, jaw: 0.03, chin: 0.01 },
    oval: { cheek: 0, jaw: -0.05, chin: 0.09 },
    heart: { cheek: 0.03, jaw: -0.24, chin: 0.13 },
    square: { cheek: 0.01, jaw: 0.27, chin: 0.05 },
    chubby: { cheek: 0.15, jaw: 0.17, chin: -0.02 },
};

export class Skull {
    private readonly shape;
    constructor(id: ShapeId) {
        this.shape = SHAPES[id];
    }

    /** `v`：在球上的高度，-1 到 1 */
    private wide(v: number): number {
        return 1 + this.shape.cheek * Math.exp(-(((v + 0.38) / 0.36) ** 2)) + this.shape.jaw * smooth01((-v - 0.12) / 0.72);
    }
    private deep(v: number): number {
        return 1 + (this.wide(v) - 1) * 0.42;
    }
    private long(v: number): number {
        return v < 0 ? 1 + this.shape.chin * smooth01(-v * 1.15) : 1;
    }
    private level(y: number): number {
        let v = y / (R * TALL);
        for (let i = 0; i < 4; i++) v = y / (R * TALL * this.long(v));
        return Math.max(-0.999, Math.min(0.999, v));
    }

    /** 這個高度比圓球鼓出去幾倍；頭髮要包在外面，瘦的地方不跟著縮 */
    swell(y: number): { x: number; z: number } {
        const v = this.level(y);
        return { x: Math.max(1, this.wide(v)), z: Math.max(1, this.deep(v)) };
    }
    /** 這個高度的頭有多寬（一半） */
    half(y: number): number {
        const v = this.level(y);
        return R * Math.sqrt(1 - v * v) * this.wide(v);
    }
    /** 臉上這一點的表面在多前面 */
    front(x: number, y: number): number {
        const v = this.level(y);
        const flat = x / this.wide(v);
        return DEEP * this.deep(v) * Math.sqrt(Math.max(0, R * R * (1 - v * v) - flat * flat));
    }
    /** 從頭裡面的 `from` 往 `way` 走，走到臉的表面再多 `more` */
    reach(from: THREE.Vector3, way: THREE.Vector3, more = 0): THREE.Vector3 {
        const [p, dir] = [new THREE.Vector3(), way.clone().normalize()];
        let [near, far] = [0, R * 1.6];
        for (let i = 0; i < 18; i++) {
            const mid = (near + far) / 2;
            p.copy(from).addScaledVector(dir, mid);
            if (this.front(p.x, p.y) > Math.abs(p.z)) near = mid;
            else far = mid;
        }
        return p.copy(from).addScaledVector(dir, near + more);
    }
    /** 這一點朝哪邊：左右轉多少、上下仰多少 */
    facing(x: number, y: number): { rx: number; ry: number } {
        const e = 0.004;
        const dx = (this.front(x + e, y) - this.front(x - e, y)) / (2 * e);
        const dy = (this.front(x, y + e) - this.front(x, y - e)) / (2 * e);
        return { ry: Math.atan(-dx), rx: Math.atan(dy) };
    }

    mesh(): THREE.BufferGeometry {
        // 接縫轉到後腦勺去
        const geo = new THREE.SphereGeometry(1, 48, 36, -Math.PI / 2);
        const at = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < at.count; i++) {
            const v = at.getY(i);
            at.setXYZ(i, at.getX(i) * R * this.wide(v), v * R * TALL * this.long(v), at.getZ(i) * R * DEEP * this.deep(v));
        }
        geo.computeVertexNormals();
        return geo;
    }

    /** 順著臉貼一片布。`edge(s)`：左右 -1 到 1 的地方，上緣和下緣在哪裡；`thick` 中間鼓多高 */
    patch(edge: (s: number) => readonly [number, number], reach: number, thick: number, cols = 34, rows = 12): THREE.BufferGeometry {
        const pos: number[] = [];
        const uv: number[] = [];
        const index: number[] = [];
        for (let j = 0; j <= rows; j++) {
            for (let i = 0; i <= cols; i++) {
                const s = (i / cols) * 2 - 1;
                const [top, bottom] = edge(s);
                const t = j / rows;
                const y = top + (bottom - top) * t;
                const x = s * Math.min(reach, this.half(y) * 0.985);
                // 四邊收薄，中間鼓起來
                const rim = Math.min(1, 5 * Math.min(1 - Math.abs(s), t, 1 - t) + 0.001);
                const k = 1 + (thick / R) * Math.sqrt(rim) + 0.004;
                pos.push(x * k, y * k, this.front(x, y) * k);
                uv.push(i / cols, 1 - t);
                if (i < cols && j < rows) {
                    const a = j * (cols + 1) + i;
                    index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
                }
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        geo.setIndex(index);
        geo.computeVertexNormals();
        return geo;
    }
}
