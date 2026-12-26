<script setup lang="ts">
import { useSession } from '../app/session.ts';
import Icon from './Icon.vue';

const s = useSession();
const settings = () => {
    s.audio.wake();
    s.sheet.value = 'settings';
};
</script>

<template>
    <div class="title">
        <button class="bare corner" aria-label="設定" @click="settings"><Icon name="gear" /></button>
        <button class="btn red enter" @click="s.enter()"><i class="bulbs" />進場</button>
    </div>
</template>

<style scoped>
.title { position: absolute; inset: 0; }
.corner { position: absolute; top: var(--edge-t); right: var(--edge-r); }
.enter {
    position: absolute;
    left: 50%;
    bottom: max(9%, var(--edge-b));
    width: min(68%, 290px);
    min-height: 92px;
    translate: -50% 0;
    font-size: 42px;
    letter-spacing: 0.2em;
    text-indent: 0.2em;
}
.enter::before { border-width: 13px; }
.enter::after { inset: 18px; }
/* 招牌邊上一圈會跑的燈泡 */
.bulbs {
    --on: radial-gradient(circle, #fff 0 1.6px, #ffc21f 2.4px 3.6px, rgb(255 170 20 / 0.35) 4.2px, transparent 6px);
    position: absolute;
    inset: 0;
    background: var(--on) 0 0 / 26px 13px repeat-x, var(--on) 13px 100% / 26px 13px repeat-x, var(--on) 0 13px / 13px 26px repeat-y, var(--on) 100% 0 / 13px 26px repeat-y;
    animation: chase 0.9s steps(2, jump-none) infinite;
}
@keyframes chase { to { background-position: 13px 0, 0 100%, 0 0, 100% 13px; } }
@media (prefers-reduced-motion: reduce) { .bulbs { animation: none; } }
</style>
