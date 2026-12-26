<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { MATCH_FEE, MATCH_MS, MATCH_PRIZE, MATCH_RIVALS } from '../engine/balance.ts';
import Paper from './Paper.vue';
import Price from './Price.vue';
import { clock, money, rivalFaces } from './text.ts';

const s = useSession();
const short = computed(() => MATCH_FEE - s.g.value.save.coins);
</script>

<template>
    <Paper title="蝦王賽" icon="trophy">
        <template #end><span class="led">{{ clock(MATCH_MS) }}</span></template>
        <div class="foes"><figure v-for="r in MATCH_RIVALS" :key="r.id"><img :src="s.face(rivalFaces(r.id)[0]!)" alt="" /><figcaption>{{ r.name }}</figcaption></figure></div>
        <p>釣最多隻的贏，同隻數比重量。位子用抽的。</p>
        <p class="prize">冠軍 <Price :n="MATCH_PRIZE" /></p>
        <template #footer>
            <button class="btn red big wide" :disabled="short > 0" @click="s.startMatch()">抽位子，開始<Price :n="-MATCH_FEE" /></button>
            <p v-if="short > 0" class="short">差 {{ money(short) }}</p>
        </template>
    </Paper>
</template>

<style scoped>
.led { min-height: 38px; font-size: 22px; }
.foes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 12px; }
figure { margin: 0; text-align: center; font-size: 16px; }
img { width: 100%; max-width: 78px; border: 3px solid #fff; border-radius: 50%; background: #bfe3d3; box-shadow: 0 0 0 2.5px #c8372c; }
p { text-align: center; }
.prize { margin-top: 8px; font-size: 22px; }
</style>
