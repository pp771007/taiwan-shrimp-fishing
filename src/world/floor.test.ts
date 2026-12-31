import { expect, test } from 'vitest';
import { SEATS } from '../engine/pool.ts';
import { LENS_M, LOADED_M, POUR_SPOTS, START, blocked, clear, retreat, route, standBehind, step } from './floor.ts';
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

/** 一直往同一邊推兩秒，走了多遠 */
const push = (from: { x: number; z: number }, ux: number, uz: number, goal = false) => {
    let at = from;
    for (let i = 0; i < 120; i++) at = step(at, ux, uz, 2.3 / 60, goal);
    return at;
};

test('斜斜推著牆走，貼著牆滑過去，不會越走越慢', () => {
    const [ux, uz] = [Math.SQRT1_2, -Math.SQRT1_2];
    expect(push({ x: -1.9, z: -4.9 }, ux, uz).x + 1.9).toBeGreaterThan(4);
});

test('沿著走道走勾到椅子的角，自己閃過去；正面頂著椅子就停在它後面', () => {
    const seat = SEATS.find((s) => s.z > 0 && s.x === 0)!;
    const beside = push({ x: seat.x - 1, z: seat.z + 0.3 }, 1, 0);
    expect(beside.x).toBeGreaterThan(seat.x + 1);
    const behind = push({ x: seat.x + 0.05, z: seat.z + 0.8 }, 0, -1, true);
    expect(behind.x).toBeCloseTo(seat.x + 0.05);
    expect(blocked(behind.x, behind.z)).toBe(false);
});
