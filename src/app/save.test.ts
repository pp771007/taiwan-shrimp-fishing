import { describe, expect, it } from 'vitest';
import { newSave } from '../engine/game.ts';
import { cleanSave, fromCode, toCode } from './save.ts';

describe('帶走與放入存檔', () => {
    it('帶到另一台，進度一樣', () => {
        const save = newSave();
        Object.assign(save, { coins: 4321, rank: 5, net: [{ species: 'blue', g: 182 }] });
        save.dex.blue = { count: 3, bestG: 190 };
        save.ownedRods.push('soft');
        expect(fromCode(`  ${toCode(save)}\n`)).toEqual(save);
    });

    it('少複製一段、貼錯東西都認得出來', () => {
        const code = toCode(newSave());
        for (const bad of ['', 'hello', code.slice(0, 80), code.slice(3), 'SHRIMP1.e30=x']) expect(fromCode(bad)).toBeNull();
    });

    it('欄位壞掉的存檔不會讓金幣變成怪數字', () => {
        const save = cleanSave({ ...newSave(), coins: 'abc', rank: 99, bait: 'nope', net: [{ species: 'ghost', g: 5 }] });
        expect(save?.coins ?? 0).toSatisfy((n: number) => Number.isFinite(n) && n >= 0);
        expect(save?.net ?? []).toEqual([]);
    });
});
