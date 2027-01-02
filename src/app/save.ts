/** 存檔放在這台裝置的瀏覽器裡；換手機就把它變成一段文字帶走 */
import {
    BAITS, CLAW, COLORFUL, COLORS, DRINKS, FED_MS, HOOKS, RIGS, RIVALS, RODS, SPECIES,
    type BaitId, type DrinkId, type SpeciesId,
} from '../engine/balance.ts';
import { DEEDS, FLAIR, FLAIR_KINDS, PLAIN_FLAIR, hasFlair, type DeedId, type Flair } from '../engine/deeds.ts';
import { HOURS_KEPT, RIBBON_COINS, SAVE_VERSION, newSave, type NpcId, type Prize, type Save, type Snap } from '../engine/game.ts';
import { ALL_THINGS, FEASTS, STAKES, TRADES, WAY_IDS, isSnack, isThing, lacking, pickAsker, skinKey } from '../engine/ways.ts';
import { CLOSET, cleanMe, wearKey, type Wear, type WearKind } from '../engine/look.ts';
import { SEATS } from '../engine/pool.ts';
import { SCOLDS } from './lines.ts';

const KEY = 'taiwan-shrimp-fishing/save';
const CODE_HEAD = 'SHRIMP1.';

const num = (v: unknown, fallback: number, min = 0, max = 1e12) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const known = <T extends string>(list: readonly { id: T }[], v: unknown): T | undefined => list.find((x) => x.id === v)?.id;
const owned = <T extends string>(list: readonly { id: T; price: number }[], v: unknown): T[] =>
    list.filter((x) => x.price === 0 || (Array.isArray(v) && v.includes(x.id))).map((x) => x.id);
const FOR_SALE = (Object.keys(CLOSET) as WearKind[]).flatMap((kind) => (CLOSET[kind] as readonly Wear[]).filter((x) => x.price).map((x) => wearKey(kind, x.id)));
const KEEPABLE = [...FOR_SALE, ...ALL_THINGS.map(skinKey)];
const counts = <T extends string>(list: readonly { id: T }[], v: unknown): Partial<Record<T, number>> => {
    const out: Partial<Record<T, number>> = {};
    for (const { id } of list) {
        const n = Math.floor(num(obj(v)[id], 0, 0, 99_999));
        if (n > 0) out[id] = n;
    }
    return out;
};

/** `list` 裡面有寫在 `v` 的那幾個 */
const among = <T>(list: readonly T[], v: unknown): T[] => (Array.isArray(v) ? list.filter((x) => (v as unknown[]).includes(x)) : []);
const deedsIn = (v: unknown): DeedId[] => among(DEEDS.map((d) => d.id), v);
const flair = (raw: unknown, done: readonly DeedId[], closet: readonly string[]): Flair =>
    Object.fromEntries(FLAIR_KINDS.map((kind) => {
        const id = known<string>(FLAIR[kind], obj(raw)[kind]) ?? PLAIN_FLAIR[kind];
        return [kind, hasFlair(done, kind, id, closet) ? id : PLAIN_FLAIR[kind]];
    })) as Flair;
const prize = (raw: unknown): Prize[] => {
    const p = obj(raw);
    const drink = known(DRINKS, p.drink);
    switch (p.kind) {
        case 'double': case 'duel': case 'color': return drink ? [{ kind: p.kind, drink }] : [];
        case 'ribbon': {
            const coins = RIBBON_COINS.find((n) => n === p.coins);
            return drink && coins ? [{ kind: p.kind, drink, coins }] : [];
        }
        case 'rank': return RIVALS[Number(p.rank) - 1] ? [{ kind: p.kind, rank: Number(p.rank) }] : [];
        case 'match': return [{ kind: p.kind, first: p.first === true }];
        case 'king': case 'grill': return [{ kind: p.kind }];
        case 'deeds': {
            const ids = deedsIn(p.ids);
            return ids.length ? [{ kind: p.kind, ids }] : [];
        }
        case 'open': {
            const ways = among(WAY_IDS, p.ways);
            return ways.length ? [{ kind: p.kind, ways }] : [];
        }
        case 'thing': {
            const from = [...WAY_IDS, 'duel' as const, 'card' as const, ...(Object.keys(FEASTS) as (keyof typeof FEASTS)[])].find((w) => w === p.from);
            const things = Array.isArray(p.things) ? p.things.flatMap((t) => isThing(obj(t).kind, obj(t).id) ?? []) : [];
            return from && things.length ? [{ kind: p.kind, from, things }] : [];
        }
        case 'snack': return isSnack(p.good) ? [{ kind: p.kind, good: p.good }] : [];
        default: return [];
    }
};

/** 以前有集點卡，六格換一件。卡收掉了：蓋到一半的當作集滿，直接換成還沒有的東西 */
function cashCard(save: Save, old: Record<string, unknown>): void {
    const cards = Math.ceil(num(old.stamps, 0, 0, 99) / 6);
    // 從最難贏的那個人開始送
    const left = lacking(save, 'duel').map(skinKey);
    const things = STAKES.map((t) => t.get).filter((t) => left.includes(skinKey(t))).reverse().slice(0, cards);
    if (things.length) save.prizes.push({ kind: 'thing', from: 'card', things });
}

/** 外面來的東西一律過這裡：認得的留下，壞掉的補回預設值。整個不像存檔就回 null */
export function cleanSave(raw: unknown): Save | null {
    const s = obj(raw);
    if (s.version !== SAVE_VERSION || typeof s.coins !== 'number') return null;
    const base = newSave();
    const trip = obj(s.trip);
    const window = obj(s.window);
    const best = obj(s.best);
    const stats = obj(s.stats);
    const sip = obj(s.sip);
    const ownedRods = owned(RODS, s.ownedRods);
    const ownedHooks = owned(HOOKS, s.ownedHooks);
    const ownedRigs = owned(RIGS, s.ownedRigs);
    const baits: Save['baits'] = counts<BaitId>(BAITS, s.baits);
    const have = <T extends string>(list: readonly T[], v: unknown, fallback: T): T => list.find((id) => id === v) ?? fallback;
    const bait = known(BAITS, s.bait) ?? base.bait;
    const sipDrink = known(DRINKS, sip.drink);
    const dex: Save['dex'] = {};
    const looks = Array.isArray(s.looks) ? s.looks.slice(0, SPECIES.length * 2).map((look) => cleanMe({ look }).look) : [];
    for (const { id } of SPECIES) {
        const e = obj(obj(s.dex)[id]);
        const count = Math.floor(num(e.count, 0));
        const colors = COLORFUL.includes(id) && Array.isArray(e.colors) ? COLORS.map((c) => c.id).filter((c) => (e.colors as unknown[]).includes(c)) : [];
        const snap = (raw: unknown): Snap | undefined => {
            const x = obj(raw);
            const color = COLORFUL.includes(id) ? known(COLORS, x.color) : undefined;
            const look = num(x.look, -1, -1);
            return looks[look] && num(x.g, 0) > 0 ? { g: num(x.g, 0, 0, 5000), ...(color && { color }), at: num(x.at, 0, 0, 8.64e15), look } : undefined;
        };
        const [first, top] = [snap(e.first), snap(e.best)];
        if (count > 0) dex[id] = { count, bestG: num(e.bestG, 0), ...(colors.length && { colors }), ...(first && { first }), ...(top && { best: top }) };
    }
    const caught = (c: unknown): Save['net'] => {
        const species = known<SpeciesId>(SPECIES, obj(c).species);
        const g = num(obj(c).g, 0, 0, 5000);
        const color = species && COLORFUL.includes(species) ? known(COLORS, obj(c).color) : undefined;
        return species && g > 0 ? [{ species, g: Math.round(g), ...(color && { color }) }] : [];
    };
    const net = Array.isArray(s.net) ? s.net.flatMap(caught) : [];
    const deeds = deedsIn(s.deeds);
    const closet = among(KEEPABLE, s.closet);
    const save: Save = {
        version: SAVE_VERSION,
        coins: Math.floor(num(s.coins, base.coins)),
        ticketMs: num(s.ticketMs, 0, 0, 1e9),
        playedMs: num(s.playedMs, 0),
        // 每次打開都從櫃台走進來
        seat: null,
        net,
        rod: have(ownedRods, s.rod, 'public'),
        hook: have(ownedHooks, s.hook, 'public'),
        rig: have(ownedRigs, s.rig, 'pair'),
        bait: bait === 'dry' || baits[bait] ? bait : 'dry',
        ownedRods, ownedHooks, ownedRigs, baits,
        drinks: counts<DrinkId>(DRINKS, s.drinks),
        sip: sipDrink ? { drink: sipDrink, leftMs: num(sip.leftMs, 0, 0, 1e6) } : null,
        // 舊存檔記的是幾顆星，飽到那張單結束
        fedMs: num(s.fedMs, FED_MS[Math.floor(num(s.fullness, 0, 0, 3))]!, 0, FED_MS[3]),
        // 舊存檔已經用過烤蝦台了，不收回來
        grillOpen: typeof s.grillOpen === 'boolean' ? s.grillOpen : num(stats.caught, 0) > 0,
        dex,
        looks,
        trip: { g: num(trip.g, 0), count: num(trip.count, 0) },
        window: { ms: num(window.ms, 0), g: num(window.g, 0), count: num(window.count, 0), ribbons: Math.floor(num(window.ribbons, 0, 0, 3)), top: caught(window.top)[0] ?? null, before: num(window.before, num(best.g, 0)) },
        hours: Array.isArray(s.hours) ? s.hours.map((n) => num(n, 0)).slice(-HOURS_KEPT) : [],
        best: { g: num(best.g, 0), count: num(best.count, 0) },
        rank: Math.floor(num(s.rank, 0, 0, RIVALS.length)),
        soldG: num(s.soldG, 0),
        champion: s.champion === true,
        kingAt: num(s.kingAt, base.kingAt, base.kingAt),
        // 以前斷過線的，那隻也還在池子裡
        grudge: typeof s.grudge === 'boolean' ? s.grudge : num(stats.snaps, 0) > 0,
        remote: s.remote === 'held' || s.remote === 'returned' ? s.remote : 'lost',
        stats: {
            casts: num(stats.casts, 0), caught: num(stats.caught, 0), doubles: num(stats.doubles, 0),
            bestStreak: num(stats.bestStreak, 0), spent: num(stats.spent, 0), earned: num(stats.earned, 0), biggestG: num(stats.biggestG, 0), duels: num(stats.duels, 0),
            snaps: num(stats.snaps, 0), eaten: num(stats.eaten, 0), longestMs: num(stats.longestMs, 0),
            dark: num(stats.dark, 0), night: num(stats.night, 0), noodles: num(stats.noodles, 0),
            // 沒有這個數字的舊存檔，肚子裡還留著三顆星就是烤到過
            feasts: num(stats.feasts, s.fullness === 3 ? 1 : 0),
        },
        // 還沒開始記的時候，只知道現在正在喝的這一罐
        tasted: among(DRINKS.map((d) => d.id), s.tasted ?? [obj(s.sip).drink]),
        sat: among(SEATS.map((x) => x.id), s.sat),
        deeds,
        flair: flair(s.flair, deeds, closet),
        before: Object.fromEntries((Object.keys(CLOSET) as WearKind[]).flatMap((kind) => {
            const id = known<string>(CLOSET[kind], obj(s.before)[kind]);
            return id ? [[kind, id]] : [];
        })),
        taught: Array.isArray(s.taught) ? s.taught.filter((t): t is string => typeof t === 'string').slice(0, 60) : [],
        me: cleanMe(s.me),
        closet,
        ways: among(WAY_IDS, s.ways),
        asker: TRADES.find((t) => t.who === s.asker)?.who ?? null,
        askFrom: Math.floor(num(s.askFrom, base.askFrom)),
        clawPaid: Math.floor(num(s.clawPaid, 0, 0, CLAW.sure)),
        clawPlays: Math.floor(num(s.clawPlays, 0, 0, 1e6)),
        prizes: Array.isArray(s.prizes) ? s.prizes.flatMap(prize) : [],
        scolds: Object.fromEntries((Object.keys(SCOLDS) as NpcId[]).flatMap((id) => {
            const n = Math.floor(num(obj(s.scolds)[id], 0, 0, 1e6));
            return n ? [[id, n]] : [];
        })),
    };
    if (s.askFrom === undefined && save.ways.includes('trade')) save.asker = pickAsker(save);
    cashCard(save, s);
    return save;
}

/** 這個分頁最後一次讀到或寫下的內容 */
let mine: string | null = null;

export function readSave(): Save | null {
    try {
        mine = localStorage.getItem(KEY);
        return mine ? cleanSave(JSON.parse(mine)) : null;
    } catch {
        return null;
    }
}

/** blocked：無痕模式或空間滿了。elsewhere：另一個分頁寫過了，蓋下去那邊的進度會不見 */
export function writeSave(save: Save): 'ok' | 'blocked' | 'elsewhere' {
    try {
        const now = localStorage.getItem(KEY);
        if (now !== null && now !== mine) return 'elsewhere';
        const text = JSON.stringify(save);
        localStorage.setItem(KEY, text);
        mine = text;
        return 'ok';
    } catch {
        return 'blocked';
    }
}

/** btoa 只吃得下英數，名字裡的中文先換成跳脫寫法，JSON 讀回來是一樣的 */
export const toCode = (save: Save): string => CODE_HEAD + btoa(JSON.stringify(save).replace(/[^ -~]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`));

export function fromCode(code: string): Save | null {
    const text = code.replace(/\s/g, '');
    if (!text.startsWith(CODE_HEAD)) return null;
    try {
        return cleanSave(JSON.parse(atob(text.slice(CODE_HEAD.length))));
    } catch {
        return null;
    }
}
