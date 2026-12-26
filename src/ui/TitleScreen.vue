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
        <button class="chip round corner" aria-label="設定" @click="settings"><Icon name="gear" /></button>
        <button class="btn red enter" @click="s.enter()">進場</button>
    </div>
</template>

<style scoped>
.title { position: absolute; inset: 0; }
.corner { position: absolute; top: var(--edge-t); right: var(--edge-r); }
.enter {
    position: absolute;
    left: 50%;
    bottom: max(9%, var(--edge-b));
    width: min(66%, 280px);
    min-height: 76px;
    translate: -50% 0;
    border-radius: 40px;
    font-size: 34px;
    letter-spacing: 0.18em;
    text-indent: 0.18em;
    animation: call 2.6s ease-in-out infinite;
}
@keyframes call { 50% { scale: 1.035; } }
</style>
