import { afterEach, describe, expect, it, vi } from 'vitest';
import { newSave } from '../engine/game.ts';
import { cleanSave, fromCode, readSave, toCode, writeSave } from './save.ts';

describe('兩個分頁', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('另一個分頁寫過之後，舊分頁不會把它蓋掉', () => {
        const disk = new Map<string, string>();
        vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => disk.set(k, v) });
        expect(writeSave(newSave())).toBe('ok');
        const [key] = disk.keys();
        disk.set(key!, JSON.stringify({ ...newSave(), coins: 9999 }));
        expect(writeSave(newSave())).toBe('elsewhere');
        expect(readSave()?.coins).toBe(9999);
        expect(writeSave(newSave())).toBe('ok');
    });
});

describe('帶走與放入存檔', () => {
    it('帶到另一台，進度一樣', () => {
        const save = newSave();
        Object.assign(save, { coins: 4321, rank: 5, net: [{ species: 'blue', g: 182, color: 'gold' }], dex: { blue: { count: 3, bestG: 200, colors: ['white', 'gold'] } }, closet: ['hat:bamboo'] });
        save.me = { name: '蝦仔𠮷', look: { ...save.me.look, hair: 'perm', faceW: 0.8, shape: 'heart', mark: 'mole', eyeTilt: 0.7 } };
        save.dex.blue = { count: 3, bestG: 190 };
        save.ownedRods.push('soft');
        expect(fromCode(`  ${toCode(save)}\n`)).toEqual(save);
    });

    it('少複製一段、貼錯東西都認得出來', () => {
        const code = toCode(newSave());
        for (const bad of ['', 'hello', code.slice(0, 80), code.slice(3), 'SHRIMP1.e30=x']) expect(fromCode(bad)).toBeNull();
    });

    it('捏臉還沒有臉型、鼻子的時候存的造型，讀進來照舊', () => {
        const old = { skin: 4, hairColor: 5, topColor: 1, faceW: 0.3, faceH: 0.5, eyeSize: 0.9, eyeGap: 0.5, eyes: 'fierce', brow: 'angry', mouth: 'grin', beard: 'full', hair: 'twin', glasses: 'none', hat: 'cap', top: 'vest' };
        expect(cleanSave({ ...newSave(), me: { name: '阿蝦', look: old } })?.me.look).toMatchObject({ ...old, shape: 'round', nose: 'button', eyeTilt: 0.5 });
    });

    it('欄位壞掉的存檔不會讓金幣變成怪數字', () => {
        const save = cleanSave({ ...newSave(), coins: 'abc', rank: 99, bait: 'nope', net: [{ species: 'ghost', g: 5 }] });
        expect(save?.coins ?? 0).toSatisfy((n: number) => Number.isFinite(n) && n >= 0);
        expect(save?.net ?? []).toEqual([]);
    });
});
