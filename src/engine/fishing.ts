/**
 * 釣一隻蝦的整個過程：下竿 → 等 → 浮標劇本 → 揚竿 → 拉扯 → 上岸。
 * 不碰畫面。畫面每一格讀 `float`、`load`、`fight` 來畫，發生了什麼從 `events` 拿。
 */
import {
    BALANCE_SETTLE_MS, BALANCE_TANGLE_MAX, COLORFUL, COLORS, COLOR_CHANCE, SPECIES, depthOf, speciesOf,
    type Bait, type BaitId, type ColorId, type Depth, type DrinkId, type Hook, type MoveKind, type Rig, type Rod, type Species, type SpeciesId,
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
/** 亂抖，或是還沒吃就把線繃住 */
export type SpookWhy = 'jig' | 'hold';
/** 現在該做什麼：拉、輕輕拉、放、撐住、手指往左、往右。秤上的字、教學、模擬都看這一個 */
export type Call = 'pull' | 'soft' | 'let' | 'grip' | 'left' | 'right';

export interface Beat {
    kind: BeatKind;
    ms: number;
    amp: number;
    /** 往哪邊滑：-1 左、1 右（從座位看過去） */
    dir: number;
    /** 走掉之前多久開始抖 */
    edgy?: number;
}

export type FishEvent =
    | { type: 'spook'; why: SpookWhy }
    | { type: 'cast' | 'splash' | 'reel' | 'tangle' | 'noodle' | 'stolen' | 'dissolved' | 'cut' | 'left' | 'claw' }
    /** `good`：抖得剛好，附近的蝦注意到了 */
    | { type: 'jig'; good: boolean }
    /** 第二隻：靠過來了、掉頭走了、也咬上了 */
    | { type: 'mate' | 'mateAway' | 'second' }
    /** 使招；`free` 是夾住的被撐開了 */
    | { type: MoveKind | 'free' }
    /** 釣點聚的蝦被嚇散了 */
    | { type: 'scatter' }
    /** 一直落空，這一隻特別老實 */
    | { type: 'mercy' }
    /** 拉很久了，牠開始沒力 */
    | { type: 'tired' }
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
    /** 會拉一隻了，才有第二隻來湊熱鬧 */
    mates: boolean;
    /** 下一隻指定是誰（彩帶蝦、蝦王） */
    lure: SpeciesId | null;
    /** 停電的時候蝦子以為天黑了，比較敢吃。用問的：線在水裡才停電也算 */
    dark: () => boolean;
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
    /** 正在使的招；`warning` 是快要使 `next` 這一招了 */
    move: MoveKind | null;
    next: MoveKind;
    warning: boolean;
    call: Call;
    moveLeft: number;
    untilMove: number;
    /** 這一輪還要再彈幾下 */
    combo: number;
    /** 往哪邊拖：-1 左、1 右（從座位看過去） */
    dir: number;
    /** 夾住的時候撐了多久 */
    gripMs: number;
    /** 這一招是哪一隻使的 */
    lead: Species;
    frail: number;
    slackMs: number;
    strength: number;
    ms: number;
}

/** 第一隻在吃的時候，旁邊又靠過來的那一隻 */
interface Mate {
    species: Species;
    /** 第一隻開始吃之後多久會到；走到一半掉頭的話是什麼時候 */
    at: number;
    turnAt: number;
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
const TAKE_MS = [2100, 3700] as const;
/** 走掉之前開始不安分 */
const RESTLESS_MS = 1100;
/** 旁邊有別隻來搶，先吃的那隻待不久，而且一開始抖就隨時會走：短的那一頭比人的反應還快，等到抖才拉就是在賭 */
const CROWDED_TAKE_MS = [1700, 4000] as const;
const CROWDED_EDGY_MS = [100, 900] as const;
/** 第二隻要走多久才到、多常走到一半掉頭；都咬上之後至少留這麼久 */
const MATE_MS = [1100, 3700] as const;
const MATE_TURNS = 0.25;
const MATE_HOPS = 3;
const BOTH_MS = 1000;
const DIVE_MS = [1500, 2300] as const;
const HOLD_SPOOK_MS = 520;
/** 使招之前先給看多久；連彈的時候兩下之間隔多久 */
const WARN_MS = 320;
const COMBO_GAP_MS = 190;
const GRIP_MS = 2600;
/** 夾住之後要撐著這麼久才拔得開 */
const GRIP_BREAK_MS = 850;
/** 拉過一半就碰不到池底了 */
const GRIP_BELOW = 0.5;
const RUN_MS = [900, 1400] as const;
/** 照這樣拉，再這麼久就會斷的時候叫人放；鬆到這麼久才會斷，再叫人拉。看到字到手指離開四分之一到半秒，再留一點 */
const SNAP_SOON_MS = 650;
const SNAP_SAFE_MS = 1200;
/** 手指往反方向帶多少才算 */
export const LEAN_ENOUGH = 0.4;
/** 每一招之下，按著與放著：線每秒緊多少、每秒拉起來多少 */
const PULL = {
    calm: { hold: [0.27, 0.37], loose: [-1.25, -0.045] },
    flick: { hold: [1.35, 0.08], loose: [-0.5, -0.06] },
    grip: { hold: [0.4, 0], loose: [-0.8, -0.03] },
    /** 放手也一樣繃著：是牠在拉 */
    run: { hold: [0.6, 0.04], loose: [-0.1, -0.15] },
    /** 拖著跑，但手指帶對了 */
    led: { hold: [0.16, 0.3], loose: [-0.6, -0.06] },
} as const;
const SLIP_MS = 1500;
/**
 * 拉超過這麼久牠就累了，力氣每秒剩下這麼多、最多掉到這裡。
 * 沒有這一條的話，大隻配爛裝備會剛好抵銷：照著字拉十分鐘也上不來
 */
const TIRED_MS = 15_000;
const TIRED_KEEP = 0.94;
const TIRED_LEAST = 0.6;
/** 連續落空超過幾次，接下來的都老實一點，到釣上一隻為止 */
const MERCY_AFTER = 2;
/** 新手的便宜（咬久一點、力氣小一點）在熟到這個程度之前慢慢收掉 */
const EASED_BY = 0.3;
/** 在這個範圍裡再下竿算同一個點，聚好的蝦還在 */
const SAME_SPOT_M = 0.55;
/** 一個點最多聚幾隻；每多一隻，蝦子快多少來、第二隻多常靠過來 */
export const GATHER_MAX = 5;
export const GATHER_SPEED = 0.2;
const GATHER_MATE = 0.05;
/** 停電的時候蝦子多敢吃 */
const DARK_BOLD = 1.5;
/** 雞肝散掉之前多久開始掉屑 */
const CRUMBLE_MS = 5000;

const smooth = (t: number) => {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
};

/** 正在使的招，或是馬上要使的 */
export const doingOf = (f: Fight): MoveKind | null => f.move ?? (f.warning ? f.next : null);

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
    /** 釣點旁邊聚了幾隻：一直中就越聚越多，跑掉一隻全部嚇散 */
    gathered = 0;
    /** 手指往旁邊帶：-1 左 … 1 右 */
    lean = 0;
    /** 連續落空幾次 */
    private dry = 0;
    phaseT = 0;
    phaseMs = 0;
    private script: Beat[] = [];
    private hooked: Species[] = [];
    private second: Mate | null = null;
    /** 第一隻開始吃之後過了多久 */
    private eatMs = 0;
    private waitLeft = 0;
    private soakMs = 0;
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

    /** 1：一直釣不到的人，下一隻老實一點、咬久一點、力氣小一點 */
    private get mercy(): number {
        return this.dry > MERCY_AFTER ? 1 : 0;
    }
    /** 1 第一次玩 … 0 不用再讓了 */
    private get ease(): number {
        return 1 - clamp(this.env!.seasoned / EASED_BY, 0, 1);
    }

    /** 正在吃，不是在試 */
    get eating(): boolean {
        return this.beat?.kind === 'take' || this.beat?.kind === 'dive';
    }
    /** 這一口有沒有第二隻來湊熱鬧，走掉的也算 */
    get mated(): boolean {
        return this.eating && this.second !== null;
    }
    /** 先吃的是哪一種 */
    get eater(): SpeciesId | null {
        return this.eating ? this.hooked[0]!.id : null;
    }
    /** 先吃的那隻快待不住了 */
    get restless(): boolean {
        return this.beat?.kind === 'dive' || (this.beat?.kind === 'take' && this.beat.ms - this.beatT < this.beat.edgy!);
    }
    /** 第二隻也咬上了 */
    get joined(): boolean {
        return this.eating && this.second !== null && this.second.turnAt === Infinity && this.eatMs >= this.second.at;
    }
    /** 靠過來的第二隻：`near` 0 剛看到 … 1 到了。一步一停，走走看看 */
    get mate(): { species: Species; near: number; leaving: boolean } | null {
        const { second: m, eatMs: t } = this;
        if (!m || !this.eating) return null;
        const walked = (ms: number) => {
            const p = clamp(ms / m.at, 0, 1) * MATE_HOPS;
            return Math.min(1, (Math.floor(p) + smooth((p % 1) * 1.7)) / MATE_HOPS);
        };
        const leaving = t >= m.turnAt;
        const near = leaving ? walked(m.turnAt) - (t - m.turnAt) / 900 : walked(t);
        return near < 0 ? null : { species: m.species, near, leaving };
    }
    /** 雞肝快散了：0 還好 … 1 散光 */
    get crumbling(): number {
        const max = this.env?.bait.dissolveMs;
        return max && this.phase === 'soak' ? clamp((this.soakMs - max + CRUMBLE_MS) / CRUMBLE_MS, 0, 1) : 0;
    }
    /** 正在往旁邊拖（或是馬上要拖），而且手指有往反方向帶 */
    get led(): boolean {
        const f = this.fight;
        return f !== null && doingOf(f) === 'run' && this.lean * -f.dir >= LEAN_ENOUGH;
    }

    /** `heldMs`：下竿前按住多久。天秤按不夠久會自己打結 */
    cast(x: number, z: number, heldMs: number): boolean {
        if (this.phase !== 'ready') return false;
        const env = (this.env = this.getEnv());
        this.spot = clampCast(env.seat, env.rod.feet, x, z);
        const last = this.lastSpot;
        if (last && Math.hypot(last.x - this.spot.x, last.z - this.spot.z) >= SAME_SPOT_M) this.scatter();
        this.lastSpot = { ...this.spot };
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
        const good = this.sinceJig >= JIG_GOOD_GAP_MS;
        this.events.push({ type: 'jig', good });
        if (good) this.waitLeft *= 1 - JIG_GAIN;
        else {
            this.waitLeft += JIG_SPOOK_MS;
            this.startle('jig');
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

    /** 時間到：線收回來。人還坐著，續了時間可以接著釣同一個點 */
    reset(): void {
        this.enter('ready', 0);
    }
    /** 離開這張椅子：聚好的蝦和連中都留不住 */
    leave(): void {
        this.reset();
        this.lastSpot = null;
        this.gathered = 0;
        this.streak = 0;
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
        const second = this.joined ? 0.55 * smooth((this.eatMs - this.second!.at) / 320) : 0;
        const restless = kind === 'take' ? smooth((t - ms + this.beat.edgy!) / 200) : 0;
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
                return { sink: scale * (smooth(t / 720) + second - restless * 0.3 * (0.5 + 0.5 * Math.sin(t / 48))) - lifted, slide: this.slide, shake: 0.12 + restless * 0.9, glow };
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
        this.lean = 0;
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
        if (this.mercy) this.events.push({ type: 'mercy' });
        this.soakMs = 0;
        // 下水後的第一下一定有用；教學就是叫人點這一下
        this.sinceJig = JIG_GOOD_GAP_MS;
        this.waitLeft = WAIT_MS * this.rng.range(...WAIT_SPREAD) * depthOf(this.env!.depth).wait;
        this.enter('soak', 0);
    }

    private soak(ms: number): void {
        const env = this.env!;
        const was = this.soakMs;
        this.soakMs += ms;
        if (env.bait.dissolveMs && this.soakMs > env.bait.dissolveMs) {
            this.events.push({ type: 'dissolved' });
            this.enter('busy', STOLEN_MS);
            return;
        }
        const every = env.bait.gatherMs;
        if (every && Math.floor(was / every) !== Math.floor(this.soakMs / every)) this.gather(1);
        const hot = this.pool.density(this.spot.x, this.spot.z) * (env.dark() ? DARK_BOLD : 1);
        const drink = env.drink() === 'sarsaparilla' ? 1.5 : 1;
        // 開根號：熱點有感，但冷門的地方也不會等到天荒地老
        this.waitLeft -= ms * env.bait.aroma * Math.sqrt(hot) * (1 + this.gathered * GATHER_SPEED) * drink;
        if (this.waitLeft <= 0) this.startBite();
    }

    private choose(lure: SpeciesId | null): Species {
        if (lure) return speciesOf(lure);
        const env = this.env!;
        const open = SPECIES.filter((s) => s.weight > 0 && s.fromRank <= env.rank);
        return this.rng.weighted(open, (s) => {
            let w = s.weight;
            if (env.bait.bigOnly) w *= s.big ? 2.9 : s.male ? 1.3 : 0.3;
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
        this.second = null;
        this.eatMs = 0;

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
            const linger = (env.drink() === 'tea' ? 1.5 : 1) * (1.18 - 0.42 * wits);
            const chance = env.drink() === 'ramune' ? 1 : env.rig.mate + this.gathered * GATHER_MATE;
            if (env.mates && first.id !== 'king' && rng.chance(chance)) {
                const at = rng.range(...MATE_MS);
                this.second = { species: this.choose(null), at, turnAt: rng.chance(MATE_TURNS) ? at * rng.range(0.4, 0.8) : Infinity };
                // 旁邊有別隻在搶，牠咬了就走，不會慢慢吞
                beats.push({ kind: 'take', ms: rng.range(...CROWDED_TAKE_MS) * linger, amp: 1, dir, edgy: rng.range(...CROWDED_EDGY_MS) });
            } else {
                beats.push({ kind: 'take', ms: rng.range(...TAKE_MS) * linger * (1 + 0.35 * Math.max(this.ease, mercy)), amp: 1, dir, edgy: RESTLESS_MS });
                if (rng.chance(0.34 + 0.2 * wits)) add('dive', ...DIVE_MS);
            }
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
        const took = this.eating;
        this.beatT += ms;
        // 還沒吃進去就繃線，會把牠嚇跑
        if (this.holding && !took && beat.kind !== 'brush' && this.holdMs > HOLD_SPOOK_MS) {
            this.startle('hold');
            this.events.push({ type: 'left' });
            this.afterLeave(false);
            return;
        }
        if (beat.kind === 'carry') this.slide += ((beat.dir * ms) / 1000) * 0.16;
        if (beat.kind === 'brush') this.slide += ((beat.dir * ms) / 1000) * 0.42;
        if (took) this.approach(ms, beat);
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

    /** 第二隻一步一步靠過來 */
    private approach(ms: number, beat: Beat): void {
        const was = this.eatMs;
        this.eatMs += ms;
        const m = this.second;
        if (!m) return;
        const passed = (at: number) => was < at && this.eatMs >= at;
        if (was === 0) this.events.push({ type: 'mate' });
        if (passed(m.turnAt)) this.events.push({ type: 'mateAway' });
        if (m.turnAt === Infinity && passed(m.at)) {
            this.hooked.push(m.species);
            beat.ms = Math.max(beat.ms, this.beatT + BOTH_MS);
            this.events.push({ type: 'second' });
        }
    }

    /** 嚇到了：聚著的跑掉兩隻 */
    private startle(why: SpookWhy): void {
        this.gathered = Math.max(0, this.gathered - 2);
        this.events.push({ type: 'spook', why });
    }
    /** 全部嚇散，連中也斷了 */
    private scatter(): void {
        this.streak = 0;
        if (this.gathered) this.events.push({ type: 'scatter' });
        this.gathered = 0;
    }

    /** 釣點旁邊多聚幾隻 */
    private gather(n: number): void {
        this.gathered = Math.min(GATHER_MAX, this.gathered + n);
    }

    /** 蝦子走了：餌還在就繼續等，被吃光就收回來 */
    private afterLeave(ate: boolean): void {
        if (ate) this.empty();
        if (ate && !this.rng.chance(this.env!.bait.tough)) {
            this.events.push({ type: 'stolen' });
            this.enter('busy', STOLEN_MS);
            return;
        }
        this.waitLeft = WAIT_MS * this.rng.range(...WAIT_SPREAD);
        this.enter('soak', 0);
    }

    /** 吃了，但沒釣到 */
    private empty(): void {
        this.dry++;
        this.scatter();
    }

    private miss(why: MissWhy): void {
        this.empty();
        this.events.push({ type: 'miss', why });
        this.enter('busy', MISS_MS);
    }

    private hook(grade: Grade): void {
        const env = this.env!;
        const list = this.hooked;
        const double = list.length > 1;
        const catches = list.map((s): Catch => {
            const color = COLORFUL.includes(s.id) && this.rng.chance(COLOR_CHANCE) ? this.rng.weighted(COLORS, (c) => c.weight).id : null;
            return { species: s.id, g: Math.round(this.weigh(s)), ...(color && { color }) };
        });
        const gripe = { shallow: 1.12, solid: 1, deep: 0.88, snag: 1.2 }[grade];
        const grip = { shallow: 0.82, solid: 1, deep: 1.14, snag: 0.86 }[grade];
        const strength = Math.max(...list.map((s) => s.strength)) * (double ? 1.05 : 1) * gripe
            * (env.drink() === 'sport' ? 0.72 : 1) * (1 - 0.15 * this.ease) * (1 - 0.3 * this.mercy);
        this.events.push({ type: 'hooked', grade, double, color: catches.find((c) => c.color)?.color ?? null });
        this.enter('fight', 0);
        this.fight = {
            catches, grade, strength,
            lift: 0.06,
            tension: 0.35,
            breakAt: env.hook.hold * grip,
            move: null,
            next: 'flick',
            warning: false,
            call: 'pull',
            moveLeft: 0,
            untilMove: this.rng.range(700, 1200),
            combo: 0,
            dir: 1,
            gripMs: 0,
            lead: list[0]!,
            frail: Math.max(...list.map((s) => s.frail)),
            slackMs: 0,
            ms: 0,
        };
        this.plan(this.fight, list);
    }

    /** 決定下一招：兩隻的話輪流亂來。剛學的時候只會彈 */
    private plan(f: Fight, list: readonly Species[]): void {
        const { rng } = this;
        f.lead = rng.pick(list);
        const kinds = Object.keys(f.lead.moves) as MoveKind[];
        const able = kinds.filter((k) => k === 'flick' || (this.env!.seasoned > 0 && (k !== 'grip' || f.lift < GRIP_BELOW)));
        f.next = rng.weighted(able, (k) => f.lead.moves[k]!);
        f.dir = rng.chance(0.5) ? 1 : -1;
        f.combo = f.next === 'flick' ? rng.int(...f.lead.combo) : 1;
        this.lean = 0;
    }

    /** 使完一招：連彈的接著彈，不然喘一口氣再想下一招 */
    private rest(f: Fight): void {
        f.move = null;
        if (--f.combo > 0) {
            f.untilMove = COMBO_GAP_MS;
            return;
        }
        this.plan(f, this.hooked);
        f.untilMove = this.rng.range(...f.lead.every) * (this.hooked.length > 1 ? 0.8 : 1);
    }

    private act(f: Fight): void {
        f.move = f.next;
        f.gripMs = 0;
        f.moveLeft = f.move === 'flick' ? this.rng.range(...f.lead.flickFor) : f.move === 'run' ? this.rng.range(...RUN_MS) : GRIP_MS;
        this.events.push({ type: f.move });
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
        if (f.ms <= TIRED_MS && f.ms + ms > TIRED_MS) this.events.push({ type: 'tired' });
        f.ms += ms;
        if (f.ms > TIRED_MS) f.strength = Math.min(f.strength, Math.max(TIRED_LEAST, f.strength * TIRED_KEEP ** dt));

        if (f.move) {
            f.moveLeft -= ms;
            if (f.move === 'grip' && this.holding && (f.gripMs += ms) >= GRIP_BREAK_MS) {
                f.lift += 0.1;
                f.tension *= 0.55;
                this.events.push({ type: 'free' });
                this.rest(f);
            } else if (f.moveLeft <= 0) this.rest(f);
        } else if ((f.untilMove -= ms) <= 0) this.act(f);
        f.warning = !f.move && f.untilMove < WARN_MS;

        const { led } = this;
        const pullOf = (move: MoveKind | null) => PULL[move === 'run' && led ? 'led' : (move ?? 'calm')];
        /** 按著的話，線每秒緊多少 */
        const tighten = (move: MoveKind | null) => pullOf(move).hold[0] * f.strength * (move ? 1 : f.frail) * env.rod.stress * calm;
        const pull = pullOf(f.move);
        if (this.holding) {
            f.tension += tighten(f.move) * dt;
            f.lift += ((pull.hold[1] * env.rod.lift) / Math.sqrt(f.strength)) * dt;
        } else {
            f.tension += pull.loose[0] * dt;
            f.lift += pull.loose[1] * (f.move ? f.strength : 1) * dt;
        }
        f.tension = Math.max(0, f.tension);
        f.lift = Math.max(0, f.lift);
        // 預告的時候就照下一招算，不然牠一使力才叫人放，來不及
        f.call = this.advise(f, ((f.breakAt - f.tension) / Math.max(tighten(f.move), tighten(doingOf(f)))) * 1000);
        // 照著字放手的時候，線鬆了不算他的錯；夾著池底的時候牠自己也動不了，掉不了
        f.slackMs = f.tension <= 0.02 && f.call !== 'let' && f.move !== 'grip' ? f.slackMs + ms : 0;

        if (f.tension >= f.breakAt) return this.lose('burst');
        if (f.slackMs > SLIP_MS) return this.lose('slip');
        if (f.lift >= 1) {
            this.streak++;
            this.gather(f.catches.length);
            this.dry = 0;
            this.catches = f.catches;
            this.events.push({ type: 'landed', catches: f.catches });
            this.enter('landed', 0);
        }
    }

    /** `left`：一直按著的話，再多久會斷 */
    private advise(f: Fight, left: number): Call {
        const doing = doingOf(f);
        if (doing === 'flick' || left < (f.call === 'let' ? SNAP_SAFE_MS : SNAP_SOON_MS)) return 'let';
        if (doing === 'run' && !this.led) return f.dir > 0 ? 'left' : 'right';
        if (doing === 'grip') return 'grip';
        return f.frail > 1 ? 'soft' : 'pull';
    }

    private lose(why: LoseWhy): void {
        this.empty();
        this.events.push({ type: 'lose', why, species: this.fight!.catches[0]!.species });
        this.enter('busy', MISS_MS);
    }
}
