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
export type MissWhy = 'early' | 'fake' | 'carry' | 'brush';
export type LoseWhy = 'burst' | 'slip';

export interface Beat {
    kind: BeatKind;
    ms: number;
    amp: number;
    /** 往哪邊滑：-1 左、1 右（從座位看過去） */
    dir: number;
}

export type FishEvent =
    /** 抖太快，嚇到了 */
    | { type: 'spook' }
    | { type: 'cast' | 'splash' | 'reel' | 'tangle' | 'noodle' | 'stolen' | 'dissolved' | 'cut' | 'claw' }
    /** 走掉了。`ate`：已經吃進去，是沒來得及拉 */
    | { type: 'left'; ate: boolean }
    /** `good`：抖得剛好，附近的蝦注意到了 */
    | { type: 'jig'; good: boolean }
    /** 拉出水面，才看到底下還掛著一隻；`color` 是那一隻的 */
    | { type: 'two'; color: ColorId | null }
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
    | { type: 'hooked'; grade: Grade }
    /** 頭剛離開水面，這時候才看得出是哪一隻、什麼顏色 */
    | { type: 'seen'; color: ColorId | null }
    | { type: 'lose'; why: LoseWhy; species: SpeciesId }
    | { type: 'landed'; ms: number; catches: Catch[] };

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
    /** 下一隻指定是誰（彩帶蝦、鎮店蝦） */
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
    /** 頭離過水了 */
    seen: boolean;
    /** 離過水了：掛了幾隻，這時候才看得到 */
    out: boolean;
    /** 線多緊；超過 `breakAt` 就噴蝦 */
    tension: number;
    breakAt: number;
    /** 正在使的招；`warning` 是快要使 `next` 這一招了 */
    move: MoveKind | null;
    next: MoveKind;
    warning: boolean;
    /** 再按下去就要斷了：線變紅，該放開。畫面、教學、模擬都看這一個 */
    red: boolean;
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

const FLY_MS = 620;
const TANGLE_MS = 2800;
const REEL_MS = 450;
const MISS_MS = 850;
const CUT_MS = 2200;
const STOLEN_MS = 1000;
/** 蝦子拖著浮標走多快 */
const DRAG_MPS = { carry: 0.16, brush: 0.42 } as const;
/** 線吊在竿尾上，越遠越拖不動。直拿的手機上再遠就跑出畫面：等魚的時候鏡頭不能跟，跟了就看不出浮標在動 */
const DRAG_MOST_M = 0.22;
/** 蝦子放開以後，浮標盪回竿尾底下的快慢 */
const DRAG_BACK_RATE = 0.9;
/** 普通的餌、丟在有一群蝦影的地方，平均等這麼久 */
const WAIT_MS = 11_000;
const WAIT_SPREAD = [0.5, 1.5] as const;
/** 蝦影每多一群，快七成；完全沒有蝦影的地方也有路過的，不會等到天荒地老 */
const CROWD_SPEED = 0.7;
/** 喝了沙士 */
const SODA_SPEED = 0.5;
const JIG_GOOD_GAP_MS = 2600;
const JIG_GAIN = 0.14;
const JIG_SPOOK_MS = 1600;
/** 路過絆到線的，拉起來勾到身體的機率 */
const BRUSH_HOOKS = 0.65;
/** 沉到底、停住要這麼久；比這更早拉只會掛在嘴邊 */
export const SETTLE_MS = 420;
/** 短的那一頭：會看浮標的人來得及，看到了還在想的人來不及 */
const TAKE_MS = [1200, 3400] as const;
/** 走掉之前開始不安分 */
const RESTLESS_MS = 1100;
/** 吃得短的也要先停住再抖，不然看不到「沉下去停住」那一刻 */
const RESTLESS_PART = 0.4;
const DIVE_MS = [1500, 2300] as const;
/** 剛開始咬的那一下就按：手指本來是要抖竿，不算揚竿 */
const JUST_BIT_MS = 350;
/** 使招之前先給看多久；連彈的時候兩下之間隔多久 */
const WARN_MS = 320;
const COMBO_GAP_MS = 190;
const GRIP_MS = 2600;
/** 夾住之後要撐著這麼久才拔得開 */
const GRIP_BREAK_MS = 850;
/** 拉過一半就碰不到池底了 */
const GRIP_BELOW = 0.5;
/** 拉到這裡，頭剛離開水面 */
const SEEN_AT = 0.45;
/** 拉到這裡，鉤子整個離水 */
const OUT_AT = 0.55;
const RUN_MS = [900, 1400] as const;
/** 照這樣拉，再這麼久就會斷的時候變紅；鬆到這麼久才會斷，再變回白的。看到紅到手指離開四分之一到半秒，再留一點 */
const SNAP_SOON_MS = 650;
const SNAP_SAFE_MS = 1200;
/** 每一招之下，按著與放著：線每秒緊多少、每秒拉起來多少 */
const PULL = {
    calm: { hold: [0.27, 0.37], loose: [-1.25, -0.045] },
    flick: { hold: [1.35, 0.08], loose: [-0.5, -0.06] },
    grip: { hold: [0.4, 0], loose: [-0.8, -0.03] },
    /** 放開就讓牠拖走一段 */
    run: { hold: [0.75, 0.06], loose: [-0.6, -0.1] },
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
/** 一個點最多聚幾隻；每多一隻，蝦子快多少來 */
export const GATHER_MAX = 5;
export const GATHER_SPEED = 0.2;
/** 喝了彈珠汽水，不管用哪種鉤子都這麼常雙弓：一罐的時間釣得到五隻左右，差不多中一次。再高就變成每罐都換回一罐以上 */
const RAMUNE_DOUBLE = 0.2;
/** 停電的時候蝦子多敢吃 */
const DARK_BOLD = 1.5;
/** 雞肝散掉之前多久開始掉屑 */
const CRUMBLE_MS = 5000;

const smooth = (t: number) => {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
};

/** 正在使的招，或是馬上要使的 */
const doingOf = (f: Fight): MoveKind | null => f.move ?? (f.warning ? f.next : null);

export class Fishing {
    phase: Phase = 'ready';
    events: FishEvent[] = [];
    spot = { x: 0, z: 0 };
    fight: Fight | null = null;
    catches: Catch[] = [];
    beat: Beat | null = null;
    beatT = 0;
    /** 按著，正在拉 */
    holding = false;
    streak = 0;
    /** 釣點旁邊聚了幾隻：一直中就越聚越多，跑掉一隻全部嚇散 */
    gathered = 0;
    /** 連續落空幾次 */
    private dry = 0;
    phaseT = 0;
    phaseMs = 0;
    private script: Beat[] = [];
    private hooked: Species[] = [];
    private waitLeft = 0;
    private soakMs = 0;
    private lastSpot: { x: number; z: number } | null = null;
    private sinceJig = 0;
    private slide = 0;
    /** 池子裡正在倒蝦，還要幾毫秒才會有蝦來咬 */
    private hushMs = 0;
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
    /** 鎮店蝦正在這條線附近 */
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
    /** 雞肝快散了：0 還好 … 1 散光 */
    get crumbling(): number {
        const max = this.env?.bait.dissolveMs;
        return max && this.phase === 'soak' ? clamp((this.soakMs - max + CRUMBLE_MS) / CRUMBLE_MS, 0, 1) : 0;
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
        // 鎮店蝦的預兆都出現了，不可以輸給運氣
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
            // 聚著的跑掉兩隻
            this.gathered = Math.max(0, this.gathered - 2);
            this.events.push({ type: 'spook' });
        }
        this.sinceJig = 0;
    }

    /** 還沒有蝦來，把線收回來換個地方 */
    reel(): void {
        if (this.phase !== 'soak') return;
        this.events.push({ type: 'reel' });
        this.enter('busy', REEL_MS);
    }

    /** 揚竿：勾到了就直接開始拉 */
    strike(): void {
        if (this.phase !== 'bite' || !this.beat || this.phaseT < JUST_BIT_MS) return;
        const { kind } = this.beat;
        if (kind === 'take') {
            const settled = this.beatT >= SETTLE_MS;
            if (!settled && this.rng.chance(0.4)) return this.miss('early');
            return this.hook(settled ? 'solid' : 'shallow');
        }
        if (kind === 'dive') return this.hook('deep');
        if (kind === 'carry') return this.rng.chance(0.28) ? this.hook('shallow') : this.miss('carry');
        if (kind === 'brush') return this.rng.chance(BRUSH_HOOKS) ? this.hook('snag') : this.miss('brush');
        if (kind === 'nibble' && this.hooked[0]?.male && this.rng.chance(0.14)) this.events.push({ type: 'claw' });
        this.miss(kind === 'fake' ? 'fake' : 'early');
    }

    setHold(on: boolean): void {
        this.holding = on;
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

    /** 老闆在倒蝦：這段時間沒有蝦會來咬，餌也先不算泡在水裡，看的人才不用怕錯過 */
    hush(ms: number): void {
        this.hushMs = ms;
    }

    tick(ms: number): void {
        this.phaseT += ms;
        this.sinceJig += ms;
        this.hushMs = Math.max(0, this.hushMs - ms);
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
        if (this.phase !== 'bite' || !this.beat) return still;
        const { kind, ms, amp, dir } = this.beat;
        const t = this.beatT;
        const p = t / ms;
        const scale = amp * depthOf(env.depth).signal * env.rig.clarity;
        const glow = env.drink() === 'energy' && (kind === 'take' || kind === 'dive');
        const restless = kind === 'take' ? smooth((t - ms + Math.min(RESTLESS_MS, ms * RESTLESS_PART)) / 200) : 0;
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
                return { sink: scale * (smooth(t / 720) - restless * 0.3 * (0.5 + 0.5 * Math.sin(t / 48))), slide: this.slide, shake: 0.12 + restless * 0.9, glow };
            case 'dive':
                return { sink: scale * (1 + 1.1 * smooth(p) + 0.12 * Math.sin(t / 70)), slide: this.slide + dir * 0.05 * p, shake: 0.9, glow };
            default:
                return { ...still, glow };
        }
    }

    /** 竿尾彎多少：真的吃進去了，竿尾會跟著點下去 */
    get load(): number {
        if (this.phase === 'fight' && this.fight) return clamp(0.12 + (this.fight.tension / this.fight.breakAt) * 0.9, 0, 1);
        if (!this.eating) return 0;
        return this.beat!.kind === 'dive' ? 0.5 : 0.22 * smooth(this.beatT / 720);
    }

    private enter(phase: Phase, ms: number): void {
        this.phase = phase;
        this.phaseT = 0;
        this.phaseMs = ms;
        this.setHold(false);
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
        if (this.mercy) this.events.push({ type: 'mercy' });
        this.soakMs = 0;
        // 下水後的第一下一定有用；教學就是叫人點這一下
        this.sinceJig = JIG_GOOD_GAP_MS;
        this.wait();
    }

    /** 等下一隻來 */
    private wait(): void {
        this.waitLeft = WAIT_MS * this.rng.range(...WAIT_SPREAD);
        this.enter('soak', 0);
    }

    private soak(ms: number): void {
        const env = this.env!;
        this.slide *= Math.exp((-ms / 1000) * DRAG_BACK_RATE);
        if (this.hushMs > 0) return;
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
        // 各快幾成加起來，不相乘：相乘的話好東西疊在一起，一下水就咬，沒有等的滋味
        const faster = (env.bait.aroma - 1) + (env.rig.reach - 1) + (depthOf(env.depth).speed - 1) + (hot - 1) * CROWD_SPEED + this.gathered * GATHER_SPEED + (env.drink() === 'sarsaparilla' ? SODA_SPEED : 0);
        this.waitLeft -= ms * (1 + faster);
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
            beats.push({ kind: 'take', ms: rng.range(...TAKE_MS) * linger * (1 + 0.35 * Math.max(this.ease, mercy)), amp: 1, dir });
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
        const took = this.eating;
        this.beatT += ms;
        if (beat.kind === 'carry' || beat.kind === 'brush') this.slide += (beat.dir * DRAG_MOST_M - this.slide) * (1 - Math.exp((-ms / 1000) * (DRAG_MPS[beat.kind] / DRAG_MOST_M)));
        if (this.beatT < beat.ms) return;
        if (this.nextBeat()) return;
        if (beat.kind === 'dive' && this.rng.chance(0.75 * depthOf(this.env!.depth).cut)) {
            this.empty();
            this.events.push({ type: 'cut' });
            this.enter('busy', CUT_MS);
            return;
        }
        this.events.push({ type: 'left', ate: took });
        this.afterLeave(took);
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
        this.wait();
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
        // 揚竿這一刻才擲：之前什麼都還沒發生，浮標想洩底也洩不了
        const double = list[0]!.id !== 'king' && this.rng.chance(env.drink() === 'ramune' ? RAMUNE_DOUBLE : env.rig.double);
        if (double) list.push(this.choose(null));
        const catches = list.map((s): Catch => {
            const color = COLORFUL.includes(s.id) && this.rng.chance(COLOR_CHANCE) ? this.rng.weighted(COLORS, (c) => c.weight).id : null;
            return { species: s.id, g: Math.round(this.weigh(s)), ...(color && { color }) };
        });
        const gripe = { shallow: 1.12, solid: 1, deep: 0.88, snag: 1.2 }[grade];
        const grip = { shallow: 0.82, solid: 1, deep: 1.14, snag: 0.86 }[grade];
        const strength = Math.max(...list.map((s) => s.strength)) * (double ? 1.05 : 1) * gripe
            * (env.drink() === 'sport' ? 0.72 : 1) * (1 - 0.15 * this.ease) * (1 - 0.3 * this.mercy);
        this.events.push({ type: 'hooked', grade });
        this.enter('fight', 0);
        this.fight = {
            catches, grade, strength,
            lift: 0.06,
            seen: false,
            out: false,
            tension: 0.35,
            breakAt: env.hook.hold * grip,
            move: null,
            next: 'flick',
            warning: false,
            red: false,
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

        const pullOf = (move: MoveKind | null) => PULL[move ?? 'calm'];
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
        if (!f.seen && f.lift >= SEEN_AT) {
            f.seen = true;
            this.events.push({ type: 'seen', color: f.catches[0]!.color ?? null });
        }
        if (!f.out && f.lift >= OUT_AT) {
            f.out = true;
            if (f.catches.length > 1) this.events.push({ type: 'two', color: f.catches[1]!.color ?? null });
        }
        // 預告的時候就照下一招算，不然牠一使力才變紅，來不及放
        const left = ((f.breakAt - f.tension) / Math.max(tighten(f.move), tighten(doingOf(f)))) * 1000;
        f.red = doingOf(f) === 'flick' || left < (f.red ? SNAP_SAFE_MS : SNAP_SOON_MS);
        // 線紅著放手的時候，鬆了不算他的錯；夾著池底的時候牠自己也動不了，掉不了
        f.slackMs = f.tension <= 0.02 && !f.red && f.move !== 'grip' ? f.slackMs + ms : 0;

        if (f.tension >= f.breakAt) return this.lose('burst');
        if (f.slackMs > SLIP_MS) return this.lose('slip');
        if (f.lift >= 1) {
            this.streak++;
            this.gather(f.catches.length);
            this.dry = 0;
            this.catches = f.catches;
            this.events.push({ type: 'landed', catches: f.catches, ms: f.ms });
            this.enter('landed', 0);
        }
    }

    private lose(why: LoseWhy): void {
        this.empty();
        this.events.push({ type: 'lose', why, species: this.fight!.catches[0]!.species });
        this.enter('busy', MISS_MS);
    }
}
