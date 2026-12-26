<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { SPECIES, type Species } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import { jin } from './text.ts';

const s = useSession();
const { g } = s;
const open = ref<Species | null>(null);
const found = computed(() => SPECIES.filter((x) => g.value.save.dex[x.id]).length);
const entry = computed(() => open.value && g.value.save.dex[open.value.id]);
</script>

<template>
    <Paper title="圖鑑" icon="dex">
        <template #end><span class="pen">{{ found }} / {{ SPECIES.length }}</span></template>
        <button v-if="open && entry" class="big" @click="open = null">
            <img :src="s.photo(open.id)" :alt="open.name" />
            <h3>{{ open.name }}</h3>
            <p>{{ open.note }}</p>
            <p class="pen">最大 {{ entry.bestG }} 克（{{ jin(entry.bestG) }}）</p>
            <p class="pen">釣過 {{ entry.count }} 隻</p>
            <p class="pen">回蝦一斤 {{ open.pricePerJin }}</p>
        </button>
        <div v-else class="grid">
            <button v-for="x in SPECIES" :key="x.id" class="one" :disabled="!g.save.dex[x.id]" :aria-label="g.save.dex[x.id] ? x.name : '還沒釣到'" @click="(open = x), s.audio.play('tap')">
                <img :src="s.photo(x.id)" alt="" />
                <span v-if="g.save.dex[x.id]">{{ x.name }}</span>
                <span v-else class="dim"><Icon v-if="x.fromRank > g.save.rank" name="lock" /><template v-else>？</template></span>
            </button>
        </div>
    </Paper>
</template>

<style scoped>
.pen { font-size: 20px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 9px; }
.one { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 2px; min-height: 120px; padding: 8px 4px 9px; border: 2.5px solid #c9a674; border-radius: 14px; background: radial-gradient(circle at 50% 38%, #fff, #e3f3ea); font-size: 16px; line-height: 1.2; }
.one img { width: 100%; height: 78px; object-fit: contain; }
.one:disabled { cursor: default; background: #f0e3c4; }
.one:disabled img { filter: brightness(0) opacity(0.22); }
.one .icon { width: 20px; height: 20px; }
.big { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; text-align: center; }
.big img { width: min(100%, 300px); aspect-ratio: 1.25; object-fit: contain; border-radius: 18px; background: radial-gradient(circle at 50% 42%, #fff, #cfe9dc); }
.big h3 { margin-top: 6px; font-size: 27px; }
</style>
