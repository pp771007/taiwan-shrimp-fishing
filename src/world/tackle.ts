/** 手上的傢伙：竿子（會彎）、釣線、浮標、鉤子或天秤 */
import * as THREE from 'three';
import type { RigId, RodId } from '../engine/balance.ts';
import { GRIP_R, Hand } from './hand.ts';
import { Batch, ball, chase, cyl, finish, haloTexture, lathe, pill, tube } from './kit.ts';

const ROD_SEGMENTS = 22;
const ROD_SIDES = 8;
/** 握把要跟膚色分得開，手和竿子才不會糊成一團 */
const ROD_COLORS: Record<RodId, { body: string; wrap: string; grip: string }> = {
    public: { body: '#3f7f5c', wrap: '#e8e2c8', grip: '#6b4a33' },
    soft: { body: '#c23b2e', wrap: '#ffd23f', grip: '#5c2a22' },
    hard: { body: '#1f4fa8', wrap: '#dfe9ff', grip: '#22242b' },
    carbon: { body: '#1c1d22', wrap: '#ff7a1a', grip: '#3b3e48' },
};

export const FLOAT_TOP = 0.2;
/** `sink` 1 個單位，浮標下去多少公尺 */
const SINK_M = 0.088;

/** 線多緊直接看線：平常幾乎透明，拉的時候變白、變黃，快斷了是紅的 */
const LINE = { idle: new THREE.Color('#e9f6f2'), easy: new THREE.Color('#ffffff'), tight: new THREE.Color('#ffd24a'), red: new THREE.Color('#ff2414') };
const LINE_SWELL = { idle: 1, pull: 2.6, red: 4.8 } as const;
/** 畫面比這個矮，線就要畫粗一點，不然看不出顏色 */
const LINE_FULL_PX = 700;

/** 竿子吃力時彎在哪：越大越只彎尾巴尖，越小越從中間就開始彎 */
const ROD_CURL: Record<RodId, number> = { public: 2.3, soft: 1.5, hard: 3.8, carbon: 2.8 };
/** 彎到底的時候，竿尾比握把多轉多少 */
const CURL_MAX = 1.35;
/** 竿子擋到線或浮標的時候淡到剩這樣：還看得出彎多少，後面的紅線也清楚 */
const ROD_GHOST = 0.28;
/** 線被擋住這麼多，竿子就淡到底 */
const HIDDEN_MUCH = 0.12;
/** 線從哪裡穿過浮標：鉤子往上這麼遠是浮標的肚子 */
export const FLOAT_ABOVE_HOOK = 0.36;
/** 線進到水裡這麼深就看不到了 */
const LINE_SUNK_M = 0.05;
/** 線的前幾格是竿尾到浮標，剩下的是浮標到蝦 */
const UPPER = 10;

const ALONG = new THREE.Vector3(0, 0, -1);
const UP = new THREE.Vector3(0, 1, 0);

/** 中心線會變形的管子：每一格重算頂點 */
class BentTube {
    readonly mesh: THREE.Mesh;
    /** 整根變粗幾倍 */
    swell = 1;
    private readonly pos: THREE.BufferAttribute;
    private readonly normal: THREE.BufferAttribute;
    readonly radii: readonly number[];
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
            const r = this.radii[i]! * this.swell;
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
    // 比繃緊的線細，線穿過去才不會跟它搶著畫
    b.add(cyl(0.0014, 0.0014, 0.09, 6), '#c8d2d2', { y: -0.14 }, 'metal');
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


export class Tackle {
    readonly root = new THREE.Group();
    readonly float = floatModel();
    readonly hand = new Hand();
    /** 竿子尾巴的橡皮塞 */
    private readonly plug = new Batch().add(ball(GRIP_R * 1.08, 20), '#1d1e22', { s: [1, 1, 0.42] }).build(false);
    /** 竿尾，蝦子與線從這裡掛下去 */
    readonly tip = new THREE.Vector3();
    private mirror: THREE.Group;
    private rod: BentTube;
    private hook: THREE.Group;
    private readonly lineMat = new THREE.MeshBasicMaterial({ color: LINE.idle.clone(), transparent: true, opacity: 0.78, toneMapped: false });
    private readonly line: BentTube;
    private readonly lower: BentTube;
    private readonly points = Array.from({ length: ROD_SEGMENTS }, () => new THREE.Vector3());
    /** 竿子自己彎的樣子，還沒轉到手上的方向 */
    private readonly bent = Array.from({ length: ROD_SEGMENTS }, () => new THREE.Vector2());
    /** 從一開始就是可以透明的材質：半路才改要重編，會頓一下 */
    private readonly rodMat = Object.assign(finish('plastic').clone(), { transparent: true });
    /** 竿子每一節在鏡頭裡的位置 */
    private readonly seen = Array.from({ length: ROD_SEGMENTS }, () => new THREE.Vector3());
    private readonly linePts = Array.from({ length: 16 }, () => new THREE.Vector3());
    private readonly lowPts = Array.from({ length: 6 }, () => new THREE.Vector3());
    private readonly bulb: THREE.Sprite;
    private rodId: RodId = 'public';
    private rigId: RigId = 'pair';

    constructor() {
        this.rod = this.makeRod('public');
        this.hook = hookModel('pair');
        this.line = new BentTube(Array.from({ length: 16 }, () => 0.0011), 4, this.lineMat);
        this.lower = new BentTube(Array.from({ length: 6 }, () => 0.001), 4, this.lineMat);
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
        this.root.add(this.rod.mesh, this.line.mesh, this.lower.mesh, this.float, this.mirror, this.hook, this.hand.root, this.plug);
    }

    private makeRod(id: RodId): BentTube {
        const c = ROD_COLORS[id];
        const body = new THREE.Color(c.body);
        const wrap = new THREE.Color(c.wrap);
        const grip = new THREE.Color(c.grip);
        const red = new THREE.Color('#ff3b1f');
        const radii = this.points.map((_, i) => {
            const s = i / (ROD_SEGMENTS - 1);
            return i < 4 ? GRIP_R : 0.0092 * (1 - s) + 0.0018;
        });
        const rod = new BentTube(radii, ROD_SIDES, this.rodMat, (i) => (i < 4 ? grip : i === ROD_SEGMENTS - 1 || i === ROD_SEGMENTS - 2 ? red : i % 5 === 4 ? wrap : body));
        // 水面之後、釣線之前：變淡的時候透出來的是水，線蓋在竿子上面
        rod.mesh.renderOrder = 3.5;
        return rod;
    }

    /** 顏色只畫在線上、咬餌只看浮標，被竿子擋住就等於沒有提示：擋到多少，竿子就淡多少。`on` 現在要不要看 */
    uncover(camera: THREE.Camera, on: 'line' | 'float' | null, dt: number): void {
        const goal = on ? 1 - (1 - ROD_GHOST) * Math.min(1, this.hidden(camera, on) / HIDDEN_MUCH) : 1;
        const { rodMat } = this;
        rodMat.opacity = chase(rodMat.opacity, goal, 14, dt);
        // 淡的時候不擋後面畫的東西
        rodMat.depthWrite = rodMat.opacity > 0.98;
    }

    /** 線（或浮標）有幾成躲在竿子後面 */
    private hidden(camera: THREE.Camera, what: 'line' | 'float'): number {
        const { seen, rod } = this;
        const flat = (p: THREE.Vector3) => {
            p.applyMatrix4(camera.matrixWorldInverse);
            p.set(p.x / -p.z, p.y / -p.z, -p.z);
        };
        for (const [i, p] of this.points.entries()) flat(seen[i]!.copy(p));
        const at = new THREE.Vector3();
        // 線的頭本來就綁在竿尾上，不算
        const count = what === 'line' ? this.linePts.length - 1 : 5;
        const thick = what === 'line' ? this.line.radii[0]! * this.line.swell : 0.01;
        let sum = 0;
        for (let i = 0; i < count; i++) {
            if (what === 'line') at.copy(this.linePts[i + 1]!);
            else this.float.localToWorld(at.set(0, (FLOAT_TOP * i) / (count - 1), 0));
            flat(at);
            let most = 0;
            for (let k = 1; k < seen.length; k++) {
                const a = seen[k - 1]!;
                const b = seen[k]!;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const s = THREE.MathUtils.clamp(((at.x - a.x) * dx + (at.y - a.y) * dy) / Math.max(1e-9, dx * dx + dy * dy), 0, 1);
                const deep = a.z + (b.z - a.z) * s;
                // 竿子在線的後面就沒擋到
                if (deep > at.z) continue;
                const reach = rod.radii[k]! / deep + thick / at.z;
                most = Math.max(most, 1.5 - Math.hypot(at.x - a.x - dx * s, at.y - a.y - dy * s) / reach);
            }
            sum += Math.min(1, most);
        }
        return sum / count;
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
     * `grip` 握把在哪、`tip` 竿尾在哪、`pull` 線把竿尾往哪個方向拉、`elbow` 手肘在哪；`load` 0 直的 … 1 彎到底。
     * 手抬多高是算出來的：竿子照自己的硬度彎，彎完竿尾要剛好落在 `tip`
     */
    bend(grip: THREE.Vector3, tip: THREE.Vector3, pull: THREE.Vector3, load: number, elbow: THREE.Vector3): void {
        const chord = tip.clone().sub(grip);
        const reach = chord.length();
        chord.divideScalar(reach);
        // 只在竿子跟線的那個平面上彎，往線的反方向拱
        const back = pull.clone().addScaledVector(chord, -pull.dot(chord)).negate();
        if (back.lengthSq() < 1e-6) back.copy(UP);
        back.normalize();
        const turn = Math.min(load * CURL_MAX, chord.angleTo(pull));
        const { bent } = this;
        let x = 0;
        let y = 0;
        for (let i = 1; i < ROD_SEGMENTS; i++) {
            const a = turn * Math.pow((i - 0.5) / (ROD_SEGMENTS - 1), ROD_CURL[this.rodId]);
            x += Math.cos(a);
            y -= Math.sin(a);
            bent[i]!.set(x, y);
        }
        const len = reach / Math.hypot(x, y);
        const rise = Math.atan2(-y, x);
        const cos = Math.cos(rise);
        const sin = Math.sin(rise);
        for (let i = 1; i < ROD_SEGMENTS; i++) {
            const b = bent[i]!;
            this.points[i]!.copy(grip).addScaledVector(chord, (b.x * cos - b.y * sin) * len).addScaledVector(back, (b.x * sin + b.y * cos) * len);
        }
        const out = chord.multiplyScalar(cos).addScaledVector(back, sin);
        const whole = len * (ROD_SEGMENTS - 1);
        // 握把的尾巴穿過手掌，從手腕底下露出一小截
        this.points[0]!.copy(grip).addScaledVector(out, whole * 0.05 - 0.098);
        this.rod.set(this.points);
        this.tip.copy(this.points[ROD_SEGMENTS - 1]!);
        this.plug.position.copy(this.points[0]!);
        this.plug.quaternion.setFromUnitVectors(ALONG, out);
        this.hand.hold(grip.clone().addScaledVector(out, whole * 0.05), out, elbow);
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

    /**
     * 鉤著蝦：從 `top` 穿過浮標到 `hook` 一條直線，蝦的重量把它拉直。
     * `drift` 竿尾放太低，多出來的線往哪邊飄；`mouths` 一次兩隻的時候，各自的嘴在哪
     */
    haul(top: THREE.Vector3, hook: THREE.Vector3, drift: THREE.Vector3, mouths: readonly THREE.Vector3[]): void {
        const up = top.clone().sub(hook).normalize();
        const { float, mirror } = this;
        float.visible = true;
        float.position.copy(hook).addScaledVector(up, FLOAT_ABOVE_HOOK);
        float.quaternion.setFromUnitVectors(UP, up);
        mirror.visible = float.position.y < 0.06;
        mirror.position.set(float.position.x, -float.position.y, float.position.z);
        mirror.quaternion.setFromUnitVectors(UP, new THREE.Vector3(-up.x, up.y, -up.z));
        this.hook.visible = false;
        const eye = float.position.clone().addScaledVector(up, FLOAT_TOP);
        const end = hook.clone();
        if (hook.y < -LINE_SUNK_M && eye.y > 0) end.lerpVectors(eye, hook, (eye.y + LINE_SUNK_M) / (eye.y - hook.y));
        const last = this.linePts.length - 1;
        for (let i = 0; i <= last; i++) {
            const p = this.linePts[i]!;
            if (i <= UPPER) p.lerpVectors(top, eye, i / UPPER).addScaledVector(drift, Math.sin((i / UPPER) * Math.PI));
            else p.lerpVectors(eye, end, (i - UPPER) / (last - UPPER));
        }
        this.line.set(this.linePts);
        // 兩隻：從鉤子的位置往兩張嘴分開
        const two = mouths.length > 1;
        this.lower.mesh.visible = two;
        if (!two) return;
        for (const [i, p] of this.lowPts.entries()) {
            const s = i / (this.lowPts.length - 1);
            p.lerpVectors(s < 0.5 ? mouths[0]! : mouths[1]!, hook, 1 - Math.abs(s * 2 - 1));
        }
        this.lower.set(this.lowPts);
    }

    /** `strain`：`null` 沒在拉，0 鬆的 … 1 快斷；`red` 該放手了；`tall` 畫面多高 */
    dye(strain: number | null, red: boolean, tall: number): void {
        const { color } = this.lineMat;
        if (strain === null) color.copy(LINE.idle);
        else if (red) color.copy(LINE.red);
        else color.copy(LINE.easy).lerp(LINE.tight, strain);
        this.lineMat.opacity = strain === null ? 0.78 : 1;
        this.line.swell = this.lower.swell = strain === null ? LINE_SWELL.idle : (red ? LINE_SWELL.red : LINE_SWELL.pull) * Math.max(1, LINE_FULL_PX / tall);
    }

    /** 浮標站在水上：`sink` 沉多少、`slide` 左右滑多少由外面算進 x z */
    standFloat(x: number, z: number, sink: number, tiltX: number, tiltZ: number): void {
        const y = -sink * SINK_M;
        this.float.visible = true;
        this.float.position.set(x, y, z);
        this.float.rotation.set(tiltX, 0, tiltZ);
        this.mirror.visible = true;
        this.mirror.position.set(x, -y, z);
        this.mirror.rotation.set(-tiltX, 0, -tiltZ);
        this.hook.visible = false;
        this.lower.mesh.visible = false;
    }

    /** 空鉤掛在半空中（還沒下竿、飛出去、收回來） */
    hangFloat(at: THREE.Vector3, swingX: number, swingZ: number): void {
        this.float.visible = true;
        this.float.position.copy(at);
        this.float.rotation.set(swingX, 0, swingZ);
        this.mirror.visible = at.y < 0.06;
        this.mirror.position.set(at.x, -at.y, at.z);
        this.mirror.rotation.set(-swingX, 0, -swingZ);
        const low = at.clone().add(new THREE.Vector3(Math.sin(swingZ) * 0.3, -0.3, -Math.sin(swingX) * 0.3));
        this.hook.visible = true;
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
