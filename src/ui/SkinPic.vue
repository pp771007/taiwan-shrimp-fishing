<script setup lang="ts">
import { useSession } from '../app/session.ts';
import type { Skin } from '../engine/deeds.ts';
import { skinName } from './text.ts';

/** 一樣獎品長什麼樣：拍下來的照片；稱號是一條紅紙 */
defineProps<{ skin: Skin }>();
const s = useSession();
</script>

<template>
    <span v-if="skin.kind === 'title'" class="pic words"><b>{{ skinName(skin) }}</b></span>
    <img v-else class="pic" :src="s.pic(skin)" alt="" />
</template>

<style scoped>
.pic { flex: none; width: var(--pic, 88px); height: var(--pic, 88px); border: 4px solid #fff; background: #a9cfe8; box-shadow: 0 2px 5px rgb(60 30 0 / 0.45); object-fit: cover; }
.words { display: grid; place-items: center; background: var(--grain), var(--red); color: #ffe27a; font-family: 'Shrimp Hand', serif; font-size: calc(var(--pic, 88px) * 0.25); line-height: 1.15; text-align: center; }
.words b { max-width: 3.1em; font-weight: 400; }
</style>
