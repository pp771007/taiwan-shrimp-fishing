<script setup lang="ts">
import { onMounted, onUnmounted, shallowRef, watch } from 'vue';

/** 搖桿，中間是一顆浮標：推得淺走得慢。電腦上方向鍵或 WASD 一樣。`drag`：按在外面的手指離按下去的地方多遠（像素）。`push` 給的 `x`、`y`：畫面的右、上是正的 */
const { drag = null } = defineProps<{ drag?: { x: number; y: number } | null }>();
const emit = defineEmits<{ push: [x: number, y: number] }>();
/** 浮標最多離開正中間多遠（像素） */
const REACH = 34;
/** 手指放著不動也會有一點點偏：推超過這麼多才算 */
const DEAD = 0.18;
const KEYS: Readonly<Record<string, readonly [number, number]>> = {
    KeyW: [0, 1], ArrowUp: [0, 1],
    KeyS: [0, -1], ArrowDown: [0, -1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0],
    KeyD: [1, 0], ArrowRight: [1, 0],
};
const knob = shallowRef({ x: 0, y: 0 });
let finger: number | null = null;
const pressed = new Set<string>();

const push = (x: number, y: number) => {
    const far = Math.hypot(x, y);
    const k = far > 1 ? 1 / far : 1;
    knob.value = { x: x * k * REACH, y: -y * k * REACH };
    emit('push', far < DEAD ? 0 : x * k, far < DEAD ? 0 : y * k);
};
const follow = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    push((e.clientX - box.left - box.width / 2) / REACH, -(e.clientY - box.top - box.height / 2) / REACH);
};
const down = (e: PointerEvent) => {
    if (finger !== null) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    finger = e.pointerId;
    follow(e);
};
const stop = () => {
    finger = null;
    pressed.clear();
    push(0, 0);
};
watch(() => drag, (now) => (now ? push(now.x / REACH, -now.y / REACH) : finger === null && stop()), { flush: 'sync' });
const release = (e: PointerEvent) => {
    if (e.pointerId === finger) stop();
};
const key = (e: KeyboardEvent) => {
    if (!KEYS[e.code]) return;
    // 放開一律要算數：走到一半碰到 Ctrl，不能停不下來
    if (e.type === 'keyup') pressed.delete(e.code);
    else if (e.ctrlKey || e.metaKey || e.altKey) return;
    else pressed.add(e.code);
    e.preventDefault();
    push(...[...pressed].reduce<[number, number]>(([x, y], code) => [x + KEYS[code]![0], y + KEYS[code]![1]], [0, 0]));
};
onMounted(() => {
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    window.addEventListener('blur', stop);
});
onUnmounted(() => {
    window.removeEventListener('keydown', key);
    window.removeEventListener('keyup', key);
    window.removeEventListener('blur', stop);
});
</script>

<template>
    <div class="pad" aria-hidden="true" @pointerdown="down" @pointermove="follow" @pointerup="release" @pointercancel="release">
        <i :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }" />
    </div>
</template>

<style scoped>
.pad {
    display: grid;
    place-items: center;
    width: 116px;
    height: 116px;
    border: 3px solid rgb(255 250 235 / 0.75);
    border-radius: 50%;
    background: radial-gradient(rgb(20 40 34 / 0.2) 30%, rgb(20 40 34 / 0.5));
    box-shadow: 0 0 0 2.5px rgb(42 29 24 / 0.55), inset 0 0 0 2px rgb(42 29 24 / 0.35);
    pointer-events: auto;
    touch-action: none;
}
/* 從上面看下去的浮標：紅頭、白圈 */
i { width: 54px; height: 54px; border: 2.5px solid var(--ink); border-radius: 50%; background: radial-gradient(circle at 36% 28%, rgb(255 255 255 / 0.85) 0 7%, transparent 26%), radial-gradient(circle, #ff4a2e 0 42%, var(--ink) 43% 47%, #fffdf0 48%); box-shadow: 0 4px 7px rgb(0 0 0 / 0.45); }
</style>
