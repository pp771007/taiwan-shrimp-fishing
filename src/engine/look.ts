/** 玩家自己的長相與名字。只影響看起來怎樣，不影響釣蝦 */

export const SKINS = ['#fadcc4', '#f1c39c', '#eab58c', '#d99e72', '#b77b50', '#8b5738', '#5f3a29'] as const;
export const HAIR_COLORS = ['#1f1613', '#4a2a1c', '#8a5229', '#d2a04a', '#a5a49e', '#e0648a', '#a83a22', '#efd9a6', '#f1efe8', '#e8862c', '#7c4fae', '#3767b8', '#3f8f74', '#2b3350'] as const;
export const EYE_COLORS = ['#4a2817', '#8a5426', '#b88a34', '#4f8a4a', '#3a78b8', '#7a5aa8', '#5d6468'] as const;
export const SHIRTS = ['#f6f5ee', '#2a2b32', '#d8362c', '#ffb92e', '#1f8f6a', '#2f6fd0', '#ff93b4', '#8a62c4', '#a9dcea', '#c9d75f', '#ef7a35', '#7d5a3c', '#5c6672', '#1c3a70'] as const;
/** 淺色的衣服，滾邊和花要配深的 */
export const PALE_SHIRTS: readonly number[] = [0, 3, 6, 8, 9];
/** 紅、橘、粉、咖啡這些：橘色的蝦子印上去看不到，要換淺的 */
export const WARM_SHIRTS: readonly number[] = [2, 3, 6, 10, 11];

/** 上衣以外都用這一排：前面跟上衣同一套，後面幾個是褲子常見的牛仔藍、卡其、鐵灰、橄欖、墨綠、洗白 */
export const DYES = [...SHIRTS, '#3f5478', '#ddd2b4', '#3c3f48', '#8a8f63', '#3a3f35', '#9db7d6'] as const;
/** 帽子、眼鏡沒挑過顏色，照它原本的 */
export const AS_MADE = -1;

export const SHAPES = [{ id: 'round', name: '圓臉' }, { id: 'oval', name: '鵝蛋臉' }, { id: 'heart', name: '瓜子臉' }, { id: 'square', name: '國字臉' }, { id: 'chubby', name: '肉肉臉' }] as const;
export const MARKS = [
    { id: 'none', name: '乾淨' }, { id: 'rosy', name: '蘋果肌' }, { id: 'shy', name: '害羞' }, { id: 'freckle', name: '雀斑' }, { id: 'mole', name: '痣' }, { id: 'plaster', name: 'OK 繃' }, { id: 'wrinkle', name: '皺紋' },
] as const;
export const EYES = [
    { id: 'dot', name: '豆豆眼' }, { id: 'big', name: '大眼' }, { id: 'lash', name: '睫毛' }, { id: 'almond', name: '丹鳳眼' }, { id: 'droop', name: '垂眼' },
    { id: 'star', name: '星星眼' }, { id: 'slim', name: '單眼皮' }, { id: 'smile', name: '瞇瞇眼' }, { id: 'sleepy', name: '想睡' }, { id: 'fierce', name: '三白眼' },
] as const;
export const BROWS = [
    { id: 'soft', name: '細眉' }, { id: 'thick', name: '濃眉' }, { id: 'arch', name: '柳葉眉' }, { id: 'flat', name: '一字眉' }, { id: 'short', name: '豆豆眉' },
    { id: 'worry', name: '八字眉' }, { id: 'angry', name: '倒眉' }, { id: 'none', name: '沒眉毛' },
] as const;
export const NOSES = [{ id: 'button', name: '圓鼻' }, { id: 'tiny', name: '小鼻' }, { id: 'high', name: '高鼻' }, { id: 'wide', name: '蒜頭鼻' }, { id: 'long', name: '長鼻' }] as const;
export const MOUTHS = [
    { id: 'smile', name: '微笑' }, { id: 'grin', name: '露齒笑' }, { id: 'cat', name: '貓嘴' }, { id: 'smirk', name: '歪嘴' }, { id: 'fang', name: '虎牙' },
    { id: 'tongue', name: '吐舌' }, { id: 'open', name: '張嘴' }, { id: 'flat', name: '抿嘴' }, { id: 'pout', name: '嘟嘴' }, { id: 'lips', name: '口紅' },
] as const;
export const BEARDS = [{ id: 'none', name: '沒鬍子' }, { id: 'mustache', name: '八字鬍' }, { id: 'goatee', name: '山羊鬍' }, { id: 'full', name: '落腮鬍' }] as const;
/** 不用錢買的，從哪裡拿：夾娃娃機、拿蝦跟客人換、比贏店裡的人、過節（見 `ways.ts`） */
export type Way = 'claw' | 'trade' | 'duel' | 'newyear' | 'dragonboat' | 'moon';
/** 沒寫 `price`、`prize`、`way` 的一開始就有。`prize`：贏過榜上的誰、拿到冠軍、釣到鎮店蝦、做到哪項成就 */
export interface Wear<T extends string = string> {
    id: T;
    name: string;
    price?: number;
    prize?: string;
    way?: Way;
    /** 這一件連別的部位一起佔掉。底下原本穿的留著，脫掉就看得到 */
    covers?: readonly WearKind[];
}
/** 衣櫃裡的部位 */
export type WearKind = 'hair' | 'hat' | 'glasses' | 'top' | 'bottom' | 'socks' | 'shoes' | 'gloves';
const wears = <T extends string>(list: readonly Wear<T>[]) => list;
export const HAIRS = wears([
    { id: 'short', name: '碎短髮' }, { id: 'side', name: '三七分' }, { id: 'part', name: '中分' }, { id: 'comma', name: '逗號瀏海' }, { id: 'crop', name: '法式短瀏海' }, { id: 'slick', name: '油頭' }, { id: 'quiff', name: '飛機頭' }, { id: 'buzz', name: '漸層平頭' },
    { id: 'wool', name: '羊毛捲' }, { id: 'perm', name: '電棒燙' }, { id: 'spiky', name: '刺蝟頭' }, { id: 'wolf', name: '狼尾' }, { id: 'bowl', name: '西瓜皮' }, { id: 'none', name: '光頭' },
    { id: 'bob', name: '鮑伯頭' }, { id: 'lob', name: '外翹短髮' }, { id: 'air', name: '空氣瀏海' }, { id: 'long', name: '旁分長髮' }, { id: 'layer', name: '八字瀏海' }, { id: 'wavy', name: '大波浪' },
    { id: 'halfup', name: '公主頭' }, { id: 'lowpony', name: '低馬尾' }, { id: 'pony', name: '高馬尾' }, { id: 'twin', name: '雙馬尾' }, { id: 'braid', name: '麻花辮' }, { id: 'bun', name: '丸子頭' }, { id: 'buns', name: '雙丸子' },
    { id: 'mohawk', name: '龐克頭', price: 1200 }, { id: 'cornrow', name: '拳擊辮', price: 1500 }, { id: 'afro', name: '爆炸頭', way: 'claw' }, { id: 'hime', name: '姬髮式', way: 'duel' }, { id: 'dreads', name: '雷鬼辮', way: 'trade' },
]);
export const GLASSES = wears([
    { id: 'none', name: '沒眼鏡' }, { id: 'round', name: '圓眼鏡' }, { id: 'square', name: '方眼鏡' }, { id: 'shades', name: '墨鏡', price: 400 }, { id: 'pilot', name: '飛行員墨鏡', price: 800 },
    { id: 'heart', name: '愛心墨鏡', way: 'claw' }, { id: 'flame', name: '火焰墨鏡', prize: 'duels' },
]);
export const HATS = wears([
    { id: 'none', name: '沒帽子' }, { id: 'cap', name: '棒球帽' }, { id: 'bucket', name: '漁夫帽' }, { id: 'school', name: '小黃帽', prize: 'kid' },
    { id: 'band', name: '必勝頭帶', price: 200 }, { id: 'back', name: '反戴帽', price: 250 }, { id: 'helmet', name: '安全帽', prize: 'rider' },
    { id: 'towel', name: '廚房頭巾', price: 300 }, { id: 'beanie', name: '毛帽', price: 400 }, { id: 'beret', name: '貝雷帽', price: 500 }, { id: 'bamboo', name: '斗笠', price: 600 },
    { id: 'gat', name: '韓國黑笠', price: 1400 }, { id: 'sombrero', name: '墨西哥草帽', way: 'claw' }, { id: 'frog', name: '青蛙帽', way: 'claw' }, { id: 'duck', name: '鴨子帽', way: 'claw' }, { id: 'bunny', name: '兔耳帽', way: 'claw' }, { id: 'crown', name: '蝦王冠', prize: 'champion' }, { id: 'prawn', name: '蝦蝦帽', prize: 'king' },
    { id: 'toque', name: '廚師帽', prize: 'feast' }, { id: 'lion', name: '舞獅帽', way: 'newyear' }, { id: 'zongzi', name: '粽子帽', way: 'dragonboat' }, { id: 'pomelo', name: '柚子帽', way: 'moon' },
]);
export const TOPS = wears([
    { id: 'tee', name: '素色上衣' }, { id: 'stripe', name: '條紋上衣' }, { id: 'vest', name: '汗衫' }, { id: 'print', name: '蝦子 T 恤' }, { id: 'dots', name: '點點上衣' }, { id: 'polo', name: 'POLO 衫' },
    { id: 'camo', name: '迷彩上衣', price: 300 }, { id: 'flower', name: '花襯衫', price: 400 }, { id: 'plaid', name: '格子襯衫', price: 500 }, { id: 'hoodie', name: '帽 T', price: 700 },
    { id: 'jacket', name: '運動外套', price: 800 }, { id: 'pockets', name: '釣魚背心', price: 900 }, { id: 'overalls', name: '吊帶褲', price: 900, covers: ['bottom'] }, { id: 'varsity', name: '棒球外套', price: 1200 },
    { id: 'waders', name: '青蛙裝', price: 1500, covers: ['bottom', 'socks', 'shoes'] }, { id: 'puffer', name: '羽絨外套', price: 1600 }, { id: 'lanshan', name: '客家藍衫', price: 1800 },
    { id: 'suit', name: '西裝', price: 2200 }, { id: 'yukata', name: '浴衣', price: 2400, covers: ['bottom'] }, { id: 'qipao', name: '旗袍', price: 2600, covers: ['bottom'] }, { id: 'biker', name: '騎士皮衣', price: 2800 },
    { id: 'sukajan', name: '刺繡外套', price: 3000 }, { id: 'apron', name: '圍裙', prize: 'chef' }, { id: 'team', name: '隊服', prize: 'pro' },
    { id: 'poncho', name: '墨西哥斗篷', way: 'claw' }, { id: 'prawnsuit', name: '蝦蝦布偶裝', way: 'claw', covers: ['hat', 'bottom', 'socks', 'shoes', 'gloves'] }, { id: 'bearsuit', name: '黑熊裝', way: 'claw', covers: ['hat', 'bottom', 'socks', 'shoes', 'gloves'] }, { id: 'dinosuit', name: '恐龍裝', way: 'claw', covers: ['hat', 'bottom', 'socks', 'shoes', 'gloves'] }, { id: 'shark', name: '鯊魚外套', way: 'claw' }, { id: 'hanbok', name: '韓服', way: 'duel', covers: ['bottom'] },
    { id: 'aodai', name: '奧黛', way: 'trade' }, { id: 'tang', name: '唐裝', way: 'newyear' },
]);
export const BOTTOMS = wears([
    { id: 'jeans', name: '牛仔褲' }, { id: 'shorts', name: '短褲' }, { id: 'chinos', name: '長褲' }, { id: 'track', name: '運動褲' }, { id: 'cargo', name: '工作褲', price: 500 }, { id: 'wide', name: '寬褲', price: 600 },
    { id: 'pleats', name: '百褶裙', price: 700 }, { id: 'ripped', name: '破洞牛仔褲', price: 800 }, { id: 'board', name: '海灘褲', way: 'claw' }, { id: 'kilt', name: '蘇格蘭裙', way: 'duel' }, { id: 'floral', name: '台灣花布褲', way: 'trade' },
]);
export const SOCKS = wears([
    { id: 'none', name: '沒襪子' }, { id: 'ankle', name: '短襪' }, { id: 'tube', name: '條紋長襪', price: 100 }, { id: 'argyle', name: '菱格襪', price: 200 }, { id: 'loose', name: '泡泡襪', price: 300 }, { id: 'prawn', name: '蝦子襪', way: 'duel' }, { id: 'shark', name: '鯊魚襪', way: 'claw' },
]);
export const SHOES = wears([
    { id: 'slippers', name: '藍白拖' }, { id: 'canvas', name: '帆布鞋' }, { id: 'rain', name: '雨鞋', price: 300 }, { id: 'clogs', name: '洞洞鞋', price: 400 }, { id: 'geta', name: '木屐', price: 500 },
    { id: 'runner', name: '球鞋', price: 700 }, { id: 'leather', name: '皮鞋', price: 900 }, { id: 'boots', name: '短靴', price: 1200 }, { id: 'embroidered', name: '繡花鞋', way: 'trade' }, { id: 'bunny', name: '毛毛拖鞋', way: 'claw' },
]);
export const GLOVES = wears([
    { id: 'none', name: '沒手套' }, { id: 'cotton', name: '棉紗手套', price: 100 }, { id: 'rubber', name: '塑膠手套', price: 200 }, { id: 'knit', name: '毛線手套', price: 300 }, { id: 'fingerless', name: '露指手套', price: 500 }, { id: 'pincer', name: '蝦螯手套', way: 'trade' }, { id: 'paw', name: '貓掌手套', way: 'claw' },
]);
export const CLOSET = { hair: HAIRS, hat: HATS, glasses: GLASSES, top: TOPS, bottom: BOTTOMS, socks: SOCKS, shoes: SHOES, gloves: GLOVES } as const satisfies Record<WearKind, readonly Wear[]>;
export const WEAR_KINDS = Object.keys(CLOSET) as WearKind[];
export const wearOf = (kind: WearKind, id: string): Wear | undefined => (CLOSET[kind] as readonly Wear[]).find((x) => x.id === id);
/** 身上哪一件把這個部位佔掉了 */
export function coverOf(look: Look, kind: WearKind): { kind: WearKind; item: Wear } | null {
    for (const by of WEAR_KINDS) {
        const item = wearOf(by, look[by])!;
        if (item.covers?.includes(kind)) return { kind: by, item };
    }
    return null;
}
/** 換上一件。那個部位被別件佔著，就先把佔著的脫掉；`spare`：脫掉之後那個部位穿什麼 */
export function put(look: Look, kind: WearKind, id: string, spare: Partial<Record<WearKind, string>> = {}): Look {
    const cover = coverOf(look, kind);
    const next = { ...look, [kind]: id } as Look;
    if (!cover || cover.kind === kind) return next;
    const back = wearOf(cover.kind, spare[cover.kind] ?? '');
    return { ...next, [cover.kind]: back && !back.covers?.includes(kind) ? back.id : CLOSET[cover.kind][0]!.id };
}
/** 贏了這一項會拿到哪一件；沒有就是 `null` */
export function prizeOf(from: string): { kind: WearKind; item: Wear } | null {
    for (const kind of WEAR_KINDS) {
        const item = (CLOSET[kind] as readonly Wear[]).find((x) => x.prize === from);
        if (item) return { kind, item };
    }
    return null;
}
/** 衣櫃裡記的是 hat:bamboo 這種 */
export const wearKey = (kind: WearKind, id: string) => `${kind}:${id}`;
/** 會蓋住襪子的長褲 */
const LONG: readonly BottomId[] = ['jeans', 'chinos', 'track', 'cargo', 'wide', 'ripped', 'floral'];
/** 要看清楚鞋襪的時候，長褲先換成短的 */
export const rolledUp = (look: Look): Look => (LONG.includes(look.bottom) && !coverOf(look, 'bottom') ? { ...look, bottom: 'shorts' } : look);
/** 材料就是那個顏色、換不了色的 */
const UNDYED = new Set(['hair:none', ...['none', 'bamboo', 'school', 'crown', 'prawn', 'toque', 'gat', 'sombrero', 'lion', 'zongzi', 'pomelo', 'frog', 'duck', 'bunny'].map((id) => `hat:${id}`), 'glasses:none', 'glasses:flame', 'top:prawnsuit', 'top:bearsuit', 'top:dinosuit', 'socks:none', 'gloves:none']);
export const dyeable = (kind: WearKind, id: string) => !UNDYED.has(wearKey(kind, id));

type IdOf<T extends readonly { id: string }[]> = T[number]['id'];
export type ShapeId = IdOf<typeof SHAPES>;
export type MarkId = IdOf<typeof MARKS>;
export type NoseId = IdOf<typeof NOSES>;
export type HairId = IdOf<typeof HAIRS>;
export type EyeId = IdOf<typeof EYES>;
export type BrowId = IdOf<typeof BROWS>;
export type MouthId = IdOf<typeof MOUTHS>;
export type BeardId = IdOf<typeof BEARDS>;
export type GlassesId = IdOf<typeof GLASSES>;
export type HatId = IdOf<typeof HATS>;
export type TopId = IdOf<typeof TOPS>;
export type BottomId = IdOf<typeof BOTTOMS>;
export type SocksId = IdOf<typeof SOCKS>;
export type ShoesId = IdOf<typeof SHOES>;
export type GlovesId = IdOf<typeof GLOVES>;

export interface Look {
    /** 顏色存的是第幾個 */
    skin: number;
    hairColor: number;
    topColor: number;
    /** 從這裡到手套的顏色：`DYES` 的第幾個，帽子、眼鏡可以是 `AS_MADE` */
    hatColor: number;
    glassesColor: number;
    bottomColor: number;
    socksColor: number;
    shoesColor: number;
    glovesColor: number;
    eyeColor: number;
    /** 拉桿：0–1，0.5 是正中間 */
    faceW: number;
    faceH: number;
    eyeSize: number;
    eyeGap: number;
    eyeY: number;
    eyeTilt: number;
    browY: number;
    noseSize: number;
    mouthSize: number;
    mouthY: number;
    shape: ShapeId;
    mark: MarkId;
    nose: NoseId;
    eyes: EyeId;
    brow: BrowId;
    mouth: MouthId;
    beard: BeardId;
    hair: HairId;
    glasses: GlassesId;
    hat: HatId;
    top: TopId;
    bottom: BottomId;
    socks: SocksId;
    shoes: ShoesId;
    gloves: GlovesId;
}
export interface Me {
    /** 空的 = 還沒報過名 */
    name: string;
    look: Look;
}

export const NAME_MAX = 6;
/** 懶得想名字的人用這些 */
export const NICKNAMES = ['阿蝦', '大尾', '小螯', '阿竿', '浮標'] as const;

export const PLAIN: Look = {
    skin: 2, hairColor: 0, topColor: 5, eyeColor: 0,
    hatColor: AS_MADE, glassesColor: AS_MADE, bottomColor: 14, socksColor: 0, shoesColor: 5, glovesColor: 0,
    faceW: 0.5, faceH: 0.5, eyeSize: 0.5, eyeGap: 0.5, eyeY: 0.5, eyeTilt: 0.5, browY: 0.5, noseSize: 0.5, mouthSize: 0.5, mouthY: 0.5,
    shape: 'round', mark: 'none', nose: 'button', eyes: 'dot', brow: 'soft', mouth: 'smile', beard: 'none', hair: 'short', glasses: 'none', hat: 'none', top: 'tee', bottom: 'jeans', socks: 'none', shoes: 'slippers', gloves: 'none',
};

/** `mine`：衣櫃裡有沒有這一件 */
export function randomLook(mine: (kind: WearKind, item: Wear) => boolean, rnd: () => number = Math.random): Look {
    const int = (n: number) => Math.floor(rnd() * n);
    const pick = <T extends { id: string }>(list: readonly T[]): T['id'] => list[int(list.length)]!.id;
    /** 兩次平均：多半在中間附近，偶爾才有特別的 */
    const mid = () => 0.15 + (rnd() + rnd()) * 0.35;
    /** 配件大多數人沒有，隨機出來才不會每個都像變裝 */
    const seldom = <T extends { id: string }>(list: readonly T[], chance: number): T['id'] => (rnd() < chance ? pick(list.slice(1)) : list[0]!.id);
    const own = <T extends string>(kind: WearKind, list: readonly Wear<T>[]) => list.filter((x) => mine(kind, x));
    return {
        skin: int(SKINS.length), hairColor: rnd() < 0.55 ? 0 : int(HAIR_COLORS.length), topColor: int(SHIRTS.length), eyeColor: rnd() < 0.6 ? 0 : int(EYE_COLORS.length),
        faceW: mid(), faceH: mid(), eyeSize: mid(), eyeGap: mid(), eyeY: mid(), eyeTilt: mid(), browY: mid(), noseSize: mid(), mouthSize: mid(), mouthY: mid(),
        shape: pick(SHAPES), mark: seldom(MARKS.slice(0, -1), 0.4), nose: pick(NOSES),
        eyes: pick(EYES), brow: pick(BROWS.slice(0, -1)), mouth: pick(MOUTHS), hair: pick(own('hair', HAIRS)), top: pick(own('top', TOPS)),
        beard: seldom(BEARDS, 0.18), glasses: seldom(own('glasses', GLASSES), 0.3), hat: seldom(own('hat', HATS), 0.35),
        bottom: pick(own('bottom', BOTTOMS)), socks: seldom(own('socks', SOCKS), 0.5), shoes: pick(own('shoes', SHOES)), gloves: seldom(own('gloves', GLOVES), 0.12),
        hatColor: AS_MADE, glassesColor: AS_MADE, bottomColor: rnd() < 0.6 ? SHIRTS.length + int(DYES.length - SHIRTS.length) : int(DYES.length), socksColor: rnd() < 0.6 ? 0 : int(DYES.length), shoesColor: int(DYES.length), glovesColor: int(DYES.length),
    };
}

/** 看起來是一個字的算一個：一家人那種表情符號其實是好幾個接起來的。舊的 Firefox 沒有這個功能 */
const letters = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-Hant') : null;
const lettersOf = (s: string): string[] => (letters ? Array.from(letters.segment(s), (x) => x.segment) : [...s]);
/** 看不見的字：控制字元、零寬、韓文填充、點字空格 */
const UNSEEN = /[\p{C}\p{Default_Ignorable_Code_Point}\u2800]/gu;

/** 看不見的、多的空白收掉，太長的切掉 */
export const cleanName = (raw: unknown): string => {
    if (typeof raw !== 'string') return '';
    const seen = lettersOf(raw).map((x) => (/\p{Extended_Pictographic}/u.test(x) ? x : x.replace(/\s/g, ' ').replace(UNSEEN, '')));
    return lettersOf(seen.join('').replace(/ +/g, ' ').trim()).slice(0, NAME_MAX).join('').trim();
};

/** 褲子還不能自己挑的時候，每件上衣配的是哪一條、什麼顏色：舊存檔換過來看起來要一樣。沒寫的都是牛仔褲 */
const USED_TO: Partial<Record<TopId, readonly [BottomId, number?]>> = {
    flower: ['chinos', 15], polo: ['chinos', 15], hoodie: ['chinos', 16], pockets: ['chinos', 17], camo: ['chinos', 18], team: ['chinos', 1], jacket: ['track'],
};

export function cleanMe(raw: unknown): Me {
    const from = (v: unknown) => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
    const me = from(raw);
    const l = from(me.look);
    const at = (v: unknown, list: readonly unknown[], fallback: number) => (Number.isInteger(v) && list[v as number] !== undefined ? (v as number) : fallback);
    const part = (v: unknown, fallback: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : fallback);
    const one = <T extends string>(v: unknown, list: readonly { id: T }[], fallback: T): T => list.find((x) => x.id === v)?.id ?? fallback;
    const top = one(l.top, TOPS, PLAIN.top);
    const topColor = at(l.topColor, SHIRTS, PLAIN.topColor);
    const [legs, legsColor = topColor] = l.bottom === undefined ? USED_TO[top] ?? [PLAIN.bottom, PLAIN.bottomColor] : [PLAIN.bottom, PLAIN.bottomColor];
    return {
        name: cleanName(me.name),
        look: {
            skin: at(l.skin, SKINS, PLAIN.skin), hairColor: at(l.hairColor, HAIR_COLORS, PLAIN.hairColor), topColor, eyeColor: at(l.eyeColor, EYE_COLORS, PLAIN.eyeColor),
            faceW: part(l.faceW, 0.5), faceH: part(l.faceH, 0.5), eyeSize: part(l.eyeSize, 0.5), eyeGap: part(l.eyeGap, 0.5), eyeY: part(l.eyeY, 0.5), eyeTilt: part(l.eyeTilt, 0.5),
            browY: part(l.browY, 0.5), noseSize: part(l.noseSize, 0.5), mouthSize: part(l.mouthSize, 0.5), mouthY: part(l.mouthY, 0.5),
            shape: one(l.shape, SHAPES, PLAIN.shape), mark: one(l.mark, MARKS, PLAIN.mark), nose: one(l.nose, NOSES, PLAIN.nose),
            eyes: one(l.eyes, EYES, PLAIN.eyes), brow: one(l.brow, BROWS, PLAIN.brow), mouth: one(l.mouth, MOUTHS, PLAIN.mouth), beard: one(l.beard, BEARDS, PLAIN.beard),
            hair: one(l.hair, HAIRS, PLAIN.hair), glasses: one(l.glasses, GLASSES, PLAIN.glasses), hat: one(l.hat, HATS, PLAIN.hat), top,
            bottom: one(l.bottom, BOTTOMS, legs), socks: one(l.socks, SOCKS, PLAIN.socks), shoes: one(l.shoes, SHOES, PLAIN.shoes), gloves: one(l.gloves, GLOVES, PLAIN.gloves),
            hatColor: at(l.hatColor, DYES, AS_MADE), glassesColor: at(l.glassesColor, DYES, AS_MADE), bottomColor: at(l.bottomColor, DYES, legsColor),
            socksColor: at(l.socksColor, DYES, PLAIN.socksColor), shoesColor: at(l.shoesColor, DYES, PLAIN.shoesColor), glovesColor: at(l.glovesColor, DYES, PLAIN.glovesColor),
        },
    };
}

/** 同一個長相一定排成同一串字：存檔讀回來，欄位的順序會不一樣 */
export const lookKey = (look: Look): string => JSON.stringify(Object.entries(look).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));
