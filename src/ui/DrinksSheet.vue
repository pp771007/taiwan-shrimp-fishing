<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { DRINKS } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import { clock } from './text.ts';

const s = useSession();
const { g } = s;
const have = computed(() => DRINKS.filter((d) => (g.value.save.drinks[d.id] ?? 0) > 0 || g.value.save.sip?.drink === d.id));
</script>

<template>
    <Paper title="飲料" icon="drink">
        <div v-for="d in have" :key="d.id" class="line">
            <Icon :name="`drink:${d.id}`" />
            <div class="grow"><h3>{{ d.name }}<small v-if="g.save.drinks[d.id]" class="pen"> ×{{ g.save.drinks[d.id] }}</small></h3><p class="dim">{{ d.effect }}</p></div>
            <span v-if="g.save.sip?.drink === d.id" class="pen left">{{ clock(g.save.sip.leftMs) }}</span>
            <button v-else class="btn small green" @click="s.drink(d.id)">喝</button>
        </div>
        <p v-if="g.save.sip && have.length > 1" class="dim tip">一次只有一種有效，喝新的會蓋掉。</p>
    </Paper>
</template>

<style scoped>
.line > .icon { width: 50px; height: 50px; }
h3 { font-size: 20px; line-height: 1.25; }
.line p { font-size: 16px; line-height: 1.3; }
.left { font-size: 26px; }
.tip { padding: 10px 0 2px; font-size: 15px; text-align: center; }
</style>
