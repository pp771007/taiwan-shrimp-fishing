/** 選位子的手勢，在店裡走的時候才管：拖一下轉鏡頭、兩指（滾輪）拉近拉遠、點地上走過去 */
import type { Session } from './session.ts';

/** 按下去到放開不超過這麼久、沒移動這麼多，才算點一下（Android `ViewConfiguration` 的 tap timeout 與 touch slop 放寬一點） */
const TAP = { ms: 350, px: 10 };

export function attachStroll(session: Session, stage: HTMLElement): void {
    const { world } = session;
    const fingers = new Map<number, { x: number; y: number }>();
    let press: { id: number; x: number; y: number; at: number } | null = null;
    const here = () => session.screen.value === 'seats';
    const spread = () => {
        const [a, b] = [...fingers.values()];
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };

    /** 底下那張紙擋不住拖曳（右手拇指就在那裡），但點在紙上不算點地板 */
    const onPaper = (x: number, y: number) => [...document.querySelectorAll('.seats .paper')].some((p) => {
        const r = p.getBoundingClientRect();
        return x > r.left && x < r.right && y > r.top && y < r.bottom;
    });

    stage.addEventListener('pointerdown', (e) => {
        if (!here() || e.button > 0) return;
        stage.setPointerCapture(e.pointerId);
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        press = fingers.size === 1 && !onPaper(e.clientX, e.clientY) ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
        world.stroll.grab();
    });
    stage.addEventListener('pointermove', (e) => {
        const finger = fingers.get(e.pointerId);
        if (!finger || !here()) return;
        const before = spread();
        const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
        Object.assign(finger, { x: e.clientX, y: e.clientY });
        if (fingers.size === 1) world.stroll.turn(dx, dy, e.pointerType === 'mouse' ? 'mouse' : 'touch');
        else if (before && spread()) world.stroll.zoom(before / spread());
    });
    const up = (e: PointerEvent) => {
        if (!fingers.delete(e.pointerId)) return;
        if (!fingers.size) world.stroll.release();
        if (press?.id !== e.pointerId) return;
        const { x, y, at } = press;
        press = null;
        if (e.type !== 'pointerup' || !here() || e.timeStamp - at > TAP.ms || Math.hypot(e.clientX - x, e.clientY - y) > TAP.px) return;
        session.audio.play('tap');
        world.tap(e.clientX, e.clientY);
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('wheel', (e) => {
        if (!here()) return;
        e.preventDefault();
        world.stroll.wheel(e.deltaY);
    }, { passive: false });
    world.stroll.onStep = () => session.audio.play('step');
    world.stroll.onArrive = (place) => session.visit(place);
}
