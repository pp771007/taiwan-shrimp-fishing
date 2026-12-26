<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { RIVALS } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import { placeOf, rivalFaces } from './text.ts';

const s = useSession();
const { g } = s;
/** 第一名在最上面，自己插在贏過的人上面 */
const rows = computed(() => {
    const { rank } = g.value.save;
    const list = RIVALS.map((r, i) => ({ ...r, beaten: i < rank, next: i === rank, me: false }));
    const me = { id: 'me', name: '你', title: g.value.save.champion ? '蝦王' : '', hourG: g.value.save.best.g, line: '', reward: {}, beaten: false, next: false, me: true };
    return [...list.slice(0, rank), me, ...list.slice(rank)].reverse();
});
</script>

<template>
    <Paper title="蝦王榜" icon="crown">
        <template #end><small>一小時釣多重</small></template>
        <ol>
            <li v-for="(r, i) in rows" :key="r.id" class="line" :class="{ me: r.me, beaten: r.beaten, next: r.next }">
                <b class="pen no">{{ i + 1 }}</b>
                <span class="faces"><template v-if="!r.me"><img v-for="f in rivalFaces(r.id)" :key="f" :src="s.face(f)" alt="" /></template><Icon v-else name="crown" /></span>
                <div class="grow"><h3>{{ r.name }}</h3><p class="dim">{{ r.title }}</p></div>
                <span class="pen end"><span class="n">{{ r.hourG }}</span><small> 克</small></span>
            </li>
        </ol>
        <template v-if="g.canCompete" #footer>
            <button class="btn red big wide" @click="s.sheet.value = 'match'"><Icon name="trophy" />報名蝦王賽</button>
        </template>
        <template v-else-if="placeOf(g.save.rank) > 1" #footer>
            <p class="dim foot">拿到第 1 名，就能報名蝦王賽。</p>
        </template>
    </Paper>
</template>

<style scoped>
header small { font-family: 'Shrimp UI', sans-serif; font-size: 15px; }
ol { margin: 0; padding: 0; list-style: none; }
.no { width: 26px; font-size: 25px; font-weight: 400; text-align: center; }
.faces { display: flex; justify-content: center; width: 52px; flex: none; }
.faces img { width: 44px; height: 44px; border: 2.5px solid #fff; border-radius: 50%; background: #bfe3d3; box-shadow: 0 0 0 2px #c9a674; object-fit: cover; object-position: 50% 20%; }
.faces img:not(:only-child) { width: 35px; height: 35px; }
.faces img + img { margin-left: -14px; }
.faces .icon { width: 42px; height: 42px; }
h3 { font-size: 19px; line-height: 1.25; }
.line p { font-size: 15px; line-height: 1.3; }
.end { font-size: 24px; white-space: nowrap; }
.end small { font-size: 15px; }
.me { margin-inline: -6px; padding-inline: 8px; border-radius: 12px; background: #ffd65c; }
.me p { display: none; }
.beaten img { filter: grayscale(0.7); }
.beaten .n { text-decoration: line-through; text-decoration-color: var(--paper-red); text-decoration-thickness: 2.5px; }
.next { background: linear-gradient(90deg, #ffeeb0, transparent); }
.foot { text-align: center; font-size: 16px; }
</style>
