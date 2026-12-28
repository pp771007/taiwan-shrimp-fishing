<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import type { Skin } from '../engine/deeds.ts';
import SkinPic from './SkinPic.vue';
import { skinName } from './text.ts';

/** 拿到的一樣東西：樣子、名字，按了換上，再按換下。`how`：做到什麼拿到的 */
const props = defineProps<{ skin: Skin; how?: string; off?: boolean }>();
const s = useSession();
const on = computed(() => s.wearing(props.skin));
</script>

<template>
    <button class="trophy" :class="{ on }" :disabled="off" :aria-pressed="on" @click="s.don(skin, !on)">
        <SkinPic :skin="skin" />
        <span v-if="how" class="how">{{ how }}</span>
        <b>{{ skin.kind === 'title' ? '稱號' : skinName(skin) }}</b>
        <span class="tape">{{ on ? '換下' : '換上' }}</span>
    </button>
</template>

<style scoped>
.trophy { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 76px; font-size: 18px; line-height: 1.2; opacity: 1; }
.trophy b { font-weight: 400; }
.how { font-size: 14px; opacity: 0.8; }
/* 名字有的一行有的兩行，換上的鈕都貼著底，一排才對得齊 */
.tape { min-height: 30px; margin-top: auto; background: var(--grain), var(--go, var(--yellow)); font-size: 18px; font-weight: 400; }
.on .pic { outline: 4px solid var(--red); }
.on .tape { background: var(--grain), #d9c9a3; }
</style>
