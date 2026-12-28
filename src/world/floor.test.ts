import { expect, test } from 'vitest';
import { SEATS } from '../engine/pool.ts';
import { LENS_M, LOADED_M, POUR_SPOTS, START, blocked, clear, retreat, route, standBehind } from './floor.ts';
import { ROOM } from './layout.ts';

test('地上點哪裡都走得過去，點到擋住的地方就走到旁邊', () => {
    const stuck: string[] = [];
    for (let x = -ROOM.x; x <= ROOM.x; x += 0.2) {
        for (let z = -ROOM.z; z <= ROOM.z; z += 0.2) {
            const to = clear(x, z);
            if (blocked(to.x, to.z) || route(START, to).length === 0) stuck.push(`${x.toFixed(1)},${z.toFixed(1)}`);
        }
    }
    expect(stuck).toEqual([]);
});

test('老闆提著兩個大桶子，放蝦站的每個位置都走得到', () => {
    for (const spot of POUR_SPOTS) expect(route(START, spot, LOADED_M.sidle).at(-1), `${spot.x}, ${spot.z}`).toEqual(spot);
});

test('在走道上轉一圈看看四周，鏡頭不會忽遠忽近', () => {
    const turns = Array.from({ length: 73 }, (_, i) => (i * Math.PI) / 36);
    for (const at of [START, { x: 0, z: -3.6 }, { x: 5, z: 0.6 }, { x: -4.9, z: 0.6 }]) {
        const far = turns.map((yaw) => retreat(at.x, at.z, yaw, LENS_M.tall));
        const swing = far.slice(1).reduce((sum, d, i) => sum + Math.abs(d - far[i]!), 0);
        expect(swing, `${at.x}, ${at.z}`).toBeLessThan(0.7);
    }
});

test('從櫃台走得到每一張椅子後面，路上不穿過東西', () => {
    expect(blocked(START.x, START.z)).toBe(false);
    for (const seat of SEATS) {
        const goal = standBehind(seat);
        const way = route(START, goal);
        expect(way.at(-1), `${seat.id + 1} 號`).toEqual(goal);
        for (const p of way) expect(blocked(p.x, p.z), `${seat.id + 1} 號的路`).toBe(false);
    }
});
