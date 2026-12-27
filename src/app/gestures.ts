/**
 * 一根拇指玩到底：
 * 還沒下竿 → 拖著瞄準、放開下竿；等蝦 → 點一下抖竿、按住繃線、往上滑揚竿；拉扯 → 按住拉、放開鬆、牠往旁邊跑就往反方向帶；上岸 → 點一下收。
 */
import { rigOf } from '../engine/balance.ts';
import { LEAN_ENOUGH, doingOf } from '../engine/fishing.ts';
import { stepBack } from './back.ts';
import type { Session } from './session.ts';

/** 按超過這麼久算「按住」。Android 的長按是 400–500 毫秒，這裡只要跟快點分得開，手感要快 */
const TAP_MS = 180;
/** 往上滑：在這段時間裡移動這麼多。約一個拇指寬的三分之一 */
const SWIPE_MS = 220;
const SWIPE_PX = 34;
const KEY_AIM_PX = 420;
/** 往旁邊帶到底要移多少：拇指不用離開原本的位置，指節轉一下就到 */
const LEAN_PX = 60;
/** 手指貼著螢幕邊邊的話，從這裡開始算，不然往那一邊沒地方帶 */
const LEAN_EDGE_PX = LEAN_PX * LEAN_ENOUGH + 2;
const offEdge = (x: number) => Math.max(LEAN_EDGE_PX, Math.min(window.innerWidth - LEAN_EDGE_PX, x));

export function attachGestures(session: Session, stage: HTMLElement): void {
    const { world } = session;
    let finger: number | null = null;
    let x = 0;
    let y = 0;
    let downAt = 0;
    let trail: { t: number; x: number; y: number }[] = [];
    let holdTimer = 0;
    /** 從哪裡開始算「往旁邊帶」 */
    let leanFrom = 0;
    /** 這一次按下去已經揚過竿了 */
    let struck = false;
    let pressed = false;
    const keys = new Set<string>();

    const playing = () => session.screen.value === 'fish' && !session.paused;
    const fishing = () => session.game.fishing;

    const running = () => {
        const { fight } = fishing();
        return fight !== null && doingOf(fight) === 'run';
    };

    const press = () => {
        pressed = true;
        struck = false;
        downAt = performance.now();
        const f = fishing();
        // 帶到一半放開再按，不用重新帶
        leanFrom = offEdge(x) - f.lean * LEAN_PX;
        if (f.phase === 'ready') world.aiming = true;
        else if (f.phase === 'fight') f.setHold(true);
        else if (f.phase === 'soak' || f.phase === 'bite') {
            window.clearTimeout(holdTimer);
            holdTimer = window.setTimeout(() => {
                const now = fishing();
                if (pressed && (now.phase === 'soak' || now.phase === 'bite')) now.setHold(true);
            }, TAP_MS);
        }
    };
    const lift = () => {
        if (!pressed) return;
        pressed = false;
        window.clearTimeout(holdTimer);
        const f = fishing();
        const held = performance.now() - downAt;
        if (world.aiming) {
            world.aiming = false;
            const steady = rigOf(session.game.save.rig).balance && held >= 750;
            if (steady) session.learn('balance');
            session.game.cast(world.aim.x, world.aim.z, held);
        } else if (f.phase === 'landed') {
            // 拉上岸那一下還按著的手指放開不算，要另外再點
            if (downAt > (session.card.value?.at ?? 0)) session.stow();
        }
        else if (f.phase === 'soak' && !struck && held < TAP_MS) f.jig();
        f.setHold(false);
    };
    /** 放開了，但畫面已經不是在釣：只把狀態清掉，不算一個動作 */
    const drop = () => {
        pressed = false;
        world.aiming = false;
        window.clearTimeout(holdTimer);
    };
    const strike = (side: number) => {
        struck = true;
        window.clearTimeout(holdTimer);
        fishing().strike(side);
    };

    stage.addEventListener('pointerdown', (e) => {
        session.audio.wake();
        if (finger !== null || e.button > 0) return;
        session.byKey.value = false;
        finger = e.pointerId;
        stage.setPointerCapture(e.pointerId);
        x = e.clientX;
        y = e.clientY;
        trail = [{ t: performance.now(), x, y }];
        if (playing()) press();
    });
    stage.addEventListener('pointermove', (e) => {
        if (e.pointerId !== finger) return;
        const dx = e.clientX - x;
        const dy = e.clientY - y;
        x = e.clientX;
        y = e.clientY;
        if (session.screen.value === 'seats' || session.screen.value === 'look') {
            world.drag(dx, dy);
            return;
        }
        if (!playing()) return;
        const { phase } = fishing();
        if (phase === 'fight') {
            fishing().lean = Math.max(-1, Math.min(1, (x - leanFrom) / LEAN_PX));
            return;
        }
        if (phase === 'ready') {
            // 收線時手指就先放上來了，線一回來直接接著瞄準
            if (pressed && !world.aiming && !struck) press();
            if (world.aiming) world.drag(dx, dy);
            return;
        }
        if ((phase !== 'soak' && phase !== 'bite') || struck) return;
        const now = performance.now();
        trail.push({ t: now, x, y });
        while (trail.length > 1 && now - trail[0]!.t > SWIPE_MS) trail.shift();
        const low = trail.reduce((a, b) => (b.y > a.y ? b : a));
        if (low.y - y < SWIPE_PX) return;
        const lean = (x - low.x) / (low.y - y);
        strike(Math.abs(lean) > 0.45 ? Math.sign(lean) : 0);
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
            const { phase } = fishing();
            if (e.key === 'ArrowUp' && !e.repeat && (phase === 'soak' || phase === 'bite')) strike((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0));
        } else if (e.key === ' ' || e.key === 'Enter') {
            // 焦點留在剛按過的按鈕上時，空白鍵不可以又去按它
            e.preventDefault();
            session.audio.wake();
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
        world.aimHeld = world.aiming ? performance.now() - downAt : 0;
        if (!playing()) return;
        const f = fishing();
        // 揚竿之後手指沒離開，就當作繼續拉
        if (pressed && f.phase === 'fight' && !f.holding && f.phaseT < 120) f.setHold(true);
        if (f.fight) {
            // 牠要往旁邊跑之前手指在哪，就從哪裡開始算
            if (!running()) {
                leanFrom = offEdge(x);
                f.lean = 0;
            }
            const side = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
            if (side) f.lean = side;
        }
        if (keys.size && f.phase === 'ready') {
            const step = KEY_AIM_PX * dt;
            world.drag(((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * step, ((keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0)) * step);
        }
    });
}
