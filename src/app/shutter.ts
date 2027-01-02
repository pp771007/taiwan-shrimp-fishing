/** 開店前鐵捲門上的進度條。檔案還沒抓完的那一段在 `index.html` 裡自己跑，這裡接著走到滿 */

/** 抓檔案佔整條的多少：跟 `index.html` 裡的一樣 */
const FILES = 0.2;
/** 第一次來的時候每一步大約佔多久：電腦和放慢 4 倍的手機量出來的，取中間 */
const STEPS = { shop: 48, brew: 27, paint: 10, photos: 15 } as const;
export type Step = keyof typeof STEPS;
const WHOLE = Object.values(STEPS).reduce((sum, n) => sum + n, 0);
/** 還不知道這台多快的時候，先當後面全部要這麼久：照慢的手機，快的會提早跳下一步，不會停著 */
const GUESS_MS = 9000;
const FULL_MS = 200;

const door = document.getElementById('shutter')!;
const fill = door.querySelector<HTMLElement>('.bar b')!;
let done = 0;
let heading = 0;
let began = 0;

function slide(to: number, ms: number): void {
    fill.style.transitionDuration = `${Math.round(ms)}ms`;
    fill.style.transform = `translateX(${((to - 1) * 100).toFixed(2)}%)`;
}
/** 等瀏覽器把這一格畫出去。分頁在背景的時候沒有人會畫，不等 */
const painted = () => new Promise<void>((go) => {
    if (document.hidden) setTimeout(go);
    else requestAnimationFrame(() => setTimeout(go));
});

/**
 * 要開始做下一步了（`part`：只做其中的幾成）。捏模型的時候程式整個卡住，不能一格一格改長度，
 * 所以先叫它慢慢滑向這一步的終點，滑動是瀏覽器自己做的，不會跟著停。要滑多久照前面幾步的快慢估
 */
export async function next(step: Step, part = 1): Promise<void> {
    const now = performance.now();
    began ||= now;
    done = heading;
    const share = (STEPS[step] / WHOLE) * part;
    heading = done + share;
    slide(FILES + (1 - FILES) * heading, share * (done ? (now - began) / done : GUESS_MS));
    await painted();
}

/** 都好了：走到滿，把門捲上去 */
export async function rollUp(): Promise<void> {
    slide(1, FULL_MS);
    // 第一格要編譯所有材質，等它真的畫出來再拉開
    await painted();
    await painted();
    door.classList.add('up');
    door.addEventListener('transitionend', (e) => {
        if (e.target === door) door.remove();
    });
}

/** 這台開不了 */
export function jam(): void {
    door.classList.add('broken');
}
