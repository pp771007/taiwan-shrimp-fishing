/** 把規則、3D 場景、聲音、存檔接在一起。介面只讀這裡的狀態、只叫這裡的動作 */
import { inject, ref, shallowReactive, shallowRef, triggerRef, watch, type InjectionKey } from 'vue';
import { Audio, type Sound } from '../audio/audio.ts';
import { RIVALS, baitOf, colorOf, rigOf, sizeRank, speciesOf, type BaitId, type ColorId, type Depth, type DrinkId, type HookId, type RigId, type Rival, type RodId, type SpeciesId } from '../engine/balance.ts';
import { Game, newSave, type GameEvent, type Match, type NpcId, type Save } from '../engine/game.ts';
import { doingOf, type Catch, type Grade } from '../engine/fishing.ts';
import type { Me, Wear, WearKind } from '../engine/look.ts';
import { BLANK } from '../world/kit.ts';
import { portrait, type PersonId } from '../world/people.ts';
import { photograph } from '../world/shrimp.ts';
import { World } from '../world/world.ts';
import { rivalFaces } from '../ui/text.ts';
import { BOSS, LINES, NPC_NAMES, type BossCue, type Cue } from './lines.ts';
import { readSave, writeSave } from './save.ts';
import { buzz, settings } from './settings.ts';
import { TapGuard } from './tap-guard.ts';

export type Screen = 'title' | 'look' | 'counter' | 'seats' | 'fish' | 'grill' | 'chore';
export type Sheet = 'gear' | 'dex' | 'board' | 'settings' | 'net' | 'drinks' | 'time' | 'cook' | 'match';
export type Modal =
    | { kind: 'ticketEnd' }
    | { kind: 'rankUp'; rival: Rival; rank: number }
    | { kind: 'matchEnd'; match: Match }
    | { kind: 'king'; g: number }
    | { kind: 'cooked'; stars: number; burnt: number }
    | { kind: 'elsewhere' };
export interface Card {
    /** `size`：蓋第幾級的尺寸章，0 是沒有 */
    items: (Catch & { fresh: boolean; record: boolean; size: number })[];
    /** 連續中幾竿 */
    streak: number;
    at: number;
}
export interface Shout {
    text: string;
    sub?: string;
    tone: 'good' | 'bad' | 'plain';
    key: number;
}
export interface Note {
    text: string;
    icon: string;
    key: number;
}
export interface Bubble {
    who: NpcId | 'boss';
    text: string;
    key: number;
}
export type Hand = 'drag' | 'tap' | 'swipe' | 'swipe-left' | 'swipe-right' | 'hold' | 'release' | 'wait' | 'left' | 'right';
export interface Coach {
    text: string;
    /** 沒有手勢的：要他自己決定，或只是講一聲 */
    hand: Hand | null;
}

const PULSE_S = 0.2;
/** 兩張照片隔多久洗；第一張等紙攤開的動畫跑完 */
const WASH_GAP_S = 0.04;
const WASH_WAIT_S = 0.24;
const SAVE_EVERY_S = 12;
const SHOUT_MS = 1700;
const NOTE_MS = 3200;
/** 撇一眼看得完：起頭一秒四，每個字再加一點 */
const bubbleMs = (text: string) => 1400 + text.length * 190;
/** 面對著池子、客人可以隨口搭話的畫面 */
const CHATTY: readonly Screen[] = ['title', 'fish'];
const CARD_MIN_MS = 450;
/** 畫面剛換掉時的點擊不算。Android 把 300 毫秒內的第二下當連點 */
const DOUBLE_TAP_MS = 350;
/** 自己跳出來的框要再久一點：看到、停手大約半秒多 */
const SURPRISE_MS = 700;
/** 教學的時候放慢，讓人來得及看字再動手 */
const SLOW_TAKE = 0.22;
const SLOW_FLICK = 0.4;
/** 第一次看到的訊號、第一次有第二隻靠過來：慢到讀得完阿土伯那句話 */
const SLOW_NEW = 0.4;
/** 浮標的新訊號，第一次出現時阿土伯講一次。`dir`：浮標往哪邊滑 */
const SIGNAL_LESSONS: Readonly<Record<string, (dir: number) => Coach>> = {
    fake: () => ({ text: '沉一下就彈回來，是假的。', hand: 'wait' }),
    carry: () => ({ text: '牠搬著餌在走，等牠停。', hand: 'wait' }),
    dive: () => ({ text: '往下鑽了，現在就拉！', hand: 'swipe' }),
    brush: (dir) => (dir > 0 ? { text: '有蝦路過絆到線，往左上甩！', hand: 'swipe-left' } : { text: '有蝦路過絆到線，往右上甩！', hand: 'swipe-right' }),
};
/** 阿土伯在哪一張椅子都聽得到的話：跟規則有關，不能靠運氣聽到 */
const TIPS = {
    mercy: '別急，接下來這隻比較老實。',
    grown: '會釣了嘛，接下來的蝦比較精。',
    dark: '暗的時候蝦最敢吃，顧好竿子。',
} as const;
/** 鉤得多牢。勾好的不用講 */
const GRADE_SAY: Readonly<Partial<Record<Grade, { text: string; tone: Shout['tone']; sub: string }>>> = {
    shallow: { text: '勾到嘴邊', tone: 'plain', sub: '容易掉，輕輕拉' },
    snag: { text: '巴蝦！', tone: 'plain', sub: '勾到身體，容易掉' },
    deep: { text: '整個吞了', tone: 'good', sub: '勾得很牢' },
};
/** 這一口結束了 */
const BITE_OVER: readonly GameEvent['type'][] = ['hooked', 'miss', 'left', 'stolen', 'cut'];
/** 連中幾竿跑馬燈會報 */
const CHEER_AT: readonly number[] = [3, 5, 10, 15, 20];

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
    readonly shout = shallowRef<Shout | null>(null);
    readonly notes = shallowRef<Note[]>([]);
    readonly gift = shallowRef<{ drink: DrinkId; why: string; key: number } | null>(null);
    /** 下戰帖的人說的那句 */
    readonly dare = ref('');
    readonly bubble = shallowRef<Bubble | null>(null);
    /** 剛剛坐的那張椅子：去櫃台回完蝦，一按就坐回去 */
    readonly lastSeat = ref<number | null>(null);
    readonly coach = shallowRef<Coach | null>(null);
    /** 剛剛是用鍵盤在釣：教學改畫按鍵 */
    readonly byKey = ref(false);
    /** 烤台上放的是網子裡的哪幾隻 */
    grillPick: number[] = [];
    /** 每一格都要更新的元件掛在這裡 */
    readonly onFrame = new Set<(dt: number) => void>();

    private readonly modals: Modal[] = [];
    /** 洗好的照片。還沒好先空著，好了用到的畫面自己會換上 */
    private readonly prints = shallowReactive(new Map<string, string>());
    private readonly washing = new Map<string, Promise<string>>();
    /** 排隊等洗的。捏一隻蝦要算十幾毫秒，慢的手機七十，所以沒人要看就不洗，要看的一次洗一張 */
    private readonly darkroom: (() => void)[] = [];
    private washIn = 0;
    private last = 0;
    private pulse = 0;
    private sinceSave = 0;
    private key = 0;
    private bubbleLeft = 0;
    private shoutLeft = 0;
    private chat = 9;
    private giftLeft = 0;
    private warnedStorage = false;
    readonly taps = new TapGuard();

    constructor(canvas: HTMLCanvasElement) {
        this.game = new Game(readSave() ?? newSave(), crypto.getRandomValues(new Uint32Array(1))[0]!);
        this.g = shallowRef(this.game) as Session['g'];
        this.world = new World(canvas, this.game);
        this.world.setGame(this.game);
        this.world.onSplash = () => this.audio.play('plop');
        this.syncTv();
        this.syncMe();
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
        this.last = performance.now();
        requestAnimationFrame(this.frame);
    }

    // ------ 每一格

    private readonly frame = (now: number): void => {
        requestAnimationFrame(this.frame);
        const real = Math.max(0, (now - this.last) / 1000);
        const dt = Math.min(0.05, real);
        this.last = now;
        const live = !this.paused;
        if (live) this.advance(dt);
        this.world.render(dt, live);
        this.audio.tick(dt);
        this.fade(dt);
        for (const f of this.onFrame) f(dt);
        if (this.darkroom.length && (this.washIn -= dt) <= 0) {
            this.washIn = WASH_GAP_S;
            this.darkroom.shift()!();
        }
        this.pulse -= dt;
        if (this.pulse <= 0) {
            this.pulse = PULSE_S;
            this.updateCoach();
            this.tune();
            this.touch();
        }
    };

    /** 坐著的時候，看紙、看框都不扣時間；畫面被系統收走的時候也是 */
    get paused(): boolean {
        return this.world.lost || (this.screen.value === 'fish' && (this.sheet.value !== null || this.modal.value !== null));
    }

    /** 東西剛換位置就叫一次 */
    settle(ms = DOUBLE_TAP_MS): void {
        this.taps.hold(ms);
    }

    /** 現在該放什麼音樂。停電和蝦王靠近的時候要安靜 */
    private tune(): void {
        const { game } = this;
        this.audio.setMood(
            this.screen.value !== 'fish' || game.match?.done ? 'lobby'
                : game.match ? 'match'
                : game.blackoutMs > 0 || game.fishing.stalked ? 'off'
                : 'pool',
        );
    }

    private advance(dt: number): void {
        this.game.tick(dt * 1000 * this.speed());
        for (const e of this.game.drain()) {
            this.world.handle(e);
            this.react(e);
        }
        const fight = this.game.fishing.fight;
        this.audio.tension(fight ? Math.min(1, fight.tension / fight.breakAt) : 0);
        this.sinceSave += dt;
        if (this.sinceSave > SAVE_EVERY_S && this.screen.value === 'fish') this.persist();
        this.chat -= dt;
        if (this.chat <= 0) {
            this.chat = 13 + Math.random() * 14;
            if (this.screen.value === 'fish' && !this.game.fishing.fight) this.talk('idle', 1);
        }
    }

    private speed(): number {
        if (this.screen.value !== 'fish' || this.game.match) return 1;
        const { fishing: f } = this.game;
        if (f.phase === 'bite' && f.beat?.kind === 'take' && f.beatT > 500 && !this.knows('strike')) return SLOW_TAKE;
        if (f.phase === 'bite' && (this.signal || (f.mate && !this.knows('mate')))) return SLOW_NEW;
        if (this.drill) return SLOW_FLICK;
        return 1;
    }

    /** 牠正在使、或是馬上要使的招，還沒學會的話是哪一課 */
    private get drill(): string | null {
        const { fight } = this.game.fishing;
        const kind = fight && doingOf(fight);
        if (!kind) return null;
        const id = kind !== 'flick' ? kind : fight.lead.combo[0] > 2 && this.knows('fight') ? 'combo' : 'fight';
        return this.knows(id) ? null : id;
    }

    private fade(dt: number): void {
        const ms = dt * 1000;
        if (this.bubble.value && (this.bubbleLeft -= ms) <= 0) this.bubble.value = null;
        if (this.shout.value && (this.shoutLeft -= ms) <= 0) this.shout.value = null;
        if (this.gift.value && (this.giftLeft -= ms) <= 0) this.gift.value = null;
        if (this.tip && (this.tipLeft -= ms) <= 0) this.tip = null;
    }

    /** 規則那邊的東西變了，叫畫面重讀 */
    touch(): void {
        triggerRef(this.g);
    }

    // ------ 發生的事 → 聲音、震動、字、旁人的反應

    private react(e: GameEvent): void {
        const { audio, game } = this;
        if (BITE_OVER.includes(e.type)) this.endBite();
        switch (e.type) {
            case 'cast':
                audio.play('cast');
                this.learn('cast');
                break;
            case 'splash':
                audio.play('splash');
                buzz(12);
                if (game.fishing.gathered > 1) this.learn('gather');
                break;
            case 'reel': audio.play('reel'); break;
            case 'jig':
                audio.play('jig');
                if (e.good) audio.play('gather');
                this.learn('jig');
                break;
            case 'mate':
                audio.play('mate');
                this.sawMate = !game.match;
                break;
            case 'mateAway': audio.play('mateAway'); break;
            case 'scatter': audio.play('scatter'); break;
            case 'mercy':
            case 'grown':
                this.hint(e.type);
                break;
            case 'spook':
                audio.play('spook');
                this.yell('嚇到牠了', 'plain', e.why === 'jig' ? '抖太快，隔一下再抖' : '還沒吃，先別拉線');
                break;
            case 'beat': this.beat(e.kind); break;
            case 'second':
                audio.play('second');
                buzz([25, 40, 25]);
                break;
            case 'hooked': {
                const how = GRADE_SAY[e.grade];
                audio.play('hook');
                buzz(70);
                this.learn('strike');
                this.learn('nibble');
                this.drilled.clear();
                if (e.color) {
                    audio.play('fresh');
                    this.yell(`${colorOf(e.color).name}的！`, 'good', how?.sub);
                } else if (how) this.yell(how.text, how.tone, how.sub);
                break;
            }
            case 'flick':
                audio.play('flick');
                buzz([18, 22, 18, 22, 18]);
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
            case 'landed': this.land(e.catches); break;
            case 'lose':
                audio.play(e.why);
                buzz(160);
                this.yell(e.why === 'burst' ? '噴蝦了' : '掉了', 'bad', e.why === 'burst' ? '線太緊' : '線太鬆');
                this.talk('lose', 0.5);
                break;
            case 'miss':
                audio.play('reel');
                if (e.why === 'early') {
                    this.yell('太早了', 'bad', '沉下去停住再拉');
                    this.talk('early', 0.35);
                } else if (e.why === 'carry') this.yell('太早了', 'bad', '牠還在搬，等牠停');
                else this.yell('沒勾到', 'bad', '往反方向揚竿');
                break;
            case 'claw':
                audio.play('claw');
                this.yell('被夾了一下', 'bad');
                break;
            case 'stolen': this.yell('餌被偷吃了', 'bad'); audio.play('slip'); break;
            case 'dissolved': this.yell('餌散掉了', 'plain'); break;
            case 'cut': this.yell('線被剪斷了', 'bad', '往下鑽就要快拉'); audio.play('burst'); break;
            case 'tangle': this.yell('打結了', 'bad', '天秤要按到圈圈滿'); audio.play('tangle'); break;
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
                this.push({ kind: 'ticketEnd' });
                this.persist();
                break;
            case 'baitOut': this.note('餌用完了，換回乾蝦米', 'bait'); break;
            case 'sipEnd': this.note('飲料退了', 'drink'); break;
            case 'omen':
                audio.play('omen');
                buzz([200, 100, 400]);
                break;
            case 'kingCaught': {
                audio.play('king');
                const g = Math.max(0, ...game.save.net.filter((c) => c.species === 'king').map((c) => c.g));
                this.world.hall.ticker.say(`${this.seatNo} 號 釣到蝦王！！！`, '#ff5a5a');
                this.push({ kind: 'king', g });
                break;
            }
            case 'gift':
                audio.play('gift');
                this.gift.value = { drink: e.drink, why: { double: '老闆請你', ribbon: '彩帶蝦換到', duel: '你贏了' }[e.why], key: ++this.key };
                this.giftLeft = NOTE_MS;
                break;
            case 'duelAsk':
                this.dare.value = this.lineOf(e.id, 'dare');
                audio.speak(e.id, this.dare.value.length);
                buzz(30);
                break;
            case 'duelOn':
                audio.play('whistle');
                this.world.hall.ticker.say(`${this.seatNo} 號 跟${NPC_NAMES[e.id]}比一場`, '#ffd23f');
                break;
            case 'duelMine': audio.play('chime'); break;
            case 'duelTheirs': buzz(30); break;
            case 'duelWon':
                audio.play('rank');
                this.speak(e.id, this.lineOf(e.id, 'beaten'));
                break;
            case 'duelLost':
                audio.play('bell');
                this.yell('輸了', 'bad');
                this.speak(e.id, this.lineOf(e.id, 'beat'));
                break;
            case 'duelDraw':
                audio.play('bell');
                this.yell('平手', 'plain');
                break;
            case 'prize':
                audio.play('coins');
                this.note(`彩帶上綁著 ${e.coins} 元`, 'coin');
                break;
            case 'newSpecies': audio.play('fresh'); break;
            case 'rankUp':
                audio.play('rank');
                this.world.hall.ticker.say(`恭喜 ${this.seatNo} 號 登上蝦王榜第 ${RIVALS.length + 1 - e.rank} 名`, '#ffd23f');
                this.push({ kind: 'rankUp', rival: e.rival, rank: e.rank });
                break;
            case 'npc':
                audio.play('plop');
                if (Math.random() < 0.3) this.talk('own', 1, e.id);
                break;
            case 'blackout':
                audio.play(e.on ? 'powerOff' : 'powerOn');
                if (e.on && !this.knows('dark')) {
                    this.hint('dark');
                    this.learn('dark');
                } else if (e.on) this.talk('dark', 1);
                else this.world.hall.ticker.say('電來了 請繼續', '#7dff9a');
                break;
            case 'matchHalf':
                this.world.hall.ticker.say('比賽剩一半 再放一次蝦', '#7dff9a');
                break;
            case 'matchEnd':
                audio.play('whistle');
                if (game.match!.won) this.syncMe();
                this.push({ kind: 'matchEnd', match: game.match! });
                this.persist();
                break;
        }
    }

    private beat(kind: string): void {
        const { audio } = this;
        // 沒看過的訊號停在畫面上，直到牠換下一個動作
        if (kind !== 'rest') this.endSignal();
        if (kind in SIGNAL_LESSONS && !this.game.match && this.knows('strike') && !this.knows(kind)) this.signal = kind;
        if (kind === 'nibble') {
            audio.play('nibble');
            buzz(8);
        } else if (kind === 'fake') {
            audio.play('fake');
            buzz(18);
        } else if (kind === 'carry') audio.play('carry');
        else if (kind === 'take') {
            audio.play('take');
            buzz(45);
        } else if (kind === 'dive') {
            audio.play('dive');
            buzz([30, 30, 60]);
        }
    }

    private land(catches: readonly Catch[]): void {
        const { dex } = this.game.save;
        const items = catches.map((c) => {
            const had = dex[c.species];
            const size = sizeRank(c.species, c.g);
            return {
                ...c,
                fresh: !had || (c.color !== undefined && !had.colors?.includes(c.color)),
                record: (had?.bestG ?? Infinity) < c.g,
                // 第一次到這個尺寸，或是真的很大隻才蓋
                size: size > 1 || size > sizeRank(c.species, had?.bestG ?? 0) ? size : 0,
            };
        });
        const { streak, gathered } = this.game.fishing;
        this.card.value = { items, streak, at: performance.now() };
        this.learn('fight');
        for (const id of this.drilled) this.learn(id);
        if (gathered > 1) this.audio.play('gather');
        if (CHEER_AT.includes(streak)) this.world.hall.ticker.say(`${this.seatNo} 號 連中 ${streak} 竿`, '#ffd23f');
        const two = catches.length > 1;
        this.audio.play(two ? 'double' : 'land');
        buzz(two ? [60, 50, 60, 50, 120] : 50);
        this.persist();
        if (catches.some((c) => c.species === 'king')) this.talk('king', 1);
        else if (two) this.talk('double', 0.9);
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

    note(text: string, icon: string): void {
        const n = { text, icon, key: ++this.key };
        this.notes.value = [...this.notes.value.slice(-1), n];
        window.setTimeout(() => (this.notes.value = this.notes.value.filter((x) => x !== n)), NOTE_MS);
    }

    /** 挑一個看得到的人開口。`sees` 只算鏡頭方向，不知道中間隔著布簾或號碼牌，所以先看人在哪個畫面 */
    private talk(cue: Cue, chance: number, only?: NpcId): void {
        if (!CHATTY.includes(this.screen.value) || this.bubble.value || this.coach.value || Math.random() > chance) return;
        const able = this.game.npcs.filter((n) => (!only || n.id === only) && LINES[n.id][cue] && this.world.sees(n.id));
        const who = able[Math.floor(Math.random() * able.length)];
        if (!who) return;
        this.speak(who.id, this.lineOf(who.id, cue));
    }
    private lineOf(id: NpcId, cue: Cue): string {
        const lines = LINES[id][cue]!;
        return lines[Math.floor(Math.random() * lines.length)]!;
    }

    private speak(who: NpcId | 'boss', text: string): void {
        this.bubble.value = { who, text, key: ++this.key };
        this.bubbleLeft = bubbleMs(text);
        this.audio.speak(who, text.length);
    }

    boss(cue: BossCue): void {
        const lines = BOSS[cue];
        this.speak('boss', lines[Math.floor(Math.random() * lines.length)]!.replace('{name}', this.game.save.me.name));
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

    // ------ 教學

    /** 正在演的、還沒看過的浮標訊號 */
    private signal: string | null = null;
    /** 這一口有第二隻靠過來，講過要賭什麼了 */
    private sawMate = false;
    private tip: Coach | null = null;
    private tipLeft = 0;
    /** 這一隻教了哪幾招，拉上來才算學會 */
    private readonly drilled = new Set<string>();

    knows(id: string): boolean {
        return this.game.save.taught.includes(id);
    }
    learn(id: string): void {
        if (!this.knows(id)) this.game.save.taught.push(id);
    }

    private hint(id: keyof typeof TIPS): void {
        this.tip = { text: TIPS[id], hand: null };
        this.tipLeft = bubbleMs(TIPS[id]);
    }

    private updateCoach(): void {
        const next = this.lesson() ?? (this.screen.value === 'fish' && !this.paused ? this.tip : null);
        const now = this.coach.value;
        if (next?.text === now?.text) return;
        this.coach.value = next;
        if (next) {
            this.bubble.value = null;
            this.audio.speak('uncle', next.text.length);
        }
    }

    private lesson(): Coach | null {
        if (this.screen.value !== 'fish' || this.game.match || this.paused) return null;
        const { fishing: f, save } = this.game;
        switch (f.phase) {
            case 'ready':
                if (rigOf(save.rig).balance && !this.knows('balance')) return { text: '天秤要按住，圈圈滿了再放開。', hand: 'hold' };
                if (!this.knows('cast')) return { text: '手指拖著找位置，放開就下竿。', hand: 'drag' };
                return f.gathered > 1 && !this.knows('gather') ? { text: '蝦子聚過來了，再下同一個點。', hand: 'drag' } : null;
            case 'soak':
                if (!this.knows('jig')) return { text: '點一下抖抖餌，蝦子會注意到。', hand: 'tap' };
                return this.knows('nibble') ? null : { text: '等。眼睛看著浮標。', hand: 'wait' };
            case 'bite':
                if (this.signal) return SIGNAL_LESSONS[this.signal]!(f.beat!.dir);
                if (f.eating) {
                    if (!this.knows('strike')) return { text: '沉下去停住了，往上滑！', hand: 'swipe' };
                    return f.mated && !this.knows('mate') ? this.mateLesson() : null;
                }
                return this.knows('nibble') ? null : { text: '輕輕抖是牠在試，還不要拉。', hand: 'wait' };
            case 'fight': {
                const { drill } = this;
                if (drill) this.drilled.add(drill);
                const { frail, dir, call } = f.fight!;
                const brittle = frail > 1 && !this.knows('soft');
                if (brittle) this.drilled.add('soft');
                if (drill === 'fight') return { text: '牠在彈，放手！', hand: 'release' };
                if (drill === 'combo') return { text: '牠會連彈三下，停了再拉。', hand: 'release' };
                if (!drill && !brittle && this.knows('fight')) return null;
                // 跟秤上寫的一樣，不要兩邊講相反的話
                if (call === 'let') return { text: '線快斷了，先放一下！', hand: 'release' };
                if (drill === 'grip') return { text: '夾住池底了，撐住！', hand: 'hold' };
                if (drill === 'run' && call !== 'pull') return dir > 0 ? { text: '往右邊跑了，往左帶！', hand: 'left' } : { text: '往左邊跑了，往右帶！', hand: 'right' };
                if (brittle) return { text: '殼很軟，一下一下輕輕拉。', hand: 'tap' };
                return { text: '按住，把牠拉上來。', hand: 'hold' };
            }
            default:
                return null;
        }
    }
    private endSignal(): void {
        if (this.signal) this.learn(this.signal);
        this.signal = null;
    }
    private endBite(): void {
        this.endSignal();
        if (this.sawMate) this.learn('mate');
        this.sawMate = false;
    }

    /** 第二隻靠過來：只講賭什麼，要不要賭他自己決定 */
    private mateLesson(): Coach {
        const { fishing: f } = this.game;
        if (f.joined) return { text: '兩隻都咬上了，拉！', hand: 'swipe' };
        if (!f.mate || f.mate.leaving) return { text: '牠不來了，先拉這隻！', hand: 'swipe' };
        if (f.restless) return { text: '這隻待不住了，隨時會跑！', hand: null };
        return { text: '又來一隻！要拉，還是賭兩隻？', hand: null };
    }

    // ------ 走動

    private go(screen: Screen): void {
        this.screen.value = screen;
        this.sheet.value = null;
        this.bubble.value = null;
        this.shout.value = null;
        this.card.value = null;
        this.coach.value = null;
        this.tip = null;
        this.world.aiming = false;
        this.world.syncPeople();
        this.world.setView(screen === 'chore' ? 'counter' : screen);
        const { audio } = this;
        audio.tension(0);
        audio.sizzle(0);
        audio.ambience({ title: 0.6, look: 0.2, counter: 0.35, seats: 0.7, fish: 1, grill: 0, chore: 0 }[screen]);
        this.tune();
        this.settle();
        this.touch();
    }

    enter(): void {
        this.audio.wake();
        if (this.game.save.me.name) this.toCounter();
        else this.toLook();
    }

    toLook(): void {
        this.go('look');
    }
    /** 沒報過名的人還不能到櫃台 */
    leaveLook(): void {
        if (this.game.save.me.name) this.toCounter();
        else this.toTitle();
    }
    finishLook(me: Me): void {
        this.game.save.me = me;
        this.syncMe();
        this.toCounter();
    }
    buyWear(kind: WearKind, item: Wear): void {
        this.paid(this.game.buyWear(kind, item));
    }
    putOn(kind: WearKind, id: string): void {
        Object.assign(this.game.save.me.look, { [kind]: id });
        this.audio.play('equip');
        this.syncMe();
        this.persist();
    }
    private syncMe(): void {
        const { me, champion } = this.game.save;
        this.world.setMe(me.name ? me.look : null);
        void this.world.hangKing(champion && me.name ? this.pose('me') : null);
    }

    toTitle(): void {
        this.go('title');
    }

    toCounter(): void {
        if (this.game.match) this.game.endMatch();
        else this.game.leaveSeat();
        this.go('counter');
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
    }

    sit(id: number): void {
        if (!this.game.sit(id)) return;
        this.audio.play('sit');
        this.lastSeat.value = id;
        this.go('fish');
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
        if (this.paid(this.game.buyTicket(hours))) this.toSeats();
    }
    renew(): boolean {
        return this.paid(this.game.renew());
    }
    sell(): number {
        const total = this.game.sell();
        this.paid(true, 'coins');
        this.settle();
        this.boss('sold');
        return total;
    }
    returnRemote(): void {
        if (!this.game.returnRemote()) return;
        this.paid(true, 'coins');
        this.syncTv();
        this.boss('returned');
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
    setDepth(depth: Depth): void {
        this.game.setDepth(depth);
        this.paid(true, 'equip');
    }
    drink(id: DrinkId): void {
        if (this.paid(this.game.drink(id), 'drink')) this.sheet.value = null;
    }

    // ------ 釣

    stow(): void {
        const card = this.card.value;
        if (!card || performance.now() - card.at < CARD_MIN_MS) return;
        this.game.stow();
        this.card.value = null;
        this.audio.play('stow');
        this.learn('stow');
        this.persist();
        this.touch();
    }

    acceptDuel(): void {
        this.game.acceptDuel();
        this.touch();
    }

    // ------ 烤蝦、刷池子、比賽

    lightGrill(pick: number[]): void {
        const list = pick.map((i) => this.game.save.net[i]!);
        this.grillPick = pick;
        this.go('grill');
        this.world.layGrill(list);
        this.audio.sizzle(1);
    }
    finishGrill(done: readonly number[], burnt: number): void {
        const stars = this.game.eat(this.grillPick, done);
        this.audio.sizzle(0);
        this.audio.play('done');
        this.world.clearGrill();
        this.toCounter();
        this.push({ kind: 'cooked', stars, burnt });
    }
    toChore(): void {
        this.go('chore');
    }
    finishChore(): void {
        this.game.doChore();
        this.persist();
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
        this.syncTv();
        this.syncMe();
        this.persist();
        this.leaveLook();
    }

    photo(species: SpeciesId, color?: ColorId): string {
        const key = `${species}:${color ?? ''}`;
        void this.wash(key, () => photograph(this.world.renderer, this.world.env, species, 360, color));
        return this.prints.get(key) ?? BLANK;
    }
    face(id: PersonId | 'me'): string {
        void this.pose(id);
        return this.prints.get(this.faceKey(id)) ?? BLANK;
    }
    /** 換了造型就是另一張 */
    private faceKey(id: PersonId | 'me'): string {
        return id === 'me' ? JSON.stringify(this.game.save.me.look) : id;
    }
    private pose(id: PersonId | 'me', now = false): Promise<string> {
        return this.wash(this.faceKey(id), () => portrait(this.world.renderer, id === 'me' ? this.game.save.me.look : id, 176), now);
    }
    private wash(key: string, shoot: () => Promise<string>, now = false): Promise<string> {
        const already = this.washing.get(key);
        if (already) return already;
        if (!this.darkroom.length) this.washIn = WASH_WAIT_S;
        const job = now ? shoot() : new Promise<void>((turn) => this.darkroom.push(turn)).then(shoot);
        this.washing.set(key, job);
        // 顯示卡半路被收走：下次用到再洗
        job.then((url) => this.prints.set(key, url), () => this.washing.delete(key));
        return job;
    }
    /** 拉開鐵門之前先把每一類照片拍過一張，畫法準備好了後面才不會頓。眼前的對手一坐下就要露臉，也先拍 */
    async prepare(): Promise<void> {
        await this.world.warmUp();
        const { renderer, env } = this.world;
        const rival = RIVALS[this.game.save.rank];
        await Promise.allSettled([
            ...(rival ? rivalFaces(rival.id) : ['uncle' as const]).map((id) => this.pose(id, true)),
            ...(['female', 'soft'] as const).map((id) => this.wash(`${id}:`, () => photograph(renderer, env, id, 360), true)),
        ]);
        this.ready.value = true;
    }
}

export const SESSION: InjectionKey<Session> = Symbol('session');
export function useSession(): Session {
    return inject(SESSION)!;
}
