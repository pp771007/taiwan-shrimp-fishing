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
    { x: FRIDGE.x, z: FRIDGE.z, hx: 0.45, hz: 0.4 },
    { x: GRILL.x, z: GRILL.z, hx: 0.87, hz: 0.45 },
    // 兩台電動、夾娃娃機
    { x: -4.43, z: ROOM.z - 0.46, hx: 0.85, hz: 0.5 },
    { ...CLAW_AT, hx: 0.45, hz: 0.44 },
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

/** 起身的時候用腳把椅子往後頂、坐下之前先拉開，退這麼多：池邊太窄，不退的話腳會卡在椅子裡 */
export const STOOL_SLIDE_M = 0.42;
/** 客人站起來的地方：椅子退開以後空出來的位置，離池邊要夠遠，手跟竿子才不會插進池壁；從椅子旁邊繞出來，離椅子多遠 */
const RISE = { front: 0, beside: 0.46, back: 0.42 };
/** 走過去的時候離東西遠一點：手在擺，貼著池邊走會插進去 */
const WALKER_M = 0.25;
/** 站起來的地方，和左右兩條繞到椅子後面的路 */
function exits(s: Seat): { front: Spot; ways: [Spot, Spot][] } {
    const [bx, bz] = [Math.sin(s.yaw), Math.cos(s.yaw)];
    const at = (back: number, aside: number): Spot => ({ x: s.x + bx * back + bz * aside, z: s.z + bz * back - bx * aside });
    const ways = [-1, 1].map((side): [Spot, Spot] => [at(RISE.front, side * RISE.beside), at(RISE.back, side * RISE.beside)]);
    return { front: at(RISE.front, 0), ways: ways.filter(([, out]) => !blocked(out.x, out.z)) };
}
/** 客人從這張椅子走去坐那張：第一點是站起來的地方，最後一點是坐下之前站的地方 */
export function seatWay(from: Seat, to: Seat): Spot[] {
    const [a, b] = [exits(from), exits(to)];
    let best: { way: Spot[]; far: number } = { way: [], far: Infinity };
    for (const [side, out] of a.ways) {
        for (const [beside, back] of b.ways) {
            const floor = route(out, back, WALKER_M);
            if (!floor.length) continue;
            const way = [a.front, side, out, ...floor, beside, b.front];
            const far = way.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - way[i - 1]!.x, p.z - way[i - 1]!.z) : 0), 0);
            if (far < best.far) best = { way, far };
        }
    }
    return best.way;
}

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

/** 往旁邊挪 `most` 公尺以內就繞得過去的，幫他閃開。正在靠近椅子、機台（`goal`）的話要停得住，只閃勾到的邊角 */
const NUDGE = { most: 0.66, goal: 0.24, step: 0.04, ahead: 0.35 };
/** 從 `at` 往（ux, uz）走 `far` 公尺會走到哪：撞到牆順著滑，勾到邊角自己閃過去，不會卡住。`goal`：正朝著能做事的地方走 */
export function step(at: Spot, ux: number, uz: number, far: number, goal: boolean): Spot {
    const to = clear(at.x + ux * far, at.z + uz * far);
    const gone = Math.hypot(to.x - at.x, to.z - at.z);
    if (gone > far * 0.3) return to;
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
