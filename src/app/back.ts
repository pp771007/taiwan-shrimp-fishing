/** 手機的返回鍵、鍵盤的 Esc：先關紙，再一層一層往外走，在標題才真的離開 */
import { watch } from 'vue';
import type { Session } from './session.ts';

export function stepBack(session: Session): void {
    const { screen, sheet, modal } = session;
    if (modal.value) return;
    if (sheet.value) sheet.value = null;
    else if (screen.value === 'fish') session.away();
    else if (screen.value === 'seats' || screen.value === 'chore') session.toCounter();
    else if (screen.value === 'counter') session.toTitle();
    else if (screen.value === 'claw') session.leaveClaw();
    else session.leaving?.();
}

export function attachBack(session: Session): void {
    const { screen, sheet } = session;
    let guarded = false;
    // 玩家點了東西才墊一層：一開網頁就墊的，瀏覽器按返回時會直接跳過
    const guard = () => {
        if (guarded || (screen.value === 'title' && !sheet.value)) return;
        guarded = true;
        history.pushState(null, '');
    };
    watch([screen, sheet], guard, { flush: 'sync' });
    window.addEventListener('popstate', () => {
        guarded = false;
        stepBack(session);
        guard();
    });
}
