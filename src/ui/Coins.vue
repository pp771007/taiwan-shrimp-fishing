<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { useSession } from '../app/session.ts';
import Icon from './Icon.vue';
import { money } from './text.ts';

const { g, incoming, onFrame } = useSession();
/** 還在飛過來的先不算 */
const coins = computed(() => g.value.save.coins - incoming.value.coins);
const shown = ref(coins.value);
const bump = ref(0);
const ROLL_S = 0.45;
let from = shown.value;
let left = 0;
watch(
    coins,
    (now, before) => {
        if (now > before) bump.value++;
        from = shown.value;
        left = ROLL_S;
    },
);
/** 數字用跑的，看得出多了還是少了；不管差多少都同時跑完，停下來才讀得準 */
const roll = (dt: number) => {
    if (left <= 0) return;
    left = Math.max(0, left - dt);
    const goal = coins.value;
    shown.value = goal + (from - goal) * (left / ROLL_S) ** 3;
};
onFrame.add(roll);
onUnmounted(() => onFrame.delete(roll));
</script>

<template>
    <span :key="bump" class="led cash" data-bag="coin" :class="{ bump }"><Icon name="coin" />{{ money(shown) }}</span>
</template>

<style scoped>
.bump { animation: bump 0.4s; }
@keyframes bump { 35% { transform: scale(1.14); } }
</style>
