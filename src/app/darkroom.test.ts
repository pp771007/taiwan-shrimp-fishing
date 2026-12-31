import { expect, it } from 'vitest';
import { Darkroom } from './darkroom.ts';

it('開店前要的照片已經在排隊也洗得出來：帶著母蝦離開，下次才進得去', async () => {
    const room = new Darkroom();
    // 櫃台的單子先要了一張，排進隊伍
    void room.wash('female:', () => Promise.resolve('photo'));
    // 接著開店前的準備也要同一張；這時候沒有人在推進隊伍
    const got = await Promise.race([room.wash('female:', () => Promise.resolve('again'), true), new Promise((r) => setTimeout(r, 50, 'stuck'))]);
    expect(got).toBe('photo');
});

it('一張分好幾格慢慢拍，拍到一半有急著要的，兩張都洗得出來', async () => {
    const room = new Darkroom();
    let steps = 0;
    const slow = room.wash('slow', function* () {
        for (const until = performance.now() + 12; performance.now() < until; steps++) yield;
        return Promise.resolve('slow');
    });
    room.tick(1);
    expect(steps).toBeGreaterThan(0);
    expect(room.prints.has('slow')).toBe(false);
    const quick = room.wash('quick', () => Promise.resolve('quick'), true);
    expect(await Promise.all([slow, quick])).toEqual(['slow', 'quick']);
});
