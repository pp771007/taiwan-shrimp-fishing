/** 把規則、3D 場景、聲音、存檔接在一起。介面只讀這裡的狀態、只叫這裡的動作 */
import { inject, ref, shallowRef, triggerRef, watch, type InjectionKey } from 'vue';
import { Audio, type Sound } from '../audio/audio.ts';
import { TRIP_S, route } from '../audio/truck.ts';
import { rainAt } from '../world/weather.ts';
import { HOUR_MS, RIVALS, SIZES, baitOf, colorOf, nameOf, speciesOf, type BaitId, type ColorId, type DrinkId, type HookId, type RigId, type RodId, type SpeciesId } from '../engine/balance.ts';
import { PLAIN_FLAIR, isFlair, type FlairSkin, type Skin } from '../engine/deeds.ts';
import { EASY_CAUGHT, Game, HURRY_MS, featOf, lootOf, newSave, standings, type Feat, type GameEvent, type HourResult, type Match, type NpcId, type Placing, type Prize, type Save, type Snap } from '../engine/game.ts';
import { SETTLE_MS, type BeatKind, type Catch, type Grade, type MissWhy } from '../engine/fishing.ts';
import { Grill, isPretty, sideLook } from '../engine/grill.ts';
import { CLOSET, coverOf, lookKey, put, rolledUp, wearOf, type Me, type Wear, type WearKind } from '../engine/look.ts';
import { Claw } from '../engine/claw.ts';
import { goodOf, goods, isSnack, snackFor, stakes, type Good, type Trade } from '../engine/ways.ts';
import { Rng } from '../engine/rng.ts';
import type { Beat, Deal } from '../world/counter.ts';
import { BLANK } from '../world/kit.ts';
import { portrait, trophy, type Crop, type PersonId } from '../world/people.ts';
import { photograph } from '../world/shrimp.ts';
import { SHOW_MS, type Stage } from '../world/pour.ts';
import { showcase, type Shown } from '../world/showcase.ts';
import type { Place } from '../world/stroll.ts';
import { mightOf } from '../world/heft.ts';
import { World } from '../world/world.ts';
import { feastOf } from '../world/almanac.ts';
import { honors } from '../ui/text.ts';
import { keepPrint, prints } from './attic.ts';
import { Darkroom, type Shoot } from './darkroom.ts';
import { ASKS, BETS, BOSS, HINTS, LINES, NPC_NAMES, POUR_SHOUTS, SCOLDS, type BossCue, type Cue } from './lines.ts';
import { readSave, writeSave } from './save.ts';
import type { Step } from './shutter.ts';
import { buzz, settings } from './settings.ts';
import { TapGuard } from './tap-guard.ts';

export type Screen = 'title' | 'look' | 'counter' | 'seats' | 'fish' | 'grill' | 'claw' | 'chore';
export type Sheet = 'gear' | 'dex' | 'board' | 'records' | 'deeds' | 'settings' | 'net' | 'drinks' | 'time' | 'cook' | 'match';
/** 一件衣服拍哪裡才看得出來 */
const SHOT_OF: Record<WearKind, Crop> = { hair: 'hair', hat: 'face', glasses: 'cheek', top: 'body', bottom: 'legs', socks: 'feet', shoes: 'feet', gloves: 'hands' };
export type Modal =
    | { kind: 'ticketEnd'; hour: HourResult }
    | { kind: 'hour'; hour: HourResult }
    | { kind: 'prize'; prize: Prize; key: number }
    | { kind: 'matchEnd'; match: Match }
    | { kind: 'king'; g: number }
    | { kind: 'cooked'; stars: number; why: Uneaten }
    | { kind: 'elsewhere' };
export interface Card {
    items: (Catch & Feat)[];
    /** 連續中幾竿；`topStreak`：從來沒有連中這麼多過 */
    streak: number;
    topStreak: boolean;
    /** 磅秤的數字跳多久 */
    countMs: number;
    /** 跳完演多大：普通的不演，破紀錄噴紙花，第一次釣到、個人最重再加光芒 */
    cheer: 'none' | 'pop' | 'grand';
    at: number;
}
export interface Shout {
    text: string;
    sub?: string;
    tone: 'good' | 'bad' | 'plain';
    key: number;
    /** 寫的是比分：還掛著的時候比分變了，字要跟著變 */
    score?: true;
}
/** 一顆星都沒有的原因：焦了、沒熟、烤過頭 */
export type Uneaten = 'burnt' | 'raw' | 'over';
/** 領到的東西從紙上飛出去。`bag`：飛到哪裡 */
export interface Flight {
    icon: string;
    bag: 'coin' | 'drink';
    x: number;
    y: number;
    nth: number;
    key: number;
}
export interface Note {
    text: string;
    icon: string;
    key: number;
    left: number;
}
export interface Bubble {
    who: NpcId | 'boss';
    text: string;
    key: number;
    /** 為了什麼開口 */
    cue?: Cue;
}
/** 跟人比完的那幾秒：哨音、看他的反應、蓋上輸贏。蝦王賽看的是對手裡最強的那個 */
export interface Finale {
    id: NpcId;
    end: 'won' | 'lost' | 'draw';
    mine: number;
    theirs: number;
    /** 哨音一響就比完的，先寫「時間到」。響了還在拉的、加賽的，前面已經看過了 */
    timeUp: boolean;
    /** 加賽分出來的：先講是誰先釣到，再蓋輸贏 */
    extra: boolean;
    /** 蝦王賽才有：最後的名次 */
    race?: readonly Placing[];
    /** 輸贏蓋上去了 */
    sealed: boolean;
}
/** 誰被你的線煩到，正在唸你。`moves`：唸完會走去別的位子；`out`：唸完換你離開座位 */
export interface Scold {
    id: NpcId;
    text: string;
    moves: boolean;
    out: boolean;
}
/** 示範的手在浮標旁邊做什麼 */
export type Guide = 'drag' | 'hold' | 'release';

const PULSE_S = 0.2;
/** 半夜十二點到天亮前算半夜 */
const LATE_TILL = 5;
/** 省電的時候兩格隔到這麼久都算順：一秒六十格，多留一毫秒給螢幕的誤差 */
const SAVER_GAP_MS = 1000 / 60 + 1;
const SAVE_EVERY_S = 12;
/** 換了畫面，鏡頭走到定位要多久。這之前喊放蝦的話，跑馬燈換字、老闆出場會跟鏡頭擠在同一格，看得出一頓 */
const ARRIVE_S = 0.7;
const SHOUT_MS = 1700;
const NOTE_MS = 3200;
/** 收完蝦，重量飛到上面去要半秒；飛完再拿獎出來 */
const PRIZE_AFTER_S = 0.55;
/** 回蝦：每多這麼多錢就多飛一枚，最多幾枚 */
const HANDFUL = { each: 150, most: 4 };
/** 撇一眼看得完：起頭一秒四，每個字再加一點 */
const bubbleMs = (text: string) => 1400 + text.length * 190;
/** 面對著池子、客人可以隨口搭話的畫面 */
/** 倒完蝦，最後那道浪過去、眼睛回到浮標上要多久 */
const CALM_MS = 900;
const CHATTY: readonly Screen[] = ['title', 'fish'];
/** 一小時裡，前四分之一是剛放完蝦（池子還熱），過了一半就有人嫌沒蝦 */
const FRESH_PART = 0.25;
const DRY_PART = 0.5;
/** 開口的時候，多常是在講池子 */
const POOL_TALK = 0.6;
/** 垃圾車隔幾秒來一次：坐下來玩一陣子就聽得到一次，之後大概隔兩三個小時（遊戲裡的） */
const TRUCK_S = { first: [180, 300], again: [600, 900] } as const;
const between = ([from, to]: readonly [number, number]) => from + Math.random() * (to - from);
/** 多常漏一句口風 */
const HINT_TALK = 0.15;
const CARD_MIN_MS = 450;
/** 比完：鏡頭轉過去、看到他的反應，再蓋章；蓋完看個幾秒自己收掉 */
const SEAL_S = 1.05;
/** 加賽開打前停這麼久：手快的人馬上就下竿，規則會來不及看 */
const EXTRA_RULE_S = 1.8;
/** 加賽輸的時候，「誰先釣到」跟條子推到底要看得完；蝦王賽同隻數，要先看懂是比重量。都晚一點才蓋輸贏 */
const EXTRA_SEAL_S = 1.8;
const FINALE_S = { duel: 4, race: 5 } as const;
/** 蓋完這麼久才點得掉：正在點浮標的手指停不下來 */
const FINALE_MIN_S = 0.5;
/** 唸人：鏡頭轉過去、他站起來多久才開口；走開的背影看多久 */
const SCOLD_S = { rise: 1.15, sit: 0.75, leave: 1.5 } as const;
/** 最後幾秒，一秒響一下 */
const TOCK_S = 5;
/** 磅秤的數字跳多久：普通的要比收網子快；值得慶祝的慢慢來 */
const COUNT_MS = { none: 380, pop: 1150, grand: 1150 } as const;
/** 隔多久答一聲 */
const COUNT_TICK_MS = 55;
/** 先衝到舊紀錄，停一下，再超過去 */
const REACH_BEST = 0.5;
const PASS_BEST = 0.78;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
/** 數字跳到 `t`（0 → 1）的時候，磅秤上是幾克 */
export function scaleAt({ g, beat, best }: Catch & Feat, t: number): number {
    if (!beat || best === null) return Math.round(g * easeOut(t));
    return t < PASS_BEST ? Math.round(best * easeOut(Math.min(1, t / REACH_BEST))) : Math.round(best + (g - best) * easeOut((t - PASS_BEST) / (1 - PASS_BEST)));
}
/** 畫面剛換掉時的點擊不算。Android 把 300 毫秒內的第二下當連點 */
const DOUBLE_TAP_MS = 350;
/** 自己跳出來的框要再久一點：看到、停手大約半秒多 */
const SURPRISE_MS = 700;
/** 示範的手出來的時候放慢，讓人來得及看懂再跟著做 */
const SLOW_TAKE = 0.22;
const SLOW_RED = 0.4;
/** 第二隻出水的時候慢下來，讓人看清楚，也來得及穩住 */
const SLOW_TWO = 0.25;
const TWO_MS = 900;
/** 鉤得多牢。勾好的不用講；好不好拉看線多快變紅 */
const GRADE_SAY: Readonly<Partial<Record<Grade, { text: string; tone: Shout['tone'] }>>> = {
    shallow: { text: '勾到嘴邊', tone: 'plain' },
    snag: { text: '巴蝦！', tone: 'plain' },
    deep: { text: '整個吞了', tone: 'good' },
};
/** 按了沒勾到，錯在哪 */
const MISS_SAY: Readonly<Record<MissWhy, [string, string]>> = {
    early: ['太早了', '沉下去停住再按'],
    fake: ['被騙了', '一沉就彈回來的不算'],
    carry: ['太早了', '牠還在搬，等牠停'],
    brush: ['沒勾到', '只是路過碰到線'],
};
/** 連中幾竿跑馬燈會報 */
const CHEER_AT: readonly number[] = [3, 5, 10, 15, 20];
/** 連中這麼多竿，破自己的紀錄才值得講 */
const STREAK_WORTH = 3;

export class Session {
    game: Game;
    readonly world: World;
    readonly audio = new Audio();

    readonly g: ReturnType<typeof shallowRef<Game>> & { value: Game };
    /** 都準備好了，鐵門可以拉開 */
    readonly ready = ref(false);
    readonly screen = ref<Screen>('title');
    readonly sheet = ref<Sheet | null>(null);
    readonly modal = shallowRef<Modal | null>(null);
    readonly card = shallowRef<Card | null>(null);
    readonly finale = shallowRef<Finale | null>(null);
    private finaleS = 0;
    readonly scold = shallowRef<Scold | null>(null);
    private scoldS = 0;
    /** 加賽的規則還要停幾秒 */
    private ruleS = 0;
    /** 比完那一刻單子也到了：等看完輸贏再結帳 */
    private lastSlip: HourResult | null = null;
    /** 磅秤的數字跳到哪：0 → 1 */
    readonly tally = ref(1);
    readonly shout = shallowRef<Shout | null>(null);
    readonly notes = shallowRef<Note[]>([]);
    readonly flights = shallowRef<readonly Flight[]>([]);
    /** 已經入帳、還在飛的：飛到了畫面上的數字才跳 */
    readonly incoming = shallowRef({ coins: 0, drinks: 0 });
    /** 下戰帖的人說的那句 */
    readonly dare = ref('');
    readonly bubble = shallowRef<Bubble | null>(null);
    /** 剛剛坐的那張椅子：去櫃台回完蝦，一按就坐回去 */
    readonly lastSeat = ref<number | null>(null);
    /** 第一次要做的動作：有隻手在浮標旁邊做給他看，做對了就收走 */
    readonly guide = ref<Guide | null>(null);
    /** 剛剛是用鍵盤在釣：示範改畫按鍵 */
    readonly byKey = ref(false);
    /** 烤台上放的是網子裡的哪幾隻 */
    grillPick: number[] = [];
    grill: Grill | null = null;
    /** 每一格都要更新的元件掛在這裡 */
    readonly onFrame = new Set<(dt: number) => void>();

    private readonly modals: Modal[] = [];
    /** 老闆寫好的磅單，還沒遞出去 */
    private hourSlip: HourResult | null = null;
    private readonly darkroom = new Darkroom(prints, keepPrint);
    private last = 0;
    /** 螢幕上一次更新的時間，那次不一定有畫 */
    private refreshed = 0;
    private pulse = 0;
    private sinceSave = 0;
    private sinceGo = 0;
    /** 該放蝦了，還沒喊 */
    private stocking: Extract<GameEvent, { type: 'stock' }> | null = null;
    private key = 0;
    private bubbleLeft = 0;
    /** 每一組台詞上次講了哪句 */
    private readonly said = new Map<readonly string[], string>();
    private shoutLeft = 0;
    private chat = 9;
    private truckIn = between(TRUCK_S.first);
    /** 外面雨多大。量順暢度、錄影的時候換掉它，就能要下就下 */
    rain: (now: Date) => number = rainAt;
    /** 垃圾車這一趟走到第幾秒；沒有車是 `null` */
    private trip: number | null = null;
    private wowLeft = 0;
    /** 手上沒事多久了 */
    private idleS = 0;
    private warnedStorage = false;
    readonly taps = new TapGuard();

    constructor(canvas: HTMLCanvasElement) {
        this.game = new Game(readSave() ?? newSave(), crypto.getRandomValues(new Uint32Array(1))[0]!);
        this.g = shallowRef(this.game) as Session['g'];
        this.world = new World(canvas, this.game);
        this.world.setGame(this.game);
        this.world.onPour = (stage, nth) => this.pour(stage, nth);
        this.world.onSettled = (id) => this.game.settled(id);
        this.world.onKick = (might) => {
            this.audio.play('kick');
            buzz(Math.round(18 * might));
        };
        const { counter } = this.world.hall;
        counter.onBeat = (beat) => this.dealt(beat);
        counter.onCount = (v) => this.audio.count(v);
        this.syncTv();
        this.syncMe();
        void this.world.hangRoll(honors(this.game.save).map((r) => ({ ...r, shots: [] })));
        watch(() => settings.saver, (on) => this.world.setQuality(on ? 'low' : 'auto'), { immediate: true });
        watch(() => [settings.music, settings.sound], ([m, s]) => this.audio.setLevels(m!, s!), { immediate: true });
        watch([this.sheet, this.modal], ([sheet, modal], [oldSheet, oldModal]) => {
            if ((sheet && sheet !== oldSheet) || (modal && modal !== oldModal)) this.audio.play('open');
            else if (oldSheet && !sheet) this.audio.play('close');
            this.game.fishing.setHold(false);
            this.settle(modal && modal !== oldModal ? SURPRISE_MS : DOUBLE_TAP_MS);
        });
        this.audio.setMood('lobby');
        this.audio.ambience(0.6);
    }

    start(): void {
        this.last = this.refreshed = performance.now();
        requestAnimationFrame(this.frame);
    }

    // ------ 每一格

    private readonly frame = (now: number): void => {
        requestAnimationFrame(this.frame);
        const gap = now - this.refreshed;
        this.refreshed = now;
        // 省電：螢幕一秒更新一百多次的話，等下一次再畫也還有六十格，這次就不畫
        if (settings.saver && now + gap - this.last <= SAVER_GAP_MS) return;
        const real = Math.max(0, (now - this.last) / 1000);
        const dt = Math.min(0.05, real);
        this.last = now;
        const live = !this.paused;
        if (live) this.advance(dt);
        this.world.render(dt, live);
        this.audio.tick(dt);
        this.fade(dt);
        this.guide.value = this.guiding();
        for (const f of this.onFrame) f(dt);
        this.darkroom.tick(dt);
        this.pulse -= dt;
        if (this.pulse <= 0) {
            this.pulse = PULSE_S;
            this.calendar();
            this.tune();
            this.touch();
        }
    };

    /** 現在幾點、是不是過節，還有什麼東西到了該開放的時候 */
    private calendar(): void {
        const { game } = this;
        const now = new Date();
        game.now = now.getTime();
        game.late = now.getHours() < LATE_TILL;
        game.season = feastOf(now);
        game.unlock();
        const rain = this.rain(now);
        game.raining = rain > 0;
        this.world.hall.rain(rain, this.watching);
        this.audio.rain(rain, this.watching || this.world.pouring || game.blackoutMs > 0 || game.fishing.stalked);
    }

    /** 有紙、有框蓋在上面：底下的畫面用手指按不到，鍵盤也不能動到 */
    get covered(): boolean {
        return this.sheet.value !== null || this.modal.value !== null;
    }
    /** 坐著的時候，看紙、看框都不扣時間；畫面被系統收走的時候也是 */
    get paused(): boolean {
        return this.world.lost || (this.screen.value === 'fish' && this.covered);
    }

    /** 接電話、切去別的程式：先暫停，回來才不會手還沒放好蝦就跑了 */
    away(): void {
        // 蝦王賽比完了就沒有「放棄比賽」可以選
        if (this.screen.value === 'fish' && !this.paused && !this.game.match?.done) this.sheet.value = 'time';
    }

    /** 東西剛換位置就叫一次 */
    settle(ms = DOUBLE_TAP_MS): void {
        this.taps.hold(ms);
    }

    /** 現在該放什麼音樂。停電和鎮店蝦靠近的時候要安靜 */
    private tune(): void {
        const { game } = this;
        this.audio.setMood(
            // 蝦王賽的結果出來之前先安靜
            game.match?.done && this.finale.value ? 'off'
                : this.screen.value !== 'fish' || game.match?.done ? 'lobby'
                : game.match ? 'match'
                : game.blackoutMs > 0 || game.fishing.stalked ? 'off'
                : 'pool',
        );
        this.audio.hurry(game.match ? !game.match.done && game.match.leftMs <= HURRY_MS : !!game.duel?.on && (game.duel.extra || game.duel.leftMs <= HURRY_MS));
        this.audio.hushTruck(this.watching || this.world.pouring);
        this.audio.faceTruck(this.world.towardDoor);
    }

    private advance(dt: number): void {
        const tockBefore = this.tocks;
        this.game.tick(dt * 1000 * this.speed());
        if (this.tocks < tockBefore) this.audio.play('tock');
        this.playFinale(dt);
        this.playScold(dt);
        this.ruleS -= dt;
        this.sinceGo += dt;
        for (const e of this.game.drain()) {
            if (e.type === 'stock') this.stocking = e;
            else this.happen(e);
        }
        if (this.stocking && this.game.seat && this.sinceGo >= ARRIVE_S) {
            this.happen(this.stocking);
            this.stocking = null;
        }
        const fight = this.game.fishing.fight;
        this.audio.tension(fight ? Math.min(1, fight.tension / fight.breakAt) : 0);
        this.sinceSave += dt;
        if (this.sinceSave > SAVE_EVERY_S && this.screen.value === 'fish') this.persist();
        this.chat -= dt;
        this.truck(dt);
        // 在看浮標就先憋著，收竿了再講
        if (this.chat <= 0 && !this.world.pouring && this.gossip()) this.chat = 13 + Math.random() * 14;
    }

    /** 垃圾車開到門口停一下，有人喊一聲。在池邊或店裡走、手上沒事的時候才來，半夜不收垃圾 */
    private truck(dt: number): void {
        if (this.trip !== null) return this.drive(this.trip + dt);
        const { game } = this;
        const at = this.screen.value;
        if ((at !== 'fish' && at !== 'seats') || (this.truckIn -= dt) > 0) return;
        if (game.late || game.match || game.duel || game.blackoutMs > 0 || !this.idle || (at === 'fish' && !this.quiet)) return;
        this.truckIn = between(TRUCK_S.again);
        this.audio.truck();
        this.drive(0);
        // 這個位子看不到別的客人，就換老闆喊
        if (!this.talk('truck', 1) && this.quiet && this.world.sees('boss')) this.speak('boss', this.bossLine('truck'), 'truck');
    }

    /** 車子照著音樂走，兩邊才對得起來；音樂關掉或中途收掉了就自己開完 */
    private drive(t: number): void {
        const heard = this.audio.truckAt;
        const off = heard === null ? 0 : heard - t;
        const now = t + (Math.abs(off) > 0.3 ? off : off * 0.05);
        this.trip = now < TRIP_S ? now : null;
        this.world.hall.truck(this.trip === null ? null : route(now), this.screen.value === 'fish' && this.watching);
    }

    private happen(e: GameEvent): void {
        this.world.handle(e);
        this.react(e);
    }

    /** 閒聊。剛放完蝦、很久沒放蝦，講的都是池子 */
    private gossip(): boolean {
        const { game } = this;
        const { ms } = game.save.window;
        const about: Cue = this.screen.value !== 'fish' ? 'dry'
            : game.match ? 'idle'
            : ms < HOUR_MS * FRESH_PART ? 'stock'
            : ms > HOUR_MS * DRY_PART ? 'dry'
            : 'idle';
        return this.hint() || this.talk(about, POOL_TALK) || this.talk('idle', 1);
    }
    /** 藏起來的成就，還沒做到的才漏口風 */
    private hint(): boolean {
        if (!this.quiet || Math.random() > HINT_TALK) return false;
        const { npcs, save } = this.game;
        const able = HINTS.filter((h) => !save.deeds.includes(h.deed) && npcs.some((n) => n.id === h.who) && this.world.sees(h.who));
        const one = able[Math.floor(Math.random() * able.length)];
        if (one) this.speak(one.who, one.text);
        return one !== undefined;
    }

    /** 比到最後幾秒：還剩幾下 */
    private get tocks(): number {
        const { duel, match } = this.game;
        const leftMs = match?.leftMs ?? (duel?.on ? duel.leftMs : 0);
        return Math.max(0, Math.min(TOCK_S + 1, Math.ceil(leftMs / 1000)));
    }
    private playFinale(dt: number): void {
        const { value: f } = this.finale;
        if (!f) return;
        this.finaleS += dt;
        if (!f.sealed && this.finaleS >= this.sealS) {
            this.finale.value = { ...f, sealed: true };
            const { audio } = this;
            audio.play('stamp');
            audio.play(f.end === 'won' ? 'victory' : f.end === 'lost' ? 'defeat' : 'bell');
            buzz(f.end === 'won' ? [40, 40, 40, 40, 160] : 70);
            this.world.sealDuel(f.end, !!f.race);
            const cues = f.race ? (['crowned', 'reign'] as const) : (['beaten', 'beat'] as const);
            if (f.end !== 'draw') this.speak(f.id, this.lineOf(f.id, cues[f.end === 'won' ? 0 : 1]));
            const score = `${f.mine} 比 ${f.theirs}`;
            if (f.race) this.world.hall.ticker.say(f.end === 'won' ? `恭喜 ${this.seatNo} 號 蝦王賽冠軍 ${f.mine} 隻` : `恭喜${NPC_NAMES[f.id]} 蝦王賽冠軍 ${f.theirs} 隻`, '#ffd23f');
            else this.world.hall.ticker.say(f.end === 'won' ? `恭喜 ${this.seatNo} 號 ${score} 贏了${NPC_NAMES[f.id]}` : `${this.seatNo} 號 跟${NPC_NAMES[f.id]} ${score}`, '#ffd23f');
        }
        if (this.finaleS >= this.sealS + FINALE_S[f.race ? 'race' : 'duel']) this.closeFinale();
    }
    private get sealS(): number {
        const { value: f } = this.finale;
        return f && ((f.extra && f.end !== 'won') || (f.race && f.mine === f.theirs)) ? EXTRA_SEAL_S : SEAL_S;
    }
    /** 正在講加賽的規則，講完才可以下竿 */
    get ruling(): boolean {
        return this.ruleS > 0 && !!this.game.duel?.extra;
    }
    /** 點一下就收掉 */
    skipFinale(): void {
        if (this.finaleS >= this.sealS + FINALE_MIN_S) this.closeFinale();
    }
    private closeFinale(): void {
        if (!this.finale.value) return;
        this.finale.value = null;
        this.bubble.value = null;
        this.world.faceDuel(null);
        const { lastSlip: hour } = this;
        this.lastSlip = null;
        if (hour) this.settleTicket(hour);
        const { match } = this.game;
        if (!match?.done) return;
        // 冠軍的照片要現場拍，看完了再掛，才不會卡到
        if (match.won) this.syncMe();
        this.push({ kind: 'matchEnd', match });
    }
    /** 你的線一直跨過去，他受不了了：轉頭看他唸一句，時間停著。有獎沒領、老闆在倒蝦的時候先等一下 */
    private playScold(dt: number): void {
        const { value: now } = this.scold;
        if (!now) {
            const id = this.screen.value === 'fish' && this.idle && !this.covered && !this.owed && !this.flights.value.length && !this.hourSlip && !this.world.bossOut ? this.game.fedUp : null;
            if (!id) return;
            const { nth, to, out } = this.game.scold(id);
            this.bubble.value = this.shout.value = null;
            this.scoldS = 0;
            this.scold.value = { id, text: SCOLDS[id][nth % SCOLDS[id].length]!, moves: to !== null, out };
            this.world.faceScold(id, to);
            this.persist();
            return;
        }
        const was = this.scoldS;
        this.scoldS += dt;
        const from = now.moves ? SCOLD_S.rise : SCOLD_S.sit;
        const till = from + bubbleMs(now.text) / 1000;
        const passes = (at: number) => was < at && this.scoldS >= at;
        if (passes(from)) this.speak(now.id, now.text);
        if (passes(till)) this.world.sendOff();
        if (this.scoldS >= till + (now.moves ? SCOLD_S.leave : 0.2)) this.endScold();
    }
    /** 點一下就不聽了，該走的照樣走 */
    skipScold(): void {
        if (this.scoldS >= FINALE_MIN_S) this.endScold();
    }
    private endScold(): void {
        const out = this.scold.value?.out;
        this.closeScold();
        if (!out) return;
        // 去櫃台再回來也不要自動坐回他旁邊
        this.lastSeat.value = null;
        this.toSeats();
    }
    private closeScold(): void {
        if (!this.scold.value) return;
        this.scold.value = null;
        this.bubble.value = null;
        this.world.sendOff();
        this.world.faceDuel(null);
    }
    private settleTicket(hour: HourResult): void {
        // 先領獎再算錢：領完可能就夠續一小時了
        for (const prize of this.game.save.prizes) this.push({ kind: 'prize', prize, key: ++this.key });
        this.push({ kind: 'ticketEnd', hour });
    }

    private speed(): number {
        // 看輸贏的時候時間停著，跟看戰利品一樣
        if (this.finale.value || this.scold.value || this.ruling) return 0;
        if (this.screen.value !== 'fish' || this.game.match) return 1;
        const { value: guide } = this.guide;
        if (this.wowLeft > 0) return SLOW_TWO;
        if (guide === 'release') return SLOW_RED;
        return guide === 'hold' && this.game.fishing.phase === 'bite' ? SLOW_TAKE : 1;
    }

    /** 線在水裡，眼睛要盯著浮標：旁邊的東西都安靜 */
    get watching(): boolean {
        const { phase } = this.game.fishing;
        return phase === 'flying' || phase === 'soak' || phase === 'bite' || phase === 'fight';
    }

    private fade(dt: number): void {
        const ms = dt * 1000;
        this.wowLeft -= ms;
        if (this.bubble.value && (this.bubbleLeft -= ms) <= 0) {
            const { who, cue } = this.bubble.value;
            this.bubble.value = null;
            if (cue === 'dry') this.retort(who, 'jeer', 'dry');
            else if (cue === 'truck') this.retort(who, 'trash', 'trash');
        }
        if (this.shout.value && (this.shoutLeft -= ms) <= 0) this.shout.value = null;
        const { value: shout } = this.shout;
        if (shout?.score && shout.sub !== this.scoreNow) this.shout.value = { ...shout, sub: this.scoreNow };
        // 後面這些是有東西入帳、規則變了：被獎狀或紙蓋住的時候不倒數，不然等他關掉已經不見了
        if (this.paused) return;
        this.weigh(ms);
        this.handSlip();
        this.offer(dt);
        const stale = this.notes.value.filter((n) => (n.left -= ms) <= 0);
        if (stale.length) this.notes.value = this.notes.value.filter((n) => !stale.includes(n));
    }

    /** 剛釣到的放上磅秤，跳完才慶祝 */
    private weigh(ms: number): void {
        const card = this.card.value;
        const { tally } = this;
        if (!card || tally.value >= 1) return;
        const was = tally.value;
        tally.value = Math.min(1, was + ms / card.countMs);
        const beats = (t: number) => Math.floor((t * card.countMs) / COUNT_TICK_MS);
        if (beats(was) !== beats(tally.value) && card.items.some((c) => scaleAt(c, was) !== scaleAt(c, tally.value))) this.audio.count(tally.value);
        if (tally.value >= 1) this.cheer(card);
    }

    private cheer(card: Card): void {
        if (card.cheer === 'none') return;
        // 剛跳完就收掉等於沒看到
        card.at = performance.now();
        const grand = card.cheer === 'grand';
        this.world.cheer(grand);
        this.audio.play(grand ? 'hurrah' : 'record');
        buzz(grand ? [40, 40, 40, 40, 160] : [30, 40, 90]);
        const { ticker } = this.world.hall;
        const c = card.items.find((x) => x.fresh) ?? card.items.find((x) => x.top) ?? card.items.find((x) => x.beat);
        if (c?.fresh) ticker.say(`恭喜 ${this.seatNo} 號 第一次釣到${nameOf(c)}`, '#ffd23f');
        else if (c?.top) ticker.say(`恭喜 ${this.seatNo} 號 個人最重 ${c.g} 克`, '#ffd23f');
        else if (c) ticker.say(`${this.seatNo} 號 破紀錄 ${c.g} 克`, '#7dff9a');
        if (card.items.length > 1) return;
        const huge = card.items[0]!.size === SIZES.length || card.items[0]!.top;
        if (!(huge && this.talk('big', 1))) this.talk('win', 1);
    }

    /** 老闆站到池邊喊一聲、甩出去、落水。人在店裡走的時候也聽得到，但講話只跟坐著的人講 */
    private pour(stage: Stage, nth: number): void {
        const { audio, game } = this;
        const seated = this.screen.value === 'fish';
        switch (stage) {
            case 'call':
                // 叫人抬頭看，又在這時候讓浮標沉下去，是在整人。多留一倍，真正結束看 `done`
                game.fishing.hush(SHOW_MS * 2);
                // 這一刻鏡頭才正要轉過去
                if (seated) this.speak('boss', this.bossLine('stock'));
                break;
            case 'done': game.fishing.hush(CALM_MS); break;
            case 'fling':
                audio.play('heave');
                // 話框會擋到飛起來的蝦
                if (seated) this.bubble.value = null;
                break;
            case 'land': {
                audio.play('dump');
                const able = !nth && this.quiet && seated ? game.npcs.filter((n) => this.world.sees(n.id)) : [];
                if (able.length) this.speak(able[Math.floor(Math.random() * able.length)]!.id, this.another(POUR_SHOUTS));
                break;
            }
        }
    }

    /** 手上沒事：線不在水裡、沒在瞄、老闆沒在倒蝦；或是人在店裡、在櫃台 */
    private get idle(): boolean {
        const at = this.screen.value;
        if (this.finale.value || this.scold.value) return false;
        return at === 'fish' ? this.game.fishing.phase === 'ready' && !this.world.aiming && !this.world.pouring : at === 'seats' || (at === 'counter' && !this.dealing.value);
    }
    /** 磅單等手上沒事才遞：不蓋住浮標，也不打斷正在瞄的那一竿。等不到就離開座位的，人在店裡或櫃台再給 */
    private handSlip(): void {
        const { hourSlip: hour } = this;
        if (!hour || !this.idle || (this.screen.value === 'fish' && this.game.duel)) return;
        this.hourSlip = null;
        this.push({ kind: 'hour', hour });
    }
    /** 馬上要拿獎出來：這半秒先不收下竿，不然手快的人一竿接一竿，攢了好幾個獎都不知道 */
    get owed(): boolean {
        return this.game.save.prizes.length > 0 && this.idle && !this.covered;
    }
    /** 有獎沒領就拿出來，一次一個。沒領就關掉網頁的，下次進來走到櫃台一樣會拿出來 */
    private offer(dt: number): void {
        const [prize] = this.game.save.prizes;
        this.idleS = this.owed && !this.flights.value.length ? this.idleS + dt : 0;
        if (prize && this.idleS > PRIZE_AFTER_S) this.push({ kind: 'prize', prize, key: ++this.key });
    }
    /** 按了領取：錢和飲料這時候才進口袋。`grand`：掀開紅布的大獎 */
    claim(grand: boolean): void {
        const prize = this.game.claim();
        if (!prize) return;
        const { coins, drinks } = lootOf(prize);
        this.incoming.value = { coins, drinks: drinks.length };
        this.audio.play(grand ? 'unveil' : 'gift');
        if (grand) this.audio.play(prize.kind === 'rank' || prize.kind === 'deeds' || prize.kind === 'grill' || prize.kind === 'open' || prize.kind === 'thing' ? 'rank' : 'king');
        buzz(grand ? [30, 60, 40, 40, 160] : 30);
        this.persist();
        this.touch();
    }
    /** 把領到的收起來：從紙上飛進錢包跟飲料那裡 */
    pocket(spots: readonly { icon: string; x: number; y: number }[]): void {
        if (!spots.length) this.incoming.value = { coins: 0, drinks: 0 };
        this.flights.value = spots.map((spot, nth) => ({ ...spot, nth, bag: spot.icon === 'coin' ? 'coin' : 'drink', key: ++this.key }));
    }
    landed(flight: Flight): void {
        this.flights.value = this.flights.value.filter((f) => f !== flight);
        const { coins, drinks } = this.incoming.value;
        this.incoming.value = flight.bag === 'coin' ? { coins: 0, drinks } : { coins, drinks: Math.max(0, drinks - 1) };
        this.audio.play(flight.bag === 'coin' ? 'coins' : 'equip');
    }
    /** 磅單上的數字跳完，比以前都多 */
    bestHour(g: number): void {
        this.audio.play('record');
        buzz([30, 40, 90]);
        this.world.cheer(false);
        this.world.hall.ticker.say(`${this.seatNo} 號 一小時 ${g} 克 最高紀錄`, '#ffd23f');
    }

    /** 規則那邊的東西變了，叫畫面重讀 */
    touch(): void {
        triggerRef(this.g);
    }

    // ------ 發生的事 → 聲音、震動、字、旁人的反應

    private react(e: GameEvent): void {
        const { audio, game } = this;
        switch (e.type) {
            case 'cast':
                audio.play('cast');
                this.shout.value = null;
                this.learn('cast');
                break;
            case 'splash':
                audio.play('splash');
                buzz(25);
                break;
            case 'reel': audio.play('reel'); break;
            case 'scatter':
                audio.play('scatter');
                // 沒釣到的時候另外會講錯在哪；這裡只講換位置
                if (game.fishing.phase === 'flying') this.yell('蝦散掉了', 'plain', '換位置，聚的蝦不會跟來');
                break;
            case 'mercy': this.yell('這隻比較老實', 'plain'); break;
            case 'grown': this.yell('蝦變精了', 'plain', '會假裝吃餌'); break;
            case 'beat': this.beat(e.kind); break;
            case 'two':
                audio.play('two');
                buzz([30, 40, 30, 40, 90]);
                this.wowLeft = TWO_MS;
                this.yell(e.color ? `還有${colorOf(e.color).name}的！` : '還有一隻！', 'good');
                break;
            case 'hooked': {
                const how = GRADE_SAY[e.grade];
                audio.play('hook');
                // 越重震越久
                buzz(70 + Math.round(this.world.heft * 180));
                this.learn('strike');
                this.bubble.value = null;
                if (how) this.yell(how.text, how.tone);
                break;
            }
            case 'seen':
                audio.play('splash');
                if (!e.color) break;
                audio.play('fresh');
                this.yell(`${colorOf(e.color).name}的！`, 'good');
                break;
            case 'flick':
                audio.play(this.world.heft > 0.4 ? 'thrash' : 'flick');
                // 越大隻震越重
                buzz([30, 30, 30, 30, 30].map((ms, i) => (i % 2 ? ms : Math.round(ms * mightOf(this.world.heft)))));
                break;
            case 'grip':
                audio.play('grip');
                buzz(90);
                break;
            case 'free':
                audio.play('free');
                buzz(35);
                break;
            case 'run':
                audio.play('run');
                buzz([40, 20, 40, 20, 40]);
                break;
            case 'tired':
                audio.play('free');
                this.yell('牠沒力了', 'good');
                break;
            case 'landed': this.land(e.catches); break;
            case 'lose':
                audio.play(e.why);
                buzz(160);
                this.yell(`${nameOf(e)}跑了`, 'bad', e.why === 'burst' ? '線斷了，變紅就要放開' : '放太久，線鬆了');
                this.showAgain('fight');
                // 第一次有人帶著鉤子跑掉，一定要有人講：牠還會回來
                if (e.why !== 'burst' || this.game.save.dex.grudge || this.knows('grudge')) this.talk('lose', 0.5);
                else if (this.talk('grudge', 1)) this.learn('grudge');
                break;
            case 'miss':
                audio.play('reel');
                this.yell(MISS_SAY[e.why][0], 'bad', MISS_SAY[e.why][1]);
                if (e.why === 'early') this.talk('early', 0.35);
                break;
            case 'left':
                if (!e.ate) break;
                this.yell('跑掉了', 'bad', '沉下去停住就要按');
                this.showAgain('strike');
                break;
            case 'claw':
                audio.play('claw');
                this.yell('被夾了一下', 'bad');
                break;
            case 'stolen': audio.play('slip'); break;
            case 'dissolved': this.yell('餌散掉了', 'plain', '雞肝不能泡太久'); break;
            case 'cut':
                this.yell('線被剪斷了', 'bad', '往下鑽就要快按');
                this.showAgain('strike');
                audio.play('burst');
                break;
            case 'knock':
                audio.play('knock');
                buzz([25, 90, 25]);
                break;
            case 'noodle': this.yell('炒米粉', 'bad', '跟隔壁的線纏住了'); audio.play('tangle'); break;
            case 'stock':
                audio.announce(6);
                this.world.hall.ticker.say(e.ribbons ? `現在放蝦！池子裡有 ${e.ribbons} 隻彩帶蝦` : '現在放蝦！現在放蝦！', '#7dff9a');
                break;
            case 'timeWarning':
                audio.announce(8);
                this.world.hall.ticker.say(`${this.seatNo} 號 時間快到了`, '#ffd23f');
                this.note('時間快到了', 'clock');
                break;
            case 'ticketEnd':
                audio.play('bell');
                this.world.hall.ticker.say(`${this.seatNo} 號 時間到`, '#ffd23f');
                this.hourSlip = null;
                if (this.finale.value) this.lastSlip = e.hour;
                else this.settleTicket(e.hour);
                this.persist();
                break;
            case 'hourOver': this.hourSlip = e.hour; break;
            case 'baitOut': this.note('餌用完了，換回乾蝦米', 'bait'); break;
            case 'sipEnd': this.note('飲料退了', 'drink'); break;
            case 'fedEnd': this.note('肚子餓了', 'grill'); break;
            case 'omen':
                audio.play('omen');
                buzz([200, 100, 400]);
                break;
            case 'kingCaught':
                audio.play('king');
                this.world.hall.ticker.say(`${this.seatNo} 號 釣到鎮店蝦！！！`, '#ff5a5a');
                this.push({ kind: 'king', g: e.g });
                break;
            case 'gift':
                if (e.why === 'double') audio.announce(6);
                break;
            case 'wants':
                this.speak(e.id, ASKS[e.id]!);
                break;
            case 'duelAsk':
                this.dare.value = (game.duel!.stake && BETS[e.id]) || this.lineOf(e.id, 'dare');
                audio.speak(e.id, this.dare.value.length);
                buzz(30);
                break;
            case 'duelOn':
                audio.play('whistle');
                this.world.hall.ticker.say(`${this.seatNo} 號 跟${NPC_NAMES[e.id]}比一場`, '#ffd23f');
                break;
            case 'duelMine': audio.play('done'); break;
            case 'duelTheirs':
                // 線在水裡的時候手機一震，會以為是蝦在咬
                if (!this.watching) buzz(30);
                break;
            case 'duelHurry': {
                const { mine, theirs } = game.duel!;
                audio.announce(8);
                this.world.hall.ticker.say(`剩 20 秒 ${mine} 比 ${theirs}`, '#ff5a5a');
                if (!this.watching) this.yellScore();
                break;
            }
            case 'duelTime': audio.play('timeUp'); break;
            case 'duelExtra':
                this.world.hall.ticker.say('平手加賽 先釣到的贏', '#ff5a5a');
                this.world.aiming = false;
                this.ruleS = EXTRA_RULE_S;
                audio.play('bell');
                this.yell('先釣到的贏', 'bad', '平手，加賽 30 秒');
                break;
            case 'duelWon': case 'duelLost': case 'duelDraw':
                this.shout.value = null;
                this.bubble.value = null;
                this.finaleS = 0;
                this.finale.value = { id: e.id, end: e.type === 'duelWon' ? 'won' : e.type === 'duelLost' ? 'lost' : 'draw', mine: e.mine, theirs: e.theirs, timeUp: e.atWhistle, extra: e.extra, sealed: false };
                this.world.faceDuel(e.id);
                this.persist();
                break;
            case 'rankUp':
                audio.announce(6);
                this.world.hall.ticker.say(`恭喜 ${this.seatNo} 號 登上高手榜第 ${RIVALS.length + 1 - e.rank} 名`, '#ffd23f');
                void this.syncRoll();
                break;
            case 'npc':
                audio.play('plop');
                if (Math.random() < 0.3) this.talk('own', 1, e.id);
                break;
            case 'blackout':
                audio.play(e.on ? 'powerOff' : 'powerOn');
                if (e.on && !this.knows('dark')) {
                    this.yell('停電了', 'plain', '蝦變得更敢吃');
                    this.learn('dark');
                } else if (e.on) this.talk('dark', 1);
                else this.world.hall.ticker.say('電來了 請繼續', '#7dff9a');
                break;
            case 'matchHalf':
                this.world.hall.ticker.say('比賽剩一半 再放一次蝦', '#7dff9a');
                break;
            case 'matchHurry':
                audio.announce(8);
                this.world.hall.ticker.say('蝦王賽 剩 20 秒', '#ff5a5a');
                if (!this.watching) this.yellScore();
                break;
            case 'matchTime': audio.play('timeUp'); break;
            case 'matchEnd': {
                const { won } = game.match!;
                const race = standings(game.match!, game.save.me.name);
                const best = race.find((r) => r.id !== 'me')!;
                this.shout.value = null;
                this.bubble.value = null;
                this.finaleS = 0;
                this.finale.value = { id: best.id as NpcId, end: won ? 'won' : 'lost', mine: game.match!.count, theirs: best.count, timeUp: e.atWhistle, extra: false, race, sealed: false };
                this.world.faceDuel(best.id);
                this.persist();
                break;
            }
        }
    }

    /** 餌被碰到、被拖著走有提示音，叫人回頭看浮標。往下沉不管真的假的都不出聲、不震動：出了聲，閉著眼睛也知道何時該拉 */
    private beat(kind: BeatKind): void {
        if (kind !== 'nibble' && kind !== 'carry') return;
        this.audio.play('nibble');
        buzz(25);
    }

    private land(catches: readonly Catch[]): void {
        // 後出水的那隻掛在左邊，成績單照看到的左右排
        const items = catches.map((c) => ({ ...c, ...featOf(this.game.save, c) })).reverse();
        const { streak, gathered } = this.game.fishing;
        const cheer = items.some((c) => c.fresh || c.top) ? 'grand' : items.some((c) => c.beat || c.size === SIZES.length) ? 'pop' : 'none';
        this.card.value = { items, streak, topStreak: streak >= STREAK_WORTH && streak > this.game.save.stats.bestStreak, cheer, countMs: COUNT_MS[cheer], at: performance.now() };
        this.tally.value = 0;
        this.learn('fight');
        if (gathered > 1) this.audio.play('gather');
        if (CHEER_AT.includes(streak)) this.world.hall.ticker.say(`${this.seatNo} 號 連中 ${streak} 竿`, '#ffd23f');
        const two = catches.length > 1;
        if (two) this.world.hall.ticker.say(`恭喜 ${this.seatNo} 號 雙弓！`, '#ffd23f');
        // 有得慶祝的，喇叭留到磅秤跳完
        this.audio.play(two ? 'double' : cheer === 'none' ? 'land' : 'splash');
        buzz(two ? [60, 50, 60, 50, 120] : 50);
        this.persist();
        if (catches.some((c) => c.species === 'king')) this.talk('king', 1);
        else if (two) this.talk('double', 0.9);
        else if (cheer !== 'none') return;
        else if (speciesOf(catches[0]!.species).big) this.talk('big', 0.8);
        else this.talk('win', 0.3);
    }

    private get seatNo(): number {
        return (this.game.save.seat ?? 0) + 1;
    }

    yell(text: string, tone: Shout['tone'], sub?: string): void {
        this.shout.value = { text, tone, key: ++this.key, ...(sub ? { sub } : {}) };
        this.shoutLeft = SHOUT_MS + (sub ? 700 : 0);
    }

    private yellScore(): void {
        this.yell('剩 20 秒', 'plain', this.scoreNow);
        this.shout.value = { ...this.shout.value!, score: true };
    }
    /** 現在幾比幾；蝦王賽是第幾名、跟第一名差幾隻 */
    private get scoreNow(): string {
        const { match, duel } = this.game;
        if (!match) return duel ? `${duel.mine} 比 ${duel.theirs}` : '';
        const race = standings(match, '');
        const at = race.findIndex((r) => r.id === 'me');
        const gap = race[0]!.count - race[at || 1]!.count;
        return `第 ${at + 1} 名，${gap ? `${at ? '差' : '贏'} ${gap} 隻` : '同隻數比重量'}`;
    }

    note(text: string, icon: string): void {
        this.notes.value = [...this.notes.value.slice(-1), { text, icon, key: ++this.key, left: NOTE_MS }];
    }

    /** 挑一個看得到的人開口。`sees` 只算鏡頭方向，不知道中間隔著布簾或號碼牌，所以先看人在哪個畫面 */
    private talk(cue: Cue, chance: number, only?: NpcId): boolean {
        if (!this.quiet || Math.random() > chance) return false;
        const able = this.game.npcs.filter((n) => (!only || n.id === only) && LINES[n.id][cue] && this.world.sees(n.id));
        const who = able[Math.floor(Math.random() * able.length)];
        if (who) this.speak(who.id, this.lineOf(who.id, cue), cue);
        return !!who;
    }
    /** 沒有人在講話，而且講了不會吵到看浮標的人；有人正要搬走，別人不搶話 */
    private get quiet(): boolean {
        return CHATTY.includes(this.screen.value) && !this.bubble.value && !this.finale.value && !this.scold.value && !this.world.moving && !this.game.match?.done && !(this.screen.value === 'fish' && this.watching && !this.world.pouring);
    }
    /** 有人喊沒蝦、喊垃圾車來了，老闆或旁邊的人回一句 */
    private retort(to: Bubble['who'], cue: Cue, boss: BossCue): void {
        if (!this.quiet) return;
        const able: Bubble['who'][] = this.game.npcs.filter((n) => n.id !== to && LINES[n.id][cue] && this.world.sees(n.id)).map((n) => n.id);
        if (to !== 'boss' && this.world.sees('boss')) able.push('boss');
        const who = able[Math.floor(Math.random() * able.length)];
        if (who) this.speak(who, who === 'boss' ? this.bossLine(boss) : this.lineOf(who, cue));
    }
    private lineOf(id: NpcId, cue: Cue): string {
        return this.another(LINES[id][cue]!);
    }
    /** 隨便挑一句，但不要跟上次一樣 */
    private another(lines: readonly string[]): string {
        const fresh = lines.length > 1 ? lines.filter((line) => line !== this.said.get(lines)) : lines;
        const line = fresh[Math.floor(Math.random() * fresh.length)]!;
        this.said.set(lines, line);
        return line;
    }

    private speak(who: NpcId | 'boss', text: string, cue?: Cue): void {
        this.bubble.value = { who, text, key: ++this.key, ...(cue ? { cue } : {}) };
        this.bubbleLeft = bubbleMs(text);
        this.audio.speak(who, text.length);
    }

    private bossLine(cue: BossCue): string {
        // 用函式給：直接給字串的話，名字裡的 $ 會被當成取代的記號
        return this.another(BOSS[cue]).replace('{name}', () => this.game.save.me.name);
    }
    boss(cue: BossCue): void {
        this.speak('boss', this.bossLine(cue));
        this.bubbleLeft = Infinity;
    }

    private push(m: Modal): void {
        if (this.modal.value) this.modals.push(m);
        else this.modal.value = m;
        this.touch();
    }
    closeModal(): void {
        this.modal.value = this.modals.shift() ?? null;
        this.touch();
    }

    // ------ 示範。只做給他看，不講；沒釣到才講錯在哪

    knows(id: string): boolean {
        return this.game.save.taught.includes(id);
    }
    learn(id: string): void {
        if (!this.knows(id)) this.game.save.taught.push(id);
    }
    /** 剛開始玩的人失手了，下一次再做給他看一遍 */
    private showAgain(id: string): void {
        const { save } = this.game;
        if (save.stats.caught < EASY_CAUGHT) save.taught = save.taught.filter((t) => t !== id);
    }

    private guiding(): Guide | null {
        if (this.screen.value !== 'fish' || this.game.match || this.paused || this.world.pouring) return null;
        const { fishing: f } = this.game;
        switch (f.phase) {
            case 'ready': return this.knows('cast') || this.world.aiming ? null : 'drag';
            case 'bite': return f.beat!.kind === 'take' && f.beatT > SETTLE_MS && !this.knows('strike') ? 'hold' : null;
            case 'fight':
                // 他做對了就不用示範
                if (this.knows('fight') || f.fight!.red !== f.holding) return null;
                return f.holding ? 'release' : 'hold';
            default: return null;
        }
    }

    // ------ 走動

    private go(screen: Screen): void {
        this.closeFinale();
        this.closeScold();
        this.screen.value = screen;
        this.sinceGo = 0;
        this.sheet.value = null;
        this.bubble.value = null;
        this.shout.value = null;
        this.card.value = null;
        this.guide.value = null;
        this.flights.value = [];
        this.incoming.value = { coins: 0, drinks: 0 };
        this.dealing.value = false;
        this.world.aiming = false;
        this.world.syncPeople();
        this.world.setView(screen === 'chore' ? 'counter' : screen);
        const { audio } = this;
        audio.tension(0);
        audio.sizzle(0);
        audio.ambience({ title: 0.6, look: 0.2, counter: 0.35, seats: 0.7, fish: 1, grill: 0, claw: 0.4, chore: 0 }[screen]);
        this.tune();
        this.settle();
        this.touch();
    }

    enter(): void {
        this.audio.wake();
        if (this.game.save.me.name) this.toCounter();
        else this.toLook();
    }

    /** 在店裡走到鏡子、烤蝦台前面 */
    visit(place: Place): void {
        if (place === 'mirror') this.toLook();
        else if (place === 'counter') this.toCounter();
        else if (place === 'board') this.sheet.value = 'board';
        else if (place === 'claw') this.toClaw();
        else if (this.game.save.grillOpen && this.game.save.net.length) this.sheet.value = 'cook';
    }

    /** 離開之前要先問一聲的畫面（換造型、烤蝦）自己掛在這裡，返回鍵才走同一條路 */
    leaving: (() => void) | null = null;
    /** 走到店裡的鏡子前面來的，換好還站在鏡子前面 */
    byMirror = false;
    toLook(): void {
        this.byMirror = this.screen.value === 'seats';
        this.go('look');
    }
    leaveLook(): void {
        void this.syncRoll();
        if (this.byMirror) this.go('seats');
        else this.comeIn();
    }
    /** 沒報過名的人還不能到櫃台 */
    private comeIn(): void {
        if (this.game.save.me.name) this.toCounter();
        else this.toTitle();
    }
    finishLook(me: Me): void {
        this.game.dress(me.look);
        this.game.save.me = me;
        this.syncMe();
        this.persist();
        this.leaveLook();
    }
    buyWear(kind: WearKind, item: Wear): void {
        this.paid(this.game.buyWear(kind, item));
    }
    putOn(kind: WearKind, id: string): void {
        const { me, before } = this.game.save;
        this.game.dress(put(me.look, kind, id, before));
        this.audio.play('equip');
        this.syncMe();
        this.persist();
    }
    /** 換上獎品；`on` 是 `false` 就換回本來的樣子 */
    don(skin: Skin, on: boolean): void {
        if (!isFlair(skin)) {
            this.putOn(skin.kind, on ? skin.id : this.game.save.before[skin.kind] ?? CLOSET[skin.kind][0]!.id);
            this.touch();
            return;
        }
        if (!this.game.wear(skin.kind, on ? skin.id : PLAIN_FLAIR[skin.kind])) return;
        this.audio.play('equip');
        this.persist();
        this.touch();
    }
    wearing({ kind, id }: Skin): boolean {
        const { me, flair } = this.g.value.save;
        if (!(kind in flair) && coverOf(me.look, kind as WearKind)) return false;
        return ({ ...me.look, ...flair } as Record<string, unknown>)[kind] === id;
    }
    private syncMe(): void {
        const { me, champion } = this.game.save;
        this.world.setMe(me.name ? me.look : null);
        void this.world.hangKing(champion && me.name ? this.pose('me') : null);
    }

    private rollKey = '';
    /** 牆上的高手榜：名次、成績、長相有變才重寫 */
    private async syncRoll(): Promise<void> {
        const { save } = this.game;
        const rows = honors(save);
        const key = JSON.stringify([rows, save.me.look]);
        if (key === this.rollKey) return;
        this.rollKey = key;
        // 顯示卡半路被收走：下次再寫
        await this.world.hangRoll(rows.map((r) => ({ ...r, shots: r.faces.map((id) => this.pose(id)) }))).catch(() => (this.rollKey = ''));
    }

    toTitle(): void {
        this.go('title');
    }

    toCounter(): void {
        if (this.game.match) this.game.endMatch();
        else this.game.leaveSeat();
        this.go('counter');
        void this.syncRoll();
        this.persist();
        this.greet();
    }

    private greet(): void {
        const { save } = this.game;
        const g = save.net.reduce((sum, c) => sum + c.g, 0);
        this.boss(
            save.remote === 'held' ? 'remote'
                : g > 1500 ? 'bigNet'
                : g > 0 ? (this.game.quote().factor < 0.97 ? 'cheap' : 'net')
                : save.ticketMs > 0 ? 'ticket'
                : this.game.broke ? 'broke'
                : save.stats.casts === 0 ? 'first'
                : save.champion && Math.random() < 0.4 ? 'champion'
                : 'welcome',
        );
    }

    toSeats(): void {
        // 拉到時間歸零才想換位子：這張單已經沒了
        if (this.game.save.ticketMs <= 0) {
            this.toCounter();
            return;
        }
        this.game.leaveSeat();
        this.go('seats');
        void this.syncRoll();
    }

    sit(id: number): void {
        if (!this.game.sit(id)) return;
        this.audio.play('sit');
        this.lastSeat.value = id;
        this.go('fish');
        // 等一下有人拿出來賭的東西先拍好，開口的時候照片才來得及
        for (const t of stakes(this.game.save)) void this.print(t.get);
    }
    /** 椅子還空著就直接坐回去，不然重新挑 */
    resume(): void {
        if (this.lastSeat.value !== null && this.seatFree(this.lastSeat.value)) this.sit(this.lastSeat.value);
        else this.toSeats();
    }
    seatFree(id: number): boolean {
        return !this.game.npcs.some((n) => n.seat.id === id);
    }

    // ------ 櫃台上的事

    private paid(ok: boolean, sound: Sound = 'buy'): boolean {
        this.audio.play(ok ? sound : 'deny');
        if (ok) this.persist();
        this.touch();
        return ok;
    }

    buyTicket(hours: number): void {
        if (!this.paid(this.game.buyTicket(hours))) return;
        this.toSeats();
    }
    renew(): boolean {
        return this.paid(this.game.renew());
    }
    /** 走到想換蝦的人旁邊，他就開口；走開了就不講 */
    private asking = false;
    meet(who: NpcId | null): void {
        if (this.asking) this.bubble.value = null;
        this.asking = who !== null;
        if (!who) return;
        this.speak(who, ASKS[who]!);
        this.bubbleLeft = Infinity;
    }
    /** 拿蝦換一件：東西馬上拿出來 */
    trade(t: Trade): void {
        if (this.game.trade(t)) this.hand();
    }
    private hand(): void {
        this.sheet.value = null;
        this.persist();
        for (const prize of this.game.save.prizes) this.push({ kind: 'prize', prize, key: ++this.key });
    }
    /** 老闆在秤蝦、拿錢 */
    readonly dealing = ref(false);
    sell(): void {
        const { net } = this.game.save;
        const { g } = this.game.quote();
        this.deal({ net, g, total: this.game.sell() });
    }
    returnRemote(): void {
        const total = this.game.returnRemote();
        if (!total) return;
        this.syncTv();
        this.world.gladBoss();
        this.deal({ net: [], g: 0, total });
        this.boss('returned');
    }
    /** 錢當下就入帳、存好，畫面上的數字等錢飛到才跳。不用看完，隨時可以走 */
    private deal(what: Deal): void {
        // 上一筆還在飛的算已經到了，不然它一落地會把這一筆也一起算進去
        this.flights.value = [];
        this.incoming.value = { coins: what.total, drinks: 0 };
        this.dealing.value = true;
        this.bubble.value = null;
        this.world.deal(what);
        this.persist();
        this.settle();
        this.touch();
    }
    private dealt(beat: Beat): void {
        const { audio } = this;
        if (beat === 'drop') audio.play('weigh');
        else if (beat === 'read') audio.play('beep');
        else if (beat === 'ring') audio.play('till');
        else if (beat === 'shut') audio.play('close');
        else if (beat === 'pay') {
            const { coins } = this.incoming.value;
            this.pocket(Array.from({ length: Math.min(HANDFUL.most, 1 + Math.floor(coins / HANDFUL.each)) }, () => ({ icon: 'coin', ...this.world.cashAt })));
            // 還遙控器的那一句留著
            if (!this.bubble.value) this.boss('sold');
        } else this.dealing.value = false;
    }
    /** 不想等：錢馬上給 */
    hurry(): void {
        if (this.dealing.value) this.world.hall.counter.skip();
    }
    private syncTv(): void {
        this.world.hall.tv.channel = this.game.save.remote === 'returned' ? 'baseball' : 'stock';
    }

    buyRod(id: RodId): void {
        const had = this.game.save.ownedRods.includes(id);
        this.paid(this.game.buyRod(id), had ? 'equip' : 'buy');
    }
    buyHook(id: HookId): void {
        const had = this.game.save.ownedHooks.includes(id);
        this.paid(this.game.buyHook(id), had ? 'equip' : 'buy');
    }
    buyRig(id: RigId): void {
        const had = this.game.save.ownedRigs.includes(id);
        this.paid(this.game.buyRig(id), had ? 'equip' : 'buy');
    }
    buyBait(id: BaitId): void {
        this.paid(this.game.buyBait(id));
    }
    useBait(id: BaitId): void {
        this.paid(this.game.useBait(id), 'equip');
        this.note(`換上${baitOf(id).name}`, 'bait');
    }
    drink(id: DrinkId): void {
        if (this.paid(this.game.drink(id), 'drink')) this.sheet.value = null;
    }

    // ------ 釣

    stow(): void {
        const card = this.card.value;
        if (!card || performance.now() - card.at < CARD_MIN_MS) return;
        // 數字還在跳就按：直接跳到底，下一下才收
        if (this.tally.value < 1) {
            this.tally.value = 1;
            this.cheer(card);
            return;
        }
        this.game.stow();
        this.card.value = null;
        if (this.game.fishing.gathered > 1) this.tellFlock();
        this.audio.play('stow');
        this.persist();
        this.touch();
    }

    /** 第一次聚到蝦，要有人講影子是做什麼的；旁邊剛好沒人，就用紙條講 */
    private tellFlock(): void {
        const known = this.knows('flock');
        if (this.talk('flock', known ? 0.12 : 1)) this.learn('flock');
        else if (!known && this.quiet) {
            this.note('蝦影越多，中得越快', 'net');
            this.learn('flock');
        }
    }

    acceptDuel(): void {
        this.game.acceptDuel();
        this.touch();
    }

    // ------ 烤蝦、刷池子、比賽

    lightGrill(pick: number[]): void {
        const list = pick.map((i) => this.game.save.net[i]!);
        this.grillPick = pick;
        this.grill = new Grill(list.map((c) => c.g), new Rng(Date.now()));
        this.go('grill');
        this.world.layGrill(list, this.grill);
    }
    finishGrill(): void {
        const { list } = this.grill!;
        const burnt = list.filter((s) => s.off === 'burnt').length;
        const stars = list.filter(isPretty).length;
        this.game.eat(this.grillPick, list.length - burnt, stars);
        this.audio.play('done');
        this.leaveGrill();
        const raw = list.some((s) => s.heat.some((h) => sideLook(h) === 'raw'));
        this.push({ kind: 'cooked', stars, why: burnt ? 'burnt' : raw ? 'raw' : 'over' });
    }
    /** 烤到一半不烤了。`lost`：已經看得出烤得怎樣，蝦就不能放回網子，不然烤壞了重來就好 */
    quitGrill(lost: boolean): void {
        if (lost) this.game.eat(this.grillPick, 0, 0);
        this.leaveGrill();
    }
    private leaveGrill(): void {
        this.audio.sizzle(0);
        this.world.clearGrill();
        this.persist();
        this.go('seats');
    }
    /** 夾娃娃機：盒子的位置記著，走開再回來還在原地 */
    claw: Claw<Good> | null = null;
    /** 探頭看旁邊那片玻璃，前後才分得清楚 */
    readonly clawAside = ref(false);
    get clawOpen(): boolean {
        return this.g.value.save.ways.includes('claw');
    }
    private toClaw(): void {
        if (!this.clawOpen) return;
        this.stockClaw();
        // 卡在牆邊的，趁你不在有人擺好了
        if (!this.claw!.busy) this.claw!.rescue();
        this.clawBox.develop(this.world.renderer);
        this.go('claw');
        this.playClaw();
    }
    private get clawBox() {
        return this.world.hall.games.claw;
    }
    private stockClaw(): void {
        if (!this.claw) {
            this.claw = new Claw(this.clawRng);
            this.claw.fill(goods(this.game.save, this.clawRng));
            this.clawBox.attach(this.claw, (item) => this.boxArt(item));
        }
        this.clawBox.count(this.game.save.clawPaid, this.game.clawSure);
    }
    private readonly clawRng = new Rng(Date.now());
    /** 盒子上印的照片；餌料、飲料沒有照片 */
    private boxArt(item: Good): Promise<string> | null {
        const { skin } = goodOf(item);
        return skin ? this.print(skin) : null;
    }
    aside(on: boolean): void {
        this.clawAside.value = this.world.clawAside = on;
    }
    /** 投幣。沒在夾就直接開始；正在夾的先記著，這一次夾完接著夾 */
    payClaw(): void {
        const { claw, game } = this;
        if (!claw || !this.paid(game.payClaw(), 'coin')) return;
        this.clawBox.count(game.save.clawPaid, game.clawSure);
        // 還在搖的時候投滿，這一爪就是強爪
        if (claw.phase === 'steer' && !game.clawLeft) claw.strong = true;
        this.playClaw();
    }
    /** 還有投過沒夾的，或是投滿了，就接著夾 */
    playClaw(): void {
        const { claw, game } = this;
        if (claw && !claw.busy && claw.boxes.length && game.playClaw()) claw.start(!game.clawLeft);
        this.touch();
    }
    /** 盒子掉進洞裡了。獎品夾走就空著；全部夾完，上面掉下來一整批餌料和飲料，之後夾走一盒補一盒 */
    clawed(items: readonly Good[]): void {
        const { game, clawRng } = this;
        const claw = this.claw!;
        for (const item of items) game.clawed(item);
        if (!claw.boxes.length) for (const { item, size } of goods(game.save, clawRng)) claw.add(item, size);
        else for (const item of items) if (isSnack(item)) {
            const size = item.startsWith('drink:') ? 'big' : 'small';
            claw.add(snackFor(game.save, size, clawRng), size);
        }
        this.clawBox.count(game.save.clawPaid, game.clawSure);
        this.hand();
    }
    leaveClaw(): void {
        this.aside(false);
        this.go('seats');
    }
    toChore(): void {
        this.go('chore');
    }
    /** 刷乾淨的那一刻就算數，收尾的動畫還沒跑完就按返回也不會白刷 */
    chored(): void {
        this.game.doChore();
        this.persist();
    }
    leaveChore(): void {
        this.go('counter');
        this.boss('chore');
    }

    startMatch(): void {
        if (!this.paid(this.game.startMatch(), 'whistle')) return;
        this.go('fish');
        this.world.hall.ticker.say('蝦王賽 開始！', '#ff5a5a');
    }
    // ------ 存檔、照片

    persist(): void {
        this.sinceSave = 0;
        const wrote = writeSave(this.game.snapshot());
        if (wrote === 'elsewhere' && this.modal.value?.kind !== 'elsewhere') this.modal.value = { kind: 'elsewhere' };
        if (wrote !== 'blocked' || this.warnedStorage) return;
        this.warnedStorage = true;
        this.note('這個瀏覽器存不了進度', 'lock');
    }

    /** 換一份存檔（匯入、從頭開始） */
    replace(save: Save): void {
        this.game = new Game(save, crypto.getRandomValues(new Uint32Array(1))[0]!);
        this.g.value = this.game;
        this.world.setGame(this.game);
        this.claw = null;
        this.syncTv();
        this.syncMe();
        this.persist();
        this.hourSlip = null;
        void this.syncRoll();
        this.comeIn();
    }

    photo(species: SpeciesId, color?: ColorId): string {
        const key = `${species}:${color ?? ''}`;
        void this.darkroom.wash(key, () => photograph(this.world.renderer, this.world.env, species, 360, color));
        return this.darkroom.prints.get(key) ?? BLANK;
    }
    /** 圖鑑裡自己釣到的那一張 */
    snap(species: SpeciesId, { g, color, look }: Snap): string {
        const worn = this.game.save.looks[look]!;
        const key = `snap:${species}:${g}:${color ?? ''}:${lookKey(worn)}`;
        void this.darkroom.wash(key, () => trophy(this.world.renderer, this.world.env, { species, g, ...(color && { color }) }, worn, 360));
        return this.darkroom.prints.get(key) ?? BLANK;
    }
    face(id: PersonId | 'me'): string {
        void this.pose(id);
        return this.darkroom.prints.get(this.faceKey(id)) ?? BLANK;
    }
    /** 自己穿上那一件的樣子 */
    tryOn(kind: WearKind, id: string): string {
        const [key, shoot] = this.fitting(kind, id);
        void this.darkroom.wash(key, shoot);
        return this.darkroom.prints.get(key) ?? BLANK;
    }
    private fitting(kind: WearKind, id: string): [string, Shoot] {
        const { me, before } = this.game.save;
        const look = put(kind === 'socks' || kind === 'shoes' ? rolledUp(me.look) : me.look, kind, id, before);
        const crop = wearOf(kind, id)?.covers ? 'whole' : SHOT_OF[kind];
        return [`${crop}:${JSON.stringify(look)}`, () => portrait(this.world.renderer, look, 176, crop)];
    }
    /** 獎品的照片 */
    pic(skin: Skin): string {
        if (!isFlair(skin)) return this.tryOn(skin.kind, skin.id);
        void this.display(skin);
        return this.darkroom.prints.get(this.skinKey(skin)) ?? BLANK;
    }
    /** 一張照片，洗好了才給 */
    private print(skin: Skin): Promise<string> {
        return isFlair(skin) ? this.display(skin) : this.darkroom.wash(...this.fitting(skin.kind, skin.id));
    }
    /** 花色套在現在用的那支竿子上，換了竿子握把就不一樣 */
    private skinKey({ kind, id }: FlairSkin): string {
        return `${kind}:${id}:${kind === 'paint' ? this.game.save.rod : ''}`;
    }
    private display(skin: FlairSkin, now = false): Promise<string> {
        const { renderer, env } = this.world;
        return this.darkroom.wash(this.skinKey(skin), () => showcase(renderer, env, { ...skin, rod: this.game.save.rod } as Shown), now);
    }
    /** 換了造型就是另一張 */
    private faceKey(id: PersonId | 'me'): string {
        return id === 'me' ? lookKey(this.g.value.save.me.look) : id;
    }
    private pose(id: PersonId | 'me', now = false): Promise<string> {
        return this.darkroom.wash(this.faceKey(id), () => portrait(this.world.renderer, id === 'me' ? this.game.save.me.look : id, 176), now);
    }
    /** 拉開鐵門之前先把每一類照片拍過一張，畫法準備好了後面才不會頓。榜上的人都要先拍：捏一個人要花一點時間，進店以後才做會頓 */
    async prepare(next: (step: Exclude<Step, 'shop'>, part?: number) => Promise<void>): Promise<void> {
        this.stockClaw();
        await this.world.warmUp(next);
        const { renderer, env } = this.world;
        const shots = [
            ...honors(this.game.save).flatMap((r) => r.faces).map((id) => () => this.pose(id, true)),
            ...(['female', 'soft'] as const).map((id) => () => this.darkroom.wash(`${id}:`, () => photograph(renderer, env, id, 360), true)),
            () => this.pose('me', true),
            ...([{ kind: 'float', id: 'classic' }, { kind: 'watch', id: 'tv' }, { kind: 'paint', id: 'marble' }] as const).map((what) => () => this.display(what, true)),
        ];
        const washing: Promise<unknown>[] = [];
        for (const shoot of shots) {
            await next('photos', 1 / shots.length);
            // 顯示卡半路被收走也照樣開店，用到的時候再洗
            washing.push(shoot().catch(() => undefined));
        }
        await Promise.all(washing);
        await this.syncRoll();
        // 剛洗好的大頭照也要在鐵門後面畫過一次
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        this.ready.value = true;
    }
}

export const SESSION: InjectionKey<Session> = Symbol('session');
export function useSession(): Session {
    return inject(SESSION)!;
}
