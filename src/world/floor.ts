/** 店裡的地板：哪裡走得過去、怎麼繞過去 */
import { POOL, SEATS, type Seat } from '../engine/pool.ts';
import { BINS, CLAW_AT, COUNTER, CRATES, EXTINGUISHER, FOAM, FRIDGE, GRILL, MOP, RIM_W, ROOM, SINK, SPARES } from './layout.ts';

export interface Spot {
    x: number;
    z: number;
}
interface Solid extends Spot {
    /** 一半的長寬 */
    hx: number;
    hz: number;
    /** 比人高，鏡頭也過不去 */
    tall?: boolean;
}

/** 人有多胖。店裡最窄的地方是池子兩邊的椅子跟烤蝦台中間，要過得去 */
const BODY_M = 0.17;
/** 老闆提著兩個大桶子有多寬（一半）；窄的地方側身過，桶子一前一後 */
export const LOADED_M = { wide: 0.62, sidle: 0.35 };
const EPS = 1e-4;

const SOLIDS: readonly Solid[] = [
    { x: 0, z: 0, hx: POOL.x + RIM_W + 0.03, hz: POOL.z + RIM_W + 0.03 },
    ...SEATS.map((s) => ({ x: s.x, z: s.z, hx: 0.2, hz: 0.2 })),
    // 櫃台後面是老闆站的，整塊不能進去
    { x: COUNTER.x, z: (COUNTER.z + COUNTER.d / 2 - ROOM.z) / 2 + 0.02, hx: COUNTER.w / 2 + 0.12, hz: (COUNTER.z + COUNTER.d / 2 + ROOM.z) / 2 + 0.04 },
    { x: FRIDGE.x, z: FRIDGE.z, hx: 0.45, hz: 0.4, tall: true },
    { x: GRILL.x, z: GRILL.z, hx: 0.87, hz: 0.45 },
    // 兩台電動、夾娃娃機
    { x: -4.43, z: ROOM.z - 0.46, hx: 0.85, hz: 0.5, tall: true },
    { ...CLAW_AT, hx: 0.45, hz: 0.44, tall: true },
    // 睡在門邊的狗
    { x: 2.5, z: ROOM.z - 1.0, hx: 0.3, hz: 0.28 },
    { x: EXTINGUISHER.x, z: EXTINGUISHER.z, hx: EXTINGUISHER.w / 2 + 0.02, hz: EXTINGUISHER.d / 2 + 0.02 },
    ...[SINK, SPARES, CRATES, FOAM, MOP, BINS].map((p) => ({ x: p.x, z: p.z, hx: p.d / 2 + 0.02, hz: p.w / 2 + 0.02 })),
];
/** 門口走到門檻為止 */
const EDGE = { x: ROOM.x - 0.08 - BODY_M, z: ROOM.z - 0.1 - BODY_M };
/** 剛離開櫃台站的地方：走道是空的，往前看得到整排椅子 */
export const START: Spot = { x: -1.9, z: -3.6 };
const BEHIND_M = 0.4;
export const standBehind = (s: Seat): Spot => ({ x: s.x + Math.sin(s.yaw) * BEHIND_M, z: s.z + Math.cos(s.yaw) * BEHIND_M });

/** 老闆放蝦站的地方：兩張椅子中間，臉朝池子（`yaw`），往旁邊偏一點甩（`lean`） */
export interface PourSpot extends Spot {
    yaw: number;
    lean: number;
}
/** 離水邊多遠：大桶子抱在身前，要整個在池邊的牆外面 */
const POUR_BACK_M = 0.88;
export const POUR_SPOTS: readonly PourSpot[] = [
    ...[-2.4, -0.8, 0.8, 2.4].flatMap((x) => [{ x, z: POOL.z + POUR_BACK_M, yaw: Math.PI, lean: 0 }, { x, z: -POOL.z - POUR_BACK_M, yaw: 0, lean: 0 }]),
    // 另一頭要從烤台旁邊擠過去，提著兩個大桶子過不了
    { x: -POOL.x - POUR_BACK_M, z: 0, yaw: Math.PI / 2, lean: 0 },
];

const within = (s: Solid, x: number, z: number, room: number) => Math.abs(x - s.x) < s.hx + room - EPS && Math.abs(z - s.z) < s.hz + room - EPS;
const clampX = (v: number) => Math.max(-EDGE.x, Math.min(EDGE.x, v));
const clampZ = (v: number) => Math.max(-EDGE.z, Math.min(EDGE.z, v));

/** `room`：這個人（連手上的東西）一半有多寬 */
export const blocked = (x: number, z: number, room = BODY_M): boolean =>
    Math.abs(x) > EDGE.x + BODY_M - room + EPS || Math.abs(z) > EDGE.z + BODY_M - room + EPS || SOLIDS.some((s) => within(s, x, z, room));

const LINES_X = [-EDGE.x, EDGE.x, ...SOLIDS.flatMap((s) => [s.x - s.hx - BODY_M, s.x + s.hx + BODY_M])];
const LINES_Z = [-EDGE.z, EDGE.z, ...SOLIDS.flatMap((s) => [s.z - s.hz - BODY_M, s.z + s.hz + BODY_M])];

/**
 * 走進東西裡面的，挪到最近的空地：貼著牆走就會順著滑過去。
 * 東西都是正正的方塊，最近的空地一定在某兩條邊線的交叉口，或是筆直退到某一條邊上，全部比一遍就好。
 * 不要一塊一塊往外推：兩樣東西靠很近的時候會推來推去，人就卡在裡面，之後點哪裡都走不了
 */
export function clear(x: number, z: number): Spot {
    let best = { x: clampX(x), z: clampZ(z) };
    if (!blocked(best.x, best.z)) return best;
    const at = best;
    let least = Infinity;
    for (const px of [at.x, ...LINES_X]) {
        for (const pz of [at.z, ...LINES_Z]) {
            const far = Math.hypot(px - at.x, pz - at.z);
            if (far >= least || blocked(px, pz)) continue;
            least = far;
            best = { x: px, z: pz };
        }
    }
    return best;
}

/** 斜斜撞到牆，貼著走的速度補回多少倍（不超過原本的快慢） */
const SLIDE = 1.6;
/** 往旁邊挪 `most` 公尺以內就繞得過去的，幫他閃開。正在靠近椅子、機台（`goal`）的話要停得住，只閃勾到的邊角 */
const NUDGE = { most: 0.66, goal: 0.24, step: 0.04, ahead: 0.35 };
/** 從 `at` 往（ux, uz）走 `far` 公尺會走到哪：撞到牆順著滑，勾到邊角自己閃過去，不會卡住。`goal`：正朝著能做事的地方走 */
export function step(at: Spot, ux: number, uz: number, far: number, goal: boolean): Spot {
    const to = clear(at.x + ux * far, at.z + uz * far);
    const [dx, dz] = [to.x - at.x, to.z - at.z];
    const gone = Math.hypot(dx, dz);
    if (far <= 0 || gone > far * 0.98) return to;
    if (gone > far * 0.3) {
        const k = Math.min(far / gone, SLIDE);
        return clear(at.x + dx * k, at.z + dz * k);
    }
    // 正面頂到了。東西都是正正的方塊，往旁邊挪一點前面就空了，表示只是勾到角
    const [sx, sz] = Math.abs(ux) > Math.abs(uz) ? [0, 1] : [1, 0];
    const open = { 1: true, [-1]: true };
    const most = goal ? NUDGE.goal : NUDGE.most;
    for (let s = NUDGE.step; s <= most; s += NUDGE.step) {
        for (const side of [1, -1] as const) {
            const [x, z] = [at.x + sx * s * side, at.z + sz * s * side];
            open[side] &&= !blocked(x, z);
            if (open[side] && !blocked(x + ux * NUDGE.ahead, z + uz * NUDGE.ahead)) return clear(at.x + sx * far * side, at.z + sz * far * side);
        }
    }
    return to;
}

/** 線段從 `a` 往 `b` 走，走到幾成會撞進這塊；撞不到是 1 */
function hit(s: Solid, room: number, ax: number, az: number, dx: number, dz: number): number {
    let from = 0;
    let to = 1;
    for (const [at, d, mid, half] of [[ax, dx, s.x, s.hx + room - EPS], [az, dz, s.z, s.hz + room - EPS]] as const) {
        if (Math.abs(d) < 1e-9) {
            if (Math.abs(at - mid) >= half) return 1;
            continue;
        }
        const [t1, t2] = [(mid - half - at) / d, (mid + half - at) / d];
        from = Math.max(from, Math.min(t1, t2));
        to = Math.min(to, Math.max(t1, t2));
    }
    return from < to ? from : 1;
}
const clearLine = (a: Spot, b: Spot, room: number) => SOLIDS.every((s) => hit(s, room, a.x, a.z, b.x - a.x, b.z - a.z) === 1);

/** 東西擺好就不會動：多寬的人就先挑好一份轉角，走路就是在轉角之間接線 */
interface Corners {
    at: readonly Spot[];
    links: number[][];
}
const corners = new Map<number, Corners>();
function cornersFor(room: number): Corners {
    let it = corners.get(room);
    if (!it) {
        const at = SOLIDS.flatMap((s) => [-1, 1].flatMap((i) => [-1, 1].map((k) => ({ x: s.x + i * (s.hx + room), z: s.z + k * (s.hz + room) })))).filter((p) => !blocked(p.x, p.z, room));
        corners.set(room, (it = { at, links: at.map((p, i) => at.flatMap((q, k) => (k !== i && clearLine(p, q, room) ? [k] : []))) }));
    }
    return it;
}

/** 從 `a` 走到 `b` 要經過哪些轉角（含 `b`）；走不到就是空的 */
export function route(a: Spot, b: Spot, room = BODY_M): Spot[] {
    const open = (p: Spot, q: Spot) => clearLine(p, q, room);
    if (open(a, b)) return [b];
    const { at: CORNERS, links } = cornersFor(room);
    const cost = CORNERS.map((p) => (open(a, p) ? Math.hypot(p.x - a.x, p.z - a.z) : Infinity));
    const from = CORNERS.map(() => -1);
    const last = CORNERS.map((p) => (open(p, b) ? Math.hypot(p.x - b.x, p.z - b.z) : Infinity));
    const todo = new Set(CORNERS.keys());
    let best = { cost: Infinity, at: -1 };
    while (todo.size) {
        let near = -1;
        for (const i of todo) if (near < 0 || cost[i]! < cost[near]!) near = i;
        const c = cost[near]!;
        if (c >= best.cost) break;
        todo.delete(near);
        if (c + last[near]! < best.cost) best = { cost: c + last[near]!, at: near };
        const p = CORNERS[near]!;
        for (const k of links[near]!) {
            const via = c + Math.hypot(CORNERS[k]!.x - p.x, CORNERS[k]!.z - p.z);
            if (via >= cost[k]!) continue;
            cost[k] = via;
            from[k] = near;
        }
    }
    const out: Spot[] = [];
    for (let i = best.at; i >= 0; i = from[i]!) out.unshift(CORNERS[i]!);
    return out.length ? [...out, b] : [];
}

/** 鏡頭從人身上往後退（dx, dz），退到幾成就會穿牆或卡進高的東西裡 */
export function backoff(x: number, z: number, dx: number, dz: number): number {
    const gap = 0.2;
    let t = 1;
    if (dx) t = Math.min(t, (Math.sign(dx) * (ROOM.x - gap) - x) / dx);
    if (dz) t = Math.min(t, (Math.sign(dz) * (ROOM.z - gap) - z) / dz);
    for (const s of SOLIDS) if (s.tall) t = Math.min(t, hit(s, 0.12, x, z, dx, dz));
    return Math.max(0, t);
}

/**
 * 走路的時候鏡頭平常離人多遠。店裡大部分地方背後就剩這麼多，再遠的話一轉就被牆推近、轉過去又退開，看久了頭暈。
 * 而且鏡頭繞著人轉，比人近的東西會往手指的反方向跑：離這麼近，畫面上才幾乎沒有比人近的東西
 */
export const LENS_M = { tall: 1.6, wide: 1.8 };
/** 轉一弧度，鏡頭最多拉近幾公尺。再小的話，沿著走道看出去也會被兩旁的牆拉近 */
const SQUEEZE = 2.5;
const PEEK_STEP = 0.05;
/** 朝 `yaw` 那邊最多退幾公尺。會先看兩旁：快轉到牆邊就先慢慢靠近，轉到了才縮的話，人會突然變大 */
export function retreat(x: number, z: number, yaw: number, far: number): number {
    const free = (a: number) => far * backoff(x, z, Math.sin(a) * far, Math.cos(a) * far);
    let best = free(yaw);
    const peek = Math.ceil(far / SQUEEZE / PEEK_STEP);
    // 看的角度是固定的格子，不跟著鏡頭轉：跟著轉的話，掃過櫃子邊邊時距離會一跳一跳
    const here = Math.round(yaw / PEEK_STEP);
    for (let i = here - peek; i <= here + peek; i++) best = Math.min(best, free(i * PEEK_STEP) + SQUEEZE * Math.abs(i * PEEK_STEP - yaw));
    return best;
}
