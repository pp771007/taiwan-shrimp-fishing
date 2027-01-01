<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef } from 'vue';
import { useSession } from '../app/session.ts';
import { thumb } from '../app/strolling.ts';
import StickPad from './StickPad.vue';

/** 走路用的搖桿：往哪邊推就往哪邊走。手指按在外面，搖桿就跑到手指底下 */
const { stroll } = useSession().world;
const home = useTemplateRef('home');
const drag = computed(() => thumb.value && { x: thumb.value.toX - thumb.value.x, y: thumb.value.toY - thumb.value.y });
const moved = computed(() => {
    if (!thumb.value || !home.value) return undefined;
    const box = home.value.getBoundingClientRect();
    return { transform: `translate(${thumb.value.x - box.left - box.width / 2}px, ${thumb.value.y - box.top - box.height / 2}px)` };
});
onUnmounted(() => {
    thumb.value = null;
    stroll.steer(0, 0);
});
</script>

<template>
    <div ref="home"><StickPad :style="moved" :drag="drag" @push="(x, y) => stroll.steer(x, y)" /></div>
</template>
