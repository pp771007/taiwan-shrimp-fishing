/**
 * 會調的數字都在這裡。收支照 docs/design.md「錢」那一節的目標，用 `npm run sim` 量。
 * 真實蝦場的依據（價格、行話、裝備取捨）見 docs/research.md。
 */

import type { DeedId } from './deeds.ts';

/** 遊戲裡一小時 = 真實五分鐘 */
export const HOUR_MS = 300_000;
export const JIN_G = 600;
export const LIANG_PER_JIN = 16;

// ------ 蝦子

export type SpeciesId =
    | 'female' | 'roe' | 'male' | 'blue' | 'soft' | 'kuruma' | 'ribbon' | 'remote' | 'bigbro' | 'king'
    | 'stub' | 'tiger' | 'cray' | 'lobster' | 'grudge' | 'boxer' | 'half' | 'marble' | 'rainbow' | 'glow' | 'noodle' | 'leaf';

/** 拉扯時會使的招：彈尾巴（線馬上就斷）、夾住池底（拉久一點才拔得開）、拖著線跑（線緊得快） */
export type MoveKind = 'flick' | 'grip' | 'run';

export interface Species {
    id: SpeciesId;
    name: string;
    /** 圖鑑上那一句 */
    note: string;
    grams: readonly [number, number];
    /** 回蝦一斤多少 */
    pricePerJin: number;
    /** 平常被抽到的份量；0 = 只由事件放進來 */
    weight: number;
    /** 高手榜爬到第幾階才開始出現 */
    fromRank: number;
    /** 做到這一項成就才會來 */
    deed?: DeedId;
    /** 最愛吃哪一種餌：用那種餌比較常來 */
    loves?: BaitId;
    /** 0 老實 … 1 狡猾：試探次數、會不會搬餌、停留多短 */
    cunning: number;
    /** 拉扯的力氣 */
    strength: number;
    /** 會哪幾招，各佔多少 */
    moves: Readonly<Partial<Record<MoveKind, number>>>;
    /** 隔多久來一招（毫秒） */
    every: readonly [number, number];
    /** 彈一下多久、一次連彈幾下 */
    flickFor: readonly [number, number];
    combo: readonly [number, number];
    /** 殼多脆：1 一般；越大線緊得越快，拉一下就得放 */
    frail: number;
    male: boolean;
    big: boolean;
}

/** 公蝦母蝦佔七八成，其他的才稀奇；越少見回蝦越貴。前面是池子裡本來就有的，後面是有來歷的，圖鑑照這個順序貼 */
export const SPECIES: readonly Species[] = [
    { id: 'female', name: '母蝦', note: '蝦場的基本盤，肉甜。', grams: [40, 66], pricePerJin: 320, weight: 45, fromRank: 0, cunning: 0.15, strength: 0.75, moves: { flick: 1 }, every: [1300, 2000], flickFor: [320, 480], combo: [1, 1], frail: 1, male: false, big: false },
    { id: 'male', name: '公蝦', note: '螯長力氣大，會夾住池底不放。', grams: [68, 118], pricePerJin: 340, weight: 43, fromRank: 0, cunning: 0.35, strength: 1, moves: { flick: 1, grip: 1.6 }, every: [1000, 1700], flickFor: [380, 560], combo: [1, 1], frail: 1, male: true, big: false },
    { id: 'stub', name: '獨臂蝦', note: '打架斷了一支螯，過一陣子會再長。', grams: [60, 104], pricePerJin: 330, weight: 6, fromRank: 0, cunning: 0.25, strength: 0.85, moves: { flick: 1 }, every: [1200, 1900], flickFor: [340, 500], combo: [1, 1], frail: 1, male: true, big: false },
    { id: 'roe', name: '紅頭母蝦', note: '頭裡滿滿的膏。一次彈兩下。', grams: [50, 82], pricePerJin: 460, weight: 10, fromRank: 1, loves: 'pork', cunning: 0.3, strength: 0.85, moves: { flick: 1 }, every: [1200, 1900], flickFor: [260, 380], combo: [2, 2], frail: 1, male: false, big: false },
    { id: 'tiger', name: '草蝦', note: '黑殼一圈一圈的，一路彈到上岸。', grams: [44, 92], pricePerJin: 560, weight: 5, fromRank: 2, loves: 'liver', cunning: 0.2, strength: 0.95, moves: { flick: 1 }, every: [1100, 1700], flickFor: [260, 380], combo: [2, 3], frail: 1, male: false, big: false },
    { id: 'blue', name: '藍螯大公蝦', note: '螯比身體長，會拖著線往旁邊跑。', grams: [130, 215], pricePerJin: 630, weight: 4, fromRank: 3, loves: 'shrimpMeat', cunning: 0.6, strength: 1.3, moves: { flick: 0.5, run: 1.4 }, every: [900, 1500], flickFor: [420, 640], combo: [1, 1], frail: 1, male: true, big: true },
    { id: 'soft', name: '軟殼蝦', note: '剛脫殼，整隻都能吃。線紅得快。', grams: [45, 78], pricePerJin: 850, weight: 3, fromRank: 4, loves: 'liver', cunning: 0.25, strength: 0.9, moves: { flick: 1 }, every: [1700, 2600], flickFor: [240, 360], combo: [1, 1], frail: 1.5, male: false, big: false },
    { id: 'cray', name: '澳洲螯蝦', note: '螯又寬又扁，夾住池底就不走。', grams: [80, 140], pricePerJin: 620, weight: 2.5, fromRank: 4, loves: 'gut', cunning: 0.45, strength: 1.2, moves: { flick: 0.4, grip: 2 }, every: [1000, 1700], flickFor: [380, 560], combo: [1, 1], frail: 1, male: true, big: false },
    { id: 'kuruma', name: '斑節蝦', note: '海水池混進來的，一彈就是三下。', grams: [34, 60], pricePerJin: 1100, weight: 2, fromRank: 5, loves: 'pork', cunning: 0.1, strength: 1, moves: { flick: 1 }, every: [1500, 2300], flickFor: [280, 400], combo: [3, 3], frail: 1, male: false, big: false },
    { id: 'remote', name: '遙控器蝦', note: '電視為什麼一直停在股市台，答案在這。', grams: [100, 150], pricePerJin: 1450, weight: 0.8, fromRank: 5, loves: 'shrimpMeat', cunning: 0.55, strength: 1.2, moves: { flick: 1, grip: 0.8, run: 0.8 }, every: [900, 1600], flickFor: [420, 640], combo: [1, 1], frail: 1, male: true, big: true },
    { id: 'bigbro', name: '大哥蝦', note: '戴金項鍊的。旁邊的蝦都讓牠先吃。', grams: [200, 300], pricePerJin: 1600, weight: 0.6, fromRank: 6, loves: 'shrimpMeat', cunning: 0.8, strength: 1.6, moves: { flick: 1, grip: 1, run: 1 }, every: [820, 1350], flickFor: [420, 640], combo: [1, 2], frail: 1, male: true, big: true },
    { id: 'lobster', name: '龍蝦', note: '沒有螯，兩根鬚比身體還長。', grams: [260, 400], pricePerJin: 1150, weight: 0.5, fromRank: 7, loves: 'shrimpMeat', cunning: 0.7, strength: 1.65, moves: { flick: 1, run: 1.4 }, every: [850, 1400], flickFor: [420, 640], combo: [2, 2], frail: 1, male: false, big: true },
    { id: 'ribbon', name: '彩帶蝦', note: '老闆親手綁的，釣到就有獎。', grams: [70, 120], pricePerJin: 320, weight: 0, fromRank: 0, cunning: 0.4, strength: 1, moves: { flick: 1, grip: 0.6 }, every: [1000, 1700], flickFor: [380, 560], combo: [1, 1], frail: 1, male: true, big: false },
    { id: 'grudge', name: '冤家蝦', note: '嘴邊掛的，是你上次斷掉的鉤子。', grams: [90, 150], pricePerJin: 420, weight: 0, fromRank: 0, cunning: 0.6, strength: 1.15, moves: { flick: 1, grip: 0.6, run: 0.8 }, every: [1000, 1600], flickFor: [380, 560], combo: [1, 2], frail: 1, male: true, big: false },
    { id: 'leaf', name: '躲雨蝦', note: '外面下雨，牠撐著葉子自己走進來的。', grams: [55, 95], pricePerJin: 480, weight: 0, fromRank: 0, cunning: 0.3, strength: 0.95, moves: { flick: 1, run: 0.8 }, every: [1100, 1800], flickFor: [340, 500], combo: [1, 1], frail: 1, male: true, big: false },
    { id: 'half', name: '半熟蝦', note: '從烤網上跳回池子，一邊已經熟了。', grams: [45, 80], pricePerJin: 680, weight: 2, fromRank: 0, deed: 'feast', loves: 'liver', cunning: 0.2, strength: 0.7, moves: { flick: 1 }, every: [1700, 2600], flickFor: [240, 360], combo: [1, 1], frail: 1, male: false, big: false },
    { id: 'boxer', name: '拳擊蝦', note: '聽說你贏了隔壁三場，牠不服氣。', grams: [80, 130], pricePerJin: 430, weight: 2, fromRank: 0, deed: 'duels', loves: 'pork', cunning: 0.4, strength: 1.25, moves: { flick: 1 }, every: [1100, 1700], flickFor: [260, 380], combo: [2, 3], frail: 1, male: true, big: false },
    { id: 'marble', name: '彈珠蝦', note: '撿到汽水瓶裡的彈珠，抱著不放。', grams: [50, 90], pricePerJin: 640, weight: 2, fromRank: 0, deed: 'drinks', loves: 'gut', cunning: 0.3, strength: 0.95, moves: { flick: 1, run: 0.6 }, every: [1200, 1900], flickFor: [320, 480], combo: [1, 1], frail: 1, male: false, big: false },
    { id: 'noodle', name: '米粉蝦', note: '身上纏了三個人的線，解不開。', grams: [70, 110], pricePerJin: 430, weight: 2, fromRank: 0, deed: 'noodle', loves: 'gut', cunning: 0.3, strength: 1, moves: { flick: 0.6, grip: 1.4 }, every: [1100, 1800], flickFor: [380, 560], combo: [1, 1], frail: 1, male: true, big: false },
    { id: 'glow', name: '夜光蝦', note: '停電那天才發現，牠自己會亮。', grams: [40, 75], pricePerJin: 760, weight: 2, fromRank: 0, deed: 'dark', loves: 'pork', cunning: 0.35, strength: 0.9, moves: { flick: 1 }, every: [1200, 1900], flickFor: [280, 400], combo: [1, 2], frail: 1, male: false, big: false },
    { id: 'rainbow', name: '彩虹蝦', note: '四種顏色你都看過了，就差牠。', grams: [70, 120], pricePerJin: 1100, weight: 1.5, fromRank: 0, deed: 'colors', loves: 'liver', cunning: 0.5, strength: 1.15, moves: { flick: 1, run: 1 }, every: [1000, 1700], flickFor: [380, 560], combo: [1, 2], frail: 1, male: true, big: false },
    { id: 'king', name: '鎮店蝦', note: '開幕那天就在池底了。身上掛著別人的鉤子。', grams: [520, 720], pricePerJin: 1700, weight: 0, fromRank: 99, cunning: 0.95, strength: 1.85, moves: { flick: 1, grip: 1, run: 1 }, every: [720, 1250], flickFor: [420, 640], combo: [1, 3], frail: 1, male: true, big: true },
];

/** 用牠最愛的餌，多常來幾倍。跟泰國蝦肉對大隻的一樣多 */
export const LOVED = 3;
/** 帶著你的鉤子跑掉的那隻：線斷過才有，還沒釣過的時候比較常回來。每次下竿的機率 */
export const GRUDGE = { first: 0.1, again: 0.02 };
/** 走進來躲雨的那隻：外面在下雨才有。一場雨大概夠下四十竿，還沒釣過的時候多半碰得到。每次下竿的機率 */
export const SHELTER = { first: 0.06, again: 0.02 };

export const speciesOf = (id: SpeciesId): Species => SPECIES.find((s) => s.id === id)!;

/** 變色的蝦：同一種蝦，顏色不一樣，回蝦貴好幾倍。什麼時候會中沒人知道 */
export type ColorId = 'white' | 'pink' | 'black' | 'gold';
export const COLORS: readonly { id: ColorId; name: string; weight: number; worth: number }[] = [
    { id: 'white', name: '白玉', weight: 48, worth: 2 },
    { id: 'pink', name: '粉紅', weight: 28, worth: 3 },
    { id: 'black', name: '墨黑', weight: 17, worth: 4 },
    { id: 'gold', name: '黃金', weight: 7, worth: 9 },
];
export const COLOR_CHANCE = 1 / 40;
export const colorOf = (id: ColorId) => COLORS.find((c) => c.id === id)!;
/** 喝了七彩汽水，變色的多常來幾倍。照《寶可夢 朱／紫》：平常 1/4096，能加的全部用上 1/512，剛好八倍 */
export const COLOR_BOOST = 8;
/** 身上有東西的（彩帶、遙控器、金項鍊……）、自己就很少見的不變色 */
export const COLORFUL: readonly SpeciesId[] = ['female', 'male', 'roe', 'tiger', 'soft', 'cray', 'kuruma', 'blue'];
interface Named {
    species: SpeciesId;
    color?: ColorId | undefined;
}
/** 顏色、蝦名分開，窄的地方才不會斷在中間 */
export const nameBits = (c: Named) => (c.color ? [colorOf(c.color).name, speciesOf(c.species).name] : [speciesOf(c.species).name]);
export const nameOf = (c: Named) => nameBits(c).join('');

/** 尺寸章：在這一種的大小範圍裡排到哪。大約三隻有一隻大隻、七隻一隻特大、三十隻一隻巨無霸 */
export const SIZES: readonly { name: string; from: number }[] = [{ name: '大隻', from: 0.55 }, { name: '特大', from: 0.8 }, { name: '巨無霸', from: 0.95 }];
/** 0 沒有章，1–3 對到上面第幾個 */
export function sizeRank(id: SpeciesId, g: number): number {
    const [min, max] = speciesOf(id).grams;
    return SIZES.filter((s) => (g - min) / (max - min) >= s.from).length;
}

/** 這一種要幾克才蓋得到第幾個章（從 0 數） */
export function sizeFrom(id: SpeciesId, i: number): number {
    const [min, max] = speciesOf(id).grams;
    // 先收掉小數誤差，剛好整數的才不會多算一克
    return Math.ceil(Number((min + (max - min) * SIZES[i]!.from).toFixed(6)));
}

// ------ 釣餌

export type BaitId = 'dry' | 'liver' | 'greenTail' | 'pork' | 'gut' | 'shrimpMeat';

export interface Bait {
    id: BaitId;
    name: string;
    note: string;
    /** 一盒多少錢、幾份；店家附的是 0 元、用不完 */
    price: number;
    uses: number;
    /** 蝦子多快來：1.8 是快八成。跟釣組、聚蝦這些快幾成加起來算 */
    aroma: number;
    /** 被偷吃或釣到之後，這份餌還在的機率 */
    tough: number;
    /** 泡多久會散（毫秒） */
    dissolveMs?: number;
    /** 泡在水裡，每隔這麼久多聚一隻過來 */
    gatherMs?: number;
    /** 大隻的特別愛、小隻的不理 */
    bigOnly?: boolean;
    fromRank: number;
}

export const BAITS: readonly Bait[] = [
    { id: 'dry', name: '乾蝦米', note: '店家附的，用不完', price: 0, uses: Infinity, aroma: 1, tough: 0, fromRank: 0 },
    { id: 'liver', name: '雞肝', note: '最香，泡久會散', price: 45, uses: 20, aroma: 1.8, tough: 0, dissolveMs: 13_000, fromRank: 0 },
    { id: 'pork', name: '豬肉條', note: '耐咬，一份釣好幾隻', price: 60, uses: 15, aroma: 1.3, tough: 0.7, fromRank: 1 },
    { id: 'greenTail', name: '赤尾青', note: '白亮顯眼，稀有的也愛', price: 80, uses: 20, aroma: 1.55, tough: 0.1, fromRank: 2 },
    { id: 'gut', name: '虱目魚腸', note: '守同一點越釣越多', price: 90, uses: 15, aroma: 1.35, tough: 0.45, gatherMs: 4000, fromRank: 3 },
    { id: 'shrimpMeat', name: '泰國蝦肉', note: '大隻的特別愛', price: 120, uses: 15, aroma: 1.3, tough: 0.25, bigOnly: true, fromRank: 4 },
];
export const baitOf = (id: BaitId): Bait => BAITS.find((b) => b.id === id)!;

// ------ 釣竿、釣鉤、釣組

export type RodId = 'public' | 'soft' | 'hard' | 'carbon';
export interface Rod {
    id: RodId;
    name: string;
    note: string;
    price: number;
    fromRank: number;
    feet: number;
    /** 上岸速度 */
    lift: number;
    /** 拉扯時線有多容易緊 */
    stress: number;
}
export const RODS: readonly Rod[] = [
    { id: 'public', name: '公用竿', note: '尾巴有點歪', price: 0, fromRank: 0, feet: 5, lift: 0.88, stress: 1 },
    { id: 'soft', name: '軟調竿', note: '彎得下去，不容易噴蝦', price: 600, fromRank: 0, feet: 6, lift: 0.96, stress: 0.82 },
    { id: 'hard', name: '硬調竿', note: '上岸快，手要輕', price: 2000, fromRank: 3, feet: 6, lift: 1.32, stress: 1.02 },
    { id: 'carbon', name: '高碳長竿', note: '又遠又穩', price: 5000, fromRank: 5, feet: 7, lift: 1.3, stress: 0.86 },
];
export const rodOf = (id: RodId): Rod => RODS.find((r) => r.id === id)!;

export type HookId = 'public' | 'sharp' | 'master';
export interface Hook {
    id: HookId;
    name: string;
    note: string;
    price: number;
    fromRank: number;
    /** 線可以多緊才會脫鉤 */
    hold: number;
}
export const HOOKS: readonly Hook[] = [
    { id: 'public', name: '公用鉤', note: '勾得到，也掉得掉', price: 0, fromRank: 0, hold: 1 },
    { id: 'sharp', name: '細尖鉤', note: '比較不會掉', price: 500, fromRank: 1, hold: 1.12 },
    { id: 'master', name: '名匠鉤', note: '最不會掉', price: 3000, fromRank: 4, hold: 1.24 },
];
export const hookOf = (id: HookId): Hook => HOOKS.find((h) => h.id === id)!;

export type RigId = 'pair' | 'balance15' | 'balance22' | 'balance30';
export interface Rig {
    id: RigId;
    name: string;
    note: string;
    price: number;
    fromRank: number;
    /** 拉上來是兩隻的機率。長短鉤兩支幾乎在同一個位置，一兩百竿才一次；天秤分得開，創紀錄那天是十一竿一次（出處在 `docs/research.md`） */
    double: number;
    /** 兩支鉤子分得越開，蝦子越快找到。跟 `Bait.aroma` 同一種算法 */
    reach: number;
    /** 浮標訊號清不清楚 */
    clarity: number;
}
export const RIGS: readonly Rig[] = [
    { id: 'pair', name: '長短鉤', note: '訊號清楚', price: 0, fromRank: 0, double: 0.01, reach: 1, clarity: 1 },
    { id: 'balance15', name: '天秤 15 公分', note: '蝦較快，較常雙弓，訊號較小', price: 1200, fromRank: 2, double: 0.05, reach: 1.15, clarity: 0.86 },
    { id: 'balance22', name: '天秤 22 公分', note: '蝦更快，更常雙弓，訊號更小', price: 2800, fromRank: 4, double: 0.07, reach: 1.3, clarity: 0.8 },
    { id: 'balance30', name: '天秤 30 公分', note: '蝦最快，最常雙弓，訊號最小', price: 6000, fromRank: 6, double: 0.085, reach: 1.45, clarity: 0.76 },
];
export const rigOf = (id: RigId): Rig => RIGS.find((r) => r.id === id)!;

// ------ 飲料：雙弓或彩帶蝦換來的，買不到

export type DrinkId = 'tea' | 'sarsaparilla' | 'sport' | 'energy' | 'ramune' | 'rainbow';
export interface Drink {
    id: DrinkId;
    name: string;
    /** 窄的地方從哪裡換行 */
    effect: readonly string[];
    /** 雙弓、彩帶蝦抽到的機會；0 是這兩種不送 */
    weight: number;
}
export const DRINK_MS = 90_000;
export const DRINKS: readonly Drink[] = [
    { id: 'tea', name: '冰紅茶', effect: ['蝦子咬著不放', '比較久'], weight: 30 },
    { id: 'sarsaparilla', name: '沙士', effect: ['蝦子來得更快'], weight: 26 },
    { id: 'sport', name: '運動飲料', effect: ['蝦子比較沒力'], weight: 20 },
    { id: 'energy', name: '提神飲料', effect: ['真的吃餌時', '浮標會發亮'], weight: 14 },
    { id: 'ramune', name: '彈珠汽水', effect: ['比較容易', '一次兩隻'], weight: 10 },
    { id: 'rainbow', name: '七彩汽水', effect: ['變色的蝦常常來，', '沒釣過的先來'], weight: 0 },
];
export const drinkOf = (id: DrinkId): Drink => DRINKS.find((d) => d.id === id)!;

// ------ 什麼時候開放。一次只多一件事，順序和理由在 docs/design.md「慢慢開放」

/** 釣過這麼多隻，店裡的人才來找你比：大約是第三個小時 */
export const DUEL_FROM_CAUGHT = 20;
/** 身上的錢到過這麼多，烤蝦台就一直開著，花掉也不關 */
export const GRILL_FROM_COINS = 3000;
/** 其他東西什麼時候開放，順序見 docs/design.md。節日禮門檻最低：節日只有幾天，偶爾來玩的人才不會錯過 */
export const FEAST_FROM_MS = HOUR_MS;
export const CLAW_FROM_CAUGHT = 80;
export const TRADE_FROM_CAUGHT = 120;
/** 跟一個人換完，再釣這麼多隻，下一個才會來 */
export const TRADE_EVERY_CAUGHT = 40;
/**
 * 夾娃娃機：一次多少錢、投到多少就是強爪夾到出貨為止（保夾）。投的錢一直累計，夾到才重新算。
 * 保夾跟著裡面的東西值多少走：衣服那些約 750，餌料、飲料約 110，都抓 1.3 倍上下
 */
export const CLAW = { price: 10, sure: 990, snackSure: 150 } as const;
/** 獎品全部夾完就換成餌料、飲料：一盒幾份餌、幾罐飲料 */
export const SNACK = { baits: { liver: 40, pork: 30, greenTail: 30, gut: 15, shrimpMeat: 15 } as Partial<Record<BaitId, number>>, cans: 2 } as const;
/** 烤蝦吃飽：拉蝦快幾倍。線紅得慢一點的那種，數字再大也感覺不出來 */
export const FED_LIFT = 1.5;
/** 0–3 顆星各飽多久，只在釣的時候算 */
export const FED_MS = [0, HOUR_MS / 2, HOUR_MS, 2 * HOUR_MS] as const;

// ------ 錢

export const START_COINS = 1800;
export const TICKETS: readonly { hours: number; price: number }[] = [
    { hours: 1, price: 400 },
    { hours: 2, price: 750 },
    { hours: 3, price: 1000 },
];
export const RENEW_PRICE = 400;
/** 老闆的肚量：最近回蝦超過這麼重就開始降價，最多降到這個比例 */
export const BUYBACK = { fullG: 3.3 * JIN_G, perJin: 0.06, floor: 0.7, recoverGPerHour: 1.65 * JIN_G };

// ------ 高手榜：一小時釣幾公克

export interface Rival {
    id: string;
    name: string;
    title: string;
    hourG: number;
    /** 贏過他之後他說的話 */
    line: string;
    reward: { coins?: number; drinks?: readonly DrinkId[] };
}
export const RIVALS: readonly Rival[] = [
    { id: 'kid', name: '小寶', title: '國小三年級', hourG: 190, line: '你作弊啦！我要跟我阿公講！', reward: { coins: 200 } },
    { id: 'couple', name: '阿哲與小雯', title: '第三次約會', hourG: 390, line: '我們是來約會的，又不是來釣蝦的。', reward: { drinks: ['tea'] } },
    { id: 'rider', name: '阿凱', title: '外送中', hourG: 640, line: '單子要超時了，先這樣！', reward: { coins: 400 } },
    { id: 'accountant', name: '陳會計', title: '報稅季剛結束', hourG: 890, line: '你這個投資報酬率，不合理。', reward: { drinks: ['sarsaparilla', 'sport'] } },
    { id: 'chef', name: '鴻哥', title: '熱炒店二廚', hourG: 1120, line: '會釣喔？那你會炒嗎？', reward: { coins: 800 } },
    { id: 'teacher', name: '林老師', title: '退休體育老師', hourG: 1330, line: '姿勢不標準，但是有效。', reward: { drinks: ['energy', 'ramune'] } },
    { id: 'pro', name: '小高', title: '隊服五個贊助商', hourG: 1690, line: '有沒有興趣來我們隊上？', reward: { coins: 1500 } },
    { id: 'uncle', name: '阿土伯', title: '椅子坐了三十年', hourG: 1840, line: '少年仔，蝦王賽，你去報名。', reward: { coins: 2000, drinks: ['ramune'] } },
];

// ------ 蝦王賽

export const MATCH_MS = 250_000;
/** 對手在整場裡大約會釣到幾隻 */
export const MATCH_RIVALS: readonly { id: string; name: string; count: number }[] = [
    { id: 'uncle', name: '阿土伯', count: 13 },
    { id: 'pro', name: '小高', count: 12 },
    { id: 'teacher', name: '林老師', count: 10 },
    { id: 'chef', name: '鴻哥', count: 8 },
];
export const MATCH_PRIZE = 5000;
/** 報名費抵得過場地費：比賽釣到的蝦歸自己，不收錢就變成免費的一小時 */
export const MATCH_FEE = 400;
/** 鎮店蝦（「蝦王」只用來叫蝦王賽的冠軍）：拿到冠軍之後才會出來，隔這麼多小時一次，時候到了每次下竿的機率 */
export const KING = { everyHours: 4, chance: 0.07 };
