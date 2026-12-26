/** 離線也能玩。新版先在背景下載好，人在標題畫面時才換過去，不會釣到一半重新整理 */
import { watch } from 'vue';
import { registerSW } from 'virtual:pwa-register';
import type { Session } from './app/session.ts';

const CHECK_MS = 60 * 60 * 1000;

export function watchForUpdate(session: Session): void {
    if (import.meta.env.DEV) return;
    let ready = false;
    const swap = () => {
        if (ready && session.screen.value === 'title' && !session.sheet.value) void update(true);
    };
    const update = registerSW({
        onNeedRefresh() {
            ready = true;
            swap();
        },
        onRegisteredSW(_url, registration) {
            if (registration) window.setInterval(() => void registration.update().catch(() => undefined), CHECK_MS);
        },
    });
    watch([session.screen, session.sheet], swap);
}
