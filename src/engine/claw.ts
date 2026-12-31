/**
 * 夾娃娃機，照台灣店裡的那種：搖桿帶著天車走，爪子吊在下面會晃；按一下下爪，下到一半再按一下就提早收（二收）。
 * 沒有運氣。平常是弱爪：夾得起來，拉到頂就鬆，盒子帶著那一刻的晃動飛出去，所以要抓準時機往洞口甩，或是勾邊、推倒，一點一點弄過去。
 * 投滿保夾的那一盒是強爪，夾到洞口才放。
 * 座標是機台裡面的公尺：x 往右、z 往外、y 從店裡地板算起，洞口在左前方
 */
import { Body, Box as Block, ContactMaterial, Material, NaiveBroadphase, Plane, Quaternion, Sphere, Vec3, World } from 'cannon-es';
import { clamp, type Rng } from './rng.ts';

/** 檯面多高、天車的軌道多高、裡面一半多寬多深 */
export const BED_Y = 0.86;
export const RAIL_Y = 1.57;
const INSIDE = { x: 0.38, z: 0.35 };
/** 洞口的正中間、一半多大、擋板比檯面高多少 */
export const HOLE = { x: -0.265, z: 0.235, half: 0.115, lip: 0.045 } as const;
/** 天車走得到哪裡 */
export const REACH = { x: 0.3, z: 0.265 };
/** 一排一排的擺法：[第一盒的 x、隔多遠、幾盒、z、第幾層] */
const row = (x: number, gap: number, n: number, z: number, up: number) => Array.from({ length: n }, (_, i) => [x + gap * i, z, up] as const);
/** 大盒堆後面、小盒堆前面。一半多大、多重、擺在哪裡：下面的先擺，上面的疊在縫上 */
export const SIZES = {
    small: { half: { x: 0.045, y: 0.042, z: 0.037 }, kg: 0.08, spots: [...row(-0.085, 0.128, 4, 0.14, 0), ...row(-0.085, 0.128, 4, 0.265, 0), ...row(-0.021, 0.128, 3, 0.14, 1), ...row(0.043, 0.128, 1, 0.265, 1)] },
    big: { half: { x: 0.066, y: 0.058, z: 0.05 }, kg: 0.16, spots: [...row(-0.27, 0.178, 4, -0.285, 0), ...row(-0.27, 0.178, 4, -0.14, 0), ...row(-0.181, 0.178, 3, -0.285, 1), ...row(-0.092, 0.178, 1, -0.14, 1)] },
} as const;
export type Size = keyof typeof SIZES;

/** 爪子：爪尖離中間多遠、多低（合起來的時候），全開往外張幾度 */
export const PRONG = { foot: 0.034, drop: 0.138, elbow: 0.08, knee: 0.084, open: 0.62, tip: 0.01 } as const;
/** 一支爪子從根部彎到爪尖，合起來的時候經過哪些地方：[離中間多遠, 多高]。畫的跟撞的是同一條 */
export const ARM = [[0.02, 0.004], [PRONG.elbow * 0.78, -0.02], [PRONG.elbow, -PRONG.knee * 0.62], [PRONG.elbow * 0.94, -PRONG.knee], [PRONG.foot, -PRONG.drop]] as const;
const ARM_R = 0.0075;
/** 整支都是實心的：沿著它排一串小球，隔得比盒子的邊還密，盒子才不會從中間穿過去。最後一顆是爪尖 */
const BEADS = ARM.slice(1).flatMap(([out, y], i) => {
    const [out0, y0] = ARM[i]!;
    const n = Math.ceil(Math.hypot(out - out0, y - y0) / 0.013);
    return Array.from({ length: n }, (_, k) => [out0 + ((out - out0) * (k + 1)) / n, y0 + ((y - y0) * (k + 1)) / n] as const);
});
const HUB_KG = 0.45;
/** 繩子收到頂的長度（天車到爪子） */
const TOP_L = 0.17;
const SPEED = { go: 0.26, push: 2.6, down: 0.55, up: 0.55, home: 0.4 };
const MS = { shut: 380, hold: 260, loose: 420, open: 700 };
/** 爪尖抓得多牢（牛頓）。一支爪子碰到只拖得動，拎不起來 */
const HOLD = { grip: 5, drag: 0.55, stretch: 0.035 };
const STEP = 1 / 240;
const G = 9.8;
/** 補的盒子從多高掉下來 */
const DROP_Y = 1.36;
/** 盒子掉到這麼低就是進洞了 */
const FALLEN_Y = BED_Y - 0.12;
/** 盒子靠牆靠到這麼近（盒子中間的位置），爪子張開會先頂到玻璃，強爪也抓不起來 */
const WALLED = { x: 0.305, z: 0.275 };

export interface Box<T = unknown> {
    item: T;
    size: Size;
    body: Body;
}
/** idle：等投幣。steer：拉搖桿。其他的自己跑完 */
export type ClawPhase = 'idle' | 'steer' | 'down' | 'shut' | 'up' | 'loose' | 'home' | 'open';
export type ClawEvent = 'drop' | 'touch' | 'lift' | 'slip' | 'bump' | 'won' | 'done';

interface Grip {
    box: Box;
    prong: number;
    at: Vec3;
    limit: number;
}

const turned = (n: number) => (n * Math.PI * 2) / 3;
/** 第 `n` 支爪子張開 `open`（0–1）的時候，離爪子正中間多遠、多低 */
function prongAt(open: number, foot: number, drop: number): { out: number; y: number } {
    const a = PRONG.open * open;
    return { out: foot * Math.cos(a) + drop * Math.sin(a), y: -drop * Math.cos(a) + foot * Math.sin(a) };
}

export class Claw<T = unknown> {
    phase: ClawPhase = 'idle';
    boxes: Box<T>[] = [];
    /** 天車在哪裡 */
    car: { x: number; z: number } = { x: HOLE.x, z: HOLE.z };
    rope = TOP_L;
    /** 三支爪子各張多開，1 全開 */
    readonly open = [1, 1, 1];
    /** 爪子本人 */
    readonly hub: Body;
    /** 強爪：投滿了，夾到洞口才放 */
    strong = false;

    private readonly world = new World({ gravity: new Vec3(0, -G, 0), allowSleep: true });
    private readonly vel = { x: 0, z: 0 };
    /** 搖桿現在推到哪裡 */
    stick = { x: 0, z: 0 };
    private readonly stuff = { box: new Material('box'), claw: new Material('claw'), bed: new Material('bed'), glass: new Material('glass') };
    private grips: Grip[] = [];
    /** 檯面跟洞口的擋板 */
    private readonly solids: Body[] = [];
    private t = 0;
    private left = 0;
    private out: ClawEvent[] = [];
    private readonly lean = new Quaternion();

    constructor(private readonly rng: Rng) {
        const { world, stuff } = this;
        world.broadphase = new NaiveBroadphase();
        world.broadphase.useBoundingBoxes = true;
        (world.solver as unknown as { iterations: number }).iterations = 24;
        world.defaultContactMaterial.friction = 0.4;
        const touch = (a: Material, b: Material, friction: number) => world.addContactMaterial(new ContactMaterial(a, b, { friction, restitution: 0.08, contactEquationStiffness: 2e6, contactEquationRelaxation: 4 }));
        touch(stuff.box, stuff.box, 0.32);
        touch(stuff.box, stuff.bed, 0.42);
        touch(stuff.box, stuff.claw, 0.3);
        // 合起來的爪子會夾住洞口的擋板，有摩擦就拔不起來
        touch(stuff.bed, stuff.claw, 0);
        touch(stuff.box, stuff.glass, 0.42);
        // 爪子張開會碰到洞口前面的玻璃。有摩擦的話會黏在上面，天車走遠了才鬆開，整支彈出去
        touch(stuff.glass, stuff.claw, 0);

        // 檯面：洞口旁邊兩塊；洞口兩邊的擋板；四面玻璃
        const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
            const b = new Body({ mass: 0, material: stuff.bed, shape: new Block(new Vec3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)) });
            this.solids.push(b);
            b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
            b.aabbNeedsUpdate = true;
            world.addBody(b);
        };
        const [hx, hz] = [HOLE.x + HOLE.half, HOLE.z - HOLE.half];
        slab(hx, INSIDE.x + 0.1, BED_Y - 0.2, BED_Y, -INSIDE.z - 0.1, INSIDE.z + 0.1);
        slab(-INSIDE.x - 0.1, hx, BED_Y - 0.2, BED_Y, -INSIDE.z - 0.1, hz);
        slab(hx, hx + 0.008, BED_Y - 0.1, BED_Y + HOLE.lip, hz, INSIDE.z);
        slab(-INSIDE.x, hx + 0.008, BED_Y - 0.1, BED_Y + HOLE.lip, hz - 0.008, hz);
        for (const [x, z, turn] of [[-INSIDE.x, 0, 1], [INSIDE.x, 0, -1], [0, -INSIDE.z, 0], [0, INSIDE.z, 2]] as const) {
            const wall = new Body({ mass: 0, material: stuff.glass, shape: new Plane() });
            wall.quaternion.setFromAxisAngle(new Vec3(0, 1, 0), (turn * Math.PI) / 2);
            wall.position.set(x, 0, z);
            wall.aabbNeedsUpdate = true;
            world.addBody(wall);
        }

        this.hub = new Body({ mass: HUB_KG, material: stuff.claw, fixedRotation: true, allowSleep: false, linearDamping: 0.45 });
        this.hub.addShape(new Sphere(0.032));
        for (let i = 0; i < 3; i++) {
            BEADS.forEach((_, k) => this.hub.addShape(new Sphere(k === BEADS.length - 1 ? PRONG.tip : ARM_R)));
        }
        this.hub.updateMassProperties();
        this.hub.position.set(HOLE.x, RAIL_Y - TOP_L, HOLE.z);
        world.addBody(this.hub);
        this.bend();
    }

    get busy(): boolean {
        return this.phase !== 'idle';
    }
    /** 全部停下來了，不用再算 */
    get still(): boolean {
        return this.phase === 'idle' && this.boxes.every((b) => b.body.sleepState === Body.SLEEPING) && this.hub.velocity.lengthSquared() < 1e-5;
    }
    /** 抓在手上的 */
    get held(): Box<T> | null {
        return (this.grips.find((g) => g.limit === HOLD.grip)?.box as Box<T> | undefined) ?? null;
    }

    /** 整台重擺：一盒一盒剛好放在該在的高度，不用等它們落定 */
    fill(items: readonly { item: T; size: Size }[]): void {
        for (const b of this.boxes) this.world.removeBody(b.body);
        this.boxes = [];
        this.grips = [];
        const nth = { small: 0, big: 0 };
        for (const { item, size } of items) {
            const { half, spots } = SIZES[size];
            const spot = spots[nth[size]++];
            if (!spot) continue;
            const [x, z, up] = spot;
            this.put(item, size, x + this.rng.range(-0.003, 0.003), BED_Y + half.y * (1 + up * 2), z + this.rng.range(-0.006, 0.006), this.rng.range(-0.05, 0.05)).sleep();
        }
    }
    private put(item: T, size: Size, x: number, y: number, z: number, turn: number): Body {
        const { half, kg } = SIZES[size];
        const body = new Body({ mass: kg, material: this.stuff.box, shape: new Block(new Vec3(half.x, half.y, half.z)), linearDamping: 0.05, angularDamping: 0.12, allowSleep: true, sleepSpeedLimit: 0.05, sleepTimeLimit: 0.4 });
        body.position.set(x, y, z);
        body.quaternion.setFromAxisAngle(new Vec3(0, 1, 0), turn);
        // 一擺好就睡著的盒子，cannon 不會自己重算它佔的範圍，還以為它在原點，爪子就直接穿過去
        body.aabbNeedsUpdate = true;
        this.world.addBody(body);
        this.boxes.push({ item, size, body });
        return body;
    }
    /** 從上面掉一盒下來，挑它那一區最矮的地方 */
    add(item: T, size: Size): void {
        const { half, spots } = SIZES[size];
        const topAt = (x: number, z: number) => Math.max(BED_Y, ...this.boxes.filter(({ body: { position: p } }) => Math.hypot(p.x - x, p.z - z) < half.x * 2).map((b) => b.body.position.y + SIZES[b.size].half.x));
        const [x, z] = spots.map(([sx, sz]) => [sx, sz, topAt(sx, sz)] as const).sort((a, b) => a[2] - b[2])[0]!;
        // 好幾盒一起補的時候，一盒比一盒高，才不會疊在一起出現
        const above = this.boxes.filter((b) => b.body.position.y > DROP_Y - 0.05).length;
        this.put(item, size, x, DROP_Y + above * 0.14, z, this.rng.range(-0.3, 0.3));
    }

    /** 貼著牆、爪子伸不進去的盒子，拿起來從上面放回好夾的地方。`all`：靠在洞口邊的平常留著，那是玩家辛苦弄過去的 */
    rescue(all = false): void {
        const lost = this.boxes.filter(({ body: { position: p } }) => (Math.abs(p.x) > WALLED.x || p.z > WALLED.z) && (all || p.x > HOLE.x + HOLE.half + 0.03 || p.z < HOLE.z - HOLE.half - 0.03));
        for (const { body } of lost) this.world.removeBody(body);
        this.boxes = this.boxes.filter((b) => !lost.includes(b));
        for (const { item, size } of lost) this.add(item, size);
    }

    start(strong: boolean): boolean {
        if (this.busy || !this.boxes.length) return false;
        this.phase = 'steer';
        this.stick = { x: 0, z: 0 };
        this.strong = strong;
        this.t = 0;
        return true;
    }
    /** 搖桿推到哪裡，-1 到 1 */
    steer(x: number, z: number): void {
        const far = Math.max(1, Math.hypot(x, z));
        this.stick = { x: x / far, z: z / far };
    }
    /** 那顆大鈕：先是下爪，下到一半再按就是提早收 */
    press(): void {
        if (this.phase === 'steer') this.go('down', 'drop');
        else if (this.phase === 'down') this.go('shut', 'touch');
    }
    drain(): ClawEvent[] {
        const list = this.out;
        this.out = [];
        return list;
    }

    tick(ms: number): void {
        if (this.still) return;
        this.left = Math.min(0.1, this.left + ms / 1000);
        while (this.left >= STEP) {
            this.left -= STEP;
            this.step();
        }
    }

    private go(phase: ClawPhase, event?: ClawEvent): void {
        this.phase = phase;
        this.t = 0;
        if (event) this.out.push(event);
    }
    private drive(x: number, z: number, dt: number, rate: number = SPEED.push): void {
        const { car, vel } = this;
        const more = rate * dt;
        vel.x += clamp(x - vel.x, -more, more);
        vel.z += clamp(z - vel.z, -more, more);
        for (const k of ['x', 'z'] as const) {
            const next = car[k] + vel[k] * dt;
            car[k] = clamp(next, -REACH[k], REACH[k]);
            if (car[k] !== next) vel[k] = 0;
        }
    }

    private step(): void {
        const dt = STEP;
        this.t += dt * 1000;
        const { hub, phase, stick } = this;
        if (phase === 'steer') this.drive(stick.x * SPEED.go, stick.z * SPEED.go, dt);
        else if (phase !== 'home') this.drive(0, 0, dt, 5);

        if (phase === 'down') {
            this.rope += SPEED.down * dt;
            // 繩子鬆了：爪子已經踩在東西上
            const taut = this.anchorGap();
            if (taut < -0.02 || this.lowest() < BED_Y + 0.004) this.go('shut', 'touch');
        } else if (phase === 'shut') {
            this.close(dt);
            if (this.t >= MS.shut + MS.hold) {
                this.grab();
                this.go('up', this.held ? 'lift' : undefined);
            }
        } else if (phase === 'up') {
            // 勾到東西先輕輕拉著，拉不動才越拉越用力：一下子繃太緊，鬆開會整支彈上去
            if (this.anchorGap() < 0.01 + Math.max(0, this.t - 1200) * 3e-5) this.rope = Math.max(TOP_L, this.rope - SPEED.up * dt);
            if (this.t > 4000) this.grips = [];
            if (this.rope <= TOP_L) this.go(this.strong ? 'home' : 'loose');
        } else if (phase === 'loose') {
            if (this.grips.length) {
                this.grips = [];
                this.out.push('slip');
            }
            for (let i = 0; i < 3; i++) this.open[i] = Math.min(1, this.open[i]! + dt * 6);
            if (this.t > MS.loose) this.go('home');
        } else if (phase === 'home') {
            const [dx, dz] = [HOLE.x - this.car.x, HOLE.z - this.car.z];
            const far = Math.hypot(dx, dz);
            const v = Math.min(SPEED.home, far * 5 + 0.02);
            this.drive(far ? (dx / far) * v : 0, far ? (dz / far) * v : 0, dt);
            // 強爪等晃完了再放
            const calm = Math.hypot(hub.position.x - HOLE.x, hub.position.z - HOLE.z) < 0.03 && Math.hypot(hub.velocity.x, hub.velocity.z) < 0.12;
            if (far < 0.004 && (!this.grips.length || calm || this.t > 5000)) this.go('open');
        } else if (phase === 'open') {
            this.grips = [];
            for (let i = 0; i < 3; i++) this.open[i] = Math.min(1, this.open[i]! + dt * 5);
            if (this.t > MS.open) {
                // 投滿了還是夾不到，可能是剩下的都卡在牆邊
                if (this.strong && !this.won.length) this.rescue(true);
                this.go('idle', 'done');
            }
        }
        this.bend();
        this.pull();
        this.hang(dt);
        this.world.step(dt);
        this.count();
    }

    /** 繩子：只會拉、不會推 */
    private anchorGap(): number {
        const { hub, car, rope } = this;
        return Math.hypot(hub.position.x - car.x, hub.position.y - RAIL_Y, hub.position.z - car.z) - rope;
    }
    private hang(dt: number): void {
        const { hub, car, vel } = this;
        const [dx, dy, dz] = [car.x - hub.position.x, RAIL_Y - hub.position.y, car.z - hub.position.z];
        const far = Math.hypot(dx, dy, dz);
        const gap = far - this.rope;
        const [nx, ny, nz] = [dx / far, dy / far, dz / far];
        if (gap > 0) {
            const away = (vel.x - hub.velocity.x) * nx - hub.velocity.y * ny + (vel.z - hub.velocity.z) * nz;
            const f = Math.max(0, gap * 1800 + away * 32);
            hub.applyForce(new Vec3(nx * f, ny * f, nz * f));
        }
        // 爪子順著繩子歪；繩子鬆的時候慢慢站直
        const want = gap > -0.004 ? new Quaternion().setFromVectors(new Vec3(0, 1, 0), new Vec3(nx, ny, nz)) : new Quaternion();
        this.lean.slerp(want, Math.min(1, dt * 18), this.lean);
        hub.quaternion.copy(this.lean);
    }
    /** 照張多開擺好爪子的形狀 */
    private bend(): void {
        for (let i = 0; i < 3; i++) {
            const a = turned(i);
            BEADS.forEach(([foot, down], k) => {
                const { out, y } = prongAt(this.open[i]!, foot, -down);
                this.hub.shapeOffsets[i * BEADS.length + k + 1]!.set(Math.sin(a) * out, y, Math.cos(a) * out);
            });
        }
        this.hub.updateBoundingRadius();
        this.hub.aabbNeedsUpdate = true;
    }
    private tip(i: number): Vec3 {
        return this.hub.pointToWorldFrame(this.hub.shapeOffsets[(i + 1) * BEADS.length]!);
    }
    private lowest(): number {
        return Math.min(...[0, 1, 2].map((i) => this.tip(i).y)) - PRONG.tip;
    }
    /** 爪尖碰到哪一盒的側面 */
    private touching(i: number, slack: number): Box | null {
        const tip = this.tip(i);
        for (const box of this.boxes) {
            if (tip.distanceTo(box.body.position) > box.body.boundingRadius + PRONG.tip + slack) continue;
            const p = box.body.pointToLocalFrame(tip);
            const { half } = SIZES[box.size];
            const over = [Math.abs(p.x) - half.x, Math.abs(p.y) - half.y, Math.abs(p.z) - half.z] as const;
            const most = Math.max(...over);
            if (most > PRONG.tip + slack || Math.hypot(...over.map((v) => Math.max(0, v))) > PRONG.tip + slack) continue;
            const axis = over.indexOf(most);
            const n = box.body.vectorToWorldFrame(new Vec3(axis === 0 ? Math.sign(p.x) : 0, axis === 1 ? Math.sign(p.y) : 0, axis === 2 ? Math.sign(p.z) : 0));
            // 踩在盒子頂上的不算抓到
            if (n.y < 0.7) return box;
        }
        return null;
    }
    /** 第 `i` 支再收就會壓進盒子裡：桿子中間頂到了也算 */
    private blocked(i: number): boolean {
        const a = turned(i);
        const inward = new Vec3(-Math.sin(a), 0, -Math.cos(a));
        // 擋板也要算：硬收會卡在擋板裡，爪子拉不上來
        const close = [...this.boxes.map((b) => b.body), ...this.solids].filter((b) => b.position.distanceTo(this.hub.position) < b.boundingRadius + this.hub.boundingRadius);
        return BEADS.some((_, k) => {
            const at = this.hub.pointToWorldFrame(this.hub.shapeOffsets[i * BEADS.length + k + 1]!);
            return close.some((body) => {
                const half = (body.shapes[0] as Block).halfExtents;
                if (at.distanceTo(body.position) > Math.hypot(half.x, half.y, half.z) + ARM_R) return false;
                const p = body.pointToLocalFrame(at);
                const near = new Vec3(clamp(p.x, -half.x, half.x), clamp(p.y, -half.y, half.y), clamp(p.z, -half.z, half.z));
                const out = p.vsub(near);
                const far = out.length();
                if (far > ARM_R + 0.001) return false;
                return far < 1e-6 || body.vectorToWorldFrame(out).dot(inward) < -0.35 * far;
            });
        });
    }
    /** 收爪子：碰到盒子的那一支就停在那裡 */
    private close(dt: number): void {
        for (let i = 0; i < 3; i++) if (!this.touching(i, 0.001) && !this.blocked(i)) this.open[i] = Math.max(0, this.open[i]! - (dt * 1000) / MS.shut);
    }
    /** 收完了，看哪幾支抓著同一盒：兩支以上拎得起來，一支只能拖 */
    private grab(): void {
        const on = [0, 1, 2].flatMap((i) => {
            const box = this.touching(i, this.strong ? 0.02 : 0.006);
            return box ? [{ box, prong: i }] : [];
        });
        this.grips = on.map(({ box, prong }) => ({ box, prong, at: box.body.pointToLocalFrame(this.tip(prong)), limit: this.strong || on.filter((g) => g.box === box).length > 1 ? HOLD.grip : HOLD.drag }));
        for (const { box } of this.grips) box.body.wakeUp();
    }
    private pull(): void {
        const { hub } = this;
        this.grips = this.grips.filter(({ box, prong, at, limit }) => {
            const { body } = box;
            const from = body.pointToWorldFrame(at);
            const to = this.tip(prong);
            const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
            const far = Math.hypot(dx, dy, dz);
            if (far > HOLD.stretch) return false;
            const v = body.getVelocityAtWorldPoint(from, new Vec3());
            const f = new Vec3(dx * 260 + (hub.velocity.x - v.x) * 2, dy * 260 + (hub.velocity.y - v.y) * 2, dz * 260 + (hub.velocity.z - v.z) * 2);
            const big = f.length();
            if (big > limit) f.scale(limit / big, f);
            const arm = from.vsub(body.position);
            body.applyForce(f, arm);
            hub.applyForce(f.scale(-1));
            return true;
        });
    }
    /** 掉進洞裡的收走 */
    private count(): void {
        for (const b of this.boxes) {
            if (b.body.position.y > FALLEN_Y) continue;
            this.world.removeBody(b.body);
            this.boxes = this.boxes.filter((o) => o !== b);
            this.grips = this.grips.filter((g) => g.box !== b);
            this.won.push(b.item);
            this.out.push('won');
        }
    }
    /** 掉進洞裡、還沒拿走的 */
    readonly won: T[] = [];
}
