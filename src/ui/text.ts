/** 畫面上的數字怎麼寫 */
import { JIN_G, LIANG_PER_JIN, RIVALS } from '../engine/balance.ts';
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

/** 榜上的人用誰的臉。阿哲與小雯是兩個人 */
export const rivalFaces = (id: string): PersonId[] => (id === 'couple' ? ['him', 'her'] : [id as PersonId]);

/** 贏過 `rank` 個人之後是第幾名 */
export const placeOf = (rank: number) => RIVALS.length + 1 - rank;
