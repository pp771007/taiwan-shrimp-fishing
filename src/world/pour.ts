/** 放蝦：老闆提著兩個大水桶從櫃台走過來，站到玩家看得到的那一岸，往後擺、一桶一桶甩出去。動作照真的釣蝦場（docs/research.md「放蝦」） */
import * as THREE from 'three';
import type { Drops, Swarm } from './fx.ts';
import { route, type PourSpot, type Spot } from './floor.ts';
import { Batch, blob, chase, cyl, finish, lathe, lerp, ring, smooth01 } from './kit.ts';
import { COUNTER, FLOOR_Y } from './layout.ts';
import { Person } from './people.ts';
import { shoalGeometry } from './shrimp.ts';
import type { Water } from './water.ts';

/** 站定喊一聲、第一桶甩出去、落水、兩桶都倒完 */
export type Stage = 'call' | 'fling' | 'land' | 'done';
type Act = 'off' | 'come' | 'wait' | 'call' | 'wind' | 'fling' | 'after' | 'swap' | 'go';

const SECS = { call: 1.1, wind: 0.55, fling: 0.32, after: 0.5, swap: 0.8 } as const;
/** 從喊一聲到兩桶倒完大約多久 */
export const SHOW_MS = (SECS.call + (SECS.wind + SECS.fling + SECS.after + SECS.swap) * 2) * 1000;
/** 走多快；離得遠的走快一點，不要讓人等 */
const PACE = 2.4;
const COME_MOST_S = 3.8;
/** 有人擋在前面，停這麼近、最多等幾秒 */
const POLITE = { m: 0.75, secs: 1.6 };
/** 櫃台裡站的地方、繞出來的地方 */
const HOME = { x: COUNTER.x + 0.02, z: COUNTER.z - 0.56, up: 0.32 };
const GATE: Spot = { x: COUNTER.x + COUNTER.w / 2 + 0.4, z: COUNTER.z - 0.4 };

const BUCKETS = 2;
const BUCKET = { r: 0.19, deep: 0.27 };
/** 一桶甩出去幾隻、多少水 */
const SHRIMPS = 26;
const BLOBS = 64;
const G = 9.8;
/** 甩多遠、散多開（公尺），在空中多久 */
const THROW = { far: 1.75, near: 1.25, wide: 0.72, deep: 0.42, secs: [0.72, 1.0] } as const;
/** 甩到底的姿勢 */
const FLUNG = { lift: 1.55, twist: -0.3, tilt: 1.75, push: 0.13 } as const;
/** 甩到一半蝦才離開桶子 */
const LET_GO = 0.55;
/** 肩膀到手掌：桶子跟著手走 */
const ARM = { up: 0.315, long: 0.255, out: 0.05 };
/** 提著大桶子，手往外張多開（弧度），桶子才不會撞到腿 */
const SPLAY = 0.34;

const m = new THREE.Matrix4();
const p = new THREE.Vector3();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const s = new THREE.Vector3();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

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
    private readonly fill: THREE.Object3D;

    constructor() {
        const { r, deep } = BUCKET;
        const shell = new Batch();
        shell.add(lathe([[0, -deep], [r * 0.74, -deep], [r * 0.95, -0.02], [r * 1.05, -0.02], [r * 1.05, 0.012], [r * 0.9, 0.012], [r * 0.7, -deep + 0.02], [0, -deep + 0.02]], 28), '#1d5fd8', {}, 'plastic');
        const fill = new Batch();
        fill.add(cyl(r * 0.88, r * 0.88, 0.012, 24), '#5d7f6c', { y: -0.05 }, 'plastic');
        for (let i = 0; i < 7; i++) fill.add(shoalGeometry(), '#ffffff', { x: Math.cos(i * 2.4) * r * 0.42, y: -0.03, z: Math.sin(i * 2.4) * r * 0.42, ry: i * 1.9, rx: 0.5, s: [0.8, 0.8, 0.8] }, 'plastic');
        const handle = new Batch();
        handle.add(ring(r, 0.008, 26, Math.PI), '#e8edf0', {}, 'plastic');
        this.fill = fill.build(false);
        this.handle = handle.build(false);
        this.root.add(shell.build(false), this.fill, this.handle);
    }

    set full(on: boolean) {
        this.fill.visible = on;
    }

    /** 掛在手上：把手朝上，桶子吊在下面 */
    hang(hand: THREE.Object3D, side: number): void {
        this.pass(hand, side * 0.1, -ARM.long - BUCKET.r, ARM.out);
        this.handle.rotation.x = 0;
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
        this.rest.set(x, y, z);
    }

    tick(dt: number): void {
        this.root.position.lerp(this.rest, 1 - Math.exp(-dt * 13));
    }
    /** 已經在該在的地方 */
    snap(): void {
        this.root.position.copy(this.rest);
    }
}

export class Pour {
    readonly root = new THREE.Group();
    readonly boss = new Person('boss', 'walk');
    /** `nth`：第幾桶，從 0 算 */
    onStage: (stage: Stage, nth: number) => void = () => {};

    private readonly buckets = Array.from({ length: BUCKETS }, () => new Bucket());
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
    private spot: PourSpot = { x: 0, z: 0, yaw: 0 };
    private readonly target = { x: 0, z: 0 };
    private way: (Spot & { up: number })[] = [];
    private pace = PACE;
    private yaw = 0;

    constructor() {
        const many = (n: number): Flying[] => Array.from({ length: n }, () => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), wait: 0, spin: 0, size: 1, on: false }));
        this.flying = { shrimp: many(SHRIMPS), blob: many(BLOBS) };
        this.shrimps = new THREE.InstancedMesh(shoalGeometry(), finish('plastic'), SHRIMPS);
        this.blobs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#9fc9d6', emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.62, envMapIntensity: 1.6 }), BLOBS);
        for (const mesh of [this.shrimps, this.blobs]) {
            mesh.frustumCulled = false;
            for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, HIDDEN);
        }
        this.blobs.renderOrder = 4;
        this.boss.root.rotation.order = 'YXZ';
        // 影子是一次畫好的，走來走去的人不能留在裡面
        this.boss.root.traverse((o) => void (o.castShadow = false));
        this.shade.position.y = FLOOR_Y + 0.008;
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

    start(spot: PourSpot): void {
        this.spot = spot;
        this.boss.root.position.set(HOME.x, HOME.up, HOME.z);
        this.yaw = Math.PI / 2;
        this.walk([GATE, ...route(GATE, spot)]);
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
        const { x, z, yaw } = this.spot;
        const land = (far: number) => ({ x: x + Math.sin(yaw) * far, z: z + Math.cos(yaw) * far });
        const best = land(THROW.far);
        Object.assign(this.target, keep && Math.hypot(best.x - keep.x, best.z - keep.z) < 1.1 ? land(THROW.near) : best);
    }

    private walk(way: readonly Spot[], up = 0): void {
        const { x, z } = this.boss.root.position;
        this.way = way.map((w, i) => ({ x: w.x, z: w.z, up: i === way.length - 1 ? up : 0 }));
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
        switch (this.act) {
            case 'come':
            case 'go':
                this.stride(dt, around.walker);
                break;
            case 'wait':
                if (!around.free) break;
                this.aim(around.keep);
                boss.cheer(p.set(0, 1, 0), 0.9);
                one.put(boss.grip);
                this.beside(two, 1);
                this.onStage('call', this.thrown);
                this.turnTo('call');
                break;
            case 'call':
                if (over(SECS.call)) this.turnTo('wind');
                break;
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
                this.turnTo('swap');
                break;
            }
            case 'swap': {
                const k = this.age / SECS.swap;
                bend = Math.sin(Math.min(1, k) * Math.PI) * 0.42;
                const last = this.thrown === BUCKETS;
                const [empty, next] = last ? [two, one] : [one, two];
                if (k >= 0.5 && empty.root.parent === boss.grip) {
                    if (last) this.carry();
                    else {
                        this.beside(empty, -1);
                        next.put(boss.grip);
                    }
                }
                if (k < 1) break;
                if (last) {
                    this.onStage('done', this.thrown);
                    this.walk([...route(spot, GATE), HOME], HOME.up);
                }
                this.turnTo(last ? 'go' : 'wind');
                break;
            }
        }
        if (!this.out) return;
        const walking = this.act === 'come' || this.act === 'go';
        boss.pace = walking ? this.pace : 0;
        if (!walking) {
            this.yaw = chase(this.yaw, spot.yaw, 9, dt);
            // 彎腰的時候腳不能滑：人是繞著水面高度轉的，腳在下面
            const slip = -FLOOR_Y * Math.sin(bend);
            boss.root.position.set(spot.x + Math.sin(this.yaw) * slip, FLOOR_Y * (1 - Math.cos(bend)), spot.z + Math.cos(this.yaw) * slip);
        }
        boss.root.rotation.set(bend, this.yaw + twist, 0);
        this.shade.position.x = boss.root.position.x;
        this.shade.position.z = boss.root.position.z;
        boss.tick(dt, t, false);
        const both = one.root.parent === boss.grip || two.root.parent === boss.grip;
        this.hug = chase(this.hug, both ? 1 : 0, 13, dt);
        boss.hands.forEach((arm, i) => {
            const side = i ? 1 : -1;
            // 提著東西手擺不開，桶子自己垂著
            arm.rotation.set(lerp(arm.rotation.x * 0.3, -lift, this.hug), 0, lerp(side * SPLAY, 0, this.hug));
            const { root } = this.buckets[i]!;
            if (root.parent === arm) root.rotation.set(-arm.rotation.x, 0, -arm.rotation.z);
        });
        for (const b of this.buckets) b.tick(dt);
        boss.grip.position.set(0, ARM.up - ARM.long * Math.cos(lift) + ARM.out * Math.sin(lift) + 0.02, ARM.long * Math.sin(lift) + ARM.out * Math.cos(lift) + 0.13 + push);
        boss.grip.rotation.x = tilt;
        this.fly(dt, water, drops, swarm);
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
            at.set(at.x + dx * k, at.y + (next.up - at.y) * k, at.z + dz * k);
            left -= far;
            if (k === 1) this.way.shift();
        }
        if (this.way.length) return;
        if (this.act === 'go') this.rest();
        else this.turnTo('wait');
    }

    /** 桶子放在老闆的左邊（-1）或右邊 */
    private beside(b: Bucket, side: number): void {
        const { x, z, yaw } = this.spot;
        b.put(this.root, x + Math.cos(yaw) * side * 0.42, FLOOR_Y + BUCKET.deep, z - Math.sin(yaw) * side * 0.42);
    }

    private release(bucket: Bucket): void {
        this.flung = true;
        this.landed = false;
        bucket.full = false;
        bucket.root.updateWorldMatrix(true, false);
        const from = bucket.root.getWorldPosition(new THREE.Vector3());
        const { yaw } = this.spot;
        const [ix, iz] = [Math.sin(yaw), Math.cos(yaw)];
        const spread = () => Math.random() + Math.random() - 1;
        for (const [list, size] of [[this.flying.shrimp, 1.15], [this.flying.blob, 0.022]] as const) {
            list.forEach((k, i) => {
                const secs = lerp(THROW.secs[0], THROW.secs[1], Math.random());
                const [side, deep] = [spread() * THROW.wide, spread() * THROW.deep];
                k.at.copy(from).add(p.set((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.16, (Math.random() - 0.5) * 0.2));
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
        this.flying.shrimp.forEach((k, i) => this.shrimps.setMatrixAt(i, k.on && k.wait <= 0 ? m.compose(k.at, q.setFromEuler(e.set(k.spin + k.at.y * 5, k.spin * 2 + k.at.x * 3, k.spin)), s.setScalar(k.size)) : HIDDEN));
        this.flying.blob.forEach((k, i) => {
            if (!k.on || k.wait > 0) return this.blobs.setMatrixAt(i, HIDDEN);
            q.setFromUnitVectors(p.set(0, 1, 0), s.copy(k.v).normalize());
            this.blobs.setMatrixAt(i, m.compose(k.at, q, s.set(k.size, k.size * (1.6 + k.v.length() * 0.5), k.size)));
        });
        this.shrimps.instanceMatrix.needsUpdate = this.blobs.instanceMatrix.needsUpdate = true;
        this.shrimps.visible = this.blobs.visible = this.out;
    }
}
