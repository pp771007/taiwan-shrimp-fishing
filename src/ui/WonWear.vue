<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useSession } from '../app/session.ts';
import { prizeOf } from '../engine/look.ts';
import { BLANK } from '../world/kit.ts';
import { portrait } from '../world/people.ts';

/** 贏來的帽子衣服：自己穿上的樣子，看了喜歡就直接穿走 */
const props = defineProps<{ from: string }>();
const s = useSession();
const won = prizeOf(props.from);
const on = computed(() => won !== null && s.g.value.save.me.look[won.kind] === won.item.id);
const photo = shallowRef(BLANK);
if (won) void portrait(s.world.renderer, { ...s.game.save.me.look, [won.kind]: won.item.id }, 176, won.kind === 'top' ? 'body' : 'face').then((url) => (photo.value = url));
</script>

<template>
    <button v-if="won" class="won" :class="{ on }" :disabled="on" @click="s.putOn(won.kind, won.item.id)">
        <img :src="photo" alt="" /><span>{{ won.item.name }}</span><b class="tape">{{ on ? (won.kind === 'top' ? '穿著' : '戴著') : won.kind === 'top' ? '穿上' : '戴上' }}</b>
    </button>
</template>

<style scoped>
.won { display: inline-flex; align-items: center; gap: 10px; min-height: 64px; font-size: 20px; text-align: left; }
.won img { width: 62px; height: 62px; border: 4px solid #fff; background: #a9cfe8; box-shadow: 0 2px 5px rgb(60 30 0 / 0.45); object-fit: cover; }
.won .tape { font-size: 19px; font-weight: 400; }
.won:disabled { opacity: 1; }
.won.on .tape { opacity: 0.6; }
</style>
