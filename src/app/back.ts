/** 手機的返回鍵：先關紙，再一層一層往外走，在標題才真的離開 */
import type { Session } from './session.ts';

export function attachBack(session: Session): void {
    const { screen, sheet, modal } = session;
    history.pushState(null, '');
    window.addEventListener('popstate', () => {
        if (screen.value === 'title' && !sheet.value) {
            history.back();
            return;
        }
        history.pushState(null, '');
        if (modal.value) return;
        if (sheet.value) sheet.value = null;
        else if (screen.value === 'fish') sheet.value = 'time';
        else if (screen.value === 'seats') session.toCounter();
        else if (screen.value === 'counter') session.toTitle();
    });
}
