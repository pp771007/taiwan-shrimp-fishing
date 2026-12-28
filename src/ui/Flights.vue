<script setup lang="ts">
import { useSession, type Flight } from '../app/session.ts';
import Icon from './Icon.vue';

/** 領到的東西飛進該去的地方：錢進右上角，飲料進下面那顆飲料鈕。飛到了數字才跳 */
const s = useSession();
const { flights } = s;
const FLY_MS = 560;
const GAP_MS = 110;
/** 還沒走到那個畫面，沒有地方可以飛：往下收進口袋 */
const POCKET_PX = 60;
const vFly = {
    mounted(el: HTMLElement, { value: f }: { value: Flight }) {
        const bag = document.querySelector(`[data-bag="${f.bag}"]`)?.getBoundingClientRect();
        const to = bag?.width ? { x: bag.x + bag.width / 2, y: bag.y + bag.height / 2 } : { x: innerWidth / 2, y: innerHeight + POCKET_PX };
        const at = (x: number, y: number, scale: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const fly = el.animate(
            [{ transform: at(f.x, f.y, 1) }, { transform: at(f.x, f.y - 26, 1.18), offset: 0.28, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)' }, { transform: at(to.x, to.y, 0.4) }],
            { duration: still ? 1 : FLY_MS, delay: still ? 0 : f.nth * GAP_MS, fill: 'both' },
        );
        fly.onfinish = () => s.landed(f);
    },
};
</script>

<template>
    <span v-for="f in flights" :key="f.key" v-fly="f" class="flight"><Icon :name="f.icon" /></span>
</template>

<style scoped>
.flight { position: fixed; top: 0; left: 0; z-index: 3; will-change: transform; pointer-events: none; }
.flight .icon { display: block; width: 74px; height: 74px; filter: drop-shadow(0 4px 5px rgb(0 0 0 / 0.4)); }
</style>
