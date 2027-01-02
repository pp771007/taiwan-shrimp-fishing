import { afterEach, describe, expect, it, vi } from 'vitest';
import { newSave, type Save } from '../engine/game.ts';
import { cleanName } from '../engine/look.ts';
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

    it('舊存檔吃飽記的是幾顆星，換成還有多久', () => {
        const old = { ...newSave(), fedMs: undefined };
        expect(cleanSave({ ...old, fullness: 3 })).toMatchObject({ fedMs: 600_000, stats: { feasts: 0 } });
        expect(cleanSave(old)!.fedMs).toBe(0);
    });

    it('釣過蝦的舊存檔，烤蝦台直接開放；新的照存的', () => {
        const old = { ...newSave(), grillOpen: undefined };
        expect(cleanSave(old)!.grillOpen).toBe(false);
        const stats = { ...old.stats, caught: 3 };
        expect(cleanSave({ ...old, stats })!.grillOpen).toBe(true);
        expect(cleanSave({ ...old, stats, grillOpen: false })!.grillOpen).toBe(false);
    });

    it('舊存檔沒有褲子鞋子：照當時那件上衣配的穿，看起來一樣；拿到的衣服、花色都留著', () => {
        const { skin, topColor, hair } = newSave().me.look;
        const old = cleanSave({ ...newSave(), me: { name: '阿蝦', look: { skin, topColor, hair, top: 'jacket' } }, ways: undefined, clawPaid: undefined })!;
        expect(old.me.look).toMatchObject({ top: 'jacket', bottom: 'track', bottomColor: topColor, socks: 'none', shoes: 'slippers', gloves: 'none' });
        expect(old).toMatchObject({ ways: [], clawPaid: 0, clawPlays: 0 });
        const kept = { closet: ['hat:sombrero', 'paint:bamboo'], ways: ['claw'], clawPaid: 120, clawPlays: 3, prizes: [{ kind: 'open', ways: ['trade'] }, { kind: 'thing', from: 'moon', things: [{ kind: 'hat', id: 'pomelo' }] }] };
        const now = cleanSave({ ...newSave(), ...kept, flair: { paint: 'bamboo' }, prizes: [...kept.prizes, { kind: 'thing', from: 'claw', things: [{ kind: 'hat', id: 'crown' }] }, { kind: 'open', ways: ['x'] }] })!;
        expect(now).toMatchObject(kept);
        expect(now.prizes).toHaveLength(2);
        expect([now.flair.paint, cleanSave({ ...newSave(), flair: { paint: 'bamboo' } })!.flair.paint]).toEqual(['bamboo', 'plain']);
    });

    it('以前一次好幾個人等著換蝦：留下已經幫他存最多蝦的那一個，沒存的就等下次釣到', () => {
        const net = [...Array(2)].map(() => ({ species: 'male', g: 40 })).concat({ species: 'blue', g: 40 });
        const old = (more: object) => cleanSave({ ...newSave(), ways: ['trade'], asker: undefined, askFrom: undefined, ...more })!;
        expect([old({ net }).asker, old({}).asker]).toEqual(['chef', null]);
        // 換完還沒輪到下一個的，不會被當成舊存檔又挑一個出來
        expect(old({ net, askFrom: 160, asker: null }).asker).toBeNull();
    });

    it('以前的集點卡：蓋到一半的當作集滿，換成還沒有的東西；挑好還沒領的照樣領得到', () => {
        const from = (more: object) => cleanSave({ ...newSave(), ways: ['card', 'claw'], ...more })!;
        const things = (save: Save) => save.prizes.flatMap((p) => (p.kind === 'thing' ? p.things.map((t) => t.id) : []));
        expect([from({}).ways, things(from({}))]).toEqual([['claw'], []]);
        expect([things(from({ stamps: 3 })), things(from({ stamps: 6 })), things(from({ stamps: 7 })), things(from({ stamps: 99 }))].map((x) => x.length)).toEqual([1, 1, 2, 5]);
        const old = from({ stamps: 1, closet: ['hair:hime'], prizes: [{ kind: 'open', ways: ['card'] }, { kind: 'thing', from: 'card', things: [{ kind: 'paint', id: 'weave' }] }] });
        expect(things(old)).toEqual(['weave', 'kilt']);
        expect(old.closet).toEqual(['hair:hime']);
        // 存起來再讀一次，不會再送一次
        expect(cleanSave(JSON.parse(JSON.stringify(old)))!.prizes).toEqual(old.prizes);
    });

    it('沒領的獎關掉再開還在；看不懂的獎丟掉', () => {
        const prizes = [{ kind: 'double', drink: 'tea' }, { kind: 'color', drink: 'rainbow' }, { kind: 'ribbon', drink: 'sport', coins: 150 }, { kind: 'rank', rank: 3 }, { kind: 'match', first: true }, { kind: 'king' }, { kind: 'grill' }, { kind: 'deeds', ids: ['first', 'dark'] }];
        expect(cleanSave({ ...newSave(), prizes: [...prizes, { kind: 'rank', rank: 99 }, { kind: 'ribbon', drink: 'tea', coins: 9e9 }, null] })?.prizes).toEqual(prizes);
        expect(cleanSave({ ...newSave(), prizes: undefined })?.prizes).toEqual([]);
    });

    it('成就和換上的獎品讀得回來；沒做到的不能換上', () => {
        const saved = { ...newSave(), deeds: ['giant', 'nope'], tasted: ['tea'], sat: [2, 99], flair: { float: 'prawn', paint: 'gold', watch: 'junk' } };
        expect(cleanSave(saved)).toMatchObject({ deeds: ['giant'], tasted: ['tea'], sat: [2], flair: { float: 'prawn', paint: 'plain', watch: 'plain', title: 'plain' } });
        const before = { ...newSave(), deeds: undefined, tasted: undefined, sat: undefined, flair: undefined };
        expect(cleanSave(before)).toEqual(newSave());
    });

    it('少複製一段、貼錯東西都認得出來', () => {
        const code = toCode(newSave());
        for (const bad of ['', 'hello', code.slice(0, 80), code.slice(3), 'SHRIMP1.e30=x']) expect(fromCode(bad)).toBeNull();
    });

    it('捏臉還沒有臉型、鼻子的時候存的造型，讀進來照舊', () => {
        const old = { skin: 4, hairColor: 5, topColor: 1, faceW: 0.3, faceH: 0.5, eyeSize: 0.9, eyeGap: 0.5, eyes: 'fierce', brow: 'angry', mouth: 'grin', beard: 'full', hair: 'twin', glasses: 'none', hat: 'cap', top: 'vest' };
        expect(cleanSave({ ...newSave(), me: { name: '阿蝦', look: old } })?.me.look).toMatchObject({ ...old, shape: 'round', nose: 'button', eyeTilt: 0.5 });
    });

    it('名字：看不見的字不算，一家人的表情算一個字', () => {
        const kin = String.fromCodePoint(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467);
        const unseen = String.fromCodePoint(0x200b, 0x3164, 0x2800);
        expect([cleanName(unseen), cleanName(`${unseen}阿 ${unseen} 蝦`), cleanName(kin.repeat(9))]).toEqual(['', '阿 蝦', kin.repeat(6)]);
    });

    it('以前沒有記被誰唸過，從零開始；記過的留著', () => {
        expect(cleanSave({ ...newSave(), scolds: undefined })!.scolds).toEqual({});
        expect(cleanSave({ ...newSave(), scolds: { pro: 2, kid: 'x', ghost: 5 } })!.scolds).toEqual({ pro: 2 });
    });

    it('欄位壞掉的存檔不會讓金幣變成怪數字', () => {
        const save = cleanSave({ ...newSave(), coins: 'abc', rank: 99, bait: 'nope', net: [{ species: 'ghost', g: 5 }] });
        expect(save?.coins ?? 0).toSatisfy((n: number) => Number.isFinite(n) && n >= 0);
        expect(save?.net ?? []).toEqual([]);
    });
});
