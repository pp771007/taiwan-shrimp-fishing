/**
 * 一根拇指，只有兩個動作：
 * 拖 → 竿子要去哪，放開就下竿；按 → 揚竿、拉，放開就鬆。等蝦的時候點一下是收竿，上岸了點一下是收。
 */
import { stepBack } from './back.ts';
import type { Session } from './session.ts';

/** 按不到這麼久算「點一下」。Android 的長按從 400 毫秒起算 */
const TAP_MS = 400;
/** 剛落水、蝦剛放開餌，這麼久以內按下去的不算收竿：多半是下竿連點的第二下，或是想揚竿慢了一步 */
const REEL_AFTER_MS = 800;
/** 等蝦的時候拖這麼遠，才算要換位置：點一下的時候手指本來就會滑個幾像素 */
const MOVE_PX = 28;
const KEY_AIM_PX = 420;

export function attachGestures(session: Session, stage: HTMLElement): void {
    const { world } = session;
    let finger: number | null = null;
    let x = 0;
    let y = 0;
    let downAt = 0;
    let from = { x: 0, y: 0 };
    /** 這一次按下去已經揚過竿了：放開之前不可以又變成瞄準 */
    let struck = false;
    let pressed = false;
    /** 這一下是在等蝦等了一陣子之後才按的，放開可以收竿 */
    let reeling = false;
    /** 紙才剛收掉就按下來的：多半是連點的第二下。拖出去才算要下竿 */
    let hasty = false;
    const keys = new Set<string>();

    const playing = () => session.screen.value === 'fish' && !session.paused;
    const fishing = () => session.game.fishing;

    const press = () => {
        if (session.finale.value) {
            session.skipFinale();
            return;
        }
        if (session.scold.value) {
            session.skipScold();
            return;
        }
        if (session.owed || session.ruling) return;
        pressed = true;
        struck = false;
        downAt = performance.now();
        from = { x, y };
        const f = fishing();
        reeling = f.phase === 'soak' && f.phaseT >= REEL_AFTER_MS;
        if (f.phase === 'ready') world.aiming = true;
        else if (f.phase === 'bite') {
            struck = true;
            f.strike();
        }
        // 勾到了不用放手，按著就是在拉
        if (f.fight) f.setHold(true);
    };
    const lift = () => {
        if (!pressed) return;
        pressed = false;
        const f = fishing();
        const held = performance.now() - downAt;
        if (world.aiming) {
            world.aiming = false;
            if (!hasty || Math.hypot(x - from.x, y - from.y) > MOVE_PX) session.game.cast(world.aim.x, world.aim.z);
        } else if (f.phase === 'landed') {
            // 拉上岸那一下還按著的手指放開不算，要另外再點
            if (downAt > (session.card.value?.at ?? 0)) session.stow();
        }
        else if (f.phase === 'soak' && reeling && held < TAP_MS) f.reel();
        f.setHold(false);
    };
    /** 放開了，但畫面已經不是在釣：只把狀態清掉，不算一個動作 */
    const drop = () => {
        pressed = false;
        world.aiming = false;
    };

    stage.addEventListener('pointerdown', (e) => {
        session.audio.wake();
        if (finger !== null || e.button > 0) return;
        session.byKey.value = false;
        finger = e.pointerId;
        stage.setPointerCapture(e.pointerId);
        x = e.clientX;
        y = e.clientY;
        hasty = session.taps.blocks(e.timeStamp);
        if (playing()) press();
    });
    stage.addEventListener('pointermove', (e) => {
        if (e.pointerId !== finger) return;
        const dx = e.clientX - x;
        const dy = e.clientY - y;
        x = e.clientX;
        y = e.clientY;
        if (session.screen.value === 'look') {
            world.drag(dx, dy);
            return;
        }
        if (!playing()) return;
        const { phase } = fishing();
        if (phase === 'ready') {
            // 收線時手指就先放上來了，線一回來直接接著瞄準
            if (pressed && !world.aiming && !struck) press();
            if (world.aiming) world.drag(dx, dy);
            return;
        }
        if (pressed && !struck && phase === 'soak' && Math.hypot(x - from.x, y - from.y) > MOVE_PX) fishing().reel();
    });
    const up = (e: PointerEvent) => {
        if (e.pointerId !== finger) return;
        finger = null;
        if (playing()) lift();
        else drop();
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', (e) => {
        if (e.pointerId !== finger) return;
        // 被系統手勢搶走的不算放開，不然會莫名其妙下竿
        finger = null;
        drop();
        fishing().setHold(false);
    });
    stage.addEventListener('contextmenu', (e) => e.preventDefault());

    for (const kind of ['click', 'input']) window.addEventListener(kind, () => world.touched(), true);

    /** 剛用 Tab 選到一個按鈕，接下來那一下是要按它，不是要下竿 */
    let picking = false;
    window.addEventListener('keydown', (e) => {
        const picked = picking && e.target instanceof HTMLButtonElement;
        picking = e.key === 'Tab' || (picking && e.key === 'Shift');
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        if (e.key === 'Escape') {
            stepBack(session);
            return;
        }
        if (!playing() || (picked && (e.key === ' ' || e.key === 'Enter'))) return;
        if (e.key.startsWith('Arrow') || e.key === ' ') session.byKey.value = true;
        if (e.key.startsWith('Arrow')) {
            e.preventDefault();
            keys.add(e.key);
            if (!e.repeat) fishing().reel();
        } else if (e.key === ' ' || e.key === 'Enter') {
            // 焦點留在剛按過的按鈕上時，空白鍵不可以又去按它
            e.preventDefault();
            session.audio.wake();
            hasty = false;
            if (!e.repeat) press();
        }
    });
    window.addEventListener('keyup', (e) => {
        keys.delete(e.key);
        if (e.key !== ' ' && e.key !== 'Enter') return;
        if (playing()) lift();
        else drop();
    });
    window.addEventListener('blur', () => {
        keys.clear();
        drop();
        fishing().setHold(false);
    });

    session.onFrame.add((dt) => {
        if (!playing()) return;
        if (keys.size && fishing().phase === 'ready') {
            const step = KEY_AIM_PX * dt;
            world.drag(((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * step, ((keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0)) * step);
        }
    });
}
