/** 玩家自己的長相與名字。只影響看起來怎樣，不影響釣蝦 */

export const SKINS = ['#fadcc4', '#f1c39c', '#eab58c', '#d99e72', '#b77b50', '#8b5738', '#5f3a29'] as const;
export const HAIR_COLORS = ['#1f1613', '#4a2a1c', '#8a5229', '#d2a04a', '#a5a49e', '#e0648a', '#a83a22', '#efd9a6', '#f1efe8', '#e8862c', '#7c4fae', '#3767b8', '#3f8f74', '#2b3350'] as const;
export const EYE_COLORS = ['#4a2817', '#8a5426', '#b88a34', '#4f8a4a', '#3a78b8', '#7a5aa8', '#5d6468'] as const;
export const SHIRTS = ['#f6f5ee', '#2a2b32', '#d8362c', '#ffb92e', '#1f8f6a', '#2f6fd0', '#ff93b4', '#8a62c4', '#a9dcea', '#c9d75f', '#ef7a35', '#7d5a3c', '#5c6672', '#1c3a70'] as const;
/** 淺色的衣服，滾邊和花要配深的 */
export const PALE_SHIRTS: readonly number[] = [0, 3, 6, 8, 9];
/** 紅、橘、粉、咖啡這些：橘色的蝦子印上去看不到，要換淺的 */
export const WARM_SHIRTS: readonly number[] = [2, 3, 6, 10, 11];

export const SHAPES = [{ id: 'round', name: '圓臉' }, { id: 'oval', name: '鵝蛋臉' }, { id: 'heart', name: '瓜子臉' }, { id: 'square', name: '國字臉' }, { id: 'chubby', name: '肉肉臉' }] as const;
export const MARKS = [
    { id: 'none', name: '乾淨' }, { id: 'rosy', name: '蘋果肌' }, { id: 'shy', name: '害羞' }, { id: 'freckle', name: '雀斑' }, { id: 'mole', name: '痣' }, { id: 'plaster', name: 'OK 繃' }, { id: 'wrinkle', name: '皺紋' },
] as const;
export const HAIRS = [
    { id: 'short', name: '短髮' }, { id: 'side', name: '旁分' }, { id: 'part', name: '中分' }, { id: 'quiff', name: '飛機頭' }, { id: 'buzz', name: '平頭' }, { id: 'bowl', name: '西瓜皮' },
    { id: 'spiky', name: '刺蝟頭' }, { id: 'perm', name: '電棒燙' }, { id: 'wolf', name: '狼尾' }, { id: 'bob', name: '鮑伯頭' }, { id: 'long', name: '長髮' },
    { id: 'pony', name: '馬尾' }, { id: 'twin', name: '雙馬尾' }, { id: 'braid', name: '麻花辮' }, { id: 'bun', name: '丸子頭' }, { id: 'none', name: '光頭' },
    { id: 'afro', name: '爆炸頭' }, { id: 'mohawk', name: '龐克頭' }, { id: 'hime', name: '姬髮式' }, { id: 'buns', name: '雙丸子' }, { id: 'cornrow', name: '拳擊辮' },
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
/** 沒寫價錢也沒寫 `prize` 的一開始就有。`prize`：贏過榜上的誰、拿到冠軍、釣到鎮店蝦、做到哪項成就 */
export interface Wear<T extends string = string> {
    id: T;
    name: string;
    price?: number;
    prize?: string;
}
const wears = <T extends string>(list: readonly Wear<T>[]) => list;
export const GLASSES = wears([{ id: 'none', name: '沒眼鏡' }, { id: 'round', name: '圓眼鏡' }, { id: 'square', name: '方眼鏡' }, { id: 'shades', name: '墨鏡', price: 400 }, { id: 'flame', name: '火焰墨鏡', prize: 'duels' }]);
export const HATS = wears([
    { id: 'none', name: '沒帽子' }, { id: 'cap', name: '棒球帽' }, { id: 'bucket', name: '漁夫帽' }, { id: 'school', name: '小黃帽', prize: 'kid' },
    { id: 'band', name: '必勝頭帶', price: 200 }, { id: 'back', name: '反戴帽', price: 250 }, { id: 'helmet', name: '安全帽', prize: 'rider' },
    { id: 'towel', name: '廚房頭巾', price: 300 }, { id: 'bamboo', name: '斗笠', price: 600 }, { id: 'crown', name: '蝦王冠', prize: 'champion' }, { id: 'prawn', name: '蝦蝦帽', prize: 'king' },
    { id: 'toque', name: '廚師帽', prize: 'feast' },
]);
export const TOPS = wears([
    { id: 'tee', name: '素色上衣' }, { id: 'stripe', name: '條紋上衣' }, { id: 'vest', name: '汗衫' }, { id: 'print', name: '蝦子 T 恤' }, { id: 'dots', name: '點點上衣' }, { id: 'polo', name: 'POLO 衫' },
    { id: 'camo', name: '迷彩上衣', price: 300 }, { id: 'flower', name: '花襯衫', price: 400 }, { id: 'plaid', name: '格子襯衫', price: 500 }, { id: 'hoodie', name: '帽 T', price: 700 },
    { id: 'jacket', name: '運動外套', price: 800 }, { id: 'pockets', name: '釣魚背心', price: 900 }, { id: 'overalls', name: '吊帶褲', price: 900 }, { id: 'varsity', name: '棒球外套', price: 1200 },
    { id: 'waders', name: '青蛙裝', price: 1500 }, { id: 'apron', name: '圍裙', prize: 'chef' }, { id: 'team', name: '隊服', prize: 'pro' },
    { id: 'yukata', name: '浴衣', price: 2400 }, { id: 'hanbok', name: '韓服', price: 2600 }, { id: 'lanshan', name: '客家藍衫', price: 1800 }, { id: 'poncho', name: '墨西哥斗篷', price: 2000 },
    { id: 'sukajan', name: '刺繡外套', price: 3000 }, { id: 'puffer', name: '羽絨外套', price: 1600 }, { id: 'biker', name: '騎士皮衣', price: 2800 },
]);
/** 會放進衣櫃的三類 */
export const CLOSET = { glasses: GLASSES, hat: HATS, top: TOPS } as const;
export type WearKind = keyof typeof CLOSET;
/** 贏了這一項會拿到哪一件；沒有就是 `null` */
export function prizeOf(from: string): { kind: WearKind; item: Wear } | null {
    for (const kind of Object.keys(CLOSET) as WearKind[]) {
        const item = (CLOSET[kind] as readonly Wear[]).find((x) => x.prize === from);
        if (item) return { kind, item };
    }
    return null;
}
/** 衣櫃裡記的是 hat:bamboo 這種 */
export const wearKey = (kind: WearKind, id: string) => `${kind}:${id}`;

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

export interface Look {
    /** 顏色存的是第幾個 */
    skin: number;
    hairColor: number;
    topColor: number;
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
    faceW: 0.5, faceH: 0.5, eyeSize: 0.5, eyeGap: 0.5, eyeY: 0.5, eyeTilt: 0.5, browY: 0.5, noseSize: 0.5, mouthSize: 0.5, mouthY: 0.5,
    shape: 'round', mark: 'none', nose: 'button', eyes: 'dot', brow: 'soft', mouth: 'smile', beard: 'none', hair: 'short', glasses: 'none', hat: 'none', top: 'tee',
};

/** `mine`：衣櫃裡有沒有這一件 */
export function randomLook(mine: (kind: WearKind, item: Wear) => boolean, rnd: () => number = Math.random): Look {
    const int = (n: number) => Math.floor(rnd() * n);
    const pick = <T extends { id: string }>(list: readonly T[]): T['id'] => list[int(list.length)]!.id;
    /** 兩次平均：多半在中間附近，偶爾才有特別的 */
    const mid = () => 0.15 + (rnd() + rnd()) * 0.35;
    /** 配件大多數人沒有，隨機出來才不會每個都像變裝 */
    const seldom = <T extends { id: string }>(list: readonly T[], chance: number): T['id'] => (rnd() < chance ? pick(list.slice(1)) : list[0]!.id);
    return {
        skin: int(SKINS.length), hairColor: rnd() < 0.55 ? 0 : int(HAIR_COLORS.length), topColor: int(SHIRTS.length), eyeColor: rnd() < 0.6 ? 0 : int(EYE_COLORS.length),
        faceW: mid(), faceH: mid(), eyeSize: mid(), eyeGap: mid(), eyeY: mid(), eyeTilt: mid(), browY: mid(), noseSize: mid(), mouthSize: mid(), mouthY: mid(),
        shape: pick(SHAPES), mark: seldom(MARKS.slice(0, -1), 0.4), nose: pick(NOSES),
        eyes: pick(EYES), brow: pick(BROWS.slice(0, -1)), mouth: pick(MOUTHS), hair: pick(HAIRS), top: pick(TOPS.filter((x) => mine('top', x))),
        beard: seldom(BEARDS, 0.18), glasses: seldom(GLASSES.filter((x) => mine('glasses', x)), 0.3), hat: seldom(HATS.filter((x) => mine('hat', x)), 0.35),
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

export function cleanMe(raw: unknown): Me {
    const from = (v: unknown) => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {});
    const me = from(raw);
    const l = from(me.look);
    const at = (v: unknown, list: readonly unknown[], fallback: number) => (Number.isInteger(v) && list[v as number] !== undefined ? (v as number) : fallback);
    const part = (v: unknown, fallback: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : fallback);
    const one = <T extends string>(v: unknown, list: readonly { id: T }[], fallback: T): T => list.find((x) => x.id === v)?.id ?? fallback;
    return {
        name: cleanName(me.name),
        look: {
            skin: at(l.skin, SKINS, PLAIN.skin), hairColor: at(l.hairColor, HAIR_COLORS, PLAIN.hairColor), topColor: at(l.topColor, SHIRTS, PLAIN.topColor), eyeColor: at(l.eyeColor, EYE_COLORS, PLAIN.eyeColor),
            faceW: part(l.faceW, 0.5), faceH: part(l.faceH, 0.5), eyeSize: part(l.eyeSize, 0.5), eyeGap: part(l.eyeGap, 0.5), eyeY: part(l.eyeY, 0.5), eyeTilt: part(l.eyeTilt, 0.5),
            browY: part(l.browY, 0.5), noseSize: part(l.noseSize, 0.5), mouthSize: part(l.mouthSize, 0.5), mouthY: part(l.mouthY, 0.5),
            shape: one(l.shape, SHAPES, PLAIN.shape), mark: one(l.mark, MARKS, PLAIN.mark), nose: one(l.nose, NOSES, PLAIN.nose),
            eyes: one(l.eyes, EYES, PLAIN.eyes), brow: one(l.brow, BROWS, PLAIN.brow), mouth: one(l.mouth, MOUTHS, PLAIN.mouth), beard: one(l.beard, BEARDS, PLAIN.beard),
            hair: one(l.hair, HAIRS, PLAIN.hair), glasses: one(l.glasses, GLASSES, PLAIN.glasses), hat: one(l.hat, HATS, PLAIN.hat), top: one(l.top, TOPS, PLAIN.top),
        },
    };
}
