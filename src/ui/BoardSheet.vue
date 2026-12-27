<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue';
import { useSession } from '../app/session.ts';
import { RIVALS } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import Words from './Words.vue';
import { placeOf, rivalFaces } from './text.ts';

const s = useSession();
const { g } = s;
/** 第一名在最上面，自己插在贏過的人上面 */
const rows = computed(() => {
    const { rank } = g.value.save;
    const list = RIVALS.map((r, i) => ({ ...r, beaten: i < rank, next: i === rank, me: false }));
    const me = { id: 'me', name: g.value.save.me.name, title: '', hourG: g.value.save.best.g, line: '', reward: {}, beaten: false, next: false, me: true };
    return [...list.slice(0, rank), me, ...list.slice(rank)].reverse();
});
/** 名次低的時候自己在最底下，一打開就要看得到 */
const list = useTemplateRef<HTMLElement>('list');
onMounted(() => list.value?.querySelector('.me')?.scrollIntoView({ block: 'nearest' }));
</script>

<template>
    <Paper title="蝦王榜" icon="crown" look="honor">
        <p class="what">一小時釣多重</p>
        <ol ref="list">
            <li v-for="(r, i) in rows" :key="r.id" class="line" :class="{ me: r.me, beaten: r.beaten, next: r.next }">
                <b class="no">{{ i + 1 }}</b>
                <span class="faces"><img v-if="r.me" :src="s.face('me')" alt="" /><template v-else><img v-for="f in rivalFaces(r.id)" :key="f" :src="s.face(f)" alt="" /></template></span>
                <div class="grow"><h3 :class="{ who: r.me }">{{ r.name }}<Icon v-if="r.me && g.save.champion" name="crown" /></h3><p class="dim">{{ r.title }}</p></div>
                <span class="end"><span class="n">{{ r.hourG }}</span><small> 克</small></span>
            </li>
        </ol>
        <template v-if="g.canCompete" #footer>
            <button class="btn red big wide" @click="s.sheet.value = 'match'"><Icon name="trophy" />報名蝦王賽</button>
        </template>
        <template v-else-if="placeOf(g.save.rank) > 1" #footer>
            <p class="dim foot"><Words text="拿到第 1 名，就能報名蝦王賽。" /></p>
        </template>
    </Paper>
</template>

<style scoped>
.what { color: #8d150e; font-size: 17px; text-align: right; }
ol { margin: 0; padding: 0; border-top: 1.5px solid #d8443a; font-family: 'Shrimp Hand', serif; list-style: none; }
.line { flex-wrap: nowrap; gap: 7px; padding-block: 5px; scroll-margin-block: 8px; }
.no { width: 24px; color: var(--red); font-size: 25px; text-align: center; }
/* 證件照 */
.faces { display: flex; justify-content: center; width: 46px; flex: none; }
.faces img { width: 38px; height: 44px; border: 2px solid #fff; background: #a9cfe8; box-shadow: 0 1px 2px rgb(80 30 0 / 0.5); object-fit: cover; object-position: 50% 20%; }
.faces img:not(:only-child) { width: 29px; height: 36px; }
.faces img + img { margin-left: -8px; translate: 0 5px; }
h3 .icon { width: 26px; height: 26px; margin: -4px 0 -4px 5px; }
h3 { font-size: 22px; line-height: 1.2; }
.line p { font-family: 'Shrimp UI', sans-serif; font-size: 16px; line-height: 1.25; }
.end { font-size: 24px; white-space: nowrap; }
.end small { font-size: 16px; }
/* 自己那一條是另外貼上去的紅紙 */
.me { margin: -1px -7px; padding-inline: 7px; background: var(--grain), var(--red); box-shadow: 0 2px 5px rgb(90 20 0 / 0.5); color: #ffe27a; rotate: -0.6deg; }
.me .no { color: inherit; }
.me p { display: none; }
.beaten img { filter: grayscale(0.7); }
.beaten .n { text-decoration: line-through; text-decoration-color: var(--red); text-decoration-thickness: 2.5px; }
.next { background: linear-gradient(90deg, rgb(255 255 255 / 0.75), transparent); }
.foot { font-size: 17px; text-align: center; }
/* 最窄的手機只留名字跟重量，九個人才看得到一半以上 */
@media (max-width: 350px) {
    .line { gap: 5px; padding-block: 3px; }
    .line p { display: none; }
    .no { width: 20px; }
    .end { font-size: 22px; }
}
</style>
