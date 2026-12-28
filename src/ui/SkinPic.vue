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
/* 系統字放大的時候紅紙跟著變大，字才不會被切掉 */
.words { display: grid; place-items: center; width: auto; min-width: var(--pic, 88px); height: auto; min-height: var(--pic, 88px); padding: 2px; background: var(--grain), var(--red); color: #ffe27a; font-family: 'Shrimp Hand', serif; font-size: max(14px, calc(var(--pic, 88px) * 0.24)); line-height: 1.15; text-align: center; }
.words b { width: min-content; min-width: 3.05em; font-weight: 400; }
</style>
