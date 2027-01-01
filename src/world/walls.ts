/** 選位子的時候鏡頭在人的斜上方，常常退到牆外面去。擋在鏡頭和店裡中間的那一面牆、天花板整片不畫，所以鏡頭永遠不用閃牆 */
import * as THREE from 'three';
import { rest } from './matrices.ts';
import { ROOM } from './layout.ts';

/** 牆跟貼在上面的東西有多厚（最凸的是門上的捲門）：整個在這裡面的跟著牆一起收，凸出來的（冰箱、櫃台）留著 */
const THICK = 0.35;
/** 日光燈、電扇、鋼架都在這個高度上面 */
const TOP = 2.32;
/** 鏡頭比天花板低這麼多就收，不然燈管會從眼前刷過去 */
const HEADROOM = 0.25;

const [X, Z] = [ROOM.x - THICK, ROOM.z - THICK];
const DOOR_SIDE = 4;
const ROOF = 16;
const ALL = 31;
/** 這一點在哪幾面牆裡，一面一個位元 */
const inside = ({ x, y, z }: THREE.Vector3): number => (x > X ? 1 : 0) | (x < -X ? 2 : 0) | (z > Z ? DOOR_SIDE : 0) | (z < -Z ? 8 : 0) | (y > TOP ? ROOF : 0);

/** 一個網格依「哪幾面牆收起來就跟著不見」分成幾塊；點共用同一份，只有三角形的清單分開 */
export function split(mesh: THREE.Mesh): { o: THREE.Mesh; of: number }[] {
    const { geometry: geo } = mesh;
    const pos = geo.attributes.position!;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const { min, max } = geo.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
    const [low, high] = [inside(min), inside(max)];
    if (low & high) return [{ o: mesh, of: low & high }];
    // 大部分的東西離牆很遠，不用一點一點看
    if (!(low | high)) return [];
    const at = new THREE.Vector3();
    const bits = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) bits[i] = inside(at.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
    const count = geo.index?.count ?? pos.count;
    const point = (i: number) => geo.index?.getX(i) ?? i;
    // 靠牆放的東西（冰箱、保麗龍箱）整個留著，不要只掉了背板、露出空心：連在一起的零件有一角在外面，就整個不收
    const root = Int32Array.from({ length: pos.count }, (_, i) => i);
    const top = (i: number): number => {
        while (root[i] !== i) i = root[i] = root[root[i]!]!;
        return i;
    };
    const spot = new Map<number, number>();
    const grid = (v: number) => Math.round(v * 2e3) + 5e4;
    for (let i = 0; i < pos.count; i++) {
        if (!bits[i]) continue;
        // 方塊每一面有自己的點，位置一樣就是接在一起
        const key = (grid(pos.getX(i)) * 1e5 + grid(pos.getY(i))) * 1e5 + grid(pos.getZ(i));
        const twin = spot.get(key);
        if (twin === undefined) spot.set(key, i);
        else root[top(i)] = top(twin);
    }
    for (let i = 0; i < count; i += 3) {
        const [a, b, c] = [point(i), point(i + 1), point(i + 2)];
        root[top(b)] = top(a);
        root[top(c)] = top(a);
    }
    const shared = new Uint8Array(pos.count).fill(ALL);
    for (let i = 0; i < pos.count; i++) shared[top(i)]! &= bits[i]!;
    const lists = new Map<number, number[]>();
    for (let i = 0; i < count; i += 3) {
        const [a, b, c] = [point(i), point(i + 1), point(i + 2)];
        const key = shared[top(a)]!;
        const list = lists.get(key);
        if (list) list.push(a, b, c);
        else lists.set(key, [a, b, c]);
    }
    if (lists.size < 2) return [];
    const part = (list: number[]) => {
        const g = new THREE.BufferGeometry();
        for (const [name, a] of Object.entries(geo.attributes)) g.setAttribute(name, a);
        return g.setIndex(new THREE.BufferAttribute(pos.count > 65535 ? new Uint32Array(list) : new Uint16Array(list), 1));
    };
    const out: { o: THREE.Mesh; of: number }[] = [];
    for (const [key, list] of lists) {
        if (!key) continue;
        const o = new THREE.Mesh(part(list), mesh.material);
        o.castShadow = mesh.castShadow;
        o.receiveShadow = mesh.receiveShadow;
        o.renderOrder = mesh.renderOrder;
        o.layers.mask = mesh.layers.mask;
        rest(o);
        mesh.add(o);
        out.push({ o, of: key });
    }
    mesh.geometry = part(lists.get(0) ?? []);
    return out;
}

export class Walls {
    private readonly parts: { o: THREE.Object3D; of: number }[] = [];
    private readonly gone: THREE.Object3D[] = [];

    /** 店裡不會動的都掛好、光暈也算好了才能建。`machines`：門那面牆前一排比人高的機台，會擋住站在前面的自己，整台跟著牆收 */
    constructor(machines: THREE.Object3D, ...roots: readonly THREE.Object3D[]) {
        this.parts.push({ o: machines, of: DOOR_SIDE });
        for (const root of roots) {
            root.updateMatrixWorld(true);
            const meshes: THREE.Mesh[] = [];
            root.traverse((o) => {
                if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) meshes.push(o);
            });
            for (const m of meshes) this.parts.push(...split(m));
        }
    }

    /** 從 `eye` 看過去，擋在前面的先收起來。回收了哪些：鏡子裡還是要照得到 */
    open(eye: THREE.Vector3): readonly THREE.Object3D[] {
        const cut = inside(eye) | (eye.y > TOP - HEADROOM ? ROOF : 0);
        if (!cut) return this.gone;
        for (const { o, of } of this.parts) {
            if (!(of & cut) || !o.visible) continue;
            o.visible = false;
            this.gone.push(o);
        }
        return this.gone;
    }
    /** 這一格畫完了，掛回去 */
    close(): void {
        for (const o of this.gone) o.visible = true;
        this.gone.length = 0;
    }
}
