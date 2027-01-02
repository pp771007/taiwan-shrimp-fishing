/** 手上的傢伙：竿子（會彎）、釣線、浮標、鉤子或天秤 */
import * as THREE from 'three';
import type { RigId, RodId } from '../engine/balance.ts';
import type { Flair, FlairId } from '../engine/deeds.ts';
import { charmModel } from './charms.ts';
import { FLOAT_TOP, floatModel } from './floats.ts';
import { GRIP_R, Hand } from './hand.ts';
import { ARTWORK, artOf } from './rod-art.ts';
import { Batch, ball, chase, cyl, finish, haloTexture, lerp, pill, tube } from './kit.ts';

const ROD_SEGMENTS = 22;
const ROD_SIDES = 8;
/** 握把要跟膚色分得開，手和竿子才不會糊成一團 */
const ROD_COLORS: Record<RodId, { body: string; wrap: string; grip: string }> = {
    public: { body: '#3f7f5c', wrap: '#e8e2c8', grip: '#6b4a33' },
    soft: { body: '#c23b2e', wrap: '#ffd23f', grip: '#5c2a22' },
    hard: { body: '#1f4fa8', wrap: '#dfe9ff', grip: '#22242b' },
    carbon: { body: '#1c1d22', wrap: '#ff7a1a', grip: '#3b3e48' },
};
/** 握把占前面幾節 */
const GRIP_PARTS = 4;
/** 竿尾這幾節哪一支都是紅的：要看它彎到哪 */
const TIP_PARTS = 2;
type Paint = FlairId<'paint'>;
/** 竿子的花色，握把跟竿尾不動。`i` 第幾節、`k` 繞著竿子的哪一面、`along` 從握把到竿尾 0 … 1 */
const PAINTS: Record<Paint, (i: number, k: number, along: number, rod: { body: string; wrap: string }) => string> = {
    plain: (i, _k, _along, { body, wrap }) => (i % 5 === 4 ? wrap : body),
    candy: (i, k) => ((i * 2 + k) % ROD_SIDES < ROD_SIDES / 2 ? '#ff4f7d' : '#fff6ef'),
    four: (_i, _k, along) => ['#f6f3ea', '#ff93b4', '#24252c', '#f0b429'][Math.min(3, Math.floor(along * 4))]!,
    bamboo: () => '#ffffff',
    weave: () => '#ffffff',
    marble: () => '#ffffff',
    gold: (i) => (i % 5 === 4 ? '#fff2bd' : '#f2ae1c'),
};
/** 黃金竿要會反光 */
const polish = (mat: THREE.MeshStandardMaterial, paint: Paint) => Object.assign(mat, paint === 'gold' ? { metalness: 0.55, roughness: 0.24 } : { metalness: 0, roughness: paint in ARTWORK ? 0.2 : 0.34 }, { map: artOf(paint) });
function rodColor(id: RodId, paint: Paint): (i: number, k: number) => THREE.Color {
    const rod = ROD_COLORS[id];
    const last = ROD_SEGMENTS - TIP_PARTS;
    // 整支都是畫的，連握把一起
    if (paint in ARTWORK) return () => new THREE.Color('#ffffff');
    return (i, k) => new THREE.Color(i < GRIP_PARTS ? rod.grip : i >= last ? '#ff3b1f' : PAINTS[paint](i, k, (i - GRIP_PARTS) / (last - GRIP_PARTS), rod));
}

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
/** 雙弓的蝦身體多粗、從嘴巴往下看哪幾個地方有沒有被竿子擋住 */
const PAIR_R = 0.02;
const PAIR_DOWN = [0, 0.05, 0.1];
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

    constructor(radii: number[], sides: number, mat: THREE.Material, colorAt?: (i: number, k: number) => THREE.Color) {
        this.radii = radii;
        this.sides = sides;
        const n = radii.length;
        const geo = new THREE.BufferGeometry();
        this.pos = new THREE.BufferAttribute(new Float32Array(n * (sides + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage);
        this.normal = new THREE.BufferAttribute(new Float32Array(n * (sides + 1) * 3), 3).setUsage(THREE.DynamicDrawUsage);
        geo.setAttribute('position', this.pos);
        geo.setAttribute('normal', this.normal);
        if (colorAt) {
            const colors = new Float32Array(n * (sides + 1) * 3);
            for (let i = 0; i < n; i++) for (let k = 0; k <= sides; k++) colorAt(i, k % sides).toArray(colors, (i * (sides + 1) + k) * 3);
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        }
        // 接縫的點兩份：畫在上面的圖才接得起來
        const uv = new Float32Array(n * (sides + 1) * 2);
        for (let i = 0; i < n; i++) for (let k = 0; k <= sides; k++) uv.set([i / (n - 1), k / sides], (i * (sides + 1) + k) * 2);
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        const index: number[] = [];
        for (let i = 0; i < n - 1; i++) for (let k = 0; k < sides; k++) {
            const a = i * (sides + 1) + k;
            index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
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
            for (let k = 0; k <= sides; k++) {
                const a = (k / sides) * Math.PI * 2;
                const c = Math.cos(a);
                const s = Math.sin(a);
                const j = i * (sides + 1) + k;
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

/** 拍照用的一小支：真的竿子又細又長，縮進一張小圖就只剩一條線 */
export function rodSample(id: RodId, paint: Paint): THREE.Mesh {
    const at = Array.from({ length: ROD_SEGMENTS }, (_, i) => i / (ROD_SEGMENTS - 1));
    const rod = new BentTube(at.map((s, i) => (i < GRIP_PARTS ? 0.05 : lerp(0.04, 0.02, s))), ROD_SIDES, polish(finish('plastic').clone() as THREE.MeshStandardMaterial, paint), rodColor(id, paint));
    rod.set(at.map((s) => new THREE.Vector3(s - 0.5, s - 0.5, 0)));
    return rod.mesh;
}

/** 水面上的倒影：同一支浮標上下顛倒、淡淡的 */
function reflection(float: THREE.Group): THREE.Group {
    const mirror = float.clone(true);
    mirror.traverse((o) => {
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
    return mirror;
}

/** `arm`：鉤子離中間多遠；`lines`：兩條子線多長 */
const RIG_SHAPE: Record<RigId, { arm: number; lines: readonly [number, number] }> = {
    pair: { arm: 0, lines: [0.075, 0.045] },
    balance15: { arm: 0.075, lines: [0.09, 0.09] },
    balance22: { arm: 0.11, lines: [0.09, 0.09] },
    balance30: { arm: 0.15, lines: [0.09, 0.09] },
};
/** 先中的那一隻在右邊 */
const SIDES = [1, -1] as const;
/** 橫桿是弓形的，兩頭比中間低多少 */
export const DROOP_M = 0.045;
/** 長短鉤沒有橫桿，兩條子線自己張開一點 */
const SPREAD = 0.16;
const ACROSS = new THREE.Vector3(0, 0, 1);

/** 線尾的釣組。長短鉤：兩條子線從同一點掛下去；天秤：兩支鉤子各在橫桿一頭，哪邊重就往哪邊斜 */
class RigModel {
    readonly root = new THREE.Group();
    readonly arm: number;
    readonly lines: readonly [number, number];
    private readonly bar = new THREE.Group();
    private readonly hooks: readonly THREE.Group[];

    constructor(id: RigId) {
        const { arm, lines } = RIG_SHAPE[id];
        this.arm = arm;
        this.lines = lines;
        const b = new Batch();
        if (arm) {
            b.add(tube([[-arm, -DROOP_M, 0], [-arm * 0.6, -0.01, 0], [0, 0, 0], [arm * 0.6, -0.01, 0], [arm, -DROOP_M, 0]], 0.0028, 28, 6), '#e4eaec', {}, 'metal');
            b.add(ball(0.013, 12), '#ff7a1a', {}, 'plastic');
        } else b.add(pill(0.006, 0.014, 8), '#8f989a', { y: 0.01 }, 'metal');
        this.bar.add(b.build(false));
        this.hooks = SIDES.map((_, i) => {
            const len = lines[i]!;
            const h = new Batch();
            h.add(cyl(0.0012, 0.0012, len, 4), '#dfeef0', { y: -len / 2 }, 'plastic');
            h.add(tube([[0, -len, 0], [0, -len - 0.03, 0], [0.004, -len - 0.044, 0], [0.016, -len - 0.046, 0], [0.021, -len - 0.032, 0]], 0.0022, 16, 6), '#d9e2e4', {}, 'metal');
            h.add(ball(0.011, 10), '#e7a07a', { x: 0.01, y: -len - 0.042, s: [1.3, 0.9, 0.9] });
            const hook = h.build(false);
            hook.position.copy(this.tied(i));
            this.bar.add(hook);
            return hook;
        });
        this.root.add(this.bar);
    }

    private tied(i: number): THREE.Vector3 {
        return new THREE.Vector3(SIDES[i]! * this.arm, this.arm ? -DROOP_M : 0, 0);
    }
    /** 第 `i` 條子線綁的地方，從線尾算起 */
    offset(i: number): THREE.Vector3 {
        return this.tied(i).applyAxisAngle(ACROSS, this.bar.rotation.z).applyAxisAngle(UP, this.root.rotation.y);
    }
    end(i: number): THREE.Vector3 {
        return this.offset(i).add(this.root.position);
    }

    /** `yaw` 朝哪邊、`tilt` 橫桿斜多少、`swing` 空鉤子晃到哪；前 `taken` 支鉤子上有蝦 */
    pose(yaw: number, tilt: number, swing: number, taken: number): void {
        this.root.rotation.y = yaw;
        this.bar.rotation.z = tilt;
        this.hooks.forEach((h, i) => {
            h.visible = i >= taken;
            h.rotation.set(swing * 0.5, 0, swing - tilt + (this.arm ? 0 : SIDES[i]! * SPREAD));
        });
    }
}


export class Tackle {
    readonly root = new THREE.Group();
    readonly float = new THREE.Group();
    private floatOn = floatModel('plain');
    private readonly mirror = new THREE.Group();
    readonly hand = new Hand();
    /** 從手腕到握竿那一點，照上一格的手算 */
    private readonly palm = new THREE.Vector3();
    /** 竿子尾巴的橡皮塞 */
    private readonly plug = new Batch().add(ball(GRIP_R * 1.08, 20), '#1d1e22', { s: [1, 1, 0.42] }).build(false);
    /** 竿尾，蝦子與線從這裡掛下去 */
    readonly tip = new THREE.Vector3();
    private rod: BentTube;
    rig: RigModel;
    private readonly lineMat = new THREE.MeshBasicMaterial({ color: LINE.idle.clone(), transparent: true, opacity: 0.78, toneMapped: false });
    private readonly line: BentTube;
    /** 鉤著蝦的子線，一隻一條；沒鉤的時候第一條是浮標到釣組那一段 */
    private readonly lower: readonly BentTube[];
    private readonly points = Array.from({ length: ROD_SEGMENTS }, () => new THREE.Vector3());
    /** 竿子自己彎的樣子，還沒轉到手上的方向 */
    private readonly bent = Array.from({ length: ROD_SEGMENTS }, () => new THREE.Vector2());
    /** 從一開始就是可以透明的材質：半路才改要重編，會頓一下 */
    private readonly rodMat = Object.assign(finish('plastic').clone() as THREE.MeshStandardMaterial, { transparent: true });
    /** 竿子每一節在鏡頭裡的位置 */
    private readonly seen = Array.from({ length: ROD_SEGMENTS }, () => new THREE.Vector3());
    private readonly linePts = Array.from({ length: 16 }, () => new THREE.Vector3());
    private readonly lowPts = Array.from({ length: 6 }, () => new THREE.Vector3());
    /** 出水的兩隻在哪，一隻都不能被竿子擋住 */
    private pair: readonly THREE.Vector3[] = [];
    private readonly bulb: THREE.Sprite;
    private rodId: RodId = 'public';
    private rigId: RigId = 'pair';
    private paint: Paint = 'plain';
    private floatId: FlairId<'float'> = 'plain';
    /** 握把前面掛的小東西，跟著竿子晃 */
    private readonly charm = new THREE.Group();
    private charmId: FlairId<'charm'> = 'plain';
    private readonly trail = new THREE.Vector3();

    constructor() {
        this.rod = this.makeRod();
        this.rig = new RigModel('pair');
        this.line = new BentTube(Array.from({ length: 16 }, () => 0.0011), 4, this.lineMat);
        this.lower = SIDES.map(() => new BentTube(Array.from({ length: 6 }, () => 0.001), 4, this.lineMat));
        for (const tube of [this.line, ...this.lower]) tube.mesh.renderOrder = 4;
        this.float.add(this.floatOn);
        this.mirror.add(reflection(this.floatOn));
        this.mirror.scale.y = -1;
        this.bulb = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: '#ffe95a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        this.bulb.position.y = FLOAT_TOP;
        this.bulb.renderOrder = 6;
        this.float.add(this.bulb);
        this.root.add(this.rod.mesh, this.line.mesh, ...this.lower.map((l) => l.mesh), this.float, this.mirror, this.rig.root, this.hand.root, this.plug, this.charm);
    }

    private makeRod(): BentTube {
        const radii = this.points.map((_, i) => {
            const s = i / (ROD_SEGMENTS - 1);
            return i < GRIP_PARTS ? GRIP_R : 0.0092 * (1 - s) + 0.0018;
        });
        const rod = new BentTube(radii, ROD_SIDES, polish(this.rodMat, this.paint), rodColor(this.rodId, this.paint));
        // 水面之後、釣線之前：變淡的時候透出來的是水，線蓋在竿子上面
        rod.mesh.renderOrder = 3.5;
        return rod;
    }

    /** 顏色只畫在線上、咬餌只看浮標，被竿子擋住就等於沒有提示：擋到多少，竿子就淡多少。`on` 現在要不要看 */
    uncover(camera: THREE.Camera, on: 'line' | 'float' | null, dt: number): void {
        const { charm, trail } = this;
        if (this.charmId !== 'plain') {
            charm.position.copy(this.points[GRIP_PARTS]!);
            // 下面那頭慢半拍才跟上，看起來就在晃
            trail.lerp(charm.position, 1 - Math.exp(-9 * dt));
            const lag = trail.clone().sub(charm.position).clampLength(0, 0.05);
            charm.rotation.set(-lag.z * 14, Math.atan2(camera.position.x - charm.position.x, camera.position.z - charm.position.z), lag.x * 14, 'ZXY');
        }
        const goal = on ? 1 - (1 - ROD_GHOST) * Math.min(1, (on === 'line' ? this.lineHidden(camera) : this.floatHidden(camera)) / HIDDEN_MUCH) : 1;
        const { rodMat } = this;
        rodMat.opacity = chase(rodMat.opacity, goal, 14, dt);
        // 淡的時候不擋後面畫的東西
        rodMat.depthWrite = rodMat.opacity > 0.98;
    }

    private lineHidden(camera: THREE.Camera): number {
        // 線的頭本來就綁在竿尾上，不算
        const line = this.hidden(camera, this.linePts.slice(1), this.line.radii[0]! * this.line.swell);
        return this.pair.length ? Math.max(line, this.hidden(camera, this.pair, PAIR_R)) : line;
    }
    private floatHidden(camera: THREE.Camera): number {
        const spots = Array.from({ length: 5 }, (_, i) => this.float.localToWorld(new THREE.Vector3(0, (FLOAT_TOP * i) / 4, 0)));
        return this.hidden(camera, spots, 0.01);
    }

    /** 這幾個點有幾成躲在竿子後面 */
    private hidden(camera: THREE.Camera, spots: readonly THREE.Vector3[], thick: number): number {
        const { seen, rod } = this;
        const flat = (p: THREE.Vector3) => {
            p.applyMatrix4(camera.matrixWorldInverse);
            p.set(p.x / -p.z, p.y / -p.z, -p.z);
        };
        for (const [i, p] of this.points.entries()) flat(seen[i]!.copy(p));
        const at = new THREE.Vector3();
        let sum = 0;
        for (const spot of spots) {
            flat(at.copy(spot));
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
        return sum / spots.length;
    }

    equip(rod: RodId, rig: RigId, { float, paint, watch, charm }: Flair): void {
        this.hand.strap(watch);
        if (charm !== this.charmId) {
            this.charmId = charm;
            this.charm.clear();
            if (charm !== 'plain') this.charm.add(charmModel(charm));
        }
        if (rod !== this.rodId || paint !== this.paint) {
            this.rodId = rod;
            this.paint = paint;
            this.root.remove(this.rod.mesh);
            this.rod.mesh.geometry.dispose();
            this.rod = this.makeRod();
            this.root.add(this.rod.mesh);
        }
        if (float !== this.floatId) {
            this.floatId = float;
            this.float.remove(this.floatOn);
            this.floatOn = floatModel(float);
            this.float.add(this.floatOn);
            this.mirror.clear();
            this.mirror.add(reflection(this.floatOn));
        }
        if (rig !== this.rigId) {
            this.rigId = rig;
            this.root.remove(this.rig.root);
            this.rig = new RigModel(rig);
            this.root.add(this.rig.root);
        }
    }

    /**
     * `wrist` 手腕在哪、`tip` 竿尾在哪、`pull` 線把竿尾往哪個方向拉、`elbow` 手肘在哪；`load` 0 直的 … 1 彎到底，`cock` 手腕往上扳多少（弧度）。
     * 手抬多高是算出來的：竿子照自己的硬度彎，彎完竿尾要剛好落在 `tip`
     */
    bend(wrist: THREE.Vector3, tip: THREE.Vector3, pull: THREE.Vector3, load: number, cock: number, elbow: THREE.Vector3): void {
        // 轉的是手腕：手腕不動，握竿的那一點繞著它走
        const grip = wrist.clone().add(this.palm);
        const chord = tip.clone().sub(grip);
        const reach = chord.length();
        chord.divideScalar(reach);
        // 只在竿子跟線的那個平面上彎，往線的反方向拱
        const back = pull.clone().addScaledVector(chord, -pull.dot(chord)).negate();
        if (back.lengthSq() < 1e-6) back.copy(UP);
        back.normalize();
        const most = chord.angleTo(pull);
        const turn = Math.min(load * CURL_MAX, most);
        // 手腕往上扳，竿尾被蝦子拉著走不了，整支竿子就從握把開始彎
        const even = Math.min(cock * 2, most - turn);
        const { bent } = this;
        let x = 0;
        let y = 0;
        for (let i = 1; i < ROD_SEGMENTS; i++) {
            const s = (i - 0.5) / (ROD_SEGMENTS - 1);
            const a = turn * Math.pow(s, ROD_CURL[this.rodId]) + even * s;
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
        this.palm.copy(grip).sub(this.hand.wrist);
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
     * 鉤著蝦：從 `top` 穿過浮標到釣組（`hook`）一條直線，蝦的重量把它拉直。
     * `drift` 竿尾放太低，多出來的線往哪邊飄；`mouths` 每一隻的嘴在哪，各有一條子線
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
        const { rig } = this;
        rig.root.position.copy(hook);
        // 翹起來的那一頭出水了才看得到
        rig.root.visible = Math.max(hook.y, rig.end(0).y, rig.end(1).y) > 0;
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
        this.pair = mouths.length > 1 ? mouths.filter((m) => m.y > 0).flatMap((m) => PAIR_DOWN.map((d) => new THREE.Vector3(m.x, m.y - d, m.z))) : [];
        this.lower.forEach((tube, i) => {
            const mouth = mouths[i];
            const from = rig.end(i);
            tube.mesh.visible = mouth !== undefined && from.y > -LINE_SUNK_M;
            if (!mouth || !tube.mesh.visible) return;
            const to = mouth.y < -LINE_SUNK_M ? from.clone().lerp(mouth, (from.y + LINE_SUNK_M) / (from.y - mouth.y)) : mouth;
            this.strand(tube, from, to);
        });
    }
    private strand(tube: BentTube, from: THREE.Vector3, to: THREE.Vector3): void {
        const { lowPts } = this;
        lowPts.forEach((p, i) => p.lerpVectors(from, to, i / (lowPts.length - 1)));
        tube.set(lowPts);
    }

    /** `strain`：`null` 沒在拉，0 鬆的 … 1 快斷；`red` 該放手了；`tall` 畫面多高 */
    dye(strain: number | null, red: boolean, tall: number): void {
        const { color } = this.lineMat;
        if (strain === null) color.copy(LINE.idle);
        else if (red) color.copy(LINE.red);
        else color.copy(LINE.easy).lerp(LINE.tight, strain);
        this.lineMat.opacity = strain === null ? 0.78 : 1;
        const swell = strain === null ? LINE_SWELL.idle : (red ? LINE_SWELL.red : LINE_SWELL.pull) * Math.max(1, LINE_FULL_PX / tall);
        for (const tube of [this.line, ...this.lower]) tube.swell = swell;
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
        this.rig.root.visible = false;
        for (const tube of this.lower) tube.mesh.visible = false;
    }

    /** 空鉤掛在半空中（還沒下竿、飛出去、收回來）。`yaw`：天秤橫著對著人 */
    hangFloat(at: THREE.Vector3, swingX: number, swingZ: number, yaw: number): void {
        this.float.visible = true;
        this.float.position.copy(at);
        this.float.rotation.set(swingX, 0, swingZ);
        this.mirror.visible = at.y < 0.06;
        this.mirror.position.set(at.x, -at.y, at.z);
        this.mirror.rotation.set(-swingX, 0, -swingZ);
        const low = at.clone().add(new THREE.Vector3(Math.sin(swingZ) * 0.3, -0.3, -Math.sin(swingX) * 0.3));
        const { rig, lower } = this;
        rig.root.visible = true;
        rig.root.position.copy(low);
        const across = swingZ * Math.cos(yaw) + swingX * Math.sin(yaw);
        rig.pose(yaw, across * 1.8, across * 1.2, 0);
        lower.forEach((tube, i) => (tube.mesh.visible = i === 0));
        this.strand(lower[0]!, new THREE.Vector3(at.x, at.y - 0.1, at.z), low);
    }

    set glow(v: number) {
        this.bulb.material.opacity = Math.min(1, v * 1.3);
        this.bulb.scale.setScalar(0.12 + v * 0.16);
    }
}
