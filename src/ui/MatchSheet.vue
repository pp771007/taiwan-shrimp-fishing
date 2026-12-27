<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { MATCH_FEE, MATCH_MS, MATCH_PRIZE, MATCH_RIVALS } from '../engine/balance.ts';
import Paper from './Paper.vue';
import Price from './Price.vue';
import Words from './Words.vue';
import { clock, money, rivalFaces } from './text.ts';

const s = useSession();
const short = computed(() => MATCH_FEE - s.g.value.save.coins);
</script>

<template>
    <Paper title="蝦王賽" icon="trophy" look="poster">
        <template #end><span class="led">{{ clock(MATCH_MS) }}</span></template>
        <div class="foes"><figure v-for="r in MATCH_RIVALS" :key="r.id"><img :src="s.face(rivalFaces(r.id)[0]!)" alt="" /><figcaption>{{ r.name }}</figcaption></figure></div>
        <p><Words text="釣最多隻的贏，同隻數比重量。位子用抽的。" /></p>
        <p class="prize">冠軍 <Price :n="MATCH_PRIZE" /></p>
        <template #footer>
            <button class="btn red big wide" :disabled="short > 0" @click="s.startMatch()">抽位子，開始<Price :n="-MATCH_FEE" /></button>
            <p v-if="short > 0" class="short">差 {{ money(short) }}</p>
        </template>
    </Paper>
</template>

<style scoped>
.led { min-height: 42px; font-size: 24px; }
.foes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 9px; margin-bottom: 14px; }
figure { margin: 0; background: #ffcf33; color: var(--navy); font-size: 18px; text-align: center; }
figure:nth-child(odd) { rotate: -2deg; }
figure:nth-child(even) { rotate: 1.6deg; }
img { display: block; width: 100%; border: 3px solid #fff; background: #ff8a2b; object-fit: cover; }
p { font-size: 19px; text-align: center; }
.prize { margin-top: 10px; color: #ffcf33; font-family: 'Shrimp Sign', sans-serif; font-size: 28px; }
.short { color: #ffb9a8; }
/* 橫著拿：照片縮一點，獎金才不會被按鈕切到 */
@media (max-height: 440px) { .foes { margin-bottom: 8px; } img { height: 58px; } p { font-size: 17px; line-height: 1.3; } .prize { margin-top: 4px; font-size: 24px; } }
</style>
