/**
 * 烤蝦：旺火烤得熟，小火只能放著等；油滴下去會竄火，不搬開就焦。
 * 位置都是離烤網正中間幾公尺（`x` 往右、`z` 往自己）。
 */
import { clamp, type Rng } from './rng.ts';

/** 一次烤幾隻，每隻烤得漂亮就一顆星 */
export const GRILL_ROOM = 3;
/** 烤網上放得到蝦的範圍；拖到比 `PLATE_Z` 更靠近自己，就是夾到盤子上 */
export const GRILL_NET = { x: 0.19, z: 0.16 };
export const PLATE_Z = 0.24;
/** 一面 0 生 … `GOOD` 這一段漂亮 … `BURN` 焦掉不能吃 */
export const GOOD = [0.8, 1.2] as const;
export const BURN = 1.6;
/** 在旺火正中間，一面從生到 1 要幾秒（60 克的蝦） */
const SIDE_S = 4;
/** 旺火多大：`core` 裡面最旺，到 `edge` 就只剩小火 */
export const FIRE = { core: 0.05, edge: 0.13 };
const WEAK = 0.3;
/** 小火最多烤到這裡，不會熟也不會焦 */
const WEAK_CAP = 0.55;
/** 兩隻不能疊在一起 */
const APART = 0.105;
/** 竄火：先冒火星，再燒起來 */
const FLARE_FIRST_MS = [4500, 6500] as const;
const FLARE_EVERY_MS = [4000, 6000] as const;
export const SPARK_MS = 1000;
export const FLAME_MS = 1600;
const FLAME = 4;
/** 竄完火，那一塊炭燒光了，換別的地方旺。滑過去的快慢：一秒幾公尺 */
const DRIFT = 0.25;
const SPOTS = [{ x: 0.07, z: 0.07 }, { x: -0.08, z: 0.06 }, { x: -0.09, z: -0.07 }, { x: 0.09, z: -0.06 }, { x: 0, z: 0 }] as const;
/** 炭燒多久開始變弱、多久全熄 */
const FADE_MS = 27_000;
const OUT_MS = 38_000;

export interface GrillShrimp {
    x: number;
    z: number;
    /** 哪一面朝下 */
    down: 0 | 1;
    heat: [number, number];
    /** 夾在半空中，火烤不到 */
    held: boolean;
    /** 在盤子上，或是焦掉丟了 */
    off: 'plate' | 'burnt' | null;
}
export type GrillEvent = { type: 'spark' | 'flame' | 'out' } | { type: 'burnt'; i: number };
export type SideLook = 'raw' | 'good' | 'over';

export const sideLook = (heat: number): SideLook => (heat < GOOD[0] ? 'raw' : heat <= GOOD[1] ? 'good' : 'over');
/** 兩面都烤得剛好 */
export const isPretty = (s: GrillShrimp) => s.off !== 'burnt' && s.heat.every((h) => sideLook(h) === 'good');

export class Grill {
    readonly list: GrillShrimp[];
    readonly fire: { x: number; z: number } = { ...SPOTS[0] };
    ms = 0;
    /** 冒火星、燒起來各還剩多久 */
    sparkMs = 0;
    flameMs = 0;
    events: GrillEvent[] = [];
    private readonly rng: Rng;
    private readonly slow: number[];
    private flareAt: number;
    private next: { x: number; z: number } = SPOTS[0];
    private touched = false;

    constructor(grams: readonly number[], rng: Rng) {
        this.rng = rng;
        // 大隻的熟得慢
        this.slow = grams.map((g) => clamp(Math.cbrt(g / 60), 0.85, 1.5));
        this.list = grams.map((_, i) => ({ x: (i - (grams.length - 1) / 2) * 0.15, z: -0.12, down: 0, heat: [0, 0], held: false, off: null }));
        this.flareAt = rng.range(...FLARE_FIRST_MS);
    }

    /** 炭還有多旺 1 … 0 */
    get power(): number {
        return clamp((OUT_MS - this.ms) / (OUT_MS - FADE_MS), 0, 1);
    }
    /** 全部離開烤網，或是炭熄了 */
    get over(): boolean {
        return this.ms >= OUT_MS || this.list.every((s) => s.off);
    }
    /** 還沒翻、也還沒熟：可以放回網子 */
    get fresh(): boolean {
        return !this.touched && this.list.every((s) => s.heat[0] < GOOD[0]);
    }
    /** 這個位置有多旺 0 小火 … 1 旺火 */
    hotAt(x: number, z: number): number {
        const k = clamp((FIRE.edge - Math.hypot(x - this.fire.x, z - this.fire.z)) / (FIRE.edge - FIRE.core), 0, 1);
        return k * k * (3 - 2 * k);
    }

    /** 夾起來。不在烤網上的夾不動 */
    lift(i: number): boolean {
        const s = this.list[i]!;
        if (s.off || this.over) return false;
        s.held = true;
        return true;
    }
    /** 放下。放在靠自己這邊的盤子上就是烤好了 */
    drop(i: number, x: number, z: number): void {
        const s = this.list[i]!;
        if (!s.held) return;
        s.held = false;
        if (z > PLATE_Z) {
            s.off = 'plate';
            this.touched = true;
            return;
        }
        s.x = x;
        s.z = z;
        this.settle(s);
    }
    flip(i: number): SideLook | null {
        const s = this.list[i]!;
        if (s.off || this.over) return null;
        const look = sideLook(s.heat[s.down]);
        s.down = s.down ? 0 : 1;
        this.touched = true;
        return look;
    }

    tick(ms: number): void {
        if (this.over) return;
        this.ms += ms;
        this.burnCoal(ms);
        const flame = this.flameMs > 0 ? FLAME : 0;
        const dt = ms / 1000;
        this.list.forEach((s, i) => {
            if (s.off || s.held) return;
            const hot = this.hotAt(s.x, s.z);
            const was = s.heat[s.down];
            const rate = (WEAK + (1 - WEAK) * hot + flame * hot) * this.power;
            const now = was + (rate * dt) / (SIDE_S * this.slow[i]!);
            s.heat[s.down] = hot > 0.15 ? now : Math.max(was, Math.min(now, WEAK_CAP));
            if (s.heat[s.down] < BURN) return;
            s.off = 'burnt';
            this.events.push({ type: 'burnt', i });
        });
        if (this.ms >= OUT_MS) this.events.push({ type: 'out' });
    }

    private burnCoal(ms: number): void {
        const far = Math.hypot(this.next.x - this.fire.x, this.next.z - this.fire.z);
        if (far > 0) {
            const k = Math.min(1, (DRIFT * ms) / 1000 / far);
            this.fire.x += (this.next.x - this.fire.x) * k;
            this.fire.z += (this.next.z - this.fire.z) * k;
        }
        if (this.sparkMs > 0) {
            this.sparkMs -= ms;
            if (this.sparkMs > 0) return;
            this.flameMs = FLAME_MS;
            this.events.push({ type: 'flame' });
        } else if (this.flameMs > 0) {
            this.flameMs -= ms;
            if (this.flameMs > 0) return;
            this.next = this.rng.pick(SPOTS.filter((s) => s !== this.next));
            this.flareAt = this.ms + this.rng.range(...FLARE_EVERY_MS);
        } else if (this.ms >= this.flareAt && this.ms < FADE_MS) {
            this.sparkMs = SPARK_MS;
            this.events.push({ type: 'spark' });
        }
    }

    /** 不出烤網，也不疊在別隻上面：一圈一圈往外找最近的空位 */
    private settle(s: GrillShrimp): void {
        const [x, z] = [s.x, s.z];
        const others = this.list.filter((o) => o !== s && !o.off && !o.held);
        for (let r = 0; r < 0.6; r += 0.01) for (let k = 0; k < 16; k++) {
            const a = (k * Math.PI) / 8;
            s.x = clamp(clamp(x, -GRILL_NET.x, GRILL_NET.x) + Math.cos(a) * r, -GRILL_NET.x, GRILL_NET.x);
            s.z = clamp(clamp(z, -GRILL_NET.z, GRILL_NET.z) + Math.sin(a) * r, -GRILL_NET.z, GRILL_NET.z);
            if (others.every((o) => Math.hypot(o.x - s.x, o.z - s.z) >= APART)) return;
        }
    }
}
