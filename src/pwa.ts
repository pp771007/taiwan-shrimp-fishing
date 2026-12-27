/** 離線也能玩。新版在背景先下載好，玩家按了才換：自己重新整理看起來像當機，釣到一半更不行 */
import { ref } from 'vue';
import { registerSW } from 'virtual:pwa-register';

/** 開著一整天的也問得到，一次只抓幾 KB 的清單 */
const CHECK_MS = 30 * 60 * 1000;
/** 切出去回個訊息就回來的不用問 */
const AWAY_MS = 5 * 60 * 1000;

/** ready：新版下載好了，等玩家按 */
export const edition = ref<'unknown' | 'asking' | 'latest' | 'offline' | 'ready' | 'swapping'>('unknown');

const registration = async () => ('serviceWorker' in navigator ? navigator.serviceWorker.getRegistration() : undefined);

export function watchForUpdate(): void {
    if (import.meta.env.DEV) return;
    registerSW({
        onNeedRefresh() {
            edition.value = 'ready';
        },
    });
    let asked = Date.now();
    const ask = (gap: number) => {
        if (document.hidden || Date.now() - asked < gap) return;
        asked = Date.now();
        // 沒網路：下次再問
        registration().then((r) => r?.update()).catch(() => undefined);
    };
    window.setInterval(ask, CHECK_MS, 0);
    // 裝成 App 的人多半是切回來，不是重新打開
    document.addEventListener('visibilitychange', () => ask(AWAY_MS));
}

/** 玩家自己來問 */
export async function checkForUpdate(): Promise<void> {
    const r = await registration();
    // 沒有離線快取的瀏覽器，重新載入就是最新的
    if (!r?.active) return location.reload();
    edition.value = 'asking';
    try {
        await r.update();
    } catch {
        edition.value = 'offline';
        return;
    }
    const fresh = r.installing;
    if (r.waiting) edition.value = 'ready';
    else if (!fresh) edition.value = 'latest';
    else {
        fresh.addEventListener('statechange', () => {
            if (fresh.state === 'installed') edition.value = 'ready';
            else if (fresh.state === 'redundant') edition.value = 'offline';
        });
    }
}

export async function swapEdition(): Promise<void> {
    edition.value = 'swapping';
    const fresh = (await registration())?.waiting;
    // 另一個分頁已經換好了
    if (!fresh) return location.reload();
    // 第一次來的那一頁還不歸離線快取管，等不到「換人管」的通知，所以看新版自己的狀態
    fresh.addEventListener('statechange', () => {
        if (fresh.state === 'activated') location.reload();
    });
    fresh.postMessage({ type: 'SKIP_WAITING' });
}
