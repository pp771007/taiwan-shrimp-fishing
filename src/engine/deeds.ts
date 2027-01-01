/**
 * 成就：做到什麼、拿到什麼。獎品只換樣子，不影響釣蝦，也不送錢。
 * 進度都從存檔裡本來就有的次數算，以前做到的一打開就算得到
 */
import { COLORS, DRINKS, DUEL_FROM_CAUGHT, GRILL_FROM_COINS, RIVALS, SIZES, sizeFrom, sizeRank, speciesOf, type SpeciesId } from './balance.ts';
import type { Save } from './game.ts';
import type { GlassesId, HatId, WearKind } from './look.ts';
import { SEATS } from './pool.ts';

/** 換樣子的東西。每一種的第一個是本來的樣子 */
export const FLAIR = {
    float: [{ id: 'plain', name: '原本的浮標' }, { id: 'classic', name: '紅白浮標' }, { id: 'prawn', name: '迷你蝦浮標' }, { id: 'marble', name: '彈珠汽水浮標' }, { id: 'glow', name: '螢光棒浮標' }],
    paint: [{ id: 'plain', name: '原本的顏色' }, { id: 'candy', name: '糖果竿' }, { id: 'four', name: '四色竿' }, { id: 'gold', name: '黃金竿' }, { id: 'bamboo', name: '手工竹竿' }, { id: 'weave', name: '編線竿' }, { id: 'marble', name: '潑漆竿' }],
    /** 掛在握把前面的小吊飾 */
    charm: [{ id: 'plain', name: '不掛' }, { id: 'prawn', name: '蝦子吊飾' }, { id: 'boba', name: '珍奶吊飾' }, { id: 'flipflop', name: '藍白拖吊飾' }, { id: 'bear', name: '黑熊吊飾' }, { id: 'dumpling', name: '小籠包吊飾' }, { id: 'lantern', name: '天燈吊飾' }, { id: 'bento', name: '便當吊飾' }, { id: 'bell', name: '平安鈴吊飾' }],
    watch: [{ id: 'plain', name: '原本的錶' }, { id: 'tv', name: '小電視錶' }, { id: 'moon', name: '月亮夜光錶' }],
    title: [{ id: 'plain', name: '' }, { id: 'streak', name: '竿竿中' }, { id: 'seats', name: '全場都坐過' }, { id: 'noodle', name: '炒米粉師傅' }],
} as const;
export type FlairKind = keyof typeof FLAIR;
export type FlairId<K extends FlairKind = FlairKind> = (typeof FLAIR)[K][number]['id'];
export type Flair = { [K in FlairKind]: FlairId<K> };
export const PLAIN_FLAIR: Flair = { float: 'plain', paint: 'plain', charm: 'plain', watch: 'plain', title: 'plain' };
export const FLAIR_KINDS = Object.keys(FLAIR) as FlairKind[];

export type Reward = { [K in FlairKind]: { kind: K; id: FlairId<K> } }[FlairKind] | { kind: 'hat'; id: HatId } | { kind: 'glasses'; id: GlassesId };
/** 一樣可以換上的東西：上面那幾種，或是衣櫃裡的 */
export type FlairSkin = { kind: FlairKind; id: string };
export type Skin = FlairSkin | { kind: WearKind; id: string };
export const isFlair = (s: Skin): s is FlairSkin => s.kind in FLAIR;

/** 要湊齊的其中一樣。`icon`、`color`：畫面上用什麼圖、什麼色點 */
export interface Part {
    name: string;
    got: boolean;
    icon?: string;
    color?: string;
}
export interface Deed {
    id: string;
    /** 要做到什麼 */
    how: string;
    goal: number;
    have: (save: Save) => number;
    /** 要湊的是不同的幾樣東西：每一樣都列出來，不能只寫 3 / 5 */
    parts?: (save: Save) => readonly Part[];
    /** 光看 `how` 還不知道怎麼做的時候，補一句 */
    tip?: (save: Save) => string | null;
    reward: Reward;
    /** 藏起來的：做到之前不講是什麼，只給這一句，看得出方向、看不出答案 */
    hidden?: string;
}
const giants = ({ dex }: Save) => (Object.keys(dex) as SpeciesId[]).filter((id) => sizeRank(id, dex[id]!.bestG) === SIZES.length).length;
/** 還差最少就能蓋「巨無霸」的是哪一種 */
const nearGiant = ({ dex }: Save) => {
    const [near] = (Object.keys(dex) as SpeciesId[]).map((id) => ({ id, lack: sizeFrom(id, SIZES.length - 1) - dex[id]!.bestG })).sort((a, b) => a.lack - b.lack);
    return near ? `最接近的是${speciesOf(near.id).name}，再重 ${near.lack} 克` : '每一種蝦裡特別重的';
};
const colorParts = ({ dex }: Save): Part[] => {
    const got = new Set(Object.values(dex).flatMap((e) => e.colors ?? []));
    return COLORS.map(({ id, name }) => ({ name, got: got.has(id), color: id }));
};
const drinkParts = ({ tasted }: Save): Part[] => DRINKS.map(({ id, name }) => ({ name, got: tasted.includes(id), icon: `drink:${id}` }));
const seatParts = ({ sat }: Save): Part[] => SEATS.map(({ id }) => ({ name: String(id + 1), got: sat.includes(id) }));
const gotOf = (parts: (save: Save) => readonly Part[]) => ({ parts, have: (save: Save) => parts(save).filter((p) => p.got).length });

const LIST = [
    { id: 'first', how: '釣到第一隻蝦', goal: 1, have: (s) => s.stats.caught, reward: { kind: 'float', id: 'classic' } },
    { id: 'streak', how: '連中 10 竿', goal: 10, have: (s) => s.stats.bestStreak, tip: () => '中間落空就從頭算', reward: { kind: 'title', id: 'streak' } },
    { id: 'giant', how: '釣到「巨無霸」', goal: 1, have: giants, tip: nearGiant, reward: { kind: 'float', id: 'prawn' } },
    { id: 'doubles', how: '雙弓 5 次', goal: 5, have: (s) => s.stats.doubles, tip: (s) => (s.stats.doubles ? null : '一竿釣到兩隻就是雙弓'), reward: { kind: 'paint', id: 'candy' } },
    { id: 'drinks', how: '每種飲料都喝過', goal: DRINKS.length, ...gotOf(drinkParts), tip: (s) => (s.tasted.includes('rainbow') || s.tasted.length < DRINKS.length - 1 ? '雙弓、彩帶蝦都會送' : Object.values(s.dex).some((e) => e.colors?.length) ? '贏隔壁就送七彩汽水' : '釣到變色的蝦，老闆會送七彩汽水'), reward: { kind: 'float', id: 'marble' } },
    { id: 'duels', how: '贏隔壁 3 場', goal: 3, have: (s) => s.stats.duels, tip: (s) => (s.stats.caught < DUEL_FROM_CAUGHT ? `釣到 ${DUEL_FROM_CAUGHT} 隻，就有人找你比` : null), reward: { kind: 'glasses', id: 'flame' } },
    { id: 'feast', how: '三隻蝦都烤得漂亮', goal: 1, have: (s) => s.stats.feasts, tip: (s) => (s.grillOpen ? null : `存到 ${GRILL_FROM_COINS.toLocaleString('en-US')} 才能烤蝦`), reward: { kind: 'hat', id: 'toque' } },
    { id: 'seats', how: '在 10 個位子釣到蝦', goal: 10, ...gotOf(seatParts), reward: { kind: 'title', id: 'seats' } },
    { id: 'colors', how: '四種變色蝦都釣到', goal: COLORS.length, ...gotOf(colorParts), reward: { kind: 'paint', id: 'four' } },
    { id: 'champion', how: '拿到蝦王賽冠軍', goal: 1, have: (s) => Number(s.champion), tip: (s) => (s.rank < RIVALS.length ? '高手榜第 1 名才能報名' : null), reward: { kind: 'paint', id: 'gold' } },
    { id: 'dark', how: '停電時釣到蝦', goal: 1, have: (s) => s.stats.dark, reward: { kind: 'float', id: 'glow' }, hidden: '店裡突然暗下來，竿子別急著放。' },
    { id: 'remote', how: '把遙控器還給老闆', goal: 1, have: (s) => Number(s.remote === 'returned'), reward: { kind: 'watch', id: 'tv' }, hidden: '老闆的電視好久沒轉台了。' },
    { id: 'night', how: '半夜 12 點後釣到蝦', goal: 1, have: (s) => s.stats.night, reward: { kind: 'watch', id: 'moon' }, hidden: '有些事，夜貓子才碰得到。' },
    { id: 'noodle', how: '跟隔壁的線纏在一起', goal: 1, have: (s) => s.stats.noodles, reward: { kind: 'title', id: 'noodle' }, hidden: '隔壁的線，有時候會來找你的線。' },
] as const satisfies readonly Deed[];
export type DeedId = (typeof LIST)[number]['id'];
export const DEEDS: readonly (Deed & { id: DeedId })[] = LIST;
export const deedOf = (id: DeedId) => DEEDS.find((d) => d.id === id)!;
export const flairName = ({ kind, id }: FlairSkin): string => FLAIR[kind].find((x) => x.id === id)!.name;

/** 這個樣子能不能用：本來就有的、做到那一項成就的，或是夾到、換到收在衣櫃裡的 */
export function hasFlair(done: readonly DeedId[], kind: FlairKind, id: string, closet: readonly string[] = []): boolean {
    return id === 'plain' || closet.includes(`${kind}:${id}`) || DEEDS.some((d) => d.reward.kind === kind && d.reward.id === id && done.includes(d.id));
}
