<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { useSession } from '../app/session.ts';
import { HOUR_MS, SPECIES, speciesOf } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import Words from './Words.vue';
import { honors, money, placeOf } from './text.ts';

const s = useSession();
const { g } = s;
const TABS = [{ id: 'board', name: '名次' }, { id: 'records', name: '紀錄' }] as const;
const mine = computed(() => s.sheet.value === 'records');
const rows = computed(() => honors(g.value.save));
/** 換頁從頭看起；名次低的時候自己在最底下，一打開就要看得到 */
const tabs = useTemplateRef<HTMLElement>('tabs');
const list = useTemplateRef<HTMLElement>('list');
watch([mine, tabs], () => {
    if (tabs.value) tabs.value.parentElement!.scrollTop = 0;
    list.value?.querySelector('.me')?.scrollIntoView({ block: 'nearest' });
}, { flush: 'post' });

/** 最重的那一隻是哪一種 */
const giant = computed(() => {
    const { dex, stats } = g.value.save;
    return stats.biggestG ? SPECIES.find((x) => dex[x.id]?.bestG === stats.biggestG)?.id : undefined;
});
/** 還沒有的一律一橫 */
const some = (n: number, unit: string) => (n ? `${money(n)} ${unit}` : '—');
const rest = computed(() => {
    const { casts, caught, doubles, duels, snaps, eaten } = g.value.save.stats;
    return [
        ['釣過', some(caught, '隻')],
        ['中蝦率', some(casts && Math.round(((caught - doubles) / casts) * 100), '%')],
        ['雙弓', some(doubles, '次')],
        ['贏過隔壁', some(duels, '場')],
        ['斷線', some(snaps, '次')],
        ['烤來吃', some(eaten, '隻')],
        ['坐了', some(Math.floor(g.value.save.playedMs / HOUR_MS), '小時')],
    ] as const;
});
</script>

<template>
    <Paper :title="mine ? '我的紀錄' : '高手榜'" :icon="mine ? 'medal' : 'podium'" look="honor">
        <div ref="tabs" class="tabs" role="tablist">
            <button v-for="t in TABS" :key="t.id" role="tab" :aria-selected="s.sheet.value === t.id" :class="{ on: s.sheet.value === t.id }" @click="s.sheet.value = t.id">{{ t.name }}</button>
        </div>
        <template v-if="mine">
            <dl class="tops">
                <div><dt>最多連中</dt><dd v-if="g.save.stats.bestStreak"><b>{{ g.save.stats.bestStreak }}</b> 竿</dd><dd v-else class="none">—</dd></div>
                <div><dt>最重一隻</dt><dd v-if="g.save.stats.biggestG"><b>{{ g.save.stats.biggestG }}</b> 克<img v-if="giant" :src="s.photo(giant)" :alt="speciesOf(giant).name" /></dd><dd v-else class="none">—</dd></div>
                <div><dt>一小時最多</dt><dd v-if="g.save.best.g"><b>{{ money(g.save.best.g) }}</b> 克</dd><dd v-else class="none">—</dd></div>
                <div><dt>拉最久</dt><dd v-if="g.save.stats.longestMs"><b>{{ Math.round(g.save.stats.longestMs / 1000) }}</b> 秒</dd><dd v-else class="none">—</dd></div>
            </dl>
            <dl class="rest"><div v-for="[name, value] in rest" :key="name" class="line"><dt>{{ name }}</dt><dd class="end">{{ value }}</dd></div></dl>
        </template>
        <template v-else>
        <p class="what">一小時釣幾克</p>
        <ol ref="list">
            <li v-for="r in rows" :key="r.id" class="line" :class="{ me: r.me, beaten: r.beaten, next: r.next }">
                <b class="no">{{ r.place }}</b>
                <span class="faces"><img v-for="f in r.faces" :key="f" :src="s.face(f)" alt="" /></span>
                <div class="grow"><h3 :class="{ who: r.me }">{{ r.name }}<Icon v-if="r.me && g.save.champion" name="crown" /></h3><p class="dim">{{ r.title }}</p></div>
                <span class="end n">{{ r.hourG }}</span>
            </li>
        </ol>
        </template>
        <template v-if="mine" #footer />
        <template v-else-if="g.canCompete" #footer>
            <button class="btn red big wide" @click="s.sheet.value = 'match'"><Icon name="trophy" />報名蝦王賽</button>
        </template>
        <template v-else-if="placeOf(g.save.rank) > 1" #footer>
            <p class="dim foot"><Words text="拿到第 1 名，就能報名蝦王賽。" /></p>
        </template>
    </Paper>
</template>

<style scoped>
.tabs { position: sticky; top: -4px; z-index: 1; display: flex; gap: 5px; margin: -4px -4px 8px; padding-block: 4px; background: #ffe04f; }
.tabs button { flex: 1; min-height: 44px; background: var(--grain), #fff3c0; color: #8d150e; font-family: 'Shrimp Hand', serif; font-size: 22px; }
.tabs .on { background: var(--grain), var(--red); color: #ffe27a; }
/* 四張紅紙：最值得講的 */
/* 系統字放得很大、兩張並排放不下的時候，自己換成一排一張 */
.tops { display: flex; flex-wrap: wrap; gap: 10px 8px; margin: 6px 0 12px; font-family: 'Shrimp Hand', serif; }
.tops > div { position: relative; flex: 1 1 calc(50% - 4px); padding: 9px 8px 10px 9px; background: var(--grain), var(--red); box-shadow: 0 2px 5px rgb(90 20 0 / 0.5); color: #ffe27a; rotate: -0.8deg; }
.tops > div:nth-child(2n) { rotate: 0.7deg; }
.tops dt { font-size: 18px; line-height: 1.2; white-space: nowrap; }
.tops dd { margin: 0; font-size: 18px; line-height: 1.15; white-space: nowrap; }
.tops b { font-family: 'Shrimp Sign', sans-serif; font-size: 36px; font-weight: 400; }
.tops .none { font-size: 36px; opacity: 0.6; }
.tops img { position: absolute; top: -17px; right: -6px; width: 58px; height: 44px; object-fit: contain; filter: drop-shadow(0 2px 2px rgb(60 0 0 / 0.6)); }
.rest { margin: 0; border-top: 1.5px solid #d8443a; font-family: 'Shrimp Hand', serif; font-size: 22px; }
.rest .line { flex-wrap: nowrap; padding-block: 6px; }
.rest dd { margin: 0 0 0 auto; }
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
    .tops b, .tops .none { font-size: 32px; }
}
</style>
