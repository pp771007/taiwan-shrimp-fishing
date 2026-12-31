<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { NPC_NAMES } from '../app/lines.ts';
import { speciesOf } from '../engine/balance.ts';
import { offers } from '../engine/ways.ts';
import Paper from './Paper.vue';
import SkinPic from './SkinPic.vue';
import { skinName } from './text.ts';

/** 客人想要什麼蝦、拿什麼來換。蝦從網子裡拿，小隻的先給 */
const s = useSession();
const { g } = s;
const list = computed(() => offers(g.value.save).map((t) => ({ ...t, deal: t, have: Math.min(t.count, g.value.has(t)) })));
</script>

<template>
    <Paper title="拿蝦換" icon="swap">
        <div v-for="t in list" :key="t.who" class="deal">
            <div class="who"><img :src="s.face(t.who)" alt="" /><b>{{ NPC_NAMES[t.who] }}</b></div>
            <div class="want"><img :src="s.photo(t.want)" alt="" /><b>{{ speciesOf(t.want).name }}</b><span class="pen">{{ t.have }} / {{ t.count }} 隻</span></div>
            <i aria-hidden="true">›</i>
            <div class="get"><SkinPic :skin="t.get" /><b>{{ skinName(t.get) }}</b></div>
            <button v-if="t.have >= t.count" class="btn small green" @click="s.trade(t.deal)">換</button>
            <p v-else class="dim">還差 {{ t.count - t.have }} 隻</p>
        </div>
    </Paper>
</template>

<style scoped>
.deal { display: grid; grid-template-columns: 62px 1fr 14px 80px; align-items: center; gap: 6px 8px; padding: 10px 0; border-bottom: 1px solid var(--rule); text-align: center; }
.deal > div { display: grid; justify-items: center; gap: 2px; font-size: 17px; line-height: 1.2; }
.deal b { font-weight: 400; }
.deal i { color: var(--dim); font-size: 30px; font-style: normal; }
.who img { width: 54px; height: 54px; border-radius: 50%; background: #a9cfe8; object-fit: cover; object-position: 50% 20%; }
.want img { width: 84px; height: 54px; object-fit: contain; }
.want .pen { font-size: 19px; }
.get :deep(.pic) { --pic: 72px; }
.deal > .btn, .deal > p { grid-column: 1 / -1; justify-self: end; font-size: 18px; }
.deal > .btn { min-width: 110px; }
</style>
