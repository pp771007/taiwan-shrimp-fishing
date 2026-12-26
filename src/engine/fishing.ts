/**
 * 釣一隻蝦的整個過程：下竿 → 等 → 浮標劇本 → 揚竿 → 拉扯 → 上岸。
 * 不碰畫面。畫面每一格讀 `float`、`load`、`fight` 來畫，發生了什麼從 `events` 拿。
 */
import {
    BALANCE_SETTLE_MS, BALANCE_TANGLE_MAX, COLORFUL, COLORS, COLOR_CHANCE, SPECIES, depthOf, speciesOf,
    type Bait, type BaitId, type ColorId, type Depth, type DrinkId, type Hook, type Rig, type Rod, type Species, type SpeciesId,
} from './balance.ts';
import { clampCast, type Pool, type Seat } from './pool.ts';
import { clamp, type Rng } from './rng.ts';

export interface Catch {
    species: SpeciesId;
    g: number;
    color?: ColorId;
}

export type Phase = 'ready' | 'flying' | 'soak' | 'bite' | 'fight' | 'landed' | 'busy';
export type BeatKind = 'nibble' | 'rest' | 'fake' | 'carry' | 'take' | 'dive' | 'brush';
/** 鉤得多牢：掛嘴邊、勾好、整個吞、勾到身體 */
export type Grade = 'shallow' | 'solid' | 'deep' | 'snag';
export type MissWhy = 'early' | 'carry' | 'brush';
export type LoseWhy = 'burst' | 'slip';

export interface Beat {
    kind: BeatKind;
    ms: number;
    amp: number;
    /** 往哪邊滑：-1 左、1 右（從座位看過去） */
    dir: number;
}

export type FishEvent =
    | { type: 'cast' | 'splash' | 'reel' | 'jig' | 'spook' | 'tangle' | 'noodle' | 'stolen' | 'dissolved' | 'cut' | 'left' | 'second' | 'flick' | 'claw' }
    | { type: 'beat'; kind: BeatKind }
    | { type: 'miss'; why: MissWhy }
    | { type: 'hooked'; grade: Grade; double: boolean; color: ColorId | null }
    | { type: 'lose'; why: LoseWhy; species: SpeciesId }
    | { type: 'landed'; catches: Catch[] };

/** 下這一竿時的裝備與狀態，由外面（一局）提供 */
export interface FishingEnv {
    seat: Seat;
    rod: Rod;
    hook: Hook;
    rig: Rig;
    bait: Bait;
    depth: Depth;
    /** 用問的：線已經在水裡才喝，也要馬上有用 */
    drink: () => DrinkId | null;
    /** 烤蝦吃飽 0–3 */
    fullness: number;
    rank: number;
    /** 0 第一次玩 … 1 老手：訊號多複雜 */
    seasoned: number;
    /** 下一隻指定是誰（彩帶蝦、蝦王） */
    lure: SpeciesId | null;
    /** 旁邊的人搶走多少，1 = 沒影響 */
    crowd: (x: number, z: number) => number;
    /** 跟別人的線纏在一起（炒米粉）的機率 */
    noodle: (x: number, z: number) => number;
}

export interface FloatPose {
    /** 沉下去多少：0 平穩、1 穩穩吃住、2 整支不見 */
    sink: number;
    /** 橫著滑了多少公尺（座位的左右） */
    slide: number;
    shake: number;
    glow: boolean;
}

export interface Fight {
    catches: Catch[];
    grade: Grade;
    /** 拉起來多少 0 → 1 */
    lift: number;
    /** 線多緊；超過 `breakAt` 就噴蝦 */
    tension: number;
    breakAt: number;
    /** 正在彈尾巴；快要彈了 */
    flicking: boolean;
    warning: boolean;
    flickLeft: number;
    untilFlick: number;
    slackMs: number;
    strength: number;
    ms: number;
}

const FLY_MS = 620;
const TANGLE_MS = 2800;
const REEL_MS = 450;
const MISS_MS = 850;
const CUT_MS = 2200;
const STOLEN_MS = 1000;
/** 普通的餌、普通的點，平均等這麼久 */
const WAIT_MS = 6200;
const WAIT_SPREAD = [0.5, 1.5] as const;
const JIG_GOOD_GAP_MS = 2600;
const JIG_GAIN = 0.14;
const JIG_SPOOK_MS = 1600;
/** 沉到底、停住要這麼久；比這更早拉只會掛在嘴邊 */
export const SETTLE_MS = 420;
const TAKE_MS = [2700, 4200] as const;
const DIVE_MS = [1500, 2300] as const;
const HOLD_SPOOK_MS = 520;
const HOLD_NOTICE_MS = 1300;
const FLICK_WARN_MS = 300;
const SLIP_MS = 1500;
/** 連續落空幾次之後開始放水、再幾次放到最多 */
const MERCY_AFTER = 2;
const MERCY_FULL = 3;
/** 在這個範圍裡再下竿算同一個點，聚好的蝦還在 */
const SAME_SPOT_M = 0.55;

const smooth = (t: number) => {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
};

export class Fishing {
    phase: Phase = 'ready';
    events: FishEvent[] = [];
    spot = { x: 0, z: 0 };
    fight: Fight | null = null;
    catches: Catch[] = [];
    beat: Beat | null = null;
    beatT = 0;
    /** 繃著線 */
    holding = false;
    streak = 0;
    /** 連續落空幾次 */
    private dry = 0;
    phaseT = 0;
    phaseMs = 0;
    private script: Beat[] = [];
    private hooked: Species[] = [];
    private joinAt = Infinity;
    private waitLeft = 0;
    private soakMs = 0;
    private gatherMs = 0;
    private lastSpot: { x: number; z: number } | null = null;
    private sinceJig = 0;
    private holdMs = 0;
    private slide = 0;
    private tangled: 'tangle' | 'noodle' | null = null;
    private env: FishingEnv | null = null;
    private readonly rng: Rng;
    private readonly pool: Pool;
    private readonly getEnv: () => FishingEnv;

    constructor(rng: Rng, pool: Pool, getEnv: () => FishingEnv) {
        this.rng = rng;
        this.pool = pool;
        this.getEnv = getEnv;
    }

    /** 鉤子上掛的是哪一種 */
    get baited(): BaitId {
        return this.env?.bait.id ?? 'dry';
    }
    /** 蝦王正在這條線附近 */
    get stalked(): boolean {
        return this.env?.lure === 'king' && (this.phase === 'flying' || this.phase === 'soak' || this.phase === 'bite' || this.phase === 'fight');
    }

    /** 0–1：一直釣不到的人，下一隻老實一點、咬久一點、力氣小一點 */
    private get mercy(): number {
        return clamp((this.dry - MERCY_AFTER) / MERCY_FULL, 0, 1);
    }

    /** 第二隻也咬上了 */
    get joined(): boolean {
        if (this.beat?.kind === 'dive') return this.joinAt < Infinity;
        return this.beat?.kind === 'take' && this.beatT >= this.joinAt;
    }

    /** `heldMs`：下竿前按住多久。天秤按不夠久會自己打結 */
    cast(x: number, z: number, heldMs: number): boolean {
        if (this.phase !== 'ready') return false;
        const env = (this.env = this.getEnv());
        this.spot = clampCast(env.seat, env.rod.feet, x, z);
        const hurry = 1 - clamp(heldMs / BALANCE_SETTLE_MS, 0, 1);
        // 蝦王的預兆都出現了，不可以輸給運氣
        this.tangled = env.lure === 'king' ? null : env.rig.balance && this.rng.chance(hurry * BALANCE_TANGLE_MAX) ? 'tangle'
            : this.rng.chance(env.noodle(this.spot.x, this.spot.z)) ? 'noodle' : null;
        this.enter('flying', FLY_MS);
        this.events.push({ type: 'cast' });
        return true;
    }

    /** 抖竿逗蝦：隔一陣子抖一下有用，一直抖會把蝦嚇跑 */
    jig(): void {
        if (this.phase !== 'soak') return;
        this.events.push({ type: 'jig' });
        if (this.sinceJig >= JIG_GOOD_GAP_MS) this.waitLeft *= 1 - JIG_GAIN;
        else {
            this.waitLeft += JIG_SPOOK_MS;
            this.events.push({ type: 'spook' });
        }
        this.sinceJig = 0;
    }

    /** `side`：往上滑時偏左 -1、偏右 1、直直往上 0 */
    strike(side = 0): void {
        if (this.phase === 'soak') {
            this.events.push({ type: 'reel' });
            this.enter('busy', REEL_MS);
            return;
        }
        if (this.phase !== 'bite' || !this.beat) return;
        const { kind, dir } = this.beat;
        if (kind === 'take') {
            const settled = this.beatT >= SETTLE_MS;
            if (!settled && this.rng.chance(0.4)) return this.miss('early');
            return this.hook(settled ? 'solid' : 'shallow');
        }
        if (kind === 'dive') return this.hook('deep');
        if (kind === 'carry') return this.rng.chance(0.28) ? this.hook('shallow') : this.miss('carry');
        if (kind === 'brush') return this.rng.chance(side === -dir ? 0.92 : 0.4) ? this.hook('snag') : this.miss('brush');
        if (kind === 'nibble' && this.hooked[0]?.male && this.rng.chance(0.14)) this.events.push({ type: 'claw' });
        this.miss('early');
    }

    setHold(on: boolean): void {
        this.holding = on;
        if (!on) this.holdMs = 0;
    }

    /** 把上岸的蝦收進網子，回到可以下竿 */
    stow(): Catch[] {
        if (this.phase !== 'landed') return [];
        const got = this.catches;
        this.catches = [];
        this.enter('ready', 0);
        return got;
    }

    /** 換位子、時間到：線收回來，重新來過 */
    reset(): void {
        this.enter('ready', 0);
        this.lastSpot = null;
        this.gatherMs = 0;
    }

    tick(ms: number): void {
        this.phaseT += ms;
        this.sinceJig += ms;
        if (this.holding) this.holdMs += ms;
        switch (this.phase) {
            case 'flying':
                if (this.phaseT >= this.phaseMs) this.splashDown();
                break;
            case 'busy':
                if (this.phaseT >= this.phaseMs) this.enter('ready', 0);
                break;
            case 'soak':
                this.soak(ms);
                break;
            case 'bite':
                this.bite(ms);
                break;
            case 'fight':
                this.struggle(ms);
                break;
        }
    }

    get float(): FloatPose {
        const still: FloatPose = { sink: 0, slide: this.slide, shake: 0, glow: false };
        const env = this.env;
        if (!env) return still;
        if (this.phase === 'soak') return { ...still, sink: this.holding ? -0.25 : 0 };
        if (this.phase !== 'bite' || !this.beat) return still;
        const { kind, ms, amp, dir } = this.beat;
        const t = this.beatT;
        const p = t / ms;
        const scale = amp * depthOf(env.depth).signal * env.rig.clarity;
        const lifted = this.holding ? 0.25 : 0;
        const glow = env.drink() === 'energy' && (kind === 'take' || kind === 'dive');
        const second = this.joined ? 0.55 * (kind === 'dive' ? 1 : smooth((t - this.joinAt) / 320)) : 0;
        switch (kind) {
            case 'nibble': {
                const dips = Math.max(1, Math.round(ms / 330));
                return { sink: scale * 0.42 * Math.max(0, Math.sin(p * Math.PI * 2 * dips)) * (1 - 0.4 * p), slide: this.slide, shake: 1, glow };
            }
            case 'fake':
                return { sink: scale * 0.95 * (p < 0.3 ? p / 0.3 : Math.max(0, 1 - (p - 0.3) / 0.35)), slide: this.slide, shake: 0.6, glow };
            case 'carry':
                return { sink: scale * (0.16 + 0.07 * Math.sin(t / 90)), slide: this.slide, shake: 0.5, glow };
            case 'brush':
                return { sink: scale * 0.05, slide: this.slide, shake: 0.2, glow };
            case 'take':
                return { sink: scale * (smooth(t / 720) + second) - lifted, slide: this.slide, shake: 0.12, glow };
            case 'dive':
                return { sink: scale * (1 + 1.1 * smooth(p) + 0.12 * Math.sin(t / 70) + second), slide: this.slide + dir * 0.05 * p, shake: 0.9, glow };
            default:
                return { ...still, glow };
        }
    }

    /** 竿尾彎多少：繃線時真的咬住才有重量 */
    get load(): number {
        if (this.phase === 'fight' && this.fight) return clamp(0.25 + this.fight.tension * 0.75, 0, 1.25);
        if (!this.holding) return 0;
        const kind = this.phase === 'bite' ? this.beat?.kind : undefined;
        if (kind === 'take') return this.joined ? 0.72 : 0.5;
        if (kind === 'dive') return 0.85;
        if (kind === 'carry') return 0.22;
        return 0.08;
    }

    private enter(phase: Phase, ms: number): void {
        this.phase = phase;
        this.phaseT = 0;
        this.phaseMs = ms;
        // 只有等蝦到吃餌之間可以一直繃著；其他階段手指沒放也要重新按，不然下一隻一靠近就被嚇跑
        if (phase !== 'soak' && phase !== 'bite') this.setHold(false);
        if (phase !== 'bite') this.beat = null;
        if (phase !== 'fight') this.fight = null;
        if (phase === 'ready' || phase === 'flying') this.slide = 0;
    }

    private splashDown(): void {
        this.events.push({ type: 'splash' });
        if (this.tangled) {
            this.events.push({ type: this.tangled });
            this.enter('busy', TANGLE_MS);
            return;
        }
        const near = this.lastSpot && Math.hypot(this.lastSpot.x - this.spot.x, this.lastSpot.z - this.spot.z) < SAME_SPOT_M;
        if (!near) this.gatherMs = 0;
        this.lastSpot = { ...this.spot };
        this.soakMs = 0;
        // 下水後的第一下一定有用；教學就是叫人點這一下
        this.sinceJig = JIG_GOOD_GAP_MS;
        this.waitLeft = WAIT_MS * this.rng.range(...WAIT_SPREAD) * depthOf(this.env!.depth).wait;
        this.enter('soak', 0);
    }

    private soak(ms: number): void {
        const env = this.env!;
        this.soakMs += ms;
        this.gatherMs += ms;
        if (env.bait.dissolveMs && this.soakMs > env.bait.dissolveMs) {
            this.events.push({ type: 'dissolved' });
            this.enter('busy', STOLEN_MS);
            return;
        }
        const gather = env.bait.gather;
        const aroma = env.bait.aroma + (gather ? Math.min(gather.max, (this.gatherMs / 1000) * gather.perSec) : 0);
        const hot = this.pool.density(this.spot.x, this.spot.z, env.rig.reach) * env.crowd(this.spot.x, this.spot.z);
        const lively = 1 + Math.min(0.25, this.streak * 0.05);
        const drink = env.drink() === 'sarsaparilla' ? 1.5 : 1;
        // 開根號：熱點有感，但冷門的地方也不會等到天荒地老
        this.waitLeft -= ms * aroma * Math.sqrt(hot) * lively * drink;
        if (this.waitLeft <= 0) this.startBite();
    }

    private choose(lure: SpeciesId | null): Species {
        if (lure) return speciesOf(lure);
        const env = this.env!;
        const open = SPECIES.filter((s) => s.weight > 0 && s.fromRank <= env.rank);
        return this.rng.weighted(open, (s) => {
            let w = s.weight;
            if (env.bait.bigOnly) w *= s.big ? 3.4 : s.male ? 1.3 : 0.3;
            if (env.bait.id === 'greenTail' && s.weight < 20) w *= 1.7;
            return w;
        });
    }

    private startBite(): void {
        const env = this.env!;
        const rng = this.rng;
        const first = this.choose(env.lure);
        const { mercy } = this;
        const wits = clamp(first.cunning * (0.35 + 0.65 * env.seasoned) + 0.22 * env.seasoned, 0, 1) * (1 - mercy);
        const dir = rng.chance(0.5) ? 1 : -1;
        const beats: Beat[] = [];
        const add = (kind: BeatKind, min: number, max: number, amp = 1) => beats.push({ kind, ms: rng.range(min, max), amp, dir });

        this.hooked = [first];
        this.joinAt = Infinity;

        if (!env.lure && !mercy && env.seasoned > 0.3 && rng.chance(0.07)) {
            add('brush', 900, 1300);
        } else {
            const nibbles = 1 + depthOf(env.depth).noise + rng.int(0, Math.round(wits * 2.4));
            for (let i = 0; i < nibbles; i++) {
                add('nibble', 520, 1050, rng.range(0.75, 1.1));
                add('rest', 260, 720);
                if (rng.chance(wits * 0.42)) {
                    add('fake', 620, 820, rng.range(0.85, 1.05));
                    add('rest', 280, 600);
                }
            }
            if (rng.chance(wits * 0.6 * (first.male ? 1.25 : 0.7))) {
                add('carry', 900, 1700);
                add('rest', 260, 480);
            }
            const linger = (env.drink() === 'tea' ? 1.5 : 1) * (1.18 - 0.42 * wits) * (env.seasoned === 0 ? 1.35 : 1 + 0.35 * mercy);
            const take: Beat = { kind: 'take', ms: rng.range(...TAKE_MS) * linger, amp: 1, dir };
            const double = clamp(env.rig.double * (env.drink() === 'ramune' ? 2 : 1), 0, 0.92);
            if (first.id !== 'king' && rng.chance(double)) {
                this.joinAt = rng.range(700, take.ms * 0.72);
                this.hooked.push(this.choose(null));
                take.ms += 900;
            }
            beats.push(take);
            if (rng.chance(0.34 + 0.2 * wits)) add('dive', ...DIVE_MS);
        }
        this.script = beats;
        this.enter('bite', 0);
        this.nextBeat();
    }

    private nextBeat(): boolean {
        const next = this.script.shift();
        if (!next) return false;
        this.beat = next;
        this.beatT = 0;
        this.events.push({ type: 'beat', kind: next.kind });
        return true;
    }

    private bite(ms: number): void {
        const beat = this.beat!;
        const before = this.beatT;
        const took = beat.kind === 'take' || beat.kind === 'dive';
        // 繃太久蝦子會發現；還沒吃進去就繃，更快嚇跑
        const wary = this.holding && took && this.holdMs > HOLD_NOTICE_MS ? 1.7 : 1;
        this.beatT += ms * wary;
        if (this.holding && !took && beat.kind !== 'brush' && this.holdMs > HOLD_SPOOK_MS) {
            this.events.push({ type: 'spook' }, { type: 'left' });
            this.afterLeave(false);
            return;
        }
        if (beat.kind === 'carry') this.slide += ((beat.dir * ms) / 1000) * 0.16;
        if (beat.kind === 'brush') this.slide += ((beat.dir * ms) / 1000) * 0.42;
        if (beat.kind === 'take' && before < this.joinAt && this.beatT >= this.joinAt) this.events.push({ type: 'second' });
        if (this.beatT < beat.ms) return;
        if (this.nextBeat()) return;
        if (beat.kind === 'dive' && this.rng.chance(0.75 * depthOf(this.env!.depth).cut)) {
            this.empty();
            this.events.push({ type: 'cut' });
            this.enter('busy', CUT_MS);
            return;
        }
        this.events.push({ type: 'left' });
        this.afterLeave(took);
    }

    /** 蝦子走了：餌還在就繼續等，被吃光就收回來 */
    private afterLeave(ate: boolean): void {
        if (ate && !this.rng.chance(this.env!.bait.tough)) {
            this.empty();
            this.events.push({ type: 'stolen' });
            this.enter('busy', STOLEN_MS);
            return;
        }
        this.waitLeft = WAIT_MS * this.rng.range(...WAIT_SPREAD);
        this.enter('soak', 0);
    }

    /** 這一竿沒了 */
    private empty(): void {
        this.streak = 0;
        this.dry++;
    }

    private miss(why: MissWhy): void {
        this.empty();
        this.events.push({ type: 'miss', why });
        this.enter('busy', MISS_MS);
    }

    private hook(grade: Grade): void {
        const env = this.env!;
        const double = this.joined && this.hooked.length > 1;
        const list = double ? this.hooked : this.hooked.slice(0, 1);
        const catches = list.map((s): Catch => {
            const color = COLORFUL.includes(s.id) && this.rng.chance(COLOR_CHANCE) ? this.rng.weighted(COLORS, (c) => c.weight).id : null;
            return { species: s.id, g: Math.round(this.weigh(s)), ...(color && { color }) };
        });
        const gripe = { shallow: 1.12, solid: 1, deep: 0.88, snag: 1.2 }[grade];
        const grip = { shallow: 0.82, solid: 1, deep: 1.14, snag: 0.86 }[grade];
        const strength = Math.max(...list.map((s) => s.strength)) * (double ? 1.16 : 1) * gripe
            * (env.drink() === 'sport' ? 0.72 : 1) * (env.seasoned === 0 ? 0.85 : 1) * (1 - 0.3 * this.mercy);
        this.events.push({ type: 'hooked', grade, double, color: catches.find((c) => c.color)?.color ?? null });
        this.enter('fight', 0);
        this.fight = {
            catches, grade, strength,
            lift: 0.06,
            tension: 0.35,
            breakAt: env.hook.hold * grip,
            flicking: false,
            warning: false,
            flickLeft: 0,
            untilFlick: this.rng.range(700, 1200),
            slackMs: 0,
            ms: 0,
        };
    }

    /** 偏小的多、大的少 */
    private weigh(s: Species): number {
        const [min, max] = s.grams;
        return min + (max - min) * Math.pow(this.rng.next(), 1.5);
    }

    private struggle(ms: number): void {
        const f = this.fight!;
        const env = this.env!;
        const dt = ms / 1000;
        const calm = 1 - 0.09 * env.fullness;
        const lead = speciesOf(f.catches[0]!.species);
        f.ms += ms;

        if (f.flicking) {
            f.flickLeft -= ms;
            if (f.flickLeft <= 0) {
                f.flicking = false;
                f.untilFlick = this.rng.range(...lead.flickEvery) * (f.catches.length > 1 ? 0.8 : 1);
            }
        } else {
            f.untilFlick -= ms;
            if (f.untilFlick <= 0) {
                f.flicking = true;
                f.flickLeft = this.rng.range(...lead.flickFor);
                this.events.push({ type: 'flick' });
            }
        }
        f.warning = !f.flicking && f.untilFlick < FLICK_WARN_MS;

        if (this.holding) {
            f.tension += (f.flicking ? 1.35 : 0.27) * f.strength * env.rod.stress * calm * dt;
            f.lift += ((0.31 * env.rod.lift) / Math.sqrt(f.strength)) * (f.flicking ? 0.25 : 1) * dt;
        } else {
            f.tension -= (f.flicking ? 0.5 : 1.25) * dt;
            f.lift -= (f.flicking ? 0.13 * f.strength : 0.045) * dt;
        }
        f.tension = Math.max(0, f.tension);
        f.lift = Math.max(0, f.lift);
        f.slackMs = f.tension <= 0.02 ? f.slackMs + ms : 0;

        if (f.tension >= f.breakAt) return this.lose('burst');
        if (f.slackMs > SLIP_MS) return this.lose('slip');
        if (f.lift >= 1) {
            this.streak++;
            this.dry = 0;
            this.catches = f.catches;
            this.events.push({ type: 'landed', catches: f.catches });
            this.enter('landed', 0);
        }
    }

    private lose(why: LoseWhy): void {
        this.empty();
        this.events.push({ type: 'lose', why, species: this.fight!.catches[0]!.species });
        this.enter('busy', MISS_MS);
    }
}
