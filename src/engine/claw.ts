/**
 * 夾娃娃機。按住往右、放開就停，再按住往裡面、放開就下去夾。
 * 全看對得多準，沒有運氣：正中間的夾得回來，偏一點的半路掉下來（掉的地方離洞口比較近，下一次更好夾），太偏的夾不起來。
 * 座標是機台裡面的公尺：x 往右、z 往外，洞口在左前方
 */
import { CLAW } from './balance.ts';
import type { Skin } from './deeds.ts';
import { clamp, type Rng } from './rng.ts';

export const HOLE = { x: -0.25, z: 0.2 } as const;
/** 爪子走得到哪裡 */
export const REACH = { x: 0.29, z: -0.25 } as const;
/** 盒子一半多大 */
export const BOX = { x: 0.062, z: 0.045 } as const;
/** 一秒走多少公尺；夾完回洞口的時候快一點 */
const SPEED = { go: 0.15, home: 0.34 };
const MS = { down: 900, shut: 420, up: 900, open: 520 };
/** 盒子擺的地方 */
const SPOTS = [{ x: 0.0, z: -0.06 }, { x: 0.2, z: 0.1 }, { x: 0.19, z: -0.17 }] as const;

export interface Box {
    item: Skin;
    x: number;
    z: number;
    turn: number;
}
/** idle：等投幣。right／back：等著按或正在走。其他的自己跑完 */
export type ClawPhase = 'idle' | 'right' | 'back' | 'down' | 'shut' | 'up' | 'home' | 'open';
export type ClawEvent = 'go' | 'stop' | 'touch' | 'lift' | 'slip' | 'won' | 'lost';

export class Claw {
    x: number = HOLE.x;
    z: number = HOLE.z;
    /** 0 在上面，1 到底 */
    low = 0;
    /** 0 張開，1 夾緊 */
    grip = 0;
    phase: ClawPhase = 'idle';
    held: Box | null = null;
    boxes: Box[] = [];
    /** 剛剛偏了多少（公尺），還沒夾過是 `null` */
    off: number | null = null;
    private pressing = false;
    private t = 0;
    /** 這一次保證夾得到 */
    private sure = false;
    /** 夾得多牢：回洞口的路走到幾成才掉 */
    private keeps = 0;
    private from = { x: 0, z: 0 };
    private out: ClawEvent[] = [];

    constructor(items: readonly Skin[], private readonly rng: Rng) {
        this.stock(items);
    }

    /** 還沒夾走的擺進去，已經在裡面的不動 */
    stock(items: readonly Skin[]): void {
        const same = (a: Skin, b: Skin) => a.kind === b.kind && a.id === b.id;
        this.boxes = this.boxes.filter((b) => items.some((i) => same(i, b.item)));
        for (const item of items) {
            if (this.boxes.length >= SPOTS.length) break;
            if (this.boxes.some((b) => same(b.item, item))) continue;
            const spot = SPOTS.find((s) => this.boxes.every((b) => Math.hypot(b.x - s.x, b.z - s.z) > 0.13));
            if (!spot) break;
            this.boxes.push({ item, x: spot.x + this.rng.range(-0.03, 0.03), z: spot.z + this.rng.range(-0.025, 0.025), turn: this.rng.range(-0.3, 0.3) });
        }
    }

    get busy(): boolean {
        return this.phase !== 'idle';
    }
    /** 輪到玩家按 */
    get waiting(): boolean {
        return this.phase === 'right' || this.phase === 'back';
    }
    /** 正在按著走 */
    get moving(): boolean {
        return this.waiting && this.pressing;
    }

    start(sure: boolean): boolean {
        if (this.busy || !this.boxes.length) return false;
        Object.assign(this, { phase: 'right', sure, pressing: false, off: null });
        return true;
    }
    press(on: boolean): void {
        if (!this.waiting || on === this.pressing) return;
        this.pressing = on;
        this.out.push(on ? 'go' : 'stop');
        if (!on) this.next();
    }
    drain(): ClawEvent[] {
        const list = this.out;
        this.out = [];
        return list;
    }

    private next(): void {
        this.pressing = false;
        this.t = 0;
        this.phase = this.phase === 'right' ? 'back' : 'down';
    }
    /** 夾到底的那一刻：對得多準，決定夾得多牢 */
    private grab(): void {
        const near = this.boxes.map((box) => ({ box, d: Math.hypot(box.x - this.x, box.z - this.z) })).sort((a, b) => a.d - b.d)[0];
        this.off = near?.d ?? null;
        if (!near || near.d > (this.sure ? CLAW.sureM : CLAW.missM)) return;
        this.held = near.box;
        this.keeps = this.sure ? 1 : clamp(1 - (near.d - CLAW.holdM) / (CLAW.missM - CLAW.holdM), 0.12, 1);
        // 夾住了會往爪子中間靠過來
        Object.assign(near.box, { x: this.x, z: this.z });
    }
    private slip(): void {
        const box = this.held!;
        this.held = null;
        // 掉在別的盒子上會滾到旁邊
        for (const other of this.boxes) {
            const [dx, dz] = [box.x - other.x, box.z - other.z];
            const d = Math.hypot(dx, dz);
            if (other === box || d > 0.12) continue;
            box.x = clamp(other.x + (d ? dx / d : 1) * 0.12, HOLE.x + 0.13, REACH.x);
            box.z = clamp(other.z + (d ? dz / d : 0) * 0.12, REACH.z, HOLE.z);
        }
        this.out.push('slip');
    }

    tick(ms: number): void {
        if (this.phase === 'idle') return;
        const step = (SPEED.go * ms) / 1000;
        if (this.phase === 'right' || this.phase === 'back') {
            if (!this.pressing) return;
            if (this.phase === 'right') this.x = Math.min(REACH.x, this.x + step);
            else this.z = Math.max(REACH.z, this.z - step);
            // 走到底自己停
            if (this.phase === 'right' ? this.x >= REACH.x : this.z <= REACH.z) this.press(false);
            return;
        }
        this.t += ms;
        if (this.phase === 'down') {
            this.low = Math.min(1, this.t / MS.down);
            if (this.low >= 1) this.enter('shut', 'touch');
        } else if (this.phase === 'shut') {
            this.grip = Math.min(1, this.t / MS.shut);
            if (this.grip < 1) return;
            this.grab();
            this.enter('up', this.held ? 'lift' : null);
        } else if (this.phase === 'up') {
            this.low = Math.max(0, 1 - this.t / MS.up);
            if (this.low > 0) return;
            this.from = { x: this.x, z: this.z };
            this.enter('home', null);
        } else if (this.phase === 'home') {
            const far = Math.hypot(this.from.x - HOLE.x, this.from.z - HOLE.z);
            const k = far ? Math.min(1, ((SPEED.home * this.t) / 1000) / far) : 1;
            this.x = this.from.x + (HOLE.x - this.from.x) * k;
            this.z = this.from.z + (HOLE.z - this.from.z) * k;
            if (this.held) {
                Object.assign(this.held, { x: this.x, z: this.z });
                if (this.keeps < 1 && k >= this.keeps && Math.hypot(this.x - HOLE.x, this.z - HOLE.z) > CLAW.edgeM) this.slip();
            }
            if (k >= 1) this.enter('open', null);
        } else {
            this.grip = Math.max(0, 1 - this.t / MS.open);
            if (this.grip > 0) return;
            const got = this.held;
            this.phase = 'idle';
            if (got) this.boxes = this.boxes.filter((b) => b !== got);
            this.out.push(got ? 'won' : 'lost');
        }
    }
    private enter(phase: ClawPhase, event: ClawEvent | null): void {
        this.phase = phase;
        this.t = 0;
        if (event) this.out.push(event);
    }
}
