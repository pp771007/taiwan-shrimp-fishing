/** 存在手機裡的成品：捏好的模型、洗好的照片。只是讓開店快一點，不見了或存不進去就重捏，不影響進度 */
import { BUILD_TIME } from 'virtual:build-info';
import { fresh, pack, stockUp, used, type Made } from '../world/shelf.ts';

const NAME = 'attic';
/** 讀太久就不等了，直接捏 */
const PATIENCE_MS = 1500;
/** 最多留幾個模型：換過的造型會越存越多 */
const MOST = 24;
/** 記總共幾筆的那一筆排在最後 */
const TOTAL = 1e6;
/** 隔多久存一筆：一次存全部的話，慢的手機會頓 */
const GAP_MS = 100;
/** 一次大約存多少（位元組）：再多慢的手機會頓 */
const BITE = 1e6;
/** 開發的時候程式一直改，成品會是舊的；要測這個就把 localStorage 的 attic 設成 1 */
const on = !import.meta.env.DEV || localStorage.getItem(NAME) === '1';

let db: IDBDatabase | null = null;
export const prints = new Map<string, string>();
const freshPrints = new Map<string, string>();

const asked = <T>(r: IDBRequest<T>) => new Promise<T>((done, fail) => {
    r.onsuccess = () => done(r.result);
    r.onerror = () => fail(r.error!);
});

async function open(): Promise<IDBDatabase> {
    const ask = indexedDB.open(NAME, 1);
    ask.onupgradeneeded = () => {
        for (const store of ['about', 'models', 'prints']) ask.result.createObjectStore(store);
    };
    return asked(ask);
}

async function read(): Promise<void> {
    const found = await open();
    const all = found.transaction(['about', 'models', 'prints'], 'readwrite');
    const [about, models, shots] = (['about', 'models', 'prints'] as const).map((s) => all.objectStore(s)) as [IDBObjectStore, IDBObjectStore, IDBObjectStore];
    // 換了一版，捏法可能改了
    if ((await asked(about.get('version'))) !== BUILD_TIME) {
        models.clear();
        shots.clear();
        about.put(BUILD_TIME, 'version');
        db = found;
        stockUp([]);
        return;
    }
    const [mk, mv, pk, pv] = await Promise.all([asked(models.getAllKeys()), asked(models.getAll()), asked(shots.getAllKeys()), asked(shots.getAll())]);
    db = found;
    if (late) return;
    // 一個成品拆成很多筆存，最後一筆是總共幾筆：沒有這一筆就是上次存到一半關掉了
    const parts = new Map<string, Made[]>();
    const whole = new Map<string, number>();
    mk.forEach((k, i) => {
        const [name, nth] = k as [string, number];
        if (nth === TOTAL) whole.set(name, mv[i] as number);
        else parts.set(name, Object.assign(parts.get(name) ?? [], { [nth]: mv[i] as Made }));
    });
    stored = [...parts.keys()];
    stockUp([...parts].filter(([name, list]) => whole.get(name) === list.length));
    pk.forEach((k, i) => prints.set(k as string, pv[i] as string));
}
let late = false;
let stored: string[] = [];

/** 開店前先把上次的成品搬出來 */
export async function unpackAttic(): Promise<void> {
    if (!on) return;
    // 有的瀏覽器關著不給存
    await Promise.race([read().catch(() => {}), new Promise((done) => setTimeout(done, PATIENCE_MS))]);
    late = true;
}

export function keepPrint(key: string, url: string): void {
    if (on && prints.get(key) !== url) freshPrints.set(key, url);
}

/** 開店以後慢慢存，一次一個 */
export function fillAttic(): void {
    if (!on) return;
    let trimmed = false;
    /** 正在存的那個 */
    let half: { name: string; list: Made[]; nth: number } | null = null;
    const step = () => {
        const put = (store: string, key: IDBValidKey, value: unknown) => {
            try {
                db!.transaction(store, 'readwrite').objectStore(store).put(value, key);
            } catch {
                // 滿了就算了
            }
        };
        if (db) {
            const [model] = fresh;
            const [print] = freshPrints;
            if (half) {
                const { name, list } = half;
                for (let size = 0; size < BITE && half.nth < list.length; half.nth++) {
                    const made = list[half.nth]!;
                    put('models', [name, half.nth], made);
                    for (const a of [made.index, ...Object.values(made.points).map((x) => x.list)]) size += a.byteLength;
                }
                if (half.nth === list.length) {
                    put('models', [name, TOTAL], list.length);
                    half = null;
                }
            } else if (model) {
                fresh.delete(model[0]);
                half = { name: model[0], list: pack(model[1]), nth: 0 };
            } else if (print) {
                freshPrints.delete(print[0]);
                put('prints', ...print);
            } else if (!trimmed) {
                trimmed = true;
                const old = stored.filter((k) => !used.has(k));
                const models = db.transaction('models', 'readwrite').objectStore('models');
                for (const k of old.slice(0, Math.max(0, stored.length - MOST))) models.delete(IDBKeyRange.bound([k, 0], [k, TOTAL]));
            }
        }
        setTimeout(step, half || fresh.size || freshPrints.size ? GAP_MS : GAP_MS * 40);
    };
    setTimeout(step, GAP_MS * 20);
}
