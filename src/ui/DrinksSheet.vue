<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { DRINKS, DRINK_MS } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import Words from './Words.vue';
import { clock } from './text.ts';

const s = useSession();
const { g } = s;
const have = computed(() => DRINKS.filter((d) => (g.value.save.drinks[d.id] ?? 0) > 0 || g.value.save.sip?.drink === d.id));
</script>

<template>
    <Paper title="飲料" icon="drink" look="fridge">
        <template #end><span class="dim">一罐 {{ clock(DRINK_MS) }}</span></template>
        <div v-for="d in have" :key="d.id" class="line">
            <Icon :name="`drink:${d.id}`" />
            <div class="grow"><h3>{{ d.name }}<small v-if="g.save.drinks[d.id]"> ×{{ g.save.drinks[d.id] }}</small></h3><p class="dim"><Words :text="d.effect" /></p></div>
            <span v-if="g.save.sip?.drink === d.id" class="led">{{ clock(g.save.sip.leftMs) }}</span>
            <button v-else class="btn small green" @click="s.drink(d.id)">喝</button>
        </div>
        <p v-if="g.save.sip && have.length > 1" class="dim tip"><Words text="一次只有一種有效，喝新的會蓋掉。" /></p>
    </Paper>
</template>

<style scoped>
/* 一瓶一瓶站在鐵層架上 */
.line { margin-bottom: 12px; padding: 4px 4px 12px; background: linear-gradient(#fdfefe, #9fb0ba 60%, #6f828d) 0 100% / 100% 8px no-repeat; }
.line > .icon { align-self: flex-end; width: 68px; height: 68px; margin-bottom: -5px; filter: drop-shadow(3px 1px 2px rgb(10 50 90 / 0.35)); }
h3 { color: #123a8c; font-size: 23px; line-height: 1.2; }
.line p { color: #33506b; font-size: 18px; line-height: 1.25; }
.tip { padding: 2px 0; font-size: 17px; text-align: center; }
</style>
