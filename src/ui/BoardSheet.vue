<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useSession } from '../app/session.ts';
import { HOUR_MS, SPECIES, speciesOf } from '../engine/balance.ts';
import { DEEDS } from '../engine/deeds.ts';
import Icon from './Icon.vue';
import Pages from './Pages.vue';
import Paper from './Paper.vue';
import SkinPic from './SkinPic.vue';
import Trophy from './Trophy.vue';
import Words from './Words.vue';
import { honors, money, placeOf, skinName } from './text.ts';

const s = useSession();
const { g } = s;
const TABS = [{ id: 'board', name: '名次', title: '高手榜', icon: 'podium' }, { id: 'records', name: '紀錄', title: '我的紀錄', icon: 'medal' }, { id: 'deeds', name: '成就', title: '成就', icon: 'star' }] as const;
/** 關掉的時候紙還在往下滑，這時候不能換成別頁 */
const tab = ref(TABS.find((t) => t.id === s.sheet.value) ?? TABS[0]);
watch(s.sheet, (id) => (tab.value = TABS.find((t) => t.id === id) ?? tab.value));
const at = computed({ get: () => tab.value.id, set: (id) => (s.sheet.value = id) });
/** 拿到的排前面：在這裡換。還沒做到的寫怎麼拿；藏起來的只看得到還有幾個 */
const got = computed(() => DEEDS.filter((d) => g.value.earned.includes(d.id)));
const todo = computed(() => DEEDS.filter((d) => !got.value.includes(d) && !d.hidden).map((d) => ({ ...d, now: Math.min(d.goal, d.have(g.value.save)) })));
const secrets = computed(() => DEEDS.filter((d) => !got.value.includes(d) && d.hidden).length);
const rows = computed(() => honors(g.value.save));
/** 名次低的時候自己在最底下，一打開就要看得到。不用 scrollIntoView：它會連左右一起捲，把別頁換成這頁 */
const list = useTemplateRef<HTMLElement>('list');
/** 紙的底邊會淡出去（skin.css 的 `--more`），要捲到那一截上面 */
const ROOM_PX = 30;
watch(list, (el) => {
    const body = el?.parentElement;
    if (body) body.scrollTop = body.querySelector('.me')!.getBoundingClientRect().bottom + ROOM_PX - body.getBoundingClientRect().bottom;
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
    <Paper class="full" :title="tab.title" :icon="tab.icon" look="honor" paged>
        <div class="tabs" role="tablist">
            <button v-for="t in TABS" :key="t.id" role="tab" :aria-selected="at === t.id" :class="{ on: at === t.id }" @click="s.sheet.value = t.id">{{ t.name }}</button>
        </div>
        <Pages v-slot="{ page }" v-model="at" :pages="TABS">
        <div v-if="page.id === 'deeds'" class="body">
            <div v-if="got.length" class="got"><Trophy v-for="d in got" :key="d.id" :skin="d.reward" /></div>
            <ul>
                <li v-for="d in todo" :key="d.id" class="line todo">
                    <SkinPic :skin="d.reward" />
                    <div class="grow">
                        <h3>{{ d.how }}</h3>
                        <p v-if="d.goal > 1" class="far"><i class="bar"><i :style="{ width: `${(d.now / d.goal) * 100}%` }" /></i>{{ d.now }} / {{ d.goal }}</p>
                        <p class="dim">{{ d.reward.kind === 'title' ? '稱號' : skinName(d.reward) }}</p>
                    </div>
                </li>
                <li v-if="secrets" class="line todo secret" :aria-label="`還有 ${secrets} 個不說`"><b v-for="i in secrets" :key="i">？</b></li>
            </ul>
        </div>
        <div v-else-if="page.id === 'records'" class="body">
            <dl class="tops">
                <div><dt>最多連中</dt><dd v-if="g.save.stats.bestStreak"><b>{{ g.save.stats.bestStreak }}</b> 竿</dd><dd v-else class="none">—</dd></div>
                <div><dt>最重一隻</dt><dd v-if="g.save.stats.biggestG"><b>{{ g.save.stats.biggestG }}</b> 克<img v-if="giant" :src="s.photo(giant)" :alt="speciesOf(giant).name" /></dd><dd v-else class="none">—</dd></div>
                <div><dt>一小時最多</dt><dd v-if="g.save.best.g"><b>{{ money(g.save.best.g) }}</b> 克</dd><dd v-else class="none">—</dd></div>
                <div><dt>拉最久</dt><dd v-if="g.save.stats.longestMs"><b>{{ Math.round(g.save.stats.longestMs / 1000) }}</b> 秒</dd><dd v-else class="none">—</dd></div>
            </dl>
            <dl class="rest"><div v-for="[name, value] in rest" :key="name" class="line"><dt>{{ name }}</dt><dd class="end">{{ value }}</dd></div></dl>
        </div>
        <template v-else>
        <div class="body">
        <p class="what">一小時釣幾克</p>
        <ol ref="list">
            <li v-for="r in rows" :key="r.id" class="line" :class="{ me: r.me, beaten: r.beaten, next: r.next }">
                <b class="no">{{ r.place }}</b>
                <span class="faces"><img v-for="f in r.faces" :key="f" :src="s.face(f)" alt="" /></span>
                <div class="grow"><h3 :class="{ who: r.me }">{{ r.name }}<Icon v-if="r.me && g.save.champion" name="crown" /></h3><p v-if="r.title" class="dim">{{ r.title }}</p></div>
                <span class="end n">{{ r.hourG }}</span>
            </li>
        </ol>
        </div>
        <footer v-if="g.canCompete"><button class="btn red big wide" @click="s.sheet.value = 'match'"><Icon name="trophy" />報名蝦王賽</button></footer>
        <footer v-else-if="placeOf(g.save.rank) > 1"><p class="dim foot"><Words text="拿到第 1 名，就能報名蝦王賽。" /></p></footer>
        </template>
        </Pages>
    </Paper>
</template>

<style scoped>
.tabs { display: flex; flex: none; gap: 5px; margin: 0 -4px; }
/* 紅紙上的蝦會凸出去一截，留位置才不會被切掉 */
.leaf > .body { padding-top: 12px; }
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
.me p { color: inherit; }
.beaten img { filter: grayscale(0.7); }
.beaten .n { text-decoration: line-through; text-decoration-color: var(--red); text-decoration-thickness: 2.5px; }
.next { background: linear-gradient(90deg, rgb(255 255 255 / 0.75), transparent); }
.foot { font-size: 17px; text-align: center; }
.got { --pic: 72px; --go: #fff; display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 12px 8px; margin: 6px 0 14px; font-family: 'Shrimp Hand', serif; }
ul { --pic: 62px; margin: 0; padding: 0; border-top: 1.5px solid #d8443a; font-family: 'Shrimp Hand', serif; list-style: none; }
.todo { gap: 11px; padding-block: 8px; }
.far { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.bar { flex: 1; height: 12px; border: 2px solid #8d150e; border-radius: 6px; background: #fff3c0; overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--red); }
.secret { justify-content: flex-start; }
.secret b { display: grid; place-items: center; width: 52px; height: 52px; border: 3px dashed #8d150e; color: #8d150e; font-size: 30px; font-weight: 400; }
/* 最窄的手機只留名字跟重量，九個人才看得到一半以上 */
@media (max-width: 350px) {
    .line { gap: 5px; padding-block: 3px; }
    ol .line:not(.me) p { display: none; }
    .no { width: 20px; }
    .end { font-size: 22px; }
    .tops b, .tops .none { font-size: 32px; }
}
</style>
