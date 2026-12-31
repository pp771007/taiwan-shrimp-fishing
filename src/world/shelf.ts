/**
 * 模型架。店面和客人每次開店都從頭捏，慢的手機光這樣就要三四秒，捏出來卻都一樣。
 * 所以第一次捏的時候把成品記下來（`app/attic.ts` 存在手機裡），下次同一個東西直接拿成品：
 * 程式照跑一遍，擺位置、關節、貼圖都是現場做的，只有 `Batch` 不真的捏，照順序把成品交出去
 */
import * as THREE from 'three';

/** 一個成品 */
export interface Made {
    kind: string;
    points: Record<string, { size: number; list: THREE.TypedArray }>;
    index: THREE.TypedArray;
}

const stock = new Map<string, Made[]>();
/** 這次有用到的 */
export const used = new Set<string>();
/** 新捏好、還沒存的 */
export const fresh = new Map<string, { kind: string; geo: THREE.BufferGeometry }[]>();
let on = false;
let tape: { key: string; from: Made[] | null; at: number; made: { kind: string; geo: THREE.BufferGeometry }[] } | null = null;

/** 上次存的放上架，之後捏的也開始記 */
export function stockUp(kept: Iterable<readonly [string, Made[]]>): void {
    on = true;
    for (const [key, list] of kept) stock.set(key, list);
}
/** 正在拿現成的：零件不用真的做 */
export const readyMade = (): boolean => !!tape?.from;

/** `make` 裡面捏的東西以 `key` 為名記著；記過的直接拿。同一個 `key` 每次捏出來都要一模一樣 */
export function shelved<T>(key: string, make: () => T): T {
    if (!on || tape) return make();
    const from = stock.get(key) ?? null;
    tape = { key, from, at: 0, made: [] };
    used.add(key);
    try {
        const out = make();
        if (from && tape.at !== from.length) throw new Error(`${key} 的成品對不上`);
        if (!from) fresh.set(key, tape.made);
        return out;
    } finally {
        tape = null;
    }
}
/** 下一堆成品；`kinds` 是這一堆有幾種材質 */
export function nextMade(): { kind: string; geo: THREE.BufferGeometry }[] {
    const { from } = tape!;
    const out: { kind: string; geo: THREE.BufferGeometry }[] = [];
    // 每一堆後面都有一個空的當隔板
    for (let m; (m = from![tape!.at++]) && m.kind; ) {
        const geo = new THREE.BufferGeometry();
        for (const [name, { size, list }] of Object.entries(m.points)) geo.setAttribute(name, new THREE.BufferAttribute(list, size));
        geo.userData.kept = true;
        out.push({ kind: m.kind, geo: geo.setIndex(new THREE.BufferAttribute(m.index, 1)) });
    }
    return out;
}
export function record(kind: string, geo: THREE.BufferGeometry): void {
    tape?.made.push({ kind, geo });
}
const NOTHING = new THREE.BufferGeometry();
/** 一堆捏完了 */
export const divide = (): void => record('', NOTHING);

/** 變成可以存的樣子 */
export function pack(list: readonly { kind: string; geo: THREE.BufferGeometry }[]): Made[] {
    return list.map(({ kind, geo }) => ({
        kind,
        points: Object.fromEntries(Object.entries(geo.attributes).map(([name, a]) => [name, { size: a.itemSize, list: a.array }])),
        index: geo.index?.array ?? new Uint16Array(),
    }));
}
/** 現成的不用真的捏，拿一小片頂著。所以這樣做的零件只能交給 `Batch`，要自己開 `THREE.Mesh` 的直接用 three 的形狀 */
export const prop = <A extends unknown[]>(make: (...how: A) => THREE.BufferGeometry) => (...how: A): THREE.BufferGeometry => readyMade() ? new THREE.PlaneGeometry() : make(...how);
