import { expect, test } from 'vitest';
import { SEATS, SEAT_BACK } from '../engine/pool.ts';
import { LOADED_M, POUR_SPOTS, START, STOOL_SLIDE_M, blocked, clear, route, seatWay, standBehind, step } from './floor.ts';
import { RIM_W, ROOM } from './layout.ts';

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

test('沿著走道走勾到椅子的角，自己閃過去；正面頂著椅子就停在它後面', () => {
    const seat = SEATS.find((s) => s.z > 0 && s.x === 0)!;
    const beside = push({ x: seat.x - 1, z: seat.z + 0.3 }, 1, 0);
    expect(beside.x).toBeGreaterThan(seat.x + 1);
    const behind = push({ x: seat.x + 0.05, z: seat.z + 0.8 }, 0, -1, true);
    expect(behind.x).toBeCloseTo(seat.x + 0.05);
    expect(blocked(behind.x, behind.z)).toBe(false);
});

test('椅子往後退開，站起來的人腳前腳後都有空位', () => {
    for (const s of SEATS) {
        const [stand] = seatWay(s, SEATS.find((o) => o !== s)!);
        const ahead = (s.x - stand!.x) * Math.sin(s.yaw) + (s.z - stand!.z) * Math.cos(s.yaw);
        // 椅腳在地上張開到 21 公分、鞋子前後各 13 公分；前面是池壁
        expect(ahead + STOOL_SLIDE_M - 0.21).toBeGreaterThan(0.13);
        expect(SEAT_BACK - RIM_W - ahead).toBeGreaterThan(0.13);
    }
});

test('客人從哪張椅子都走得去坐別張，離開椅子以後不穿過東西', () => {
    for (const from of SEATS) {
        for (const to of SEATS) {
            if (from === to) continue;
            const way = seatWay(from, to);
            expect(way.length, `${from.id + 1} 號到 ${to.id + 1} 號`).toBeGreaterThan(4);
            for (const p of way.slice(2, -2)) expect(blocked(p.x, p.z), `${from.id + 1} 號到 ${to.id + 1} 號`).toBe(false);
        }
    }
});
