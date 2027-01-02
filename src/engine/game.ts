/** 一整間蝦場：錢、時間、座位、鄰座、裝備、高手榜。釣一隻蝦的過程在 `fishing.ts` */
import {
    BUYBACK, CLAW, COLORS, DRINKS, DRINK_MS, DUEL_FROM_CAUGHT, FED_MS, GRILL_FROM_COINS, GRUDGE, HOUR_MS, JIN_G, KING, MATCH_FEE, MATCH_MS, MATCH_PRIZE, MATCH_RIVALS, RENEW_PRICE, SHELTER, TRADE_EVERY_CAUGHT, TRADE_FROM_CAUGHT,
    RIVALS, START_COINS, TICKETS, baitOf, colorOf, hookOf, rigOf, rodOf, sizeRank, speciesOf,
    type BaitId, type ColorId, type DrinkId, type HookId, type RigId, type RodId, type Species, type SpeciesId,
} from './balance.ts';
import { DEEDS, PLAIN_FLAIR, hasFlair, type DeedId, type Flair, type FlairKind, type Skin } from './deeds.ts';
import { Fishing, type Catch, type FishEvent, type FishingEnv } from './fishing.ts';
import { GRILL_ROOM } from './grill.ts';
import { CLOSET, PLAIN, lookKey, wearKey, type Look, type Me, type Way, type Wear, type WearKind } from './look.ts';
import { WAITS, WAY_IDS, feastReady, lacking, offers, spotted, stakes, skinKey, snacksIn, goodOf, type FeastId, type Good, type Trade, type WayId } from './ways.ts';
import { Pool, SEATS, clampCast, crosses, reachOf, type Seat } from './pool.ts';
import { Rng, clamp } from './rng.ts';

export const SAVE_VERSION = 1;

/** 釣到那一刻拍的照片。存的是拍了什麼，要看的時候再洗 */
export interface Snap {
    g: number;
    color?: ColorId;
    /** 哪一刻（毫秒） */
    at: number;
    /** 當時穿什麼：`Save.looks` 的第幾套 */
    look: number;
}
export interface DexEntry {
    count: number;
    bestG: number;
    /** 釣過哪幾種顏色 */
    colors?: ColorId[];
    /** 第一次釣到的那張。有照片以前就釣到的沒有 */
    first?: Snap;
    /** 後來更重的，留最重的那張 */
    best?: Snap;
}
export interface Save {
    version: number;
    coins: number;
    /** 這張單還剩多少（毫秒） */
    ticketMs: number;
    playedMs: number;
    seat: number | null;
    net: Catch[];
    rod: RodId;
    hook: HookId;
    rig: RigId;
    bait: BaitId;
    ownedRods: RodId[];
    ownedHooks: HookId[];
    ownedRigs: RigId[];
    baits: Partial<Record<BaitId, number>>;
    drinks: Partial<Record<DrinkId, number>>;
    sip: { drink: DrinkId; leftMs: number } | null;
    /** 烤蝦吃飽還剩多久，釣的時候才算；時間到、換一張單都留著 */
    fedMs: number;
    /** 烤蝦台開放了沒 */
    grillOpen: boolean;
    dex: Partial<Record<SpeciesId, DexEntry>>;
    /** 圖鑑照片裡穿過的每一套，同一套只記一次 */
    looks: Look[];
    /** 這張單從開始到現在釣了多少 */
    trip: { g: number; count: number };
    /** 這一小時釣了多少、最重的是哪隻，還有幾隻彩帶蝦在池子裡。`before`：開始之前最好的一小時幾克 */
    window: { ms: number; g: number; count: number; ribbons: number; top: Catch | null; before: number };
    /** 最近幾個小時各釣幾克，新的在後面 */
    hours: number[];
    best: { g: number; count: number };
    /** 高手榜贏過幾個人 */
    rank: number;
    /** 老闆最近收了多少蝦 */
    soldG: number;
    champion: boolean;
    /** 上次遇到鎮店蝦是玩到什麼時候 */
    kingAt: number;
    /** 有一隻扯斷線、帶著你的鉤子跑了，還沒釣回來 */
    grudge: boolean;
    /** 遙控器：還沒釣到、在身上、還給老闆了 */
    remote: 'lost' | 'held' | 'returned';
    stats: {
        casts: number; caught: number; doubles: number; bestStreak: number; spent: number; earned: number; biggestG: number; duels: number;
        /** 斷線幾次、烤來吃了幾隻、釣上來的裡面拉最久的 */
        snaps: number; eaten: number; longestMs: number;
        /** 停電時、半夜各釣到幾竿，跟隔壁纏線幾次，烤到三顆星幾次 */
        dark: number; night: number; noodles: number; feasts: number;
    };
    /** 喝過哪幾種飲料、在哪幾張椅子釣到過 */
    tasted: DrinkId[];
    sat: number[];
    /** 做到了哪些成就、現在用哪些獎品的樣子 */
    deeds: DeedId[];
    flair: Flair;
    /** 戴上獎品之前，自己平常戴的帽子、眼鏡是哪一件 */
    before: Partial<Record<WearKind, string>>;
    /** 看過哪些教學 */
    taught: string[];
    me: Me;
    /** 買過、換到、夾到的衣服帽子和竿子花色 */
    closet: string[];
    /** 開放了哪些拿東西的地方 */
    ways: WayId[];
    /** 夾娃娃機連續夾空幾次 */
    clawPaid: number;
    /** 夾娃娃機投了幣、還沒夾的次數 */
    clawPlays: number;
    /** 現在是誰想跟你換蝦；釣滿 `askFrom` 隻，下一個人才會來 */
    asker: NpcId | null;
    askFrom: number;
    /** 還沒領的獎，先拿到的在前面 */
    prizes: Prize[];
    /** 跨到別人的線，被誰唸過幾次：下次換一句 */
    scolds: Partial<Record<NpcId, number>>;
}

/** 一個還沒領的獎：第一次釣到變色的、雙弓、彩帶蝦、贏了隔壁、贏過榜上第幾個人、蝦王賽冠軍、第一次釣到鎮店蝦、成就 */
export type Prize =
    | { kind: 'double' | 'duel' | 'color'; drink: DrinkId }
    | { kind: 'ribbon'; drink: DrinkId; coins: number }
    | { kind: 'rank'; rank: number }
    | { kind: 'match'; first: boolean }
    | { kind: 'king' }
    /** 烤蝦台開放了 */
    | { kind: 'grill' }
    | { kind: 'deeds'; ids: readonly DeedId[] }
    /** 新開放的地方 */
    | { kind: 'open'; ways: readonly WayId[] }
    /** 夾娃娃、換蝦、比贏、過節拿到的東西。`card`：以前的集點卡，還沒換的 */
    | { kind: 'thing'; from: Way | 'card'; things: readonly Skin[] }
    /** 夾到餌料、飲料 */
    | { kind: 'snack'; good: Good };
/** 這個獎領下去，多少錢、哪幾罐飲料 */
export function lootOf(p: Prize): { coins: number; drinks: readonly DrinkId[] } {
    switch (p.kind) {
        case 'double': case 'duel': case 'color': return { coins: 0, drinks: [p.drink] };
        case 'ribbon': return { coins: p.coins, drinks: [p.drink] };
        case 'rank': {
            const { coins = 0, drinks = [] } = RIVALS[p.rank - 1]!.reward;
            return { coins, drinks };
        }
        case 'match': return { coins: MATCH_PRIZE, drinks: [] };
        case 'king': case 'grill': case 'deeds': case 'open': case 'thing': case 'snack': return { coins: 0, drinks: [] };
    }
}

/** 剛釣到的這一隻，跟以前釣過的比 */
export interface Feat {
    /** 這一種、或這個顏色，第一次釣到 */
    fresh: boolean;
    /** 這一種原本最重幾克；沒釣過是 `null` */
    best: number | null;
    /** 破了這一種的紀錄 */
    beat: boolean;
    /** 比釣過的任何一隻都重 */
    top: boolean;
    /** 蓋第幾級的尺寸章，0 是沒有。第一次到這個尺寸，或是真的很大隻才蓋 */
    size: number;
}
export function featOf({ dex, stats }: Save, c: Catch): Feat {
    const had = dex[c.species];
    const best = had?.bestG ?? null;
    const size = sizeRank(c.species, c.g);
    return {
        fresh: !had || (c.color !== undefined && !had.colors?.includes(c.color)),
        best,
        beat: best !== null && c.g > best,
        top: stats.biggestG > 0 && c.g > stats.biggestG,
        size: size > 1 || size > sizeRank(c.species, best ?? 0) ? size : 0,
    };
}

/** 這一套是 `looks` 的第幾個。沒有照片在用的順便丟掉 */
function wearing(save: Save): number {
    const snaps = Object.values(save.dex).flatMap((e) => [e.first, e.best].filter((x) => x !== undefined));
    const used = [...new Set(snaps.map((x) => x.look))];
    save.looks = used.map((i) => save.looks[i]!);
    for (const x of snaps) x.look = used.indexOf(x.look);
    const key = lookKey(save.me.look);
    const had = save.looks.findIndex((l) => lookKey(l) === key);
    return had < 0 ? save.looks.push({ ...save.me.look }) - 1 : had;
}

/** 釣過變色的了 */
export const knowsColor = ({ dex }: Save) => Object.values(dex).some((e) => e.colors?.length);

/** 這一種現在不會來：要先做到什麼。`null` 是已經在池子裡了 */
export type Gate = 'rank' | 'deed' | 'champion' | 'snap' | 'rain' | null;
export function gateOf({ id, fromRank, deed }: Species, save: Save): Gate {
    if (save.dex[id]) return null;
    if (id === 'king') return save.champion ? null : 'champion';
    if (id === 'grudge') return save.grudge ? null : 'snap';
    if (id === 'leaf') return 'rain';
    if (deed) return save.deeds.includes(deed) ? null : 'deed';
    return fromRank > save.rank ? 'rank' : null;
}

const freshWindow = (before: number): Save['window'] => ({ ms: 0, g: 0, count: 0, ribbons: 0, top: null, before });
/** 磅單上畫幾個小時 */
export const HOURS_KEPT = 7;
/** 一小時秤一次的成績 */
export interface HourResult {
    g: number;
    count: number;
    top: Catch | null;
    before: number;
    /** 最近幾小時各幾克，最後一個是這一次 */
    recent: readonly number[];
}

export function newSave(): Save {
    return {
        version: SAVE_VERSION,
        coins: START_COINS,
        ticketMs: 0,
        playedMs: 0,
        seat: null,
        net: [],
        rod: 'public', hook: 'public', rig: 'pair', bait: 'dry',
        ownedRods: ['public'], ownedHooks: ['public'], ownedRigs: ['pair'],
        baits: { liver: 5 },
        drinks: {},
        sip: null,
        fedMs: 0,
        grillOpen: false,
        dex: {},
        looks: [],
        trip: { g: 0, count: 0 },
        window: freshWindow(0),
        hours: [],
        best: { g: 0, count: 0 },
        rank: 0,
        soldG: 0,
        champion: false,
        kingAt: NEVER,
        grudge: false,
        remote: 'lost',
        stats: { casts: 0, caught: 0, doubles: 0, bestStreak: 0, spent: 0, earned: 0, biggestG: 0, duels: 0, snaps: 0, eaten: 0, longestMs: 0, dark: 0, night: 0, noodles: 0, feasts: 0 },
        tasted: [],
        sat: [],
        deeds: [],
        flair: { ...PLAIN_FLAIR },
        before: {},
        taught: [],
        me: { name: '', look: { ...PLAIN } },
        closet: [],
        ways: [],
        clawPaid: 0,
        asker: null,
        askFrom: TRADE_FROM_CAUGHT,
        clawPlays: 0,
        prizes: [],
        scolds: {},
    };
}

/** 從來沒遇過鎮店蝦 */
const NEVER = -1e12;

export type NpcId = 'uncle' | 'kid' | 'him' | 'her' | 'pro' | 'rider' | 'teacher' | 'chef';
export interface Npc {
    id: NpcId;
    seat: Seat;
    spot: { x: number; z: number };
    /** 還要多久會有動靜 */
    nextMs: number;
    /** 正在拉蝦 */
    pullingMs: number;
    /** 站起來換位子，還沒坐下：線不在水裡。坐下了會提早歸零 */
    upMs: number;
}

export type GameEvent =
    | FishEvent
    | { type: 'stock'; ribbons: number }
    /** 新手期過了，蝦子開始有花招 */
    | { type: 'grown' }
    | { type: 'timeWarning' | 'baitOut' | 'sipEnd' | 'fedEnd' | 'omen' | 'matchHalf' | 'matchHurry' | 'matchTime' }
    | { type: 'matchEnd'; /** 哨音一響就比完了 */ atWhistle: boolean }
    /** 一小時滿了，榜上比的重量從頭算 */
    /** 一小時到了，或整張單的時間到了 */
    | { type: 'hourOver'; hour: HourResult }
    | { type: 'ticketEnd'; hour: HourResult }
    | { type: 'kingCaught'; g: number }
    /** 看到你釣到他要的蝦，想跟你換 */
    | { type: 'wants'; id: NpcId }
    | { type: 'gift'; why: 'double' | 'ribbon' | 'duel' | 'color' }
    | { type: 'newSpecies' | 'record' | 'newColor' | 'newSize'; species: SpeciesId }
    | { type: 'duelAsk' | 'duelGone' | 'duelOn' | 'duelMine' | 'duelTheirs' | 'duelHurry' | 'duelTime' | 'duelExtra'; id: NpcId }
    | { type: 'duelWon' | 'duelLost' | 'duelDraw'; id: NpcId; mine: number; theirs: number; /** 哨音一響就比完了 */ atWhistle: boolean; /** 加賽分出來的 */ extra: boolean }
    | { type: 'rankUp'; rank: number }
    | { type: 'npc'; id: NpcId }
    /** 剛剛那一竿跨在他的線上，收回來敲到他的竿子 */
    | { type: 'knock'; id: NpcId }
    | { type: 'blackout'; on: boolean };

export interface Match {
    leftMs: number;
    count: number;
    g: number;
    rivals: { id: string; name: string; count: number; g: number; at: number[] }[];
    done: boolean;
    won: boolean;
}
export interface Placing {
    id: string;
    name: string;
    count: number;
    g: number;
}
/** 現在的名次，第一名在最前面。`hand`：剛離水、還沒收進網子的 */
export function standings(m: Match, name: string, hand: readonly Catch[] = []): Placing[] {
    const mine = { id: 'me', name, count: m.count + hand.length, g: hand.reduce((sum, c) => sum + c.g, m.g) };
    return [...m.rivals.map((r) => ({ id: r.id, name: r.name, count: r.count, g: r.g })), mine].sort((a, b) => b.count - a.count || b.g - a.g);
}

/** 店裡的人找你比一場：時間內釣得多的贏，一樣多就加賽，先釣到一隻的贏。不理他就算了，輸了也不扣東西 */
export interface Duel {
    /** 他拿出來賭的東西；已經被你贏走了就是送飲料 */
    stake?: Skin;
    id: NpcId;
    on: boolean;
    /** 平手，正在加賽 */
    extra: boolean;
    /** 還沒答應時是他等多久，開始之後是比多久 */
    leftMs: number;
    mine: number;
    theirs: number;
}
export const DUEL_ASK_MS = 10_000;
const DUEL_MS = 120_000;
export const DUEL_EXTRA_MS = 30_000;
/** 剩這麼久開始催，蝦王賽也是 */
export const HURRY_MS = 20_000;
/** 這一小時的第幾秒來找你：比完加賽，下一次放蝦還沒到 */
const DUEL_AT = [35_000, 130_000] as const;
const DUEL_CHANCE = 0.75;
/** 比的時候都很認真，中得比平常快；這樣會看浮標的人大約六成多會贏，剛學的四成左右 */
const DUEL_EVERY: Partial<Record<NpcId, readonly [number, number]>> = {
    kid: [11_000, 21_000], her: [10_700, 20_500], him: [9_700, 18_500], rider: [7_500, 14_500], uncle: [6_500, 12_500], pro: [6_700, 12_100],
};
/** 你排到第幾，誰會覺得可以跟你比 */
const DUEL_BY_RANK: readonly (readonly NpcId[])[] = [['kid'], ['kid', 'her'], ['her', 'him'], ['her', 'him'], ['rider', 'uncle'], ['rider', 'uncle', 'pro'], ['uncle', 'pro']];

/** 時間剩這麼多時廣播 */
const WARN_MS = 50_000;
const NPC_EVERY: Record<NpcId, readonly [number, number]> = {
    uncle: [17_000, 31_000],
    pro: [13_000, 24_000],
    rider: [24_000, 50_000],
    him: [34_000, 72_000],
    her: [31_000, 67_000],
    kid: [43_000, 84_000],
    teacher: [17_000, 31_000],
    chef: [19_000, 36_000],
};
const NPC_PULL_MS = 3200;
/** 跨到同一個人的線幾次，他就受不了 */
const FED_UP = 2;
/** 不搬的人：阿土伯永遠坐同一張，情侶要坐隔壁 */
const STAYS: readonly NpcId[] = ['uncle', 'him', 'her'];
/** 走過去坐下最久多久 */
const MOVE_MS = 30_000;
/** 搬去的位子離玩家至少幾公尺：坐隔壁等一下又會跨到 */
const APART_M = 2.6;
/** 招牌正下方那張 */
const UNCLE_SEAT = 9;
/** 下竿離別人的浮標這麼近會炒米粉 */
const NOODLE_M = 0.42;
/** 前幾隻最好釣，再釣這麼多隻之後全開 */
export const EASY_CAUGHT = 10;
const SEASON_CAUGHT = 70;
const NOODLE_CHANCE = 0.55;
const RIBBON_CHANCE = 0.45;
const RIBBON_PER_CAST = 0.19;
/** 彩帶上綁的紅包 */
export const RIBBON_COINS = [50, 100, 100, 150, 200] as const;
const BLACKOUT_CHANCE = 0.14;
const BLACKOUT_MS = 22_000;
const CHORE_HOURS = 0.5;
const REMOTE_REWARD = 1000;
/** 整數小時的單，最後一小時跟單子同時結束；差這麼一點就當作一起，超時拉上來那隻才算得進這一小時 */
const SAME_END_MS = 1000;

/** 老闆還沒降價時，這一隻回蝦多少 */
export const worthOf = (c: Catch) => (c.g / JIN_G) * speciesOf(c.species).pricePerJin * (c.color ? colorOf(c.color).worth : 1);

export class Game {
    save: Save;
    readonly pool: Pool;
    readonly fishing: Fishing;
    npcs: Npc[] = [];
    match: Match | null = null;
    duel: Duel | null = null;
    private duelAt = Infinity;
    blackoutMs = 0;
    /** 外面的時間是不是半夜 */
    late = false;
    /** 外面在下雨 */
    raining = false;
    /** 現在是哪一刻（毫秒），照片上的日期用。由外面告訴它 */
    now = 0;
    private blackoutAt = Infinity;
    private warned = false;
    private out: GameEvent[] = [];
    private readonly rng: Rng;
    /** 這一竿跨在誰的線上；這張單跨過每個人幾次、有沒有人唸過了 */
    private crossing: NpcId | null = null;
    private readonly knocks = new Map<NpcId, number>();
    private scolded = false;

    constructor(save: Save, seed: number) {
        this.save = save;
        this.rng = new Rng(seed);
        this.pool = new Pool(this.rng);
        this.fishing = new Fishing(this.rng, this.pool, () => this.env());
        this.seatNpcs();
        // 門檻調低過，以前最好的成績可能早就超過了：一打開就補上，榜上才不會排錯
        this.climb(save, this.out);
        this.award(save);
        this.unlock();
    }

    drain(): GameEvent[] {
        const list = this.out;
        this.out = [];
        return list;
    }

    get seat(): Seat | null {
        return this.save.seat === null ? null : SEATS[this.save.seat]!;
    }
    get isFishing(): boolean {
        return this.save.seat !== null && (this.match ? !this.match.done : this.save.ticketMs > 0 || this.unpaid);
    }
    /**
     * 這一小時開始秤了、還沒結帳。只看剩餘時間的話，最後一隻拉完就沒人去宣布時間到。
     * 從存檔看，不另外記：時間到、還沒結帳就關掉網頁的，下次進來照樣要結
     */
    private get unpaid(): boolean {
        return this.save.window.ms > 0;
    }
    /** 時間到了但正在拉，讓他拉完 */
    private get finishing(): boolean {
        return this.fishing.phase === 'fight' || this.fishing.phase === 'landed';
    }
    /** 訊號多複雜：看釣過幾隻，不看坐了多久 —— 還抓不到訣竅的人，不會越坐越難 */
    get seasoned(): number {
        const { caught } = this.save.stats;
        return caught < EASY_CAUGHT ? 0 : clamp((caught - EASY_CAUGHT) / SEASON_CAUGHT, 0.08, 1);
    }

    // ------ 櫃台

    buyTicket(hours: number): boolean {
        const ticket = TICKETS.find((t) => t.hours === hours);
        if (!ticket || !this.pay(ticket.price)) return false;
        if (this.save.ticketMs <= 0) this.freshTicket();
        this.save.ticketMs += hours * HOUR_MS;
        this.warned = false;
        return true;
    }

    /** 坐著直接續一小時 */
    renew(): boolean {
        if (!this.pay(RENEW_PRICE)) return false;
        this.save.ticketMs = Math.max(0, this.save.ticketMs) + HOUR_MS;
        this.warned = false;
        return true;
    }

    /** 還有獎金沒領的不算 */
    get broke(): boolean {
        const { ticketMs, coins, net, prizes } = this.save;
        return ticketMs <= 0 && net.length === 0 && prizes.reduce((sum, p) => sum + lootOf(p).coins, coins) < TICKETS[0]!.price;
    }

    /** 領最前面那個獎。錢和飲料這時候才進口袋 */
    claim(): Prize | null {
        const { save } = this;
        const prize = save.prizes.shift();
        if (!prize) return null;
        const { coins, drinks } = lootOf(prize);
        this.earn(coins);
        if (prize.kind === 'match') save.stats.earned += coins;
        for (const d of drinks) save.drinks[d] = (save.drinks[d] ?? 0) + 1;
        if (prize.kind === 'thing') save.closet.push(...prize.things.map(skinKey).filter((k) => !save.closet.includes(k)));
        if (prize.kind === 'snack') {
            const snack = goodOf(prize.good).snack!;
            if ('bait' in snack) save.baits[snack.bait] = (save.baits[snack.bait] ?? 0) + snack.n;
            else save.drinks[snack.drink] = (save.drinks[snack.drink] ?? 0) + snack.n;
        }
        return prize;
    }

    // ------ 不用錢買的東西

    /** 今天是哪個節日，外面的日曆說的 */
    season: FeastId | null = null;
    /** 到了就開放，開了不關。同時到好幾個的（以前就到了，一打開才算）合成一張；節日的東西每年都會再送，已經有的不送 */
    unlock(): void {
        const { save, season } = this;
        const fresh = WAY_IDS.filter((w) => !save.ways.includes(w) && WAITS[w](save) <= 0);
        if (fresh.length) {
            save.ways.push(...fresh);
            save.prizes.push({ kind: 'open', ways: fresh });
        }
        if (!season || !feastReady(save)) return;
        const things = lacking(save, season);
        if (things.length) save.prizes.push({ kind: 'thing', from: season, things });
    }
    /** 網子裡有幾隻他要的 */
    has({ want }: Trade): number {
        return this.save.net.filter((c) => c.species === want).length;
    }
    /** 從最小隻的開始給，變色的留著 */
    trade(t: Trade): boolean {
        const { save } = this;
        if (!save.ways.includes('trade') || !offers(save).includes(t) || this.has(t) < t.count) return false;
        const gone = new Set(save.net.filter((c) => c.species === t.want).sort((a, b) => Number(a.color !== undefined) - Number(b.color !== undefined) || a.g - b.g).slice(0, t.count));
        save.net = save.net.filter((c) => !gone.has(c));
        save.prizes.push({ kind: 'thing', from: 'trade', things: [t.get] });
        save.asker = null;
        save.askFrom = save.stats.caught + TRADE_EVERY_CAUGHT;
        return true;
    }
    /** 現在投到多少算保夾 */
    get clawSure(): number {
        return snacksIn(this.save) ? CLAW.snackSure : CLAW.sure;
    }
    /** 離保夾還差多少；0 就是不用再付錢，強爪夾到出貨為止 */
    get clawLeft(): number {
        return Math.max(0, this.clawSure - this.save.clawPaid);
    }
    /** 投一次幣，能夾一次。可以一直投，先不夾 */
    payClaw(): boolean {
        const { save } = this;
        const price = Math.min(CLAW.price, this.clawLeft);
        if (!price || !save.ways.includes('claw') || !this.pay(price)) return false;
        save.clawPaid += price;
        save.clawPlays++;
        return true;
    }
    /** 掉進洞裡了 */
    playClaw(): boolean {
        const { save } = this;
        if (!this.clawLeft) return true;
        if (!save.clawPlays) return false;
        save.clawPlays--;
        return true;
    }
    clawed(good: Good): void {
        this.save.clawPaid = 0;
        const { skin } = goodOf(good);
        this.save.prizes.push(skin ? { kind: 'thing', from: 'claw', things: [skin] } : { kind: 'snack', good });
    }

    /** 刷池子換半小時 */
    doChore(): boolean {
        if (!this.broke) return false;
        this.freshTicket();
        this.save.ticketMs = CHORE_HOURS * HOUR_MS;
        this.warned = false;
        return true;
    }

    quote(net: readonly Catch[] = this.save.net) {
        const g = net.reduce((sum, c) => sum + c.g, 0);
        const over = Math.max(0, this.save.soldG + g / 2 - BUYBACK.fullG) / JIN_G;
        const factor = clamp(1 - over * BUYBACK.perJin, BUYBACK.floor, 1);
        const rows = new Map<string, { species: SpeciesId; color: ColorId | undefined; count: number; g: number; coins: number }>();
        for (const c of net) {
            const key = `${c.species}:${c.color ?? ''}`;
            const row = rows.get(key) ?? { species: c.species, color: c.color, count: 0, g: 0, coins: 0 };
            row.count++;
            row.g += c.g;
            row.coins += worthOf(c) * factor;
            rows.set(key, row);
        }
        // 變色的排最前面，一眼就看到值錢的
        const lines = [...rows.values()].map((r) => ({ ...r, coins: Math.round(r.coins) })).sort((a, b) => Number(b.color !== undefined) - Number(a.color !== undefined));
        return { g, factor, lines, total: lines.reduce((sum, l) => sum + l.coins, 0) };
    }

    sell(): number {
        const { g, total } = this.quote();
        this.earn(total);
        this.save.stats.earned += total;
        this.save.soldG += g;
        this.save.net = [];
        return total;
    }

    returnRemote(): number {
        if (this.save.remote !== 'held') return 0;
        this.save.remote = 'returned';
        this.earn(REMOTE_REWARD);
        this.award(this.save);
        return REMOTE_REWARD;
    }

    buyRod(id: RodId): boolean {
        if (!this.gear(this.save.ownedRods, id, rodOf(id))) return false;
        this.save.rod = id;
        return true;
    }
    buyHook(id: HookId): boolean {
        if (!this.gear(this.save.ownedHooks, id, hookOf(id))) return false;
        this.save.hook = id;
        return true;
    }
    buyRig(id: RigId): boolean {
        if (!this.gear(this.save.ownedRigs, id, rigOf(id))) return false;
        this.save.rig = id;
        return true;
    }
    buyBait(id: BaitId): boolean {
        const bait = baitOf(id);
        if (bait.price === 0 || bait.fromRank > this.save.rank || !this.pay(bait.price)) return false;
        this.save.baits[id] = (this.save.baits[id] ?? 0) + bait.uses;
        return true;
    }

    /** 這件衣服帽子能不能穿：一開始就有的、買過的、贏來而且領走了的 */
    hasWear(kind: WearKind, item: Wear): boolean {
        if (item.price || item.way) return this.save.closet.includes(wearKey(kind, item.id));
        return !item.prize || (this.won(item.prize) && !this.due(item.prize));
    }
    private won(prize: string): boolean {
        const { save } = this;
        if (prize === 'champion') return save.champion;
        if (prize === 'king') return save.dex.king !== undefined;
        const rival = RIVALS.findIndex((r) => r.id === prize);
        return rival < 0 ? save.deeds.some((id) => id === prize) : rival < save.rank;
    }
    /** 贏到的衣服帽子，還沒按領取 */
    due(prize: string): boolean {
        return this.save.prizes.some((p) =>
            p.kind === 'king' ? prize === 'king'
                : p.kind === 'match' ? p.first && prize === 'champion'
                : p.kind === 'rank' ? RIVALS[p.rank - 1]!.id === prize
                // 皇冠跟著獎金給，成就那一份裡的是黃金竿
                : p.kind === 'deeds' && prize !== 'champion' && p.ids.some((id) => id === prize));
    }
    /** 換衣服帽子。換掉的是哪一件要記得，獎品換下的時候才穿得回去；換掉的也是獎品就不記，不然兩頂會換來換去 */
    dress(look: Look): void {
        const { me, before } = this.save;
        for (const kind of Object.keys(CLOSET) as WearKind[]) {
            const old = (CLOSET[kind] as readonly Wear[]).find((x) => x.id === me.look[kind]);
            if (old && !old.prize && !old.way && old.id !== look[kind]) before[kind] = old.id;
        }
        me.look = look;
    }
    /** 做到了、獎品也領走了的成就 */
    get earned(): readonly DeedId[] {
        const { deeds, prizes } = this.save;
        return deeds.filter((id) => !prizes.some((p) => (p.kind === 'deeds' ? p.ids.includes(id) : id === 'champion' && p.kind === 'match' && p.first)));
    }
    /** 換成哪個獎品的樣子 */
    wear(kind: FlairKind, id: string): boolean {
        if (!hasFlair(this.earned, kind, id, this.save.closet)) return false;
        Object.assign(this.save.flair, { [kind]: id });
        return true;
    }
    buyWear(kind: WearKind, item: Wear): boolean {
        if (!item.price || this.hasWear(kind, item) || !this.pay(item.price)) return false;
        this.save.closet.push(wearKey(kind, item.id));
        return true;
    }

    /** 已經有的直接換上，沒有的付錢買 */
    private gear<T extends string>(owned: T[], id: T, item: { price: number; fromRank: number }): boolean {
        if (owned.includes(id)) return true;
        if (item.fromRank > this.save.rank || !this.pay(item.price)) return false;
        owned.push(id);
        return true;
    }

    useBait(id: BaitId): boolean {
        if (id !== 'dry' && !this.save.baits[id]) return false;
        if (this.save.bait === id) return true;
        this.save.bait = id;
        // 已經有蝦在吃的那一份不收回，換的餌從下一竿開始
        this.fishing.reel();
        return true;
    }

    drink(id: DrinkId): boolean {
        const left = this.save.drinks[id] ?? 0;
        if (left <= 0) return false;
        this.save.drinks[id] = left - 1;
        this.save.sip = { drink: id, leftMs: DRINK_MS };
        if (!this.save.tasted.includes(id)) this.save.tasted.push(id);
        this.award(this.save);
        return true;
    }

    /** 烤蝦：網子裡的 `indexes` 吃掉。`eaten` 幾隻能吃（焦掉的丟了）、`stars` 幾隻烤得漂亮 */
    eat(indexes: readonly number[], eaten: number, stars: number): void {
        const { save } = this;
        save.net = save.net.filter((_, i) => !indexes.includes(i));
        save.stats.eaten += eaten;
        // 還飽著又吃，不會越加越久
        save.fedMs = Math.max(save.fedMs, FED_MS[stars]!);
        if (stars === GRILL_ROOM) save.stats.feasts++;
        this.award(save);
    }

    // ------ 座位

    sit(id: number): boolean {
        if (this.npcs.some((n) => n.seat.id === id)) return false;
        this.save.seat = id;
        this.crossing = null;
        this.fishing.leave();
        return true;
    }
    leaveSeat(): void {
        if (this.fishing.phase === 'landed') this.stow();
        this.duel = null;
        this.save.seat = null;
        this.fishing.leave();
        if (!this.unpaid || this.save.ticketMs > 0) return;
        const hour = this.closeTicket();
        if (hour.count) this.out.push({ type: 'hourOver', hour });
    }

    // ------ 釣

    cast(x: number, z: number): boolean {
        if (!this.isFishing) return false;
        if (!this.fishing.cast(x, z)) return false;
        this.save.stats.casts++;
        this.crossing = this.over(this.fishing.spot);
        return true;
    }

    stow(): Catch[] {
        const got = this.fishing.stow();
        this.keep(got, this.save, this.out, this.match);
        if (this.duel?.on && got.length) this.scoreDuel('mine', got.length);
        return got;
    }

    // ------ 跨到別人的線

    /** 線下在這裡，會從誰的線上面跨過去。兩邊都當作從椅子直直到浮標 */
    private over(spot: { x: number; z: number }): NpcId | null {
        const me = this.seat!;
        return this.npcs.find((n) => n.pullingMs <= 0 && n.upMs <= 0 && crosses(me, spot, n.seat, n.spot))?.id ?? null;
    }
    /** 線收回來的時候敲一下 */
    private knock(): void {
        const { crossing: id } = this;
        if (!id || this.fishing.phase !== 'ready') return;
        this.crossing = null;
        this.knocks.set(id, (this.knocks.get(id) ?? 0) + 1);
        this.out.push({ type: 'knock', id });
    }
    private calmDown(): void {
        this.crossing = null;
        this.knocks.clear();
        this.scolded = false;
    }
    /** 誰受不了了。一張單最多一個，比賽、有人來下戰帖、停電的時候都不算 */
    get fedUp(): NpcId | null {
        if (this.scolded || this.match || this.duel || this.blackoutMs > 0 || !this.isFishing || this.fishing.phase !== 'ready') return null;
        return this.npcs.find((n) => n.pullingMs <= 0 && (this.knocks.get(n.id) ?? 0) >= FED_UP)?.id ?? null;
    }
    /** 他開口唸人。`nth`：以前被他唸過幾次；`to`：要搬去哪，不搬是 `null`；`out`：他不搬，叫你搬 */
    scold(id: NpcId): { nth: number; to: Seat | null; out: boolean } {
        const { save } = this;
        const n = this.npcs.find((k) => k.id === id)!;
        const nth = save.scolds[id] ?? 0;
        save.scolds[id] = nth + 1;
        this.scolded = true;
        const to = STAYS.includes(id) ? null : this.elsewhere();
        if (to) Object.assign(n, { seat: to, spot: this.npcSpot(to), nextMs: this.nextPull(id), upMs: MOVE_MS });
        return { nth, to, out: id === 'uncle' };
    }
    /** 搬到玩家抬頭看得到的空位：越正對面越好，前兩名挑一個 */
    private elsewhere(): Seat | null {
        const me = this.seat!;
        const off = (s: Seat) => Math.abs(Math.atan2((s.x - me.x) * Math.cos(me.yaw) - (s.z - me.z) * Math.sin(me.yaw), -(s.x - me.x) * Math.sin(me.yaw) - (s.z - me.z) * Math.cos(me.yaw)));
        const free = SEATS.filter((s) => s.id !== me.id && !this.npcs.some((n) => n.seat.id === s.id) && Math.hypot(s.x - me.x, s.z - me.z) >= APART_M);
        return free.length ? this.rng.pick(free.sort((a, b) => off(a) - off(b)).slice(0, 2)) : null;
    }
    /** 走到了，坐下 */
    settled(id: NpcId): void {
        const n = this.npcs.find((k) => k.id === id);
        if (n) n.upMs = 0;
    }

    // ------ 跟鄰座比一場

    acceptDuel(): boolean {
        const { duel } = this;
        if (!duel || duel.on) return false;
        Object.assign(duel, { on: true, leftMs: DUEL_MS });
        this.freshStart(duel.id);
        this.out.push({ type: 'duelOn', id: duel.id });
        return true;
    }
    private askDuel(): void {
        const { save } = this;
        this.duelAt = Infinity;
        if (save.ticketMs < DUEL_ASK_MS + DUEL_MS + DUEL_EXTRA_MS) return;
        const here = (id: NpcId) => this.npcs.some((n) => n.id === id && n.upMs <= 0);
        // 東西還沒被你贏走的先來，名次爬得快的人才不會錯過前面那幾個
        const bets = stakes(save).filter((t) => here(t.who));
        const able = bets.length ? bets.map((t) => t.who) : DUEL_BY_RANK[Math.min(save.rank, DUEL_BY_RANK.length - 1)]!.filter(here);
        if (!able.length) return;
        // 真的比賽都是跟正對面的人比：抬頭就看得到他。同一岸、轉角的排最後
        const facing = able.filter((id) => this.acrossFrom(id) < Infinity);
        const id = facing.length ? facing.reduce((a, b) => (this.acrossFrom(b) < this.acrossFrom(a) ? b : a)) : this.rng.pick(able);
        const stake = bets.find((t) => t.who === id)?.get;
        this.duel = { id, ...(stake && { stake }), on: false, extra: false, leftMs: DUEL_ASK_MS, mine: 0, theirs: 0 };
        this.out.push({ type: 'duelAsk', id });
    }
    /** 這個人離你的正對面偏幾公尺；不在對岸是無限遠 */
    private acrossFrom(id: NpcId): number {
        const me = this.seat!;
        const { seat } = this.npcs.find((n) => n.id === id)!;
        if (Math.cos(seat.yaw - me.yaw) > -0.5) return Infinity;
        return Math.abs((seat.x - me.x) * Math.cos(me.yaw) - (seat.z - me.z) * Math.sin(me.yaw));
    }
    private tickDuel(ms: number): void {
        // 線在水裡的時候眼睛要看浮標，等他收竿了再來問
        const calm = this.fishing.phase === 'ready';
        if (!this.duel && this.save.window.ms >= this.duelAt && calm && this.blackoutMs <= 0 && !this.fishing.stalked) this.askDuel();
        const { duel } = this;
        if (!duel) return;
        const was = duel.leftMs;
        if (duel.on || calm) duel.leftMs -= ms;
        if (!duel.on) {
            // 拖到單子剩的時間不夠比完，他就不等了
            if (duel.leftMs > 0 && this.save.ticketMs >= DUEL_MS + DUEL_EXTRA_MS) return;
            this.duel = null;
            this.out.push({ type: 'duelGone', id: duel.id });
            return;
        }
        if (!duel.extra && was > HURRY_MS && duel.leftMs <= HURRY_MS) this.out.push({ type: 'duelHurry', id: duel.id });
        if (duel.leftMs > 0) return;
        if (was > 0) this.out.push({ type: 'duelTime', id: duel.id });
        // 哨音響了，沒動靜的收竿；浮標已經在動、正在拉的，讓他弄完
        this.fishing.reel();
        const { phase } = this.fishing;
        if (phase === 'flying' || phase === 'bite' || this.finishing) return;
        if (duel.mine === duel.theirs && !duel.extra) this.extraTime(duel);
        else this.settleDuel(was > 0 && !duel.extra);
    }
    /** 平手：兩個人都重新下竿，先釣到一隻的贏 */
    private extraTime(duel: Duel): void {
        Object.assign(duel, { extra: true, leftMs: DUEL_EXTRA_MS });
        this.freshStart(duel.id);
        this.out.push({ type: 'duelExtra', id: duel.id });
    }
    /** 從現在開始算，他剛好要中的那一隻不算數 */
    private freshStart(id: NpcId): void {
        const npc = this.npcs.find((n) => n.id === id)!;
        npc.pullingMs = 0;
        npc.nextMs = this.nextPull(id);
    }
    /** 有人釣到了：加賽的時候一隻就分勝負 */
    private scoreDuel(who: 'mine' | 'theirs', count: number): void {
        const duel = this.duel!;
        duel[who] += count;
        this.out.push({ type: who === 'mine' ? 'duelMine' : 'duelTheirs', id: duel.id });
        if (!duel.extra) return;
        this.fishing.reel();
        this.settleDuel();
    }
    private settleDuel(atWhistle = false): void {
        const { id, mine, theirs, extra, stake } = this.duel!;
        this.duel = null;
        this.out.push({ type: mine > theirs ? 'duelWon' : mine < theirs ? 'duelLost' : 'duelDraw', id, mine, theirs, atWhistle, extra });
        if (mine <= theirs) return;
        this.save.stats.duels++;
        if (stake) this.save.prizes.push({ kind: 'thing', from: 'duel', things: [stake] });
        else this.gift(this.save, this.out, 'duel');
        this.award(this.save);
    }

    /** 要寫進存檔的樣子：還掛在手上的當作已經進網子，看戰利品看到一半關掉也不會不見 */
    snapshot(): Save {
        if (this.fishing.phase !== 'landed') return this.save;
        const copy = JSON.parse(JSON.stringify(this.save)) as Save;
        this.keep(this.fishing.catches, copy, [], this.match && { ...this.match });
        return copy;
    }

    private keep(got: readonly Catch[], save: Save, out: GameEvent[], match: { g: number; count: number } | null): void {
        for (const c of got) {
            const entry = save.dex[c.species];
            if (!entry) out.push({ type: 'newSpecies', species: c.species });
            else if (c.g > entry.bestG) out.push({ type: 'record', species: c.species });
            if (sizeRank(c.species, c.g) > sizeRank(c.species, entry?.bestG ?? 0)) out.push({ type: 'newSize', species: c.species });
            const colors = [...(entry?.colors ?? [])];
            if (c.color && !colors.includes(c.color)) {
                colors.push(c.color);
                out.push({ type: 'newColor', species: c.species });
                // 第一隻變色的：老闆送一罐七彩汽水，之後才會在別的獎裡出現
                if (!knowsColor(save)) this.gift(save, out, 'color');
            }
            const now: DexEntry = { ...entry, count: (entry?.count ?? 0) + 1, bestG: Math.max(entry?.bestG ?? 0, c.g), ...(colors.length && { colors }) };
            // 更重的蓋掉舊的那張，第一次的永遠留著
            if (c.g > (entry?.bestG ?? 0)) {
                delete now.best;
                save.dex[c.species] = now;
                now[entry ? 'best' : 'first'] = { g: c.g, ...(c.color && { color: c.color }), at: this.now, look: wearing(save) };
            }
            save.dex[c.species] = now;
            save.net.push(c);
            if (++save.stats.caught === EASY_CAUGHT) out.push({ type: 'grown' });
            save.stats.biggestG = Math.max(save.stats.biggestG, c.g);
            if (!match && c.g > (save.window.top?.g ?? 0)) save.window.top = c;
            for (const tally of match ? [match] : [save.window, save.trip]) {
                tally.g += c.g;
                tally.count++;
            }
            const deal = match ? undefined : spotted(save, c.species);
            const here = this.npcs.some((n) => n.id === deal?.who);
            // 第一次一定是在場的人開口，才知道是怎麼回事；之後不在場的下一張單會來坐著等
            if (deal && (here || save.ways.includes('trade'))) {
                save.asker = deal.who;
                if (here) out.push({ type: 'wants', id: deal.who });
            }
            if (c.species === 'ribbon') {
                save.window.ribbons = Math.max(0, save.window.ribbons - 1);
                this.gift(save, out, 'ribbon');
            }
            if (c.species === 'grudge') save.grudge = false;
            if (c.species === 'remote' && save.remote === 'lost') save.remote = 'held';
            if (c.species === 'king') {
                save.kingAt = save.playedMs;
                if (!entry) save.prizes.push({ kind: 'king' });
                out.push({ type: 'kingCaught', g: c.g });
            }
        }
        if (got.length > 1) {
            save.stats.doubles++;
            this.gift(save, out, 'double');
        }
        save.stats.bestStreak = Math.max(save.stats.bestStreak, this.fishing.streak);
        if (got.length && save.seat !== null && !save.sat.includes(save.seat)) save.sat.push(save.seat);
        if (!match) this.climb(save, out);
        this.award(save);
    }

    tick(ms: number): void {
        this.pool.tick(ms);
        this.tickNpcs(ms);
        // 離開座位電也照樣會來
        if (this.blackoutMs > 0 && (this.blackoutMs -= ms) <= 0) this.out.push({ type: 'blackout', on: false });
        if (!this.isFishing) return;
        this.fishing.tick(ms);
        this.absorb();
        this.knock();
        // 看戰利品的時候時間停著
        if (this.fishing.phase === 'landed') return;
        const { save } = this;
        save.playedMs += ms;
        save.soldG = Math.max(0, save.soldG - (BUYBACK.recoverGPerHour * ms) / HOUR_MS);
        if (save.sip) {
            save.sip.leftMs -= ms;
            if (save.sip.leftMs <= 0) {
                save.sip = null;
                this.out.push({ type: 'sipEnd' });
            }
        }
        if (save.fedMs > 0 && (save.fedMs = Math.max(0, save.fedMs - ms)) === 0) this.out.push({ type: 'fedEnd' });
        if (this.match) this.tickMatch(ms);
        else this.tickTicket(ms);
    }

    // ------ 蝦王賽

    get canCompete(): boolean {
        return this.save.rank >= RIVALS.length;
    }

    /** 比賽的位子用抽籤的 */
    startMatch(): boolean {
        if (!this.pay(MATCH_FEE)) return false;
        this.save.seat = null;
        this.match = {
            leftMs: MATCH_MS, count: 0, g: 0, done: false, won: false,
            rivals: MATCH_RIVALS.map((r) => {
                const n = Math.max(4, Math.round(r.count + this.rng.range(-2.2, 2.2)));
                return {
                    id: r.id, name: r.name, count: 0, g: 0,
                    at: Array.from({ length: n }, () => this.rng.range(6_000, MATCH_MS - 1500)).sort((a, b) => a - b),
                };
            }),
        };
        this.seatNpcs();
        this.sit(this.rng.pick(SEATS.filter((s) => !this.npcs.some((n) => n.seat.id === s.id))).id);
        this.pool.stock();
        this.out.push({ type: 'stock', ribbons: 0 });
        return true;
    }

    endMatch(): void {
        // 先把手上那隻收好，還算比賽的
        if (this.fishing.phase === 'landed') this.stow();
        this.match = null;
        this.leaveSeat();
        this.seatNpcs();
    }

    private tickMatch(ms: number): void {
        const m = this.match!;
        const was = m.leftMs;
        m.leftMs -= ms;
        if (was > MATCH_MS / 2 && m.leftMs <= MATCH_MS / 2) {
            this.pool.stock();
            this.out.push({ type: 'matchHalf' }, { type: 'stock', ribbons: 0 });
        }
        for (const r of m.rivals) {
            while (r.at.length && r.at[0]! <= MATCH_MS - m.leftMs) {
                r.at.shift();
                r.count++;
                r.g += Math.round(this.rng.range(45, 120));
                const npc = this.npcs.find((n) => n.id === r.id);
                if (npc) {
                    npc.pullingMs = NPC_PULL_MS;
                    this.out.push({ type: 'npc', id: npc.id });
                }
            }
        }
        if (was > HURRY_MS && m.leftMs <= HURRY_MS) this.out.push({ type: 'matchHurry' });
        if (was > 0 && m.leftMs <= 0) this.out.push({ type: 'matchTime' });
        if (m.leftMs <= 0 && !this.finishing) {
            m.done = true;
            // 同隻數比重量
            m.won = m.rivals.every((r) => m.count > r.count || (m.count === r.count && m.g > r.g));
            if (m.won) {
                this.save.prizes.push({ kind: 'match', first: !this.save.champion });
                this.save.champion = true;
                this.award(this.save);
            }
            this.fishing.reset();
            this.out.push({ type: 'matchEnd', atWhistle: was > 0 });
        }
    }

    // ------ 內部

    private pay(price: number): boolean {
        if (this.save.coins < price) return false;
        this.save.coins -= price;
        this.save.stats.spent += price;
        return true;
    }

    private earn(coins: number): void {
        const { save } = this;
        save.coins += coins;
        if (save.grillOpen || save.coins < GRILL_FROM_COINS) return;
        save.grillOpen = true;
        save.prizes.push({ kind: 'grill' });
    }

    /** 這一小時結帳，重新開始秤 */
    private weighIn(): HourResult {
        const { save } = this;
        const { g, count, top, before } = save.window;
        if (count) save.hours = [...save.hours, g].slice(-HOURS_KEPT);
        save.window = freshWindow(save.best.g);
        // 最後一根一定是這一小時：什麼都沒釣到的不留在紀錄裡，但這張單上要看得到是 0
        return { g, count, top, before, recent: count ? save.hours : [...save.hours, 0].slice(-HOURS_KEPT) };
    }

    private freshTicket(): void {
        this.save.window = freshWindow(this.save.best.g);
        this.save.trip = { g: 0, count: 0 };
        this.seatNpcs();
    }
    private closeTicket(): HourResult {
        this.fishing.reset();
        return this.weighIn();
    }

    private gift(save: Save, out: GameEvent[], why: 'double' | 'ribbon' | 'duel' | 'color'): void {
        // 比贏一定是七彩汽水：想湊顏色的人，知道去哪裡拿
        const drink = why === 'color' || (why === 'duel' && knowsColor(save)) ? 'rainbow' : this.rng.weighted(DRINKS, (d) => d.weight).id;
        save.prizes.push(why === 'ribbon' ? { kind: why, drink, coins: this.rng.pick(RIBBON_COINS) } : { kind: why, drink });
        out.push({ type: 'gift', why });
    }

    /** 看看有沒有新做到的成就。同時做到好幾個的（以前就做到的，一打開全部補上）合成一份領 */
    private award(save: Save): void {
        const fresh = DEEDS.filter((d) => !save.deeds.includes(d.id) && d.have(save) >= d.goal).map((d) => d.id);
        save.deeds.push(...fresh);
        // 冠軍的竿子跟獎金蓋在同一塊布下面
        const ids = save.prizes.some((p) => p.kind === 'match' && p.first) ? fresh.filter((id) => id !== 'champion') : fresh;
        if (!ids.length) return;
        const last = save.prizes.at(-1);
        if (last?.kind === 'deeds') save.prizes[save.prizes.length - 1] = { kind: 'deeds', ids: [...last.ids, ...ids] };
        else save.prizes.push({ kind: 'deeds', ids });
    }

    /** 這一小時的重量超過榜上下一位，當場就換名次；一隻夠大可以一次贏過好幾個 */
    private climb(save: Save, out: GameEvent[]): void {
        if (save.window.g > save.best.g) save.best = { g: save.window.g, count: save.window.count };
        for (let next = RIVALS[save.rank]; next && save.best.g >= next.hourG; next = RIVALS[save.rank]) {
            save.rank++;
            save.prizes.push({ kind: 'rank', rank: save.rank });
            out.push({ type: 'rankUp', rank: save.rank });
        }
    }

    private tickTicket(ms: number): void {
        const { save } = this;
        if (save.window.ms === 0) this.openHour();
        this.startBlackout();
        this.tickDuel(ms);
        save.ticketMs = Math.max(0, save.ticketMs - ms);
        save.window.ms += ms;
        if (save.window.ms >= HOUR_MS && save.ticketMs > SAME_END_MS) {
            const hour = this.weighIn();
            if (hour.count) this.out.push({ type: 'hourOver', hour });
        }
        if (!this.warned && save.ticketMs <= WARN_MS && save.ticketMs > 0) {
            this.warned = true;
            this.out.push({ type: 'timeWarning' });
        }
        if (save.ticketMs <= 0 && !this.finishing) {
            if (this.duel?.on) this.settleDuel();
            this.duel = null;
            this.out.push({ type: 'ticketEnd', hour: this.closeTicket() });
        }
    }

    /** 每小時放一次蝦 */
    private openHour(): void {
        this.pool.stock();
        const ribbons = (this.save.window.ribbons = this.rng.chance(RIBBON_CHANCE) ? this.rng.int(1, 3) : 0);
        this.blackoutAt = this.save.rank > 0 && this.rng.chance(BLACKOUT_CHANCE) ? this.rng.range(60_000, HOUR_MS - 60_000) : Infinity;
        this.duelAt = this.save.stats.caught >= DUEL_FROM_CAUGHT && this.rng.chance(DUEL_CHANCE) ? this.rng.range(...DUEL_AT) : Infinity;
        this.out.push({ type: 'stock', ribbons });
    }

    private startBlackout(): void {
        if (this.save.window.ms < this.blackoutAt) return;
        this.blackoutAt = Infinity;
        this.blackoutMs = BLACKOUT_MS;
        this.out.push({ type: 'blackout', on: true });
    }

    /** 釣蝦過程的事件：該扣餌的扣掉，其餘原樣往外送 */
    private absorb(): void {
        const { events, baited } = this.fishing;
        if (!events.length) return;
        this.fishing.events = [];
        const { stats } = this.save;
        for (const e of events) {
            this.out.push(e);
            if (e.type === 'lose' && e.why === 'burst') {
                stats.snaps++;
                this.save.grudge = true;
            }
            if (e.type === 'landed') {
                stats.longestMs = Math.max(stats.longestMs, e.ms);
                // 收進網子的時候電可能已經來了，看的是拉上岸這一刻
                if (this.blackoutMs > 0) stats.dark++;
                if (this.late) stats.night++;
            }
            if (e.type === 'noodle') {
                // 已經纏成一團，不用再敲
                this.crossing = null;
                stats.noodles++;
                this.award(this.save);
            }
            if (e.type === 'stolen' || e.type === 'dissolved' || e.type === 'cut') this.spendBait(baited, 1);
            if (e.type === 'miss' || e.type === 'lose' || e.type === 'landed') this.spendBait(baited, 1 - baitOf(baited).tough);
        }
    }

    /** 扣的是鉤子上那一份，不是現在選的那一種 */
    private spendBait(id: BaitId, chance: number): void {
        if (id === 'dry' || !this.rng.chance(chance)) return;
        const left = (this.save.baits[id] ?? 0) - 1;
        this.save.baits[id] = Math.max(0, left);
        if (left <= 0 && this.save.bait === id) {
            this.save.bait = 'dry';
            this.out.push({ type: 'baitOut' });
        }
    }

    private env(): FishingEnv {
        const { save } = this;
        return {
            seat: this.seat!,
            rod: rodOf(save.rod),
            hook: hookOf(save.hook),
            rig: rigOf(save.rig),
            bait: baitOf(save.bait),
            drink: () => this.save.sip?.drink ?? null,
            fed: () => this.save.fedMs > 0,
            rank: save.rank,
            deeds: save.deeds,
            lacks: (id) => COLORS.map((c) => c.id).filter((c) => !this.save.dex[id]?.colors?.includes(c)),
            seasoned: this.seasoned,
            lure: this.lure(),
            dark: () => this.blackoutMs > 0,
            noodle: (x, z) => (this.snags(x, z) ? NOODLE_CHANCE : 0),
        };
    }

    /** 丟這裡會跟別人的線纏在一起：他正在拉蝦的話線不在水裡 */
    snags(x: number, z: number): boolean {
        return this.npcs.some((n) => n.pullingMs <= 0 && n.upMs <= 0 && Math.hypot(n.spot.x - x, n.spot.z - z) < NOODLE_M);
    }

    private lure(): SpeciesId | null {
        const { save } = this;
        if (this.match) return null;
        const hours = (save.playedMs - save.kingAt) / HOUR_MS;
        const first = !save.dex.king;
        if (save.champion && (first || hours > KING.everyHours) && this.rng.chance(first ? KING.chance * 2 : KING.chance)) {
            this.out.push({ type: 'omen' });
            return 'king';
        }
        // 新手常常斷線，先不來
        if (save.grudge && this.seasoned > 0 && this.rng.chance(save.dex.grudge ? GRUDGE.again : GRUDGE.first)) return 'grudge';
        if (this.raining && this.seasoned > 0 && this.rng.chance(save.dex.leaf ? SHELTER.again : SHELTER.first)) return 'leaf';
        return save.window.ribbons > 0 && this.rng.chance(RIBBON_PER_CAST) ? 'ribbon' : null;
    }

    /** 阿土伯永遠坐同一張，其他人每張單重新坐 */
    seatNpcs(): void {
        const taken = new Set<number>([UNCLE_SEAT]);
        if (this.save.seat !== null) taken.add(this.save.seat);
        const free = () => this.rng.pick(SEATS.filter((s) => !taken.has(s.id)));
        const take = (id: number) => {
            taken.add(id);
            return SEATS[id]!;
        };
        const list: [NpcId, Seat][] = [['uncle', SEATS[UNCLE_SEAT]!]];
        const others: readonly NpcId[] = this.match ? ['pro', 'teacher', 'chef'] : ['kid', 'pro', 'rider'];
        // 情侶要坐隔壁
        const pairs = SEATS.filter((s) => s.id % 5 < 4 && s.z < -1 && SEATS[s.id + 1]!.z === s.z && !taken.has(s.id) && !taken.has(s.id + 1));
        if (pairs.length && !this.match) {
            const left = this.rng.pick(pairs);
            list.push(['him', take(left.id)], ['her', take(left.id + 1)]);
        }
        // 平常不來的人，有東西要跟你換的那幾天會來坐著等
        const { save } = this;
        const guests = !this.match && save.ways.includes('trade') ? offers(save).map((t) => t.who).filter((id) => id === 'teacher' || id === 'chef') : [];
        for (const id of [...others, ...guests]) list.push([id, take(free().id)]);
        this.npcs = list.map(([id, seat]) => ({ id, seat, spot: this.npcSpot(seat), nextMs: this.rng.range(...NPC_EVERY[id]) * 0.6, pullingMs: 0, upMs: 0 }));
        this.calmDown();
    }

    private npcSpot(seat: Seat): { x: number; z: number } {
        const far = this.rng.range(0.7, reachOf(5) + 0.4);
        const side = this.rng.range(-0.4, 0.4);
        const fx = -Math.sin(seat.yaw);
        const fz = -Math.cos(seat.yaw);
        return clampCast(seat, 6, seat.x + fx * far - fz * side, seat.z + fz * far + fx * side);
    }

    private nextPull(id: NpcId): number {
        return this.rng.range(...(this.duel?.on && this.duel.id === id ? this.serious(id) : NPC_EVERY[id]));
    }
    /** 前面幾個拿東西來賭的，等你爬到後面才碰到也不會放水：至少跟你這個名次的對手一樣快 */
    private serious(id: NpcId): readonly [number, number] {
        const [own, level] = [id, DUEL_BY_RANK[Math.min(this.save.rank, DUEL_BY_RANK.length - 1)]![0]!].map((who) => DUEL_EVERY[who]!);
        return level![0] < own![0] ? level! : own!;
    }
    private tickNpcs(ms: number): void {
        for (const n of this.npcs) {
            if (n.upMs > 0) {
                n.upMs -= ms;
                continue;
            }
            // 你在看戰利品，跟你比的那個人也等一下
            if (this.duel?.on && this.duel.id === n.id && this.fishing.phase === 'landed') continue;
            if (n.pullingMs > 0) {
                n.pullingMs -= ms;
                if (n.pullingMs <= 0) {
                    n.spot = this.npcSpot(n.seat);
                    n.nextMs = this.nextPull(n.id);
                }
                continue;
            }
            // 比賽時他們什麼時候中由比分決定
            if (this.match && this.match.rivals.some((r) => r.id === n.id)) continue;
            // 坐在熱點旁邊的人比較常中 —— 選座位就是看誰一直中
            n.nextMs -= ms * Math.sqrt(this.pool.density(n.spot.x, n.spot.z));
            if (n.nextMs > 0) continue;
            n.pullingMs = NPC_PULL_MS;
            this.out.push({ type: 'npc', id: n.id });
            // 哨音以後起的不算
            if (this.duel?.on && this.duel.id === n.id && this.isFishing && this.duel.leftMs > 0) this.scoreDuel('theirs', 1);
        }
    }
}
