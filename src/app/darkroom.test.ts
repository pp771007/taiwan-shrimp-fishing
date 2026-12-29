import { expect, it } from 'vitest';
import { Darkroom } from './darkroom.ts';

it('開店前要的照片已經在排隊也洗得出來：帶著母蝦離開，下次才進得去', async () => {
    const room = new Darkroom();
    // 櫃台的單子先要了一張，排進隊伍
    void room.wash('female:', () => Promise.resolve('photo'));
    // 接著開店前的準備也要同一張；這時候沒有人在推進隊伍
    const got = await Promise.race([room.wash('female:', () => Promise.resolve('again'), { now: true }), new Promise((r) => setTimeout(r, 50, 'stuck'))]);
    expect(got).toBe('photo');
});

it('捏的時候一格一格來，捏完的下一格才拍', () => {
    const room = new Darkroom();
    let steps = 0;
    const slow = function* () {
        for (; steps < 4; steps++) {
            const until = performance.now() + 5;
            while (performance.now() < until);
            yield;
        }
    };
    let shot = false;
    void room.wash('king:', async () => ((shot = true), 'photo'), { carve: slow });
    room.tick(0.1);
    expect(steps).toBe(0);
    // 一塊就超過一格的時間，所以一格只做一塊
    const done: number[] = [];
    while (steps < 4) {
        room.tick(0.3);
        done.push(steps);
        expect(shot).toBe(false);
    }
    expect(done).toEqual([0, 1, 2, 3, 4]);
});
