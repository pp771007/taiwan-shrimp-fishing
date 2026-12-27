/** 裝成 App：叫得出安裝視窗的瀏覽器直接叫，其他的告訴玩家在他那個瀏覽器要按哪裡 */
import { ref } from 'vue';

/** Chrome 系列才有，TypeScript 的型別庫沒有收 */
interface InstallPrompt extends Event {
    prompt(): Promise<unknown>;
}

/**
 * 要玩家自己按的是哪一種。
 * apple、mac：分享或檔案選單；chat：LINE、臉書裡面開的網頁裝不了；menu：瀏覽器選單；other：這個瀏覽器不能裝
 */
export type InstallWay = 'apple' | 'mac' | 'chat' | 'menu' | 'other';

export function installWay(ua: string, touch: boolean): InstallWay {
    if (/\bLine\/|FBA[NV]|Instagram|MicroMessenger|; wv\)/.test(ua)) return 'chat';
    // iPad 說自己是 Mac，但 Mac 沒有觸控
    if (/iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && touch)) return 'apple';
    if (/Android|Chrome\//.test(ua)) return 'menu';
    return /Macintosh.*Safari\//.test(ua) ? 'mac' : 'other';
}

export const way = installWay(navigator.userAgent, navigator.maxTouchPoints > 1);
/** 裝好的 App（或換過去的瀏覽器）讀不到這裡的進度，要自己帶過去 */
export const apart = way !== 'menu';
/** 現在就是從桌面圖示打開的 */
export const inApp = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export const installed = ref(false);
let ready: InstallPrompt | null = null;

// 載入時就要聽：瀏覽器只通知一次，等玩家打開設定才聽就錯過了
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ready = e as InstallPrompt;
});
window.addEventListener('appinstalled', () => {
    installed.value = true;
});

/** 叫出瀏覽器的安裝視窗；叫不出來回 false */
export function askInstall(): boolean {
    if (!ready) return false;
    // 一個通知只能用一次，按了取消瀏覽器會再給新的
    void ready.prompt();
    ready = null;
    return true;
}
