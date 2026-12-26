<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { nameOf } from '../engine/balance.ts';
import Paper from './Paper.vue';
import { jin } from './text.ts';

const s = useSession();
const { g } = s;
const quote = computed(() => g.value.quote());
</script>

<template>
    <Paper title="蝦網" icon="net">
        <template #end><span class="pen">{{ jin(quote.g) }}</span></template>
        <p v-if="!g.save.net.length" class="dim empty">還沒有蝦。</p>
        <div v-for="l in quote.lines" :key="`${l.species}:${l.color}`" class="line">
            <img :src="s.photo(l.species, l.color)" alt="" /><span class="grow">{{ nameOf(l) }}</span><span class="pen">{{ l.count }} 隻</span>
        </div>
        <template v-if="g.save.net.length && !g.match" #footer>
            <button class="btn red big wide" @click="s.toCounter()">拿去櫃台</button>
        </template>
    </Paper>
</template>

<style scoped>
.pen { font-size: 22px; }
.line { padding-block: 5px; }
.line img { width: 54px; height: 44px; object-fit: contain; }
.empty { padding: 18px 0 26px; text-align: center; }
</style>
