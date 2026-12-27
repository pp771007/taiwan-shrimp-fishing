<script setup lang="ts">
import { onUnmounted, useTemplateRef } from 'vue';
import { useSession, type Guide } from '../app/session.ts';
import Icon from './Icon.vue';

/** 第一次要做的動作，有隻手在浮標旁邊做給他看。手按下去，真的竿子會跟著動 */
const { guide, byKey, world, onFrame } = useSession();
const box = useTemplateRef<HTMLElement>('box');
/** 一輪幾秒、哪一段是按著的 */
const BEATS: Record<Guide, { s: number; down: readonly [number, number] }> = {
    drag: { s: 3, down: [0.45, 2.15] },
    tap: { s: 1.4, down: [0.5, 0.72] },
    hold: { s: 1.7, down: [0.35, 1.5] },
    release: { s: 1.1, down: [0, 0.4] },
};
/** 示範拖曳：一秒拖幾像素，去一趟、回一趟 */
const DRAG_PX_S = { x: 62, y: -34 };
let t = 0;
let way = 1;
let was: Guide | null = null;

const stop = () => {
    world.nudge = 0;
    world.showing = false;
};
const draw = (dt: number) => {
    const { value: kind } = guide;
    const el = box.value!;
    if (kind !== was) {
        was = kind;
        t = 0;
        stop();
        el.hidden = !kind;
    }
    if (!kind) return;
    const { s, down } = BEATS[kind];
    t += dt;
    if (t > s) {
        t -= s;
        way = -way;
    }
    const on = t > down[0] && t < down[1];
    if (kind === 'drag') {
        // 用鍵盤的人自己正在推，不要跟他搶
        world.showing = on && !byKey.value;
        if (world.showing && t > down[0] + 0.25 && t < down[1] - 0.25) world.drag(DRAG_PX_S.x * way * dt, DRAG_PX_S.y * way * dt);
    } else if (kind !== 'release') world.nudge = on ? 1 : 0;
    const { x, y } = world.focus();
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    el.className = `guide ${kind}${on ? ' on' : ''}`;
};
onFrame.add(draw);
onUnmounted(() => {
    onFrame.delete(draw);
    stop();
});
</script>

<template>
    <div ref="box" class="guide" hidden aria-hidden="true">
        <i />
        <template v-if="byKey"><kbd class="arrows">方向鍵</kbd><kbd>空白鍵</kbd></template>
        <Icon v-else name="hand" />
    </div>
</template>

<style scoped>
.guide { position: absolute; top: 0; left: 0; pointer-events: none; }
.guide[hidden] { display: none; }
/* 指尖對著浮標旁邊，不要蓋住浮標 */
.guide > * { position: absolute; }
.icon { top: 4px; left: -92px; width: 72px; height: 72px; rotate: 24deg; transform-origin: 40% 10%; filter: drop-shadow(0 4px 5px rgb(0 0 0 / 0.4)); transition: translate 0.16s ease-out, scale 0.16s ease-out; translate: -10px 14px; }
.on .icon { translate: 0 0; scale: 0.9; }
i { top: -16px; left: -62px; width: 40px; height: 40px; border: 4px solid #fff; border-radius: 50%; opacity: 0; scale: 0.4; transition: scale 0.2s ease-out, opacity 0.12s; }
.on i { opacity: 1; scale: 1; }
/* 瞄準是手指推著水面上的圈走 */
.drag .icon { top: 0; left: -30px; rotate: 0deg; }
.drag i { top: -20px; left: -20px; }
kbd { top: 22px; right: 26px; height: 50px; padding: 0 14px; font-size: 21px; transition: translate 0.1s, border-width 0.1s; }
.on kbd { border-bottom-width: 3px; translate: 0 3px; }
.guide:has(kbd) i { display: none; }
/* 瞄準：先推到想要的地方，再按空白鍵 */
.arrows, .drag.on kbd:not(.arrows) { visibility: hidden; }
.drag.on .arrows { visibility: visible; }
</style>
