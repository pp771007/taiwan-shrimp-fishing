/** 放蝦：老闆提著兩個大水桶從櫃台走過來，站到玩家看得到的那一岸，往後擺、一桶一桶甩出去。動作照真的釣蝦場（docs/research.md「放蝦」） */
import * as THREE from 'three';
import { BOSS_AT, deck } from './counter.ts';
import type { Drops, Swarm } from './fx.ts';
import { LOADED_M, blocked, route, type PourSpot, type Spot } from './floor.ts';
import { THROW_M, landing } from './glance.ts';
import { Batch, blob, chase, cyl, finish, lathe, lerp, ring, smooth01 } from './kit.ts';
import { COUNTER, FLOOR_Y } from './layout.ts';
import { Person } from './people.ts';
import { shoalGeometry } from './shrimp.ts';
import type { Water } from './water.ts';

/** 站定喊一聲、第一桶甩出去、落水、兩桶都倒完 */
export type Stage = 'call' | 'fling' | 'land' | 'done';
type Act = 'off' | 'come' | 'wait' | 'call' | 'wind' | 'fling' | 'after' | 'swap' | 'pack' | 'go';

const SECS = { call: 1.1, wind: 0.55, fling: 0.32, after: 0.4, swap: 1.5, pack: 1.1 } as const;
/** 從喊一聲到兩桶倒完大約多久 */
export const SHOW_MS = (SECS.call + (SECS.wind + SECS.fling + SECS.after) * 2 + SECS.swap + SECS.pack) * 1000;
/** 走多快；離得遠的走快一點，不要讓人等 */
const PACE = 2.4;
const COME_MOST_S = 3.8;
/** 有人擋在前面，停這麼近、最多等幾秒 */
const POLITE = { m: 0.75, secs: 1.6 };
/** 櫃台裡站的地方（貼著後面的牆，桶子才不會插進櫃台）、從旁邊繞出來、走到外面 */
const HOME: Spot = { x: BOSS_AT.x, z: COUNTER.z - 0.74 };
const GATE: Spot = { x: COUNTER.x + COUNTER.w / 2 + 0.55, z: COUNTER.z - 0.62 };
const OUTSIDE: Spot = { x: GATE.x + 0.7, z: COUNTER.z - 0.3 };
/** 側身的時候轉幾弧度 */
const SIDLE_TURN = 1.42;
/** 先看前面這麼遠，走到窄的地方之前就側好 */
const PEEK_M = 0.65;

const BUCKETS = 2;
const BUCKET = { r: 0.19, deep: 0.27 };
/** 老闆的肚子加半個桶子：桶子中間離他至少這麼遠 */
const GIRTH_M = 0.355;
/** 一桶甩出去幾隻、多少水 */
const SHRIMPS = 26;
const BLOBS = 64;
const G = 9.8;
/** 甩多遠、散多開（公尺），在空中多久 */
const THROW = { near: 1.65, wide: 0.72, deep: 0.42, secs: [0.72, 1.0] } as const;
/** 桶子裡的蝦縮小擠在一起，飛出來才伸開（秒） */
const PACKED = { size: 0.42, secs: 0.22 };
/** 甩到底的姿勢 */
const FLUNG = { lift: 1.55, twist: -0.3, tilt: 1.75, push: 0.13 } as const;
/** 甩到一半蝦才離開桶子 */
const LET_GO = 0.55;
/** 肩膀到手掌：桶子跟著手走 */
const ARM = { up: 0.315, long: 0.255, out: 0.05, side: 0.08 };
/** 手往外張多開（弧度）：提著的時候桶子不撞到腿，抱著的時候夾住桶子兩邊 */
const SPLAY = { carry: 0.5, hug: -0.24 };
/** 換桶的時候轉過身去，空的放背後、滿的在旁邊後面：前面是池邊的牆，正旁邊是別人的椅子。從面向池子往右轉幾弧度、離多遠 */
const FLOOR_AT = { full: 1.95, empty: 2.95, m: 0.52 };
const STOOP = 0.42;
/** 站著轉身的時候，腳要踏幾步 */
const SHUFFLE = 0.14;

const m = new THREE.Matrix4();
const p = new THREE.Vector3();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const s = new THREE.Vector3();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/** 照著 [時間, 數值] 一格一格順順地走過去 */
function along(k: number, keys: readonly (readonly [number, number])[]): number {
    const i = keys.findIndex(([at]) => at > k);
    if (i < 1) return (i < 0 ? keys.at(-1)! : keys[0]!)[1];
    const [[a, from], [b, to]] = [keys[i - 1]!, keys[i]!];
    return lerp(from, to, smooth01((k - a) / (b - a)));
}

interface Flying {
    at: THREE.Vector3;
    v: THREE.Vector3;
    wait: number;
    spin: number;
    size: number;
    on: boolean;
}

export interface Around {
    /** 玩家手上沒事，可以倒了。他在拉蝦的時候，老闆提著桶子站著等 */
    free: boolean;
    /** 別甩到這裡（玩家的浮標） */
    keep: Spot | null;
    /** 玩家在店裡走的話，人在哪 */
    walker: Spot | null;
}

class Bucket {
    readonly root = new THREE.Group();
    /** 掛著或放著的時候該在哪；換手時慢慢過去，不要瞬間跳過去 */
    private readonly rest = new THREE.Vector3();
    private readonly handle: THREE.Object3D;
    private readonly fill = new THREE.Group();

    constructor(shrimp: THREE.BufferGeometry) {
        const { r, deep } = BUCKET;
        const shell = new Batch();
        shell.add(lathe([[0, -deep], [r * 0.74, -deep], [r * 0.95, -0.02], [r * 1.05, -0.02], [r * 1.05, 0.012], [r * 0.9, 0.012], [r * 0.7, -deep + 0.02], [0, -deep + 0.02]], 28), '#1d5fd8', {}, 'plastic');
        const top = new Batch();
        top.add(cyl(r * 0.88, r * 0.88, 0.012, 24), '#5d7f6c', { y: -0.05 }, 'plastic');
        const pile = new THREE.InstancedMesh(shrimp, finish('plastic'), 9);
        for (let i = 0; i < pile.count; i++) {
            const out = i ? r * 0.4 : 0;
            pile.setMatrixAt(i, m.compose(p.set(Math.cos(i * 0.79) * out, -0.034 + (i % 3) * 0.006, Math.sin(i * 0.79) * out), q.setFromEuler(e.set(0.12, i * 2.4, 0.2)), s.setScalar(PACKED.size)));
        }
        this.fill.add(top.build(false), pile);
        const handle = new Batch();
        handle.add(ring(r, 0.008, 26, Math.PI), '#e8edf0', {}, 'plastic');
        this.handle = handle.build(false);
        this.root.add(shell.build(false), this.fill, this.handle);
    }

    set full(on: boolean) {
        this.fill.visible = on;
    }

    /** 掛在手上：把手朝上，桶子吊在下面 */
    hang(hand: THREE.Object3D, side: number): void {
        this.pass(hand, 0, 0, 0);
        this.handle.rotation.x = 0;
        this.dangle(hand, side);
    }
    /** 手怎麼擺，桶子都垂在手掌正下方 */
    dangle(hand: THREE.Object3D, side: number): void {
        q.setFromEuler(hand.rotation).invert();
        this.root.quaternion.copy(q);
        this.rest.set(0, -BUCKET.r * this.root.scale.y, 0).applyQuaternion(q).add(p.set(side * ARM.side, -ARM.long, ARM.out));
    }
    /** 抱著或放著：把手倒在旁邊 */
    put(on: THREE.Object3D, x = 0, y = 0, z = 0): void {
        this.pass(on, x, y, z);
        this.root.rotation.set(0, 0, 0);
        this.handle.rotation.x = 1.45;
    }
    private pass(to: THREE.Object3D, x: number, y: number, z: number): void {
        const from = this.root.getWorldPosition(new THREE.Vector3());
        to.updateWorldMatrix(true, false);
        to.add(this.root);
        this.root.position.copy(to.worldToLocal(from));
        // 老闆比較壯，掛在他身上不可以跟著變大
        to.getWorldScale(s);
        this.root.scale.set(1 / s.x, 1 / s.y, 1 / s.z);
        this.rest.set(x, y, z);
    }

    /** 換手的時候繞過身體，不從肚子穿過去 */
    tick(dt: number, body: Spot): void {
        const { root } = this;
        root.position.lerp(this.rest, 1 - Math.exp(-dt * 13));
        const at = root.getWorldPosition(p);
        const far = Math.hypot(at.x - body.x, at.z - body.z);
        if (far >= GIRTH_M) return;
        const k = GIRTH_M / Math.max(far, 0.01);
        at.x = body.x + (at.x - body.x) * k;
        at.z = body.z + (at.z - body.z) * k;
        root.position.copy(root.parent!.worldToLocal(at));
    }
    /** 已經在該在的地方 */
    snap(): void {
        this.root.position.copy(this.rest);
    }
}

/** 走得開的路優先，沒有才走要側身的 */
function way(from: Spot, to: Spot): Spot[] {
    const wide = route(from, to, LOADED_M.wide);
    return wide.length ? wide : route(from, to, LOADED_M.sidle);
}

const leave = (spot: Spot): Spot[] => [GATE, OUTSIDE, ...way(OUTSIDE, spot)];

export class Pour {
    readonly root = new THREE.Group();
    readonly boss = new Person('boss', 'walk');
    /** `nth`：第幾桶，從 0 算 */
    onStage: (stage: Stage, nth: number) => void = () => {};

    private readonly buckets: readonly Bucket[];
    private readonly shade = blob(0.3, 0.26, 0.55);
    private readonly shrimps: THREE.InstancedMesh;
    private readonly blobs: THREE.InstancedMesh;
    private readonly flying: { shrimp: Flying[]; blob: Flying[] };

    private act: Act = 'off';
    private age = 0;
    private thrown = 0;
    private polite = 0;
    /** 手的姿勢：0 一手提一桶、1 兩手抱一桶 */
    private hug = 0;
    /** 這一桶甩出去了沒 */
    private flung = false;
    private landed = true;
    private spot: PourSpot = { x: 0, z: 0, yaw: 0, lean: 0 };
    private readonly target = { x: 0, z: 0 };
    private way: Spot[] = [];
    private pace = PACE;
    private yaw = 0;
    private twist = 0;

    constructor() {
        const many = (n: number): Flying[] => Array.from({ length: n }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), wait: 0, spin: 0, size: 1, on: false }));
        this.flying = { shrimp: many(SHRIMPS), blob: many(BLOBS) };
        const shrimp = shoalGeometry();
        this.buckets = Array.from({ length: BUCKETS }, () => new Bucket(shrimp));
        this.shrimps = new THREE.InstancedMesh(shrimp, finish('plastic'), SHRIMPS);
        this.blobs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#9fc9d6', emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.62, envMapIntensity: 1.6 }), BLOBS);
        for (const mesh of [this.shrimps, this.blobs]) {
            mesh.frustumCulled = false;
            for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, HIDDEN);
        }
        this.blobs.renderOrder = 4;
        this.boss.root.rotation.order = 'YXZ';
        // 影子是一次畫好的，走來走去的人不能留在裡面
        this.boss.root.traverse((o) => void (o.castShadow = false));
        this.root.add(this.boss.root, this.shade, this.shrimps, this.blobs);
        this.rest();
    }

    /** 老闆不在櫃台 */
    get out(): boolean {
        return this.act !== 'off';
    }
    /** 正在倒，先不要拿別的東西蓋住 */
    get showing(): boolean {
        return this.out && this.act !== 'come' && this.act !== 'wait' && this.act !== 'go';
    }

    /** 要看的兩個地方：他站哪、蝦落在哪 */
    get stage(): readonly [Spot, Spot] {
        return [this.spot, this.target];
    }

    /** 玩家換位子了，他也換一邊站 */
    move(spot: PourSpot): void {
        if (!this.out || this.showing || this.act === 'go') return;
        const { x, z } = this.boss.root.position;
        this.spot = spot;
        // 還沒走出櫃台的，先走出來
        this.walk(x < GATE.x && z < COUNTER.z ? leave(spot) : way({ x, z }, spot));
        this.turnTo('come');
    }

    start(spot: PourSpot): void {
        this.spot = spot;
        this.boss.root.position.set(HOME.x, deck(HOME.x), HOME.z);
        this.yaw = Math.PI / 2;
        this.twist = 0;
        this.boss.turn = SIDLE_TURN;
        this.walk(leave(spot));
        this.thrown = this.hug = this.polite = 0;
        this.carry();
        this.buckets.forEach((b) => {
            b.full = true;
            b.snap();
        });
        this.show(true);
        this.turnTo('come');
    }

    stop(): void {
        if (!this.out) return;
        const cut = this.showing;
        this.rest();
        if (cut) this.onStage('done', this.thrown);
    }
    private rest(): void {
        this.turnTo('off');
        this.carry();
        this.show(false);
        for (const list of [this.flying.shrimp, this.flying.blob]) for (const k of list) k.on = false;
        this.draw();
    }
    private show(on: boolean): void {
        this.boss.root.visible = this.shade.visible = on;
    }
    private carry(): void {
        this.buckets.forEach((b, i) => b.hang(this.boss.hands[i]!, i ? 1 : -1));
    }
    /** 落在哪：離玩家的浮標近的話，甩近一點 */
    private aim(keep: Spot | null): void {
        const land = (far: number) => landing(this.spot, far);
        const best = land(THROW_M);
        Object.assign(this.target, keep && Math.hypot(best.x - keep.x, best.z - keep.z) < 1.1 ? land(THROW.near) : best);
    }

    private walk(way: readonly Spot[]): void {
        const { x, z } = this.boss.root.position;
        this.way = [...way];
        let far = 0;
        let from: Spot = { x, z };
        for (const w of way) {
            far += Math.hypot(w.x - from.x, w.z - from.z);
            from = w;
        }
        this.pace = Math.max(PACE, far / COME_MOST_S);
    }

    private turnTo(act: Act): void {
        this.act = act;
        this.age = 0;
    }

    tick(dt: number, t: number, around: Around, water: Water, drops: Drops, swarm: Swarm): void {
        if (!this.out) return;
        this.age += dt;
        const { boss, spot } = this;
        const [one, two] = this.buckets as [Bucket, Bucket];
        const bucket = this.thrown ? two : one;
        const over = (secs: number) => this.age >= secs;
        // 手抬多高、身體往旁邊轉多少、桶子倒多少、彎腰多少、桶子往前推多少（倒過來的時候桶底朝自己，不推出去會撞到臉）
        let [lift, twist, tilt, bend, push] = [0.85, 0, 0, 0, 0];
        // 椅子和牆不會跟著他偏，地上的桶子是照池邊擺的
        const [full, empty] = [FLOOR_AT.full - spot.lean, FLOOR_AT.empty - spot.lean];
        switch (this.act) {
            case 'come':
            case 'go':
                this.stride(dt, around.walker);
                break;
            case 'wait':
                if (!around.free) break;
                this.aim(around.keep);
                boss.cheer(p.set(0, 1, 0), 0.9);
                this.onStage('call', this.thrown);
                this.turnTo('call');
                break;
            case 'call': {
                const k = this.age / SECS.call;
                twist = along(k, [[0, 0], [0.35, full], [0.6, full], [1, 0]]);
                bend = along(k, [[0.2, 0], [0.42, STOOP], [0.65, 0]]);
                if (k >= 0.42 && two.root.parent !== this.root) this.setDown(two, FLOOR_AT.full);
                // 轉回前面才抱起來，不然會撞到剛放下的那桶
                if (k >= 0.78 && one.root.parent !== boss.grip) one.put(boss.grip);
                if (k >= 1) this.turnTo('wind');
                break;
            }
            case 'wind': {
                const k = smooth01(this.age / SECS.wind);
                [lift, twist, tilt] = [lerp(0.85, 0.62, k), k * 1.05, -0.3 * k];
                if (!over(SECS.wind)) break;
                this.flung = false;
                this.onStage('fling', this.thrown);
                this.turnTo('fling');
                break;
            }
            case 'fling': {
                const k = Math.min(1, this.age / SECS.fling);
                [lift, twist, tilt, push] = [lerp(0.62, FLUNG.lift, k), lerp(1.05, FLUNG.twist, smooth01(k)), lerp(-0.3, FLUNG.tilt, k * k), FLUNG.push * k];
                if (k >= LET_GO && !this.flung) this.release(bucket);
                if (over(SECS.fling)) this.turnTo('after');
                break;
            }
            case 'after': {
                const k = smooth01(this.age / SECS.after);
                [lift, twist, tilt, push] = [lerp(FLUNG.lift, 0.85, k), lerp(FLUNG.twist, 0, k), lerp(FLUNG.tilt, 0, k), lerp(FLUNG.push, 0, k)];
                if (!over(SECS.after)) break;
                this.thrown++;
                this.turnTo(this.thrown === BUCKETS ? 'pack' : 'swap');
                break;
            }
            case 'swap': {
                const k = this.age / SECS.swap;
                twist = along(k, [[0, 0], [0.27, empty], [0.42, empty], [0.54, full], [0.7, full], [1, 0]]);
                bend = along(k, [[0.18, 0], [0.33, STOOP], [0.46, 0.12], [0.62, STOOP], [0.76, 0]]);
                if (k >= 0.34 && one.root.parent === boss.grip) this.setDown(one, FLOOR_AT.empty);
                if (k >= 0.62 && two.root.parent !== boss.grip) two.put(boss.grip);
                if (k >= 1) this.turnTo('wind');
                break;
            }
            case 'pack': {
                const k = this.age / SECS.pack;
                // 往左轉過去：右手那桶才不會掃到地上那桶
                twist = along(k, [[0, 0], [0.5, empty - Math.PI * 2]]);
                bend = along(k, [[0.3, 0], [0.6, STOOP], [1, 0]]);
                // 手上這個先換到右手，再彎下去提地上那個
                if (two.root.parent === boss.grip) two.hang(boss.hands[1]!, 1);
                if (k >= 0.6 && one.root.parent === this.root) one.hang(boss.hands[0]!, -1);
                if (k < 1) break;
                this.onStage('done', this.thrown);
                // 直接從轉過去的方向走掉
                this.yaw += twist;
                twist = this.twist = 0;
                this.walk([...way(spot, OUTSIDE), GATE, HOME]);
                this.turnTo('go');
                break;
            }
        }
        if (!this.out) return;
        const walking = this.act === 'come' || this.act === 'go';
        boss.pace = walking ? this.pace : (Math.abs(twist - this.twist) / Math.max(dt, 1e-3)) * SHUFFLE;
        this.twist = twist;
        boss.turn = chase(boss.turn, walking && this.tight() ? SIDLE_TURN : 0, 14, dt);
        if (!walking) {
            const turn = spot.yaw + spot.lean - this.yaw;
            this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-9 * dt));
            // 彎腰的時候腳不能滑：人是繞著水面高度轉的，腳在下面
            const slip = -FLOOR_Y * Math.sin(bend);
            const to = this.yaw + twist;
            boss.root.position.set(spot.x + Math.sin(to) * slip, FLOOR_Y * (1 - Math.cos(bend)), spot.z + Math.cos(to) * slip);
        }
        boss.root.rotation.set(bend, this.yaw + twist, 0);
        this.shade.position.x = boss.root.position.x;
        this.shade.position.z = boss.root.position.z;
        this.shade.position.y = FLOOR_Y + Math.max(0, walking ? boss.root.position.y : 0) + 0.008;
        boss.tick(dt, t, false);
        const both = one.root.parent === boss.grip || two.root.parent === boss.grip;
        this.hug = chase(this.hug, both ? 1 : 0, 13, dt);
        boss.hands.forEach((arm, i) => {
            const side = i ? 1 : -1;
            // 提著東西手擺不開，桶子自己垂著
            arm.rotation.set(lerp(arm.rotation.x * 0.3, -lift, this.hug), 0, side * lerp(SPLAY.carry, SPLAY.hug, this.hug));
            const b = this.buckets[i]!;
            if (b.root.parent === arm) b.dangle(arm, side);
        });
        for (const b of this.buckets) b.tick(dt, boss.root.position);
        boss.grip.position.set(0, ARM.up - ARM.long * Math.cos(lift) + ARM.out * Math.sin(lift) + 0.02, ARM.long * Math.sin(lift) + ARM.out * Math.cos(lift) + 0.085 + push);
        boss.grip.rotation.x = tilt;
        this.fly(dt, water, drops, swarm);
    }

    /** 這裡或前面一點點，提著兩桶過不去 */
    private tight(): boolean {
        const { x, z } = this.boss.root.position;
        return blocked(x, z, LOADED_M.wide) || blocked(x + Math.sin(this.yaw) * PEEK_M, z + Math.cos(this.yaw) * PEEK_M, LOADED_M.wide);
    }

    private stride(dt: number, walker: Spot | null): void {
        const at = this.boss.root.position;
        const ahead = this.way[0];
        const blocked = walker && ahead && Math.hypot(walker.x - at.x, walker.z - at.z) < POLITE.m
            && (walker.x - at.x) * (ahead.x - at.x) + (walker.z - at.z) * (ahead.z - at.z) > 0;
        this.polite = blocked ? this.polite + dt : 0;
        if (blocked && this.polite < POLITE.secs) return;
        let left = this.pace * dt;
        while (this.way.length && left > 0) {
            const next = this.way[0]!;
            const [dx, dz] = [next.x - at.x, next.z - at.z];
            const far = Math.hypot(dx, dz);
            const k = far > left ? left / far : 1;
            if (far > 0.02) {
                const turn = Math.atan2(dx, dz) - this.yaw;
                this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 11);
            }
            at.x += dx * k;
            at.z += dz * k;
            left -= far;
            if (k === 1) this.way.shift();
        }
        at.y = at.x < GATE.x && at.z < COUNTER.z ? deck(at.x) : 0;
        if (this.way.length) return;
        if (this.act === 'go') this.rest();
        else this.turnTo('wait');
    }

    /** 桶子放到地上，從面向池子往右轉 `at` 弧度的那邊 */
    private setDown(b: Bucket, at: number): void {
        const { x, z, yaw } = this.spot;
        b.put(this.root, x + Math.sin(yaw + at) * FLOOR_AT.m, FLOOR_Y + BUCKET.deep, z + Math.cos(yaw + at) * FLOOR_AT.m);
    }

    private release(bucket: Bucket): void {
        this.flung = true;
        this.landed = false;
        bucket.full = false;
        bucket.root.updateWorldMatrix(true, false);
        const from = bucket.root.getWorldPosition(new THREE.Vector3());
        const yaw = this.spot.yaw + this.spot.lean;
        const [ix, iz] = [Math.sin(yaw), Math.cos(yaw)];
        const spread = () => Math.random() + Math.random() - 1;
        for (const [list, size] of [[this.flying.shrimp, 1.15], [this.flying.blob, 0.022]] as const) {
            list.forEach((k, i) => {
                const secs = lerp(THROW.secs[0], THROW.secs[1], Math.random());
                const [side, deep] = [spread() * THROW.wide, spread() * THROW.deep];
                k.at.copy(from).add(p.set((Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.16));
                const to = { x: this.target.x + iz * side + ix * deep, z: this.target.z - ix * side + iz * deep };
                k.v.set((to.x - k.at.x) / secs, (G * secs) / 2 - k.at.y / secs, (to.z - k.at.z) / secs);
                k.wait = (i / list.length) * 0.13;
                k.spin = Math.random() * 6;
                k.size = size * (0.75 + Math.random() * 0.5);
                k.on = true;
            });
        }
    }

    private fly(dt: number, water: Water, drops: Drops, swarm: Swarm): void {
        const { x, z } = this.target;
        for (const list of [this.flying.shrimp, this.flying.blob]) {
            list.forEach((k, i) => {
                if (!k.on) return;
                k.wait -= dt;
                if (k.wait > 0) return;
                k.v.y -= G * dt;
                k.at.addScaledVector(k.v, dt);
                if (k.at.y > 0) return;
                k.on = false;
                if (!this.landed) {
                    this.landed = true;
                    water.churn(x, z);
                    swarm.join(x, z, this.thrown);
                    water.ripple(x, z, 1.1);
                    drops.burst(x, 0, z, 70, 1.4, undefined, 2);
                    this.onStage('land', this.thrown);
                }
                if (list === this.flying.shrimp) drops.burst(k.at.x, 0, k.at.z, 5, 0.8 + Math.random() * 0.6, undefined, 1.8);
                if (i % 8 === 0) water.ripple(k.at.x, k.at.z, 0.4);
            });
        }
        this.draw();
    }

    private draw(): void {
        this.flying.shrimp.forEach((k, i) => this.shrimps.setMatrixAt(i, k.on && k.wait <= 0 ? m.compose(k.at, q.setFromEuler(e.set(k.spin + k.at.y * 5, k.spin * 2 + k.at.x * 3, k.spin)), s.setScalar(k.size * lerp(PACKED.size, 1, smooth01(-k.wait / PACKED.secs)))) : HIDDEN));
        this.flying.blob.forEach((k, i) => {
            if (!k.on || k.wait > 0) return this.blobs.setMatrixAt(i, HIDDEN);
            q.setFromUnitVectors(p.set(0, 1, 0), s.copy(k.v).normalize());
            this.blobs.setMatrixAt(i, m.compose(k.at, q, s.set(k.size, k.size * (1.6 + k.v.length() * 0.5), k.size)));
        });
        this.shrimps.instanceMatrix.needsUpdate = this.blobs.instanceMatrix.needsUpdate = true;
        this.shrimps.visible = this.blobs.visible = this.out;
    }
}
