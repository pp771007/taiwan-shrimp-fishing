<script setup lang="ts">
import { onUnmounted } from 'vue';
import { useSession } from '../app/session.ts';
import StickPad from './StickPad.vue';

/** 走路用的搖桿：往哪邊推就往哪邊走 */
const { stroll } = useSession().world;
onUnmounted(() => stroll.steer(0, 0));
</script>

<template>
    <StickPad @push="(x, y) => stroll.steer(x, y)" />
</template>
