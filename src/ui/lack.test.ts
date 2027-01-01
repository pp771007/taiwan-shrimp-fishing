import { describe, expect, it } from 'vitest';
import { SIZES, SPECIES, sizeFrom, sizeRank } from '../engine/balance.ts';
import { DEEDS } from '../engine/deeds.ts';
import { newSave, type Save } from '../engine/game.ts';
import { CLOSET, type Wear } from '../engine/look.ts';
import { lackOf, wayToWear } from './text.ts';

describe('還沒做到的要看得到還差什麼', () => {
    const deed = (id: string) => DEEDS.find((d) => d.id === id)!;

    it('湊幾樣東西的，每一樣都列出來，數目對得上', () => {
        const save: Save = { ...newSave(), tasted: ['tea', 'sport'], sat: [0, 3], dex: { male: { count: 2, bestG: 100, colors: ['pink'] } } };
        for (const [id, have] of [['drinks', 2], ['seats', 2], ['colors', 1]] as const) {
            const d = deed(id);
            expect(d.parts!(save).filter((p) => p.got)).toHaveLength(have);
            expect(d.have(save)).toBe(have);
            expect(d.parts!(save).length).toBeGreaterThanOrEqual(d.goal);
        }
        expect(lackOf(deed('drinks'), save)).toBe('還差沙士、提神飲料、彈珠汽水、七彩汽水');
        expect(lackOf(deed('seats'), save)).toBe('2 / 10');
    });

    it('巨無霸講最接近的是哪一種；幾克跟蓋章的規則一致', () => {
        for (const { id } of SPECIES) SIZES.forEach((_, i) => {
            expect(sizeRank(id, sizeFrom(id, i))).toBe(i + 1);
            expect(sizeRank(id, sizeFrom(id, i) - 1)).toBe(i);
        });
        const save: Save = { ...newSave(), dex: { male: { count: 2, bestG: 110 }, female: { count: 1, bestG: 50 } } };
        expect(deed('giant').tip!(save)).toBe(`最接近的是公蝦，再重 ${sizeFrom('male', 2) - 110} 克`);
    });

    it('藏起來的只給一句提示，不漏答案', () => {
        for (const d of DEEDS.filter((x) => x.hidden)) {
            expect(d.parts ?? d.tip).toBeUndefined();
            expect(wayToWear(d.id, newSave())).toBe(d.hidden);
        }
    });

    it('贏來的衣服帽子都寫得出怎麼拿', () => {
        for (const { prize } of Object.values(CLOSET).flat() as Wear[]) if (prize) expect(wayToWear(prize, newSave())).toMatch(/就有/);
        expect(wayToWear('rider', newSave())).toBe('一小時釣 640 克，贏過阿凱就有。你最多 0 克');
    });
});
