<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue';
import { useSession } from '../app/session.ts';
import Icon from './Icon.vue';
import { money } from './text.ts';

const { g, onFrame } = useSession();
const shown = ref(g.value.save.coins);
const bump = ref(0);
watch(
    () => g.value.save.coins,
    (now, before) => {
        if (now > before) bump.value++;
    },
);
/** 數字用跑的，看得出多了還是少了 */
const roll = (dt: number) => {
    const goal = g.value.save.coins;
    if (shown.value === goal) return;
    const next = shown.value + (goal - shown.value) * Math.min(1, dt * 9);
    shown.value = Math.abs(goal - next) < 1 ? goal : next;
};
onFrame.add(roll);
onUnmounted(() => onFrame.delete(roll));
</script>

<template>
    <span :key="bump" class="chip coins" :class="{ bump }"><Icon name="coin" />{{ money(shown) }}</span>
</template>

<style scoped>
.coins { font-variant-numeric: tabular-nums; }
.bump { animation: bump 0.4s; }
@keyframes bump { 35% { transform: scale(1.14); } }
</style>
