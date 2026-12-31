/**
 * 成就：做到什麼、拿到什麼。獎品只換樣子，不影響釣蝦，也不送錢。
 * 進度都從存檔裡本來就有的次數算，以前做到的一打開就算得到
 */
import { COLORS, DRINKS, SIZES, sizeRank, type SpeciesId } from './balance.ts';
import type { Save } from './game.ts';
import type { GlassesId, HatId, WearKind } from './look.ts';

/** 換樣子的東西。每一種的第一個是本來的樣子 */
export const FLAIR = {
    float: [{ id: 'plain', name: '原本的浮標' }, { id: 'classic', name: '紅白浮標' }, { id: 'prawn', name: '迷你蝦浮標' }, { id: 'marble', name: '彈珠汽水浮標' }, { id: 'glow', name: '螢光棒浮標' }],
    paint: [{ id: 'plain', name: '原本的顏色' }, { id: 'candy', name: '糖果竿' }, { id: 'four', name: '四色竿' }, { id: 'gold', name: '黃金竿' }, { id: 'bamboo', name: '手工竹竿' }, { id: 'weave', name: '編線竿' }, { id: 'marble', name: '潑漆竿' }],
    watch: [{ id: 'plain', name: '原本的錶' }, { id: 'tv', name: '小電視錶' }, { id: 'moon', name: '月亮夜光錶' }],
    title: [{ id: 'plain', name: '' }, { id: 'streak', name: '竿竿中' }, { id: 'seats', name: '全場都坐過' }, { id: 'noodle', name: '炒米粉師傅' }],
} as const;
export type FlairKind = keyof typeof FLAIR;
export type FlairId<K extends FlairKind = FlairKind> = (typeof FLAIR)[K][number]['id'];
export type Flair = { [K in FlairKind]: FlairId<K> };
export const PLAIN_FLAIR: Flair = { float: 'plain', paint: 'plain', watch: 'plain', title: 'plain' };
export const FLAIR_KINDS = Object.keys(FLAIR) as FlairKind[];

export type Reward = { [K in FlairKind]: { kind: K; id: FlairId<K> } }[FlairKind] | { kind: 'hat'; id: HatId } | { kind: 'glasses'; id: GlassesId };
/** 一樣可以換上的東西：上面那幾種，或是衣櫃裡的 */
export type FlairSkin = { kind: FlairKind; id: string };
export type Skin = FlairSkin | { kind: WearKind; id: string };
export const isFlair = (s: Skin): s is FlairSkin => s.kind in FLAIR;

export interface Deed {
    id: string;
    /** 要做到什麼 */
    how: string;
    goal: number;
    have: (save: Save) => number;
    reward: Reward;
    /** 做到之前不講是什麼 */
    hidden?: true;
}
const giants = ({ dex }: Save) => (Object.keys(dex) as SpeciesId[]).filter((id) => sizeRank(id, dex[id]!.bestG) === SIZES.length).length;
const colors = ({ dex }: Save) => new Set(Object.values(dex).flatMap((e) => e.colors ?? [])).size;

const LIST = [
    { id: 'first', how: '釣到第一隻蝦', goal: 1, have: (s) => s.stats.caught, reward: { kind: 'float', id: 'classic' } },
    { id: 'streak', how: '連中 10 竿', goal: 10, have: (s) => s.stats.bestStreak, reward: { kind: 'title', id: 'streak' } },
    { id: 'giant', how: '釣到「巨無霸」', goal: 1, have: giants, reward: { kind: 'float', id: 'prawn' } },
    { id: 'doubles', how: '雙弓 5 次', goal: 5, have: (s) => s.stats.doubles, reward: { kind: 'paint', id: 'candy' } },
    { id: 'drinks', how: '每種飲料都喝過', goal: DRINKS.length, have: (s) => s.tasted.length, reward: { kind: 'float', id: 'marble' } },
    { id: 'duels', how: '贏隔壁 3 場', goal: 3, have: (s) => s.stats.duels, reward: { kind: 'glasses', id: 'flame' } },
    { id: 'feast', how: '三隻蝦都烤得漂亮', goal: 1, have: (s) => s.stats.feasts, reward: { kind: 'hat', id: 'toque' } },
    { id: 'seats', how: '在 10 個位子釣到蝦', goal: 10, have: (s) => s.sat.length, reward: { kind: 'title', id: 'seats' } },
    { id: 'colors', how: '四種變色蝦都釣到', goal: COLORS.length, have: colors, reward: { kind: 'paint', id: 'four' } },
    { id: 'champion', how: '拿到蝦王賽冠軍', goal: 1, have: (s) => Number(s.champion), reward: { kind: 'paint', id: 'gold' } },
    { id: 'dark', how: '停電時釣到蝦', goal: 1, have: (s) => s.stats.dark, reward: { kind: 'float', id: 'glow' }, hidden: true },
    { id: 'remote', how: '把遙控器還給老闆', goal: 1, have: (s) => Number(s.remote === 'returned'), reward: { kind: 'watch', id: 'tv' }, hidden: true },
    { id: 'night', how: '半夜 12 點後釣到蝦', goal: 1, have: (s) => s.stats.night, reward: { kind: 'watch', id: 'moon' }, hidden: true },
    { id: 'noodle', how: '跟隔壁的線纏在一起', goal: 1, have: (s) => s.stats.noodles, reward: { kind: 'title', id: 'noodle' }, hidden: true },
] as const satisfies readonly Deed[];
export type DeedId = (typeof LIST)[number]['id'];
export const DEEDS: readonly (Deed & { id: DeedId })[] = LIST;
export const deedOf = (id: DeedId) => DEEDS.find((d) => d.id === id)!;
export const flairName = ({ kind, id }: FlairSkin): string => FLAIR[kind].find((x) => x.id === id)!.name;

/** 這個樣子能不能用：本來就有的、做到那一項成就的，或是夾到、換到收在衣櫃裡的 */
export function hasFlair(done: readonly DeedId[], kind: FlairKind, id: string, closet: readonly string[] = []): boolean {
    return id === 'plain' || closet.includes(`${kind}:${id}`) || DEEDS.some((d) => d.reward.kind === kind && d.reward.id === id && done.includes(d.id));
}
