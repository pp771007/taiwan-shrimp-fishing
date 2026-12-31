import { createApp } from 'vue';
import { SESSION, Session } from './app/session.ts';
import { fillAttic, unpackAttic } from './app/attic.ts';
import { attachBack } from './app/back.ts';
import { attachGestures } from './app/gestures.ts';
import { attachStroll } from './app/strolling.ts';
import { watchForUpdate } from './pwa.ts';
import App from './ui/App.vue';
// 要在 skin.css 前面：同名的字型後宣告的先查，常用字那包沒有的才輪到這些
import './ui/name-font.css';
import './ui/skin.css';
import './ui/looks.css';
import { loadFonts } from './world/signs.ts';

const shutter = document.getElementById('shutter')!;
const stage = document.getElementById('stage') as HTMLCanvasElement;

async function open(): Promise<void> {
    await Promise.all([loadFonts(), unpackAttic()]);
    const session = new Session(stage);
    attachGestures(session, stage);
    attachStroll(session, stage);
    attachBack(session);
    watchForUpdate();
    createApp(App).provide(SESSION, session).mount('#app');
    await session.prepare();
    session.start();
    fillAttic();
    window.addEventListener('resize', () => session.world.resize());
    document.addEventListener('visibilitychange', () => {
        session.audio.pause(document.hidden);
        if (document.hidden) session.away();
        // 回來的時候也寫一次：另一個分頁玩過的話，這裡馬上會知道
        session.persist();
    });
    window.addEventListener('pagehide', () => session.persist());
    // 第一格要編譯所有材質，等它真的畫出來再拉開鐵門
    requestAnimationFrame(() => requestAnimationFrame(() => shutter.classList.add('up')));
    shutter.addEventListener('transitionend', () => shutter.remove());
    if (import.meta.env.DEV) Object.assign(window, { session });
}

open().catch((e: unknown) => {
    shutter.classList.add('broken');
    throw e;
});
