<script setup lang="ts">
import { computed } from 'vue';
import { BAIT_ICONS, DRINK_ICONS, HOOK_ICONS, ICONS, RIG_ICONS, ROD_ICONS } from './icons.ts';

/** `name` 用「種類:代號」取裝備與飲料的圖，例如 bait:liver；其他直接給名字 */
const props = defineProps<{ name: string }>();
const SETS: Record<string, Record<string, string>> = { bait: BAIT_ICONS, drink: DRINK_ICONS, rod: ROD_ICONS, hook: HOOK_ICONS, rig: RIG_ICONS };
const art = computed(() => {
    const [set, id] = props.name.split(':');
    return (id ? SETS[set!]?.[id] : ICONS[set!]) ?? '';
});
</script>

<template>
    <!-- eslint-disable-next-line vue/no-v-html -->
    <svg class="icon" viewBox="0 0 48 48" aria-hidden="true" v-html="`<g class='halo'>${art}</g>${art}`" />
</template>

<style>
.icon {
    width: 1.9em;
    height: 1.9em;
    flex: none;
    overflow: visible;
}
/* 貼紙的白邊：同一張圖墊在底下，全部描粗成白的 */
.icon .halo * {
    fill: #fff;
    stroke: #fff;
    stroke-width: 9;
    stroke-linejoin: round;
    stroke-linecap: round;
    opacity: 1;
}
</style>
