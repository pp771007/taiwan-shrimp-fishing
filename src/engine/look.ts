/** 玩家自己的長相與名字。只影響看起來怎樣，不影響釣蝦 */

export const SKINS = ['#fadcc4', '#f1c39c', '#eab58c', '#d99e72', '#b77b50', '#8b5738'] as const;
export const HAIR_COLORS = ['#1f1613', '#4a2a1c', '#8a5229', '#d2a04a', '#a5a49e', '#e0648a'] as const;
export const SHIRTS = ['#f6f5ee', '#2a2b32', '#d8362c', '#ffb92e', '#1f8f6a', '#2f6fd0', '#ff93b4', '#8a62c4'] as const;

export const HAIRS = [
    { id: 'short', name: '短髮' }, { id: 'side', name: '旁分' }, { id: 'bowl', name: '西瓜皮' }, { id: 'spiky', name: '刺蝟頭' }, { id: 'perm', name: '電棒燙' },
    { id: 'bun', name: '丸子頭' }, { id: 'pony', name: '馬尾' }, { id: 'twin', name: '雙馬尾' }, { id: 'long', name: '長髮' }, { id: 'none', name: '光頭' },
] as const;
export const EYES = [
    { id: 'dot', name: '豆豆眼' }, { id: 'big', name: '大眼' }, { id: 'lash', name: '睫毛' }, { id: 'smile', name: '瞇瞇眼' }, { id: 'sleepy', name: '想睡' }, { id: 'fierce', name: '三白眼' },
] as const;
export const BROWS = [{ id: 'soft', name: '細眉' }, { id: 'thick', name: '濃眉' }, { id: 'worry', name: '八字眉' }, { id: 'angry', name: '倒眉' }, { id: 'none', name: '沒眉毛' }] as const;
export const MOUTHS = [
    { id: 'smile', name: '微笑' }, { id: 'grin', name: '露齒笑' }, { id: 'cat', name: '貓嘴' }, { id: 'smirk', name: '歪嘴' }, { id: 'open', name: '張嘴' }, { id: 'flat', name: '抿嘴' },
] as const;
export const BEARDS = [{ id: 'none', name: '沒鬍子' }, { id: 'mustache', name: '八字鬍' }, { id: 'goatee', name: '山羊鬍' }, { id: 'full', name: '落腮鬍' }] as const;
/** 沒寫價錢也沒寫 `prize` 的一開始就有。`prize`：贏過榜上的誰、拿到冠軍、釣到蝦王 */
export interface Wear<T extends string = string> {
    id: T;
    name: string;
    price?: number;
    prize?: string;
}
const wears = <T extends string>(list: readonly Wear<T>[]) => list;
export const GLASSES = wears([{ id: 'none', name: '沒眼鏡' }, { id: 'round', name: '圓眼鏡' }, { id: 'square', name: '方眼鏡' }, { id: 'shades', name: '墨鏡', price: 400 }]);
export const HATS = wears([
    { id: 'none', name: '沒帽子' }, { id: 'cap', name: '棒球帽' }, { id: 'bucket', name: '漁夫帽' }, { id: 'school', name: '小黃帽', prize: 'kid' },
    { id: 'band', name: '必勝頭帶', price: 200 }, { id: 'back', name: '反戴帽', price: 250 }, { id: 'helmet', name: '安全帽', prize: 'rider' },
    { id: 'towel', name: '廚房頭巾', price: 300 }, { id: 'bamboo', name: '斗笠', price: 600 }, { id: 'crown', name: '蝦王冠', prize: 'champion' }, { id: 'prawn', name: '蝦蝦帽', prize: 'king' },
]);
export const TOPS = wears([
    { id: 'tee', name: '素色上衣' }, { id: 'stripe', name: '條紋上衣' }, { id: 'vest', name: '汗衫' }, { id: 'flower', name: '花襯衫', price: 400 }, { id: 'jacket', name: '運動外套', price: 800 },
    { id: 'apron', name: '圍裙', prize: 'chef' }, { id: 'waders', name: '青蛙裝', price: 1500 }, { id: 'team', name: '隊服', prize: 'pro' },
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
    /** 臉寬、臉長、眼睛大小、眼距：0–1，0.5 是正中間 */
    faceW: number;
    faceH: number;
    eyeSize: number;
    eyeGap: number;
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
    skin: 2, hairColor: 0, topColor: 5, faceW: 0.5, faceH: 0.5, eyeSize: 0.5, eyeGap: 0.5,
    eyes: 'dot', brow: 'soft', mouth: 'smile', beard: 'none', hair: 'short', glasses: 'none', hat: 'none', top: 'tee',
};

/** `mine`：衣櫃裡有沒有這一件 */
export function randomLook(mine: (kind: WearKind, item: Wear) => boolean, rnd: () => number = Math.random): Look {
    const int = (n: number) => Math.floor(rnd() * n);
    const pick = <T extends { id: string }>(list: readonly T[]): T['id'] => list[int(list.length)]!.id;
    const mid = () => 0.15 + rnd() * 0.7;
    /** 配件大多數人沒有，隨機出來才不會每個都像變裝 */
    const seldom = <T extends { id: string }>(list: readonly T[], chance: number): T['id'] => (rnd() < chance ? pick(list.slice(1)) : list[0]!.id);
    return {
        skin: int(SKINS.length), hairColor: rnd() < 0.55 ? 0 : int(HAIR_COLORS.length), topColor: int(SHIRTS.length),
        faceW: mid(), faceH: mid(), eyeSize: mid(), eyeGap: mid(),
        eyes: pick(EYES), brow: pick(BROWS.slice(0, 4)), mouth: pick(MOUTHS), hair: pick(HAIRS), top: pick(TOPS.filter((x) => mine('top', x))),
        beard: seldom(BEARDS, 0.18), glasses: seldom(GLASSES.filter((x) => mine('glasses', x)), 0.3), hat: seldom(HATS.filter((x) => mine('hat', x)), 0.35),
    };
}

/** 空白收掉、太長的切掉。用字切，不會把一個字切成兩半 */
export const cleanName = (raw: unknown): string => (typeof raw === 'string' ? [...raw.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, NAME_MAX).join('') : '');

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
            skin: at(l.skin, SKINS, PLAIN.skin), hairColor: at(l.hairColor, HAIR_COLORS, PLAIN.hairColor), topColor: at(l.topColor, SHIRTS, PLAIN.topColor),
            faceW: part(l.faceW, 0.5), faceH: part(l.faceH, 0.5), eyeSize: part(l.eyeSize, 0.5), eyeGap: part(l.eyeGap, 0.5),
            eyes: one(l.eyes, EYES, PLAIN.eyes), brow: one(l.brow, BROWS, PLAIN.brow), mouth: one(l.mouth, MOUTHS, PLAIN.mouth), beard: one(l.beard, BEARDS, PLAIN.beard),
            hair: one(l.hair, HAIRS, PLAIN.hair), glasses: one(l.glasses, GLASSES, PLAIN.glasses), hat: one(l.hat, HATS, PLAIN.hat), top: one(l.top, TOPS, PLAIN.top),
        },
    };
}
