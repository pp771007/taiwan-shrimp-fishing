import { expect, test } from 'vitest';
import { SEATS } from '../engine/pool.ts';
import { START, blocked, route, standBehind } from './floor.ts';

test('從櫃台走得到每一張椅子後面，路上不穿過東西', () => {
    expect(blocked(START.x, START.z)).toBe(false);
    for (const seat of SEATS) {
        const goal = standBehind(seat);
        const way = route(START, goal);
        expect(way.at(-1), `${seat.id + 1} 號`).toEqual(goal);
        for (const p of way) expect(blocked(p.x, p.z), `${seat.id + 1} 號的路`).toBe(false);
    }
});
