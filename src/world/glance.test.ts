import { expect, test } from 'vitest';
import { SEATS } from '../engine/pool.ts';
import { bearing, glance, halfWidth, landing, pourSpot } from './glance.ts';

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
