<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { nameOf } from '../engine/balance.ts';
import type { HourResult } from '../engine/game.ts';
import Icon from './Icon.vue';
import { money } from './text.ts';

/** 老闆遞過來的磅單：這一小時釣了多少，跟自己前幾個小時比 */
const props = defineProps<{ hour: HourResult }>();
const COUNT_S = 0.9;
const TICKS = 14;
const s = useSession();
const { g, before, recent } = props.hour;
const record = before > 0 && g > before;
const t = ref(g ? 0 : 1);
const done = computed(() => t.value >= 1);
const shown = computed(() => Math.round(g * (1 - (1 - t.value) ** 3)));
/** 離以前最好的一小時還差多少：跟著數字一起跳，看著它越來越近 */
const left = computed(() => before - shown.value);
const count = (dt: number) => {
    if (done.value) return;
    const was = t.value;
    t.value = Math.min(1, was + dt / COUNT_S);
    if (Math.floor(was * TICKS) !== Math.floor(t.value * TICKS)) s.audio.count(t.value);
    if (done.value && record) s.bestHour(g);
};
s.onFrame.add(count);
onUnmounted(() => s.onFrame.delete(count));
const full = Math.max(before, ...recent, 1);
const high = (n: number) => `${(n / full) * 100}%`;
</script>

<template>
  <div class="hour">
    <div class="sums">
        <p class="total"><b class="pen" :class="{ hit: done && record }">{{ money(shown) }}</b>克</p>
        <p v-if="before" class="won">
            <template v-if="left > 0">離最高紀錄還差 <b class="pen">{{ money(left) }}</b> 克</template>
            <span v-else-if="done" class="tape">{{ record ? `破最高紀錄 +${money(g - before)}` : '追平最高紀錄' }}</span>
        </p>
        <p class="count">一共 <b class="pen">{{ hour.count }}</b> 隻</p>
    </div>
    <div class="cols">
        <figure v-if="hour.top">
            <img :src="s.photo(hour.top.species, hour.top.color)" :alt="nameOf(hour.top)" />
            <figcaption>最重 {{ hour.top.g }} 克</figcaption>
        </figure>
        <div v-if="before || recent.length > 1" class="chart" role="img" :aria-label="`最近 ${recent.length} 小時：${recent.join('、')} 克`">
            <i v-for="(n, i) in recent" :key="i" :class="{ now: i === recent.length - 1 }" :style="{ height: i === recent.length - 1 ? high(shown) : high(n) }" />
            <span v-if="before" class="mark" :style="{ bottom: high(before) }"><Icon name="crown" />{{ money(before) }}</span>
        </div>
    </div>
  </div>
</template>

<style scoped>
.hour { display: grid; gap: 14px; width: 100%; }
.sums { display: grid; justify-items: center; gap: 4px; }
.total { font-size: 21px; }
.total b { display: inline-block; margin-right: 6px; font-size: 60px; font-weight: 400; line-height: 1; }
/* 數字還在跳的時候先把位子留著，蓋下去底下才不會跳 */
.won { min-height: 36px; font-size: 19px; }
.won b { font-size: 25px; font-weight: 400; }
.tape { display: inline-block; background: var(--red); color: #fff; font-size: 20px; white-space: nowrap; animation: stamp 0.35s cubic-bezier(0.3, 1.6, 0.5, 1) both; }
@keyframes stamp { from { opacity: 0; transform: scale(2.2); } }
.hit { animation: hit 0.5s cubic-bezier(0.3, 1.6, 0.5, 1); }
@keyframes hit { from { scale: 1.5; rotate: -4deg; } }
.cols { display: flex; align-items: flex-end; justify-content: center; gap: 20px; width: 100%; }
figure { flex: none; margin: 0; rotate: -2deg; }
figure img { display: block; width: 104px; height: 92px; border: 4px solid #fff; background: #a9cfe8; box-shadow: 0 2px 5px rgb(60 30 0 / 0.4); object-fit: contain; }
figcaption { margin-top: 5px; font-size: 17px; }
/* 最近幾小時，一根一小時；皇冠那條線是以前最好的一次 */
.chart { position: relative; display: flex; flex: 1; align-items: flex-end; gap: 6px; max-width: 170px; height: 100px; margin-top: 24px; border-bottom: 2px solid var(--red); }
.chart i { flex: 1; max-width: 26px; min-height: 2px; background: #eab6ad; }
.chart .now { background: var(--red); }
.mark { position: absolute; right: 0; left: 0; display: flex; align-items: flex-end; gap: 2px; height: 0; border-bottom: 2px dashed var(--navy); font-size: 16px; line-height: 1.3; }
.mark :deep(.icon) { width: 20px; height: 20px; }
.count { font-size: 19px; }
.count b { font-size: 27px; font-weight: 400; }
@media (max-height: 660px) {
    .hour { gap: 8px; }
    .total b { font-size: 46px; }
    figure img { width: 84px; height: 70px; }
    .chart { height: 74px; margin-top: 20px; }
}
/* 橫著拿：數字一欄、比較一欄 */
@media (max-height: 440px) and (min-aspect-ratio: 1/1) {
    .hour { grid-template-columns: 1fr 1fr; align-items: center; }
    .sums { gap: 0; }
    .total b { font-size: 40px; }
    .won { min-height: 30px; }
    .chart { height: 60px; }
    figure img { width: 70px; height: 54px; }
}
</style>
