/** 不用錢買的衣服、髮型、竿子花色從哪裡來：夾娃娃機、拿蝦跟客人換、比贏店裡的人、過節。都只換樣子，不影響釣蝦 */
import { BAITS, CLAW_FROM_CAUGHT, DRINKS, DUEL_FROM_CAUGHT, FEAST_FROM_MS, SNACK, TRADE_FROM_CAUGHT, type BaitId, type DrinkId, type SpeciesId } from './balance.ts';
import type { Rng } from './rng.ts';
import { FLAIR, type FlairKind, type Skin } from './deeds.ts';
import type { NpcId, Save } from './game.ts';
import type { Size as ClawSize } from './claw.ts';
import { CLOSET, WEAR_KINDS, type Way, type Wear } from './look.ts';

/** 玩到一個程度才開放的 */
export type WayId = 'claw' | 'trade';
export type FeastId = Exclude<Way, WayId | 'duel'>;
export const FEASTS: Record<FeastId, string> = { newyear: '新年快樂', dragonboat: '端午安康', moon: '中秋快樂' };

/** 花色跟衣服放在同一個衣櫃裡，記成 `paint:bamboo` */
export const skinKey = ({ kind, id }: Skin): string => `${kind}:${id}`;
const PAINTS: Partial<Record<Way, string>> = { claw: 'marble', duel: 'weave', trade: 'bamboo' };
/** 從這裡拿得到哪幾樣 */
export const thingsOf = (way: Way): Skin[] => [
    ...WEAR_KINDS.flatMap((kind) => (CLOSET[kind] as readonly Wear[]).filter((x) => x.way === way).map((x): Skin => ({ kind, id: x.id }))),
    ...(PAINTS[way] ? [{ kind: 'paint', id: PAINTS[way] } as const] : []),
    ...(way === 'claw' ? FLAIR.charm.slice(1).map(({ id }): Skin => ({ kind: 'charm', id })) : []),
];
/** 這個樣子從哪裡來；不是從這幾個地方來的是 `undefined` */
export const wayOf = (kind: FlairKind, id: string): Way | undefined => (kind === 'charm' ? (id === 'plain' ? undefined : 'claw') : kind === 'paint' ? (Object.keys(PAINTS) as Way[]).find((w) => PAINTS[w] === id) : undefined);
export const ALL_THINGS: readonly Skin[] = (['duel', 'claw', 'trade', 'newyear', 'dragonboat', 'moon'] as const).flatMap(thingsOf);
export const isThing = (kind: unknown, id: unknown): Skin | undefined => ALL_THINGS.find((t) => t.kind === kind && t.id === id);

/** 還沒拿到、也沒有在等著領的 */
export function lacking(save: Save, way: Way): Skin[] {
    const coming = save.prizes.flatMap((p) => (p.kind === 'thing' ? p.things.map(skinKey) : []));
    return thingsOf(way).filter((t) => !save.closet.includes(skinKey(t)) && !coming.includes(skinKey(t)));
}

/** 還差多少才開放，0 是到了 */
export const WAITS: Record<WayId, (save: Save) => number> = {
    claw: (s) => Math.max(0, CLAW_FROM_CAUGHT - s.stats.caught),
    // 真的有人開口了才算開放
    trade: (s) => (offers(s).length ? 0 : Math.max(1, TRADE_FROM_CAUGHT - s.stats.caught)),
};
export const WAY_IDS = Object.keys(WAITS) as WayId[];
export const feastReady = (s: Save) => s.playedMs >= FEAST_FROM_MS;
/** 這個地方開放了沒。還沒開放的，從那裡來的東西也先不擺出來 */
export const isOpen = (save: Save, way: Way): boolean => (way in FEASTS ? feastReady(save) : way === 'duel' ? save.stats.caught >= DUEL_FROM_CAUGHT : save.ways.includes(way as WayId));

/** 客人想要什麼蝦、拿什麼來換。看到你釣到那種蝦才開口，每個人換一次 */
export interface Trade {
    who: NpcId;
    want: SpeciesId;
    count: number;
    get: Skin;
}
export const TRADES: readonly Trade[] = [
    { who: 'uncle', want: 'male', count: 8, get: { kind: 'paint', id: 'bamboo' } },
    { who: 'her', want: 'female', count: 8, get: { kind: 'shoes', id: 'embroidered' } },
    { who: 'him', want: 'roe', count: 4, get: { kind: 'bottom', id: 'floral' } },
    { who: 'chef', want: 'blue', count: 2, get: { kind: 'gloves', id: 'pincer' } },
    { who: 'teacher', want: 'soft', count: 2, get: { kind: 'top', id: 'aodai' } },
    { who: 'rider', want: 'kuruma', count: 2, get: { kind: 'hair', id: 'dreads' } },
];
const waiting = (save: Save): Trade[] => {
    const left = lacking(save, 'trade').map(skinKey);
    return TRADES.filter((t) => left.includes(skinKey(t.get)));
};
/** 現在誰要換：一次最多一個人，換完才輪到下一個 */
export const offers = (save: Save): Trade[] => waiting(save).filter((t) => t.who === save.asker);
/** 剛釣到這種蝦，被誰看到了：沒有別人在等、離上一次換夠久了，才會開口 */
export const spotted = (save: Save, species: SpeciesId): Trade | undefined =>
    save.stats.caught < save.askFrom || offers(save).length ? undefined : waiting(save).find((t) => t.want === species);
/** 舊存檔裡一次好幾個人在等：留下已經幫他存最多蝦的那一個 */
export function pickAsker(save: Save): NpcId | null {
    const saved = (t: Trade) => save.net.filter((c) => c.species === t.want).length / t.count;
    const best = waiting(save).reduce<Trade | null>((a, t) => (saved(t) > (a ? saved(a) : 0) ? t : a), null);
    return best?.who ?? null;
}

/** 店裡的人來找你比的時候拿什麼出來賭，第一次比贏就給你。`fromRank`：你贏過榜上幾個人，他才會來找你 */
export interface Stake {
    who: NpcId;
    fromRank: number;
    get: Skin;
}
export const STAKES: readonly Stake[] = [
    { who: 'kid', fromRank: 0, get: { kind: 'socks', id: 'prawn' } },
    { who: 'her', fromRank: 1, get: { kind: 'hair', id: 'hime' } },
    { who: 'him', fromRank: 2, get: { kind: 'top', id: 'hanbok' } },
    { who: 'rider', fromRank: 4, get: { kind: 'bottom', id: 'kilt' } },
    { who: 'pro', fromRank: 5, get: { kind: 'paint', id: 'weave' } },
];
/** 還有誰的東西沒贏到，而且會來找你比 */
export function stakes(save: Save): Stake[] {
    const left = lacking(save, 'duel').map(skinKey);
    return STAKES.filter((t) => save.rank >= t.fromRank && left.includes(skinKey(t.get)));
}

/** 夾娃娃機裡的一盒：衣服、花色、吊飾記成 `skinKey`，全部夾完以後換成 `bait:liver`、`drink:tea` */
export type Good = string;
/** 掛在竿子上、戴在手腳上的是小盒，衣服、頭上的是大盒 */
const SMALL: readonly Skin['kind'][] = ['charm', 'paint', 'glasses', 'gloves', 'socks'];
export const boxOf = (skin: Skin): ClawSize => (SMALL.includes(skin.kind) ? 'small' : 'big');
export type Snack = { bait: BaitId; n: number } | { drink: DrinkId; n: number };
export function goodOf(good: Good): { snack?: Snack; skin?: Skin } {
    const [kind, id] = good.split(':') as [string, string];
    if (kind === 'bait') return { snack: { bait: id as BaitId, n: SNACK.baits[id as BaitId]! } };
    if (kind === 'drink') return { snack: { drink: id as DrinkId, n: id === 'rainbow' ? 1 : SNACK.cans } };
    return { skin: { kind, id } as Skin };
}
export const isSnack = (good: unknown): good is Good => typeof good === 'string' && (Object.keys(SNACK.baits).some((id) => good === `bait:${id}`) || DRINKS.some(({ id }) => good === `drink:${id}`));
/** 獎品都夾完了，裡面是餌料跟飲料 */
export const snacksIn = (save: Save): boolean => !lacking(save, 'claw').length;
/** 餌料擺幾盒、飲料擺幾盒 */
const SHELF = { small: 8, big: 7 } as const;
/** 補哪一盒：小盒是現在買得到的餌，大盒是飲料 */
export function snackFor(save: Save, size: ClawSize, rng: Rng): Good {
    if (size === 'big') return `drink:${rng.pick(DRINKS).id}`;
    return `bait:${rng.pick(BAITS.filter((b) => SNACK.baits[b.id] && b.fromRank <= save.rank)).id}`;
}
/** 一打開裡面有什麼：還沒夾到的獎品全部都在，夾走的空著不補；都沒了才是餌料跟飲料 */
export function goods(save: Save, rng: Rng): { item: Good; size: ClawSize }[] {
    const left = lacking(save, 'claw');
    if (left.length) return left.map((s) => ({ item: skinKey(s), size: boxOf(s) }));
    return (['small', 'big'] as const).flatMap((size) => Array.from({ length: SHELF[size] }, () => ({ item: snackFor(save, size, rng), size })));
}
