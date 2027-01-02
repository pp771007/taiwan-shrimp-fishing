import { expect, test } from 'vitest';
import { SEAT_BACK, SEATS, clampCast } from '../engine/pool.ts';
import { bearing, glance, halfWidth, landing, overlook, pourSpot } from './glance.ts';

test('老闆放蝦：坐哪裡、中途換到哪邊下竿，人跟落水的地方都在畫面裡', () => {
    const missed: string[] = [];
    const CASTS = [-0.9, -0.45, 0, 0.45, 0.9];
    for (const [screen, half] of [['直的手機', halfWidth(66, 390 / 844)], ['電腦', halfWidth(50, 16 / 9)]] as const) {
        for (const seat of SEATS) {
            const ahead = seat.yaw + Math.PI;
            for (const before of CASTS) for (const after of CASTS) {
                const spot = pourSpot(seat, ahead + before, ahead, half);
                const stage = [spot, landing(spot)] as const;
                const facing = ahead + after + glance(seat, ahead + after, stage, half).turn;
                if (stage.some((at) => Math.abs(bearing(seat, at, facing)) > half * 0.8)) missed.push(`${screen} ${seat.id + 1} 號 ${before} → ${after}`);
            }
        }
    }
    expect(missed).toEqual([]);
});

test('釣完回來、正在瞄：竿子搆得到的每一點，圈圈都在畫面裡；正前方的不用多轉', () => {
    const missed: string[] = [];
    for (const [w, h] of [[360, 620], [390, 844], [412, 813], [1280, 720]] as const) {
        const half = halfWidth(w / h < 0.8 ? 66 : 50, w / h);
        for (const seat of SEATS) {
            const [fx, fz] = [-Math.sin(seat.yaw), -Math.cos(seat.yaw)];
            const from = (far: number, side = 0) => ({ x: seat.x + fx * far - fz * side, z: seat.z + fz * far + fx * side });
            const eye = from(-0.24);
            for (const mix of [0.4, 0.62]) {
                expect(overlook(eye, from(SEAT_BACK + 1.6), from(1.95), mix, half).turn).toBe(0);
                for (let far = 0.5; far < 3.6; far += 0.3) for (let side = -3; side <= 3; side += 0.3) {
                    const p = from(far, side);
                    const aim = clampCast(seat, 7, p.x, p.z);
                    const look = overlook(eye, from(SEAT_BACK + 1.6), aim, mix, half);
                    const off = bearing(eye, aim, Math.atan2(look.x - eye.x, look.z - eye.z));
                    if (Math.abs(off) > half * 0.8) missed.push(`${w}×${h} ${seat.id + 1} 號 ${aim.x.toFixed(1)},${aim.z.toFixed(1)}`);
                }
            }
        }
    }
    expect(missed).toEqual([]);
});
