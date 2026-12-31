<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { CARD } from '../engine/balance.ts';
import { lacking, skinKey } from '../engine/ways.ts';
import Paper from './Paper.vue';
import SkinPic from './SkinPic.vue';
import Words from './Words.vue';
import { skinName } from './text.ts';

/** 集點卡：買一小時蓋一格，集滿挑一件 */
const s = useSession();
const { g } = s;
const stamps = computed(() => Math.min(CARD.full, g.value.save.stamps));
const things = computed(() => lacking(g.value.save, 'card'));
const full = computed(() => stamps.value === CARD.full);
</script>

<template>
    <Paper title="集點卡" icon="card">
        <template #end><span class="pen">{{ stamps }} / {{ CARD.full }}</span></template>
        <ol class="grid" aria-hidden="true"><li v-for="n in CARD.full" :key="n"><i v-if="n <= stamps" class="seal">蝦</i><template v-else>{{ n }}</template></li></ol>
        <p class="why"><Words :text="full ? '集滿了，挑一件' : `再買 ${CARD.full - stamps} 小時，挑一件`" /></p>
        <div class="things">
            <div v-for="t in things" :key="skinKey(t)">
                <SkinPic :skin="t" /><b>{{ skinName(t) }}</b>
                <button v-if="full" class="btn small green" @click="s.redeem(t)">選這件</button>
            </div>
        </div>
    </Paper>
</template>

<style scoped>
.pen { font-size: 22px; }
.grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin: 8px 0 10px; padding: 0; list-style: none; }
.grid li { display: grid; place-items: center; aspect-ratio: 1; border: 2.4px dashed #c39b62; border-radius: 50%; color: #a5835a; font-size: 18px; }
.grid li:has(.seal) { border-color: transparent; }
.grid .seal { position: static; display: grid; place-items: center; width: 100%; height: 100%; padding: 0; border-radius: 50%; font-size: 25px; }
.why { margin-bottom: 10px; font-size: 19px; text-align: center; }
.things { display: grid; grid-template-columns: repeat(auto-fill, minmax(94px, 1fr)); gap: 14px 8px; }
.things > div { display: grid; justify-items: center; align-content: start; gap: 4px; font-size: 17px; line-height: 1.2; text-align: center; }
.things b { font-weight: 400; }
</style>
