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
    <Paper title="圖鑑" icon="dex" look="wall">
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
.pen { font-size: 21px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 16px 11px; padding-top: 8px; }
/* 沖洗出來的照片，膠帶貼在牆上，名字用麥克筆寫在白邊 */
.one, .big { position: relative; display: flex; flex-direction: column; align-items: center; background: #fdfcf7; box-shadow: 0 3px 6px rgb(0 0 0 / 0.42); color: var(--ink); }
.one::before, .big::before { content: ''; position: absolute; top: -9px; left: 50%; width: 44px; height: 17px; background: rgb(250 240 190 / 0.82); clip-path: var(--torn); translate: -50% 0; rotate: -3deg; }
.one { gap: 4px; padding: 7px 6px 7px; font-size: 18px; line-height: 1.15; rotate: -1.3deg; }
.one:nth-child(3n + 2) { rotate: 1deg; }
.one:nth-child(4n) { rotate: 2deg; }
.one img { width: 100%; height: 82px; background: linear-gradient(#bfe3dc, #5fa79b); object-fit: contain; }
.one:disabled { cursor: default; background: #ddd9c8; }
.one:disabled img { background: none; filter: brightness(0) opacity(0.24); }
.one .icon { width: 22px; height: 22px; }
.one .dim { min-height: 22px; }
.big { gap: 2px; width: calc(100% - 20px); margin: 12px 10px 14px; padding: 12px 12px 16px; rotate: -0.8deg; text-align: center; }
.big::before { top: -12px; width: 74px; height: 25px; }
.big img { width: 100%; max-height: 38vh; aspect-ratio: 1.3; margin-bottom: 8px; background: linear-gradient(#bfe3dc, #4f9a8d); object-fit: contain; }
.big h3 { font-size: 31px; line-height: 1.2; }
</style>
