import { clamp, type Rng } from './rng.ts';

/** 池子內側的一半長寬（公尺），原點在水面正中央 */
export const POOL = { x: 4, z: 2.1 };
/** 打氣石：水泡區溶氧高，蝦子最肯吃 */
export const BUBBLES: readonly { x: number; z: number }[] = [
    { x: -2.7, z: -1.15 },
    { x: 0.35, z: 0.55 },
    { x: 3.05, z: 1.05 },
];

export interface Seat {
    id: number;
    x: number;
    z: number;
    /** 面向池子的方向（繞 y 軸的角度，0 = 朝 -z） */
    yaw: number;
}

/** 椅子離池邊多遠 */
export const SEAT_BACK = 0.62;
const LONG_SEATS = [-3.2, -1.6, 0, 1.6, 3.2];
const SHORT_SEATS = [-0.95, 0.95];

/** 一池十四個位子：長邊各五、短邊各二，跟真的比賽池一樣 */
export const SEATS: readonly Seat[] = [
    ...LONG_SEATS.map((x) => ({ x, z: POOL.z + SEAT_BACK, yaw: 0 })),
    ...SHORT_SEATS.map((z) => ({ x: POOL.x + SEAT_BACK, z: -z, yaw: Math.PI / 2 })),
    ...LONG_SEATS.map((x) => ({ x: -x, z: -POOL.z - SEAT_BACK, yaw: Math.PI })),
    ...SHORT_SEATS.map((z) => ({ x: -POOL.x - SEAT_BACK, z, yaw: -Math.PI / 2 })),
].map((s, id) => ({ id, ...s }));

export interface Shoal {
    x: number;
    z: number;
    r: number;
    n: number;
    vx: number;
    vz: number;
}

/** 從座位碰得到的範圍：竿子幾尺決定多遠 */
export const reachOf = (feet: number) => 0.55 + feet * 0.33;
const REACH_NEAR = 0.45;
const REACH_HALF_ANGLE = 1.05;

/** 把想下竿的點拉回碰得到、而且在池子裡的位置 */
export function clampCast(seat: Seat, feet: number, x: number, z: number): { x: number; z: number } {
    const fx = -Math.sin(seat.yaw);
    const fz = -Math.cos(seat.yaw);
    const dx = x - seat.x;
    const dz = z - seat.z;
    const ahead = dx * fx + dz * fz;
    const side = dx * -fz + dz * fx;
    const angle = clamp(Math.atan2(side, Math.max(0.01, ahead)), -REACH_HALF_ANGLE, REACH_HALF_ANGLE);
    const dist = clamp(Math.hypot(dx, dz), SEAT_BACK + REACH_NEAR, SEAT_BACK + reachOf(feet));
    const cx = seat.x + (fx * Math.cos(angle) - fz * Math.sin(angle)) * dist;
    const cz = seat.z + (fz * Math.cos(angle) + fx * Math.sin(angle)) * dist;
    return { x: clamp(cx, -POOL.x + 0.22, POOL.x - 0.22), z: clamp(cz, -POOL.z + 0.22, POOL.z - 0.22) };
}

interface Point {
    x: number;
    z: number;
}
const sideOf = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
/** 線段 `a`–`b` 跟 `c`–`d` 有沒有交叉（從上面看） */
export const crosses = (a: Point, b: Point, c: Point, d: Point): boolean => sideOf(a, b, c) * sideOf(a, b, d) < 0 && sideOf(c, d, a) * sideOf(c, d, b) < 0;

const SHOALS = 4;
const SHOAL_SPEED = 0.05;

/** 蝦群在哪裡。畫面拿它畫水底的影子，規則拿它算多久會有蝦來 */
export class Pool {
    shoals: Shoal[] = [];
    /** 整點放蝦後的熱度，1 → 0 */
    rush = 0;
    private rng: Rng;

    constructor(rng: Rng) {
        this.rng = rng;
        this.relocate();
    }

    relocate(): void {
        this.shoals = Array.from({ length: SHOALS }, (_, i) => {
            // 每一半邊至少兩群，不會整池擠在一角
            const side = i % 2 ? 1 : -1;
            return {
                x: side * this.rng.range(0.4, POOL.x - 0.6),
                z: this.rng.range(-POOL.z + 0.5, POOL.z - 0.5),
                r: this.rng.range(0.5, 0.85),
                n: this.rng.range(0.65, 1.35),
                vx: this.rng.range(-1, 1) * SHOAL_SPEED,
                vz: this.rng.range(-1, 1) * SHOAL_SPEED,
            };
        });
    }

    stock(): void {
        this.relocate();
        this.rush = 1;
    }

    tick(ms: number): void {
        const dt = ms / 1000;
        this.rush = Math.max(0, this.rush - dt / 75);
        for (const s of this.shoals) {
            s.x += s.vx * dt;
            s.z += s.vz * dt;
            if (Math.abs(s.x) > POOL.x - 0.5) s.vx = -Math.sign(s.x) * Math.abs(s.vx);
            if (Math.abs(s.z) > POOL.z - 0.45) s.vz = -Math.sign(s.z) * Math.abs(s.vz);
        }
    }

    /** 這一點有多少蝦：0.25 冷清 … 2 以上很熱 */
    density(x: number, z: number): number {
        let d = 0.25;
        for (const s of this.shoals) d += s.n * Math.exp(-((x - s.x) ** 2 + (z - s.z) ** 2) / (2 * s.r * s.r));
        for (const b of BUBBLES) d += 0.45 * Math.exp(-((x - b.x) ** 2 + (z - b.z) ** 2) / 0.32);
        return d * (1 + 0.6 * this.rush);
    }
}
