/** 畫面上的數字怎麼寫 */
import { JIN_G, LIANG_PER_JIN, RIVALS, speciesOf } from '../engine/balance.ts';
import { DEEDS, flairName, isFlair, type Deed, type Skin } from '../engine/deeds.ts';
import type { Save } from '../engine/game.ts';
import { CLOSET, type Way, type Wear } from '../engine/look.ts';
import { NPC_NAMES } from '../app/lines.ts';
import { STAKES, TRADES, offers, skinKey } from '../engine/ways.ts';
import type { PersonId } from '../world/people.ts';

export const money = (n: number) => Math.round(n).toLocaleString('en-US');

/** 秤上的重量照台灣的講法：1 斤 3 兩 */
export function jin(g: number): string {
    const liang = Math.round((g / JIN_G) * LIANG_PER_JIN);
    const j = Math.floor(liang / LIANG_PER_JIN);
    const rest = liang % LIANG_PER_JIN;
    if (!j) return `${rest} 兩`;
    return rest ? `${j} 斤 ${rest} 兩` : `${j} 斤`;
}

export function clock(ms: number): string {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 0–3 顆星飽多久，跟 `FED_MS` 對著看 */
export const FED_FOR = ['', '半小時', '一小時', '兩小時'] as const;

/** 浮標、稱號、帽子……叫什麼 */
export const skinName = (skin: Skin) => (isFlair(skin) ? flairName(skin) : (CLOSET[skin.kind] as readonly Wear[]).find((x) => x.id === skin.id)!.name);

/** 不用錢買的東西去哪裡拿 */
export function wayTo(way: Way, skin: Skin, save: Save): string {
    const bet = STAKES.find((x) => skinKey(x.get) === skinKey(skin));
    const t = TRADES.find((x) => skinKey(x.get) === skinKey(skin));
    switch (way) {
        case 'claw': return '夾娃娃機裡夾得到';
        case 'duel': return bet ? `${save.rank < bet.fromRank ? `你到高手榜第 ${placeOf(bet.fromRank)} 名，` : ''}${NPC_NAMES[bet.who]}會來找你比，贏了就有` : '';
        case 'trade': {
            if (!t) return '';
            const [now] = offers(save);
            const give = `拿 ${t.count} 隻${speciesOf(t.want).name}跟${NPC_NAMES[t.who]}換`;
            if (now === t) return give;
            const first = now ? `先跟${NPC_NAMES[now.who]}換完，` : save.askFrom > save.stats.caught ? `再釣 ${save.askFrom - save.stats.caught} 隻後，` : '';
            return `${first}釣到${speciesOf(t.want).name}，${NPC_NAMES[t.who]}就會來找你換`;
        }
        case 'newyear': return '過年那幾天來玩就有';
        case 'dragonboat': return '端午節那幾天來玩就有';
        case 'moon': return '中秋節那幾天來玩就有';
    }
}
/** 還差什麼，寫成一句。湊幾樣的講是哪幾樣，數次數的講做到第幾次；一次就好的沒得講 */
export function lackOf(d: Deed, save: Save): string {
    const now = d.have(save);
    const left = d.parts?.(save).filter((p) => !p.got) ?? [];
    if (left.length && left.length === d.goal - now) return `還差${left.map((p) => p.name).join('、')}`;
    return d.goal > 1 ? `${Math.min(d.goal, now)} / ${d.goal}` : '';
}
/** 贏來的衣服帽子怎麼拿，還差多少。藏起來的只給一句提示 */
export function wayToWear(prize: string, save: Save): string {
    if (prize === 'champion') return `${save.rank < RIVALS.length ? '高手榜第 1 名，再' : ''}拿到蝦王賽冠軍就有`;
    if (prize === 'king') return `${save.champion ? '' : '先當蝦王賽冠軍，再'}釣到鎮店蝦就有`;
    const rival = RIVALS.find((r) => r.id === prize);
    if (rival) return `一小時釣 ${money(rival.hourG)} 克，贏過${rival.name}就有。你最多 ${money(save.best.g)} 克`;
    const deed = DEEDS.find((d) => d.id === prize)!;
    if (deed.hidden) return deed.hidden;
    return [`${deed.how}就有`, lackOf(deed, save) || deed.tip?.(save)].filter(Boolean).join('，');
}

/** 榜上的人用誰的臉。阿哲與小雯是兩個人 */
export const rivalFaces = (id: string): PersonId[] => (id === 'couple' ? ['him', 'her'] : [id as PersonId]);

/** 贏過 `rank` 個人之後是第幾名 */
export const placeOf = (rank: number) => RIVALS.length + 1 - rank;

/** 高手榜上的一個人。牆上那張跟點開看的都用這一份 */
export interface Honor {
    id: string;
    place: number;
    name: string;
    title: string;
    hourG: number;
    faces: (PersonId | 'me')[];
    me: boolean;
    /** 已經贏過了、下一個要贏的 */
    beaten: boolean;
    next: boolean;
}
/** 第一名在最前面，自己插在贏過的人上面 */
/** 自己掛著的稱號，沒有就是空的 */
export const myTitle = ({ flair }: Save): string => flairName({ kind: 'title', id: flair.title });
export function honors(save: Save): Honor[] {
    const { rank, me, best } = save;
    const list = RIVALS.map((r, i) => ({ id: r.id, name: r.name, title: r.title, hourG: r.hourG, faces: rivalFaces(r.id), me: false, beaten: i < rank, next: i === rank }));
    const mine = { id: 'me', name: me.name, title: myTitle(save), hourG: best.g, faces: ['me' as const], me: true, beaten: false, next: false };
    return [...list.slice(0, rank), mine, ...list.slice(rank)].reverse().map((r, i) => ({ ...r, place: i + 1 }));
}
