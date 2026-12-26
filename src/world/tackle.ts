/** 手上的傢伙：竿子（會彎）、釣線、浮標、鉤子或天秤、握竿的手 */
import * as THREE from 'three';
import type { RigId, RodId } from '../engine/balance.ts';
import { Batch, ball, cyl, finish, haloTexture, lathe, pill, ring, tube } from './kit.ts';

const ROD_SEGMENTS = 22;
const ROD_SIDES = 8;
const ROD_COLORS: Record<RodId, { body: string; wrap: string; grip: string }> = {
    public: { body: '#3f7f5c', wrap: '#e8e2c8', grip: '#6b4a33' },
    soft: { body: '#c23b2e', wrap: '#ffd23f', grip: '#caa074' },
    hard: { body: '#1f4fa8', wrap: '#dfe9ff', grip: '#22242b' },
    carbon: { body: '#1c1d22', wrap: '#ff7a1a', grip: '#ddb27f' },
};

export const FLOAT_TOP = 0.2;
/** `sink` 1 個單位，浮標下去多少公尺 */
const SINK_M = 0.088;

/** 中心線會變形的管子：每一格重算頂點 */
class BentTube {
    readonly mesh: THREE.Mesh;
    private readonly pos: THREE.BufferAttribute;
    private readonly normal: THREE.BufferAttribute;
    private readonly radii: number[];
    private readonly sides: number;
    private readonly t = new THREE.Vector3();
    private readonly u = new THREE.Vector3();
    private readonly v = new THREE.Vector3();

    constructor(radii: number[], sides: number, mat: THREE.Material, colorAt?: (i: number) => THREE.Color) {
        this.radii = radii;
        this.sides = sides;
        const n = radii.length;
        const geo = new THREE.BufferGeometry();
        this.pos = new THREE.BufferAttribute(new Float32Array(n * sides * 3), 3).setUsage(THREE.DynamicDrawUsage);
        this.normal = new THREE.BufferAttribute(new Float32Array(n * sides * 3), 3).setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('position', this.pos);
        geo.setAttribute('normal', this.normal);
        if (colorAt) {
            const colors = new Float32Array(n * sides * 3);
            for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) colorAt(i).toArray(colors, (i * sides + k) * 3);
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        }
        const index: number[] = [];
        for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) {
            const a = i * sides + k;
            const b = i * sides + ((k + 1) % sides);
            index.push(a, b, a + sides, b, b + sides, a + sides);
        }
        geo.setIndex(index);
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.frustumCulled = false;
    }

    set(points: readonly THREE.Vector3[]): void {
        const { t, u, v, sides } = this;
        for (let i = 0; i < points.length; i++) {
            const p = points[i]!;
            t.subVectors(points[Math.min(i + 1, points.length - 1)]!, points[Math.max(i - 1, 0)]!).normalize();
            u.set(0, 1, 0);
            if (Math.abs(t.y) > 0.95) u.set(1, 0, 0);
            v.crossVectors(t, u).normalize();
            u.crossVectors(v, t).normalize();
            const r = this.radii[i]!;
            for (let k = 0; k < sides; k++) {
                const a = (k / sides) * Math.PI * 2;
                const c = Math.cos(a);
                const s = Math.sin(a);
                const j = i * sides + k;
                const nx = u.x * c + v.x * s;
                const ny = u.y * c + v.y * s;
                const nz = u.z * c + v.z * s;
                this.normal.setXYZ(j, nx, ny, nz);
                this.pos.setXYZ(j, p.x + nx * r, p.y + ny * r, p.z + nz * r);
            }
        }
        this.pos.needsUpdate = true;
        this.normal.needsUpdate = true;
    }
}

function floatModel(): THREE.Group {
    const b = new Batch();
    // 由上到下一格一格的顏色：沉了幾格一眼看得出來
    const bands: [string, number][] = [['#ff3b1f', 0.044], ['#fff6a8', 0.034], ['#ff7a1a', 0.034], ['#fff6a8', 0.034], ['#33c26b', 0.034]];
    let y = FLOAT_TOP;
    for (const [i, [color, h]] of bands.entries()) {
        b.add(cyl(0.0092 + i * 0.0006, 0.0098 + i * 0.0006, h, 14), color, { y: y - h / 2 }, i < 2 ? 'glow' : 'plastic');
        b.add(cyl(0.0099 + i * 0.0006, 0.0099 + i * 0.0006, 0.0042, 14), '#1b1b1f', { y: y - h }, 'plastic');
        y -= h;
    }
    b.add(ball(0.0145, 16), '#ff3b1f', { y: FLOAT_TOP + 0.004 }, 'glow');
    b.add(lathe([[0, -0.1], [0.006, -0.095], [0.017, -0.05], [0.0205, -0.012], [0.0165, 0.012], [0.0098, 0.024], [0, 0.026]], 18), '#22392f', {}, 'plastic');
    b.add(cyl(0.0208, 0.0208, 0.006, 18), '#ffd23f', { y: -0.012 }, 'plastic');
    b.add(cyl(0.0022, 0.0022, 0.09, 6), '#c8d2d2', { y: -0.14 }, 'metal');
    return b.build(false);
}

function hookModel(rig: RigId): THREE.Group {
    const b = new Batch();
    const hook = (x: number, y: number) => {
        b.add(tube([[x, y, 0], [x, y - 0.03, 0], [x + 0.004, y - 0.044, 0], [x + 0.016, y - 0.046, 0], [x + 0.021, y - 0.032, 0]], 0.0022, 16, 6), '#d9e2e4', {}, 'metal');
        b.add(ball(0.011, 10), '#e7a07a', { x: x + 0.01, y: y - 0.042, s: [1.3, 0.9, 0.9] });
    };
    const arm = { pair: 0, balance15: 0.075, balance22: 0.11, balance30: 0.15 }[rig];
    if (arm) {
        b.add(tube([[-arm, -0.035, 0], [-arm * 0.6, 0.008, 0], [0, 0.02, 0], [arm * 0.6, 0.008, 0], [arm, -0.035, 0]], 0.0026, 28, 6), '#e4eaec', {}, 'metal');
        b.add(ball(0.013, 12), '#ff7a1a', { y: 0.018 }, 'plastic');
        for (const s of [-1, 1]) {
            b.add(cyl(0.0012, 0.0012, 0.05, 4), '#dfeef0', { x: s * arm, y: -0.06 }, 'plastic');
            hook(s * arm, -0.085);
        }
    } else {
        b.add(pill(0.006, 0.014, 8), '#8f989a', { y: 0.01 }, 'metal');
        b.add(cyl(0.0012, 0.0012, 0.08, 4), '#dfeef0', { x: -0.008, y: -0.03, rz: 0.15 }, 'plastic');
        b.add(cyl(0.0012, 0.0012, 0.05, 4), '#dfeef0', { x: 0.008, y: -0.02, rz: -0.2 }, 'plastic');
        hook(-0.014, -0.07);
        hook(0.013, -0.045);
    }
    return b.build(false);
}

/** 第一人稱看得到的那隻手 */
function handModel(): THREE.Group {
    const skin = '#eab58c';
    const b = new Batch();
    // 竿子沿 -z 穿過手心
    b.add(ball(0.05, 18), skin, { x: 0.012, y: -0.03, z: 0.004, s: [0.92, 0.72, 1.12] }, 'skin');
    for (let i = 0; i < 4; i++) {
        const z = -0.034 + i * 0.0235;
        b.add(tube([[0.044, -0.03, z], [0.034, 0.012, z - 0.003], [0.0, 0.0245, z - 0.005], [-0.026, 0.006, z - 0.004]], 0.0128 - i * 0.0005, 14, 9), skin, {}, 'skin', () => 0.97 + (i % 2) * 0.03);
        b.add(ball(0.0125, 10), skin, { x: -0.0265, y: 0.004, z: z - 0.004 }, 'skin');
    }
    // 拇指壓在竿子上
    b.add(tube([[-0.02, -0.03, 0.03], [-0.03, 0.0, 0.0], [-0.012, 0.024, -0.036], [-0.003, 0.027, -0.058]], 0.0142, 16, 9), skin, {}, 'skin');
    b.add(ball(0.0142, 10), skin, { x: -0.003, y: 0.027, z: -0.058 }, 'skin');
    b.add(ball(0.0095, 10), '#f7d3b8', { x: -0.003, y: 0.0365, z: -0.061, s: [0.85, 0.42, 1.05] }, 'skin');
    b.add(tube([[0.012, -0.032, 0.03], [0.022, -0.05, 0.1], [0.045, -0.095, 0.22], [0.07, -0.15, 0.36]], 0.037, 16, 12), skin, {}, 'skin');
    b.add(tube([[0.05, -0.105, 0.25], [0.072, -0.155, 0.36], [0.1, -0.21, 0.5]], 0.06, 10, 14), '#2f7fd0', {}, 'matte');
    b.add(ring(0.059, 0.007, 20), '#ffffff', { x: 0.05, y: -0.105, z: 0.25, rx: 0.42, ry: -0.2 });
    // 紅繩手鍊
    b.add(ring(0.0385, 0.0048, 20), '#d6231c', { x: 0.0225, y: -0.052, z: 0.108, rx: 0.4, ry: -0.2 }, 'plastic');
    b.add(ball(0.0085, 8), '#7fd6b0', { x: 0.013, y: -0.017, z: 0.119 }, 'plastic');
    return b.build(false);
}

export class Tackle {
    readonly root = new THREE.Group();
    readonly float = floatModel();
    readonly hand = handModel();
    /** 竿尾，蝦子與線從這裡掛下去 */
    readonly tip = new THREE.Vector3();
    private mirror: THREE.Group;
    private rod: BentTube;
    private hook: THREE.Group;
    private readonly line: BentTube;
    private readonly lower: BentTube;
    private readonly points = Array.from({ length: ROD_SEGMENTS }, () => new THREE.Vector3());
    private readonly linePts = Array.from({ length: 16 }, () => new THREE.Vector3());
    private readonly lowPts = Array.from({ length: 6 }, () => new THREE.Vector3());
    private readonly bulb: THREE.Sprite;
    private rodId: RodId = 'public';
    private rigId: RigId = 'pair';

    constructor() {
        this.rod = this.makeRod('public');
        this.hook = hookModel('pair');
        const lineMat = new THREE.MeshBasicMaterial({ color: '#e9f6f2', transparent: true, opacity: 0.78 });
        this.line = new BentTube(Array.from({ length: 16 }, () => 0.0011), 4, lineMat);
        this.lower = new BentTube(Array.from({ length: 6 }, () => 0.001), 4, lineMat);
        for (const m of [this.line.mesh, this.lower.mesh]) m.renderOrder = 4;
        // 水面上的倒影：同一支浮標上下顛倒、淡淡的
        this.mirror = this.float.clone(true);
        this.mirror.scale.y = -1;
        this.mirror.traverse((o) => {
            if (!(o instanceof THREE.Mesh)) return;
            const mat = (o.material as THREE.MeshStandardMaterial).clone();
            mat.transparent = true;
            mat.opacity = 0.3;
            mat.depthWrite = false;
            mat.side = THREE.BackSide;
            mat.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)];
            o.material = mat;
            o.renderOrder = 3;
        });
        this.bulb = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: '#ffe95a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        this.bulb.position.y = FLOAT_TOP;
        this.bulb.renderOrder = 6;
        this.float.add(this.bulb);
        this.root.add(this.rod.mesh, this.line.mesh, this.lower.mesh, this.float, this.mirror, this.hook, this.hand);
    }

    private makeRod(id: RodId): BentTube {
        const c = ROD_COLORS[id];
        const body = new THREE.Color(c.body);
        const wrap = new THREE.Color(c.wrap);
        const grip = new THREE.Color(c.grip);
        const red = new THREE.Color('#ff3b1f');
        const radii = this.points.map((_, i) => {
            const s = i / (ROD_SEGMENTS - 1);
            return i < 4 ? 0.0135 : 0.0092 * (1 - s) + 0.0018;
        });
        return new BentTube(radii, ROD_SIDES, finish('plastic'), (i) => (i < 4 ? grip : i === ROD_SEGMENTS - 1 || i === ROD_SEGMENTS - 2 ? red : i % 5 === 4 ? wrap : body));
    }

    equip(rod: RodId, rig: RigId): void {
        if (rod !== this.rodId) {
            this.rodId = rod;
            this.root.remove(this.rod.mesh);
            this.rod.mesh.geometry.dispose();
            this.rod = this.makeRod(rod);
            this.root.add(this.rod.mesh);
        }
        if (rig !== this.rigId) {
            this.rigId = rig;
            this.root.remove(this.hook);
            this.hook = hookModel(rig);
            this.root.add(this.hook);
        }
    }

    /**
     * `grip` 握把在哪、`out` 竿子往哪個方向伸、`tip` 竿尾想在哪；`load` 0 直的 … 1 彎到底。
     * 竿尾被往下拉時，中段保持原本的方向，彎的是前半截
     */
    bend(grip: THREE.Vector3, out: THREE.Vector3, tip: THREE.Vector3, load: number): void {
        const len = grip.distanceTo(tip) * (1 + load * 0.1);
        for (let i = 0; i < ROD_SEGMENTS; i++) {
            const s = i / (ROD_SEGMENTS - 1);
            const p = this.points[i]!;
            // 最後一節握把露在手的後面
            const straight = p.copy(grip).addScaledVector(out, i === 0 ? -0.1 : s * len);
            if (i === 0) continue;
            // 越靠近竿尾，越往實際的竿尾靠過去
            const k = Math.pow(s, 2.1 - Math.min(0.5, load * 0.35));
            straight.lerp(tip, k);
            straight.y += Math.sin(s * Math.PI) * load * 0.07 * len;
        }
        this.rod.set(this.points);
        this.tip.copy(this.points[ROD_SEGMENTS - 1]!);
        // 手照著握把的方向擺
        this.hand.position.copy(grip).addScaledVector(out, len * 0.05);
        const back = out.clone().negate();
        const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
        this.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, back.clone().cross(right), back));
    }

    /** 竿尾到浮標那段線；`slack` 垂多少 */
    string(to: THREE.Vector3, slack: number): void {
        const n = this.linePts.length;
        for (let i = 0; i < n; i++) {
            const s = i / (n - 1);
            this.linePts[i]!.lerpVectors(this.tip, to, s).y -= Math.sin(s * Math.PI) * slack;
        }
        this.line.set(this.linePts);
    }

    /** 浮標站在水上：`sink` 沉多少、`slide` 左右滑多少由外面算進 x z */
    standFloat(x: number, z: number, sink: number, tiltX: number, tiltZ: number): void {
        const y = -sink * SINK_M;
        this.float.visible = true;
        this.float.position.set(x, y, z);
        this.float.rotation.set(tiltX, 0, tiltZ);
        this.mirror.visible = true;
        this.mirror.position.set(x, -y, z);
        this.mirror.rotation.set(-tiltX, 0, tiltZ);
        this.hook.visible = false;
        this.lower.mesh.visible = false;
    }

    /** 掛在半空中（還沒下竿、飛出去、拉起來） */
    hangFloat(at: THREE.Vector3, swingX: number, swingZ: number, hookAt: THREE.Vector3 | null): void {
        this.float.visible = true;
        this.float.position.copy(at);
        this.float.rotation.set(swingX, 0, swingZ);
        this.mirror.visible = at.y < 0.06;
        this.mirror.position.set(at.x, -at.y, at.z);
        this.mirror.rotation.set(-swingX, 0, swingZ);
        const low = hookAt ?? at.clone().add(new THREE.Vector3(Math.sin(swingZ) * 0.3, -0.3, -Math.sin(swingX) * 0.3));
        this.hook.visible = hookAt === null;
        this.hook.position.copy(low);
        this.hook.rotation.set(swingX * 1.4, 0, swingZ * 1.4);
        this.lower.mesh.visible = true;
        for (let i = 0; i < this.lowPts.length; i++) this.lowPts[i]!.lerpVectors(at, low, i / (this.lowPts.length - 1)).y -= i === 0 ? 0.1 : 0;
        this.lower.set(this.lowPts);
    }

    set glow(v: number) {
        this.bulb.material.opacity = Math.min(1, v * 1.3);
        this.bulb.scale.setScalar(0.12 + v * 0.16);
    }
}
