/** 放蝦的時候老闆站哪裡倒、玩家的頭要轉多少：人跟落水的地方一定要在畫面裡 */
import { POUR_SPOTS, type PourSpot, type Spot } from './floor.ts';

/** 老闆甩蝦最多偏幾弧度、甩多遠 */
const LEAN_MOST = 0.35;
export const THROW_M = 2.15;
/** 他跟落水的地方最多離畫面中間幾成：旁邊要留給水花 */
const FRAME_IN = 0.6;
/** 離玩家這麼近的位置不站：桶子會從頭上飛過去 */
const NEAR_M = 2.8;

/** 螢幕寬度的一半是幾弧度。`fov`：上下看多寬（度） */
export const halfWidth = (fov: number, aspect: number) => Math.atan(Math.tan((fov * Math.PI) / 360) * aspect);

/** 站在 `spot` 甩 `far` 公尺，落在哪 */
export function landing({ x, z, yaw, lean }: PourSpot, far = THROW_M): Spot {
    return { x: x + Math.sin(yaw + lean) * far, z: z + Math.cos(yaw + lean) * far };
}

/** 從 `from` 看 `to`，在 `facing` 的左邊還是右邊幾弧度 */
export function bearing(from: Spot, to: Spot, facing: number): number {
    const turn = Math.atan2(to.x - from.x, to.z - from.z) - facing;
    return Math.atan2(Math.sin(turn), Math.cos(turn));
}

/**
 * 從 `eye` 朝 `facing` 看過去，頭要再轉多少，兩個地方才都在畫面裡。能少轉就少轉，浮標才留得住。
 * `half`：螢幕寬度的一半是幾弧度。`spill`：兩個隔太開，再怎麼轉都有這麼多在外面
 */
export function glance(eye: Spot, facing: number, stage: readonly [Spot, Spot], half: number): { turn: number; spill: number } {
    const room = Math.atan(Math.tan(half) * FRAME_IN);
    const [a, b] = [bearing(eye, stage[0], facing), bearing(eye, stage[1], facing)];
    const [lo, hi] = [Math.min(a, b), Math.max(a, b)];
    const spill = Math.max(0, hi - lo - room * 2);
    return { turn: spill ? (lo + hi) / 2 : Math.max(hi - room, Math.min(lo + room, 0)), spill };
}

/** 挑玩家頭轉最少就看得到的那一岸。他等一下可能換個方向下竿，所以現在看的（`now`）跟正前方（`ahead`）都算 */
export function pourSpot(eye: Spot, now: number, ahead: number, half: number): PourSpot {
    const spots = POUR_SPOTS.map((s) => {
        // 對著玩家甩，人跟落水的地方才會疊在同一個方向
        const spot = { ...s, lean: Math.max(-LEAN_MOST, Math.min(LEAN_MOST, bearing(s, eye, s.yaw))) };
        const stage = [spot, landing(spot)] as const;
        const far = Math.hypot(s.x - eye.x, s.z - eye.z);
        const here = glance(eye, now, stage, half);
        return { spot, cost: here.spill * 30 + Math.abs(here.turn) + Math.abs(glance(eye, ahead, stage, half).turn) + far * 0.1 + (far < NEAR_M ? 20 : 0) };
    });
    return spots.reduce((a, b) => (b.cost < a.cost ? b : a)).spot;
}
