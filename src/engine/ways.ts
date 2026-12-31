/** 不用錢買的衣服、髮型、竿子花色從哪裡來：集點卡、夾娃娃機、拿蝦跟客人換、過節。都只換樣子，不影響釣蝦 */
import { CARD_FROM_MS, CLAW_FROM_CAUGHT, FEAST_FROM_MS, TRADE_FROM_CAUGHT, type SpeciesId } from './balance.ts';
import type { FlairKind, Skin } from './deeds.ts';
import type { NpcId, Save } from './game.ts';
import { CLOSET, WEAR_KINDS, type Way, type Wear } from './look.ts';

/** 玩到一個程度才開放的 */
export type WayId = 'card' | 'claw' | 'trade';
export type FeastId = Exclude<Way, WayId>;
export const FEASTS: Record<FeastId, string> = { newyear: '新年快樂', dragonboat: '端午安康', moon: '中秋快樂' };

/** 花色跟衣服放在同一個衣櫃裡，記成 `paint:bamboo` */
export const skinKey = ({ kind, id }: Skin): string => `${kind}:${id}`;
const PAINTS: Partial<Record<Way, string>> = { claw: 'marble', card: 'weave', trade: 'bamboo' };
/** 從這裡拿得到哪幾樣 */
export const thingsOf = (way: Way): Skin[] => [
    ...WEAR_KINDS.flatMap((kind) => (CLOSET[kind] as readonly Wear[]).filter((x) => x.way === way).map((x): Skin => ({ kind, id: x.id }))),
    ...(PAINTS[way] ? [{ kind: 'paint', id: PAINTS[way] } as const] : []),
];
/** 這個樣子從哪裡來；不是從這幾個地方來的是 `undefined` */
export const wayOf = (kind: FlairKind, id: string): Way | undefined => (kind === 'paint' ? (Object.keys(PAINTS) as Way[]).find((w) => PAINTS[w] === id) : undefined);
export const ALL_THINGS: readonly Skin[] = (['card', 'claw', 'trade', 'newyear', 'dragonboat', 'moon'] as const).flatMap(thingsOf);
export const isThing = (kind: unknown, id: unknown): Skin | undefined => ALL_THINGS.find((t) => t.kind === kind && t.id === id);

/** 還沒拿到、也沒有在等著領的 */
export function lacking(save: Save, way: Way): Skin[] {
    const coming = save.prizes.flatMap((p) => (p.kind === 'thing' ? p.things.map(skinKey) : []));
    return thingsOf(way).filter((t) => !save.closet.includes(skinKey(t)) && !coming.includes(skinKey(t)));
}

/** 還差多少才開放，0 是到了 */
export const WAITS: Record<WayId, (save: Save) => number> = {
    card: (s) => Math.max(0, CARD_FROM_MS - s.playedMs),
    claw: (s) => Math.max(0, CLAW_FROM_CAUGHT - s.stats.caught),
    trade: (s) => Math.max(0, TRADE_FROM_CAUGHT - s.stats.caught),
};
export const WAY_IDS = Object.keys(WAITS) as WayId[];
export const feastReady = (s: Save) => s.playedMs >= FEAST_FROM_MS;
/** 這個地方開放了沒。還沒開放的，從那裡來的東西也先不擺出來 */
export const isOpen = (save: Save, way: Way): boolean => (way in FEASTS ? feastReady(save) : save.ways.includes(way as WayId));

/** 客人想要什麼蝦、拿什麼來換。每個人換一次 */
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
/** 現在有誰要換：還沒換過，而且他要的那種蝦已經釣到過 */
export function offers(save: Save): Trade[] {
    const left = lacking(save, 'trade').map(skinKey);
    return TRADES.filter((t) => save.dex[t.want] && left.includes(skinKey(t.get)));
}
