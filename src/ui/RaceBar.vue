<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useSession } from '../app/session.ts';
import type { Placing } from '../engine/game.ts';
import type { PersonId } from '../world/people.ts';

/** 蝦王賽的比分：五個人站在頒獎台上，左邊是第一名。`calm`：線在水裡，慢慢滑過去就好；`final`：比完了，擺在輸贏底下 */
const { rows, late, calm, final } = defineProps<{ rows: readonly Placing[]; late?: boolean; calm?: boolean; final?: boolean }>();
const s = useSession();
/** 台子最多比第一名矮幾成，再矮就放不下數字 */
const DROP = 0.4;
/** 差一隻就矮掉剩下的幾成：差一隻看得很清楚，後面越差越少，不會覺得沒救 */
const EACH = 0.45;
/** 自己那隻離水的時候，比分才剛從淡掉變回來，等看得到再動 */
const BACK_MS = 380;
const wait = ref(0);

const placeOf = (id: string) => rows.findIndex((r) => r.id === id);
const mine = computed(() => rows[placeOf('me')]!);
/** 元素的順序固定，換名次只有平移，才滑得過去 */
const ids = rows.map((r) => r.id);
const lanes = computed(() => ids.map((id) => {
    const at = placeOf(id);
    const { name, count, g } = rows[at]!;
    // 跟自己同隻數的才寫重量：這時候誰在前面是看重量
    const tied = count > 0 && count === mine.value.count && rows.some((r) => r.count === count && r.id !== 'me');
    return { id, at, name, count, g: tied ? g : null, low: DROP * (1 - (1 - EACH) ** (rows[0]!.count - count)) };
}));
const label = computed(() => rows.map((r, i) => `第 ${i + 1} 名${r.id === 'me' ? '你' : r.name} ${r.count} 隻`).join('，'));

const faces = new Map<string, HTMLElement>();
const keep = (id: string, el: unknown) => (el ? faces.set(id, el as HTMLElement) : faces.delete(id));
/** 釣到的跳起來往前擠，被超過的被撞開 */
watch(() => rows, (now, was) => {
    const up = now.filter((r) => r.count > (was.find((o) => o.id === r.id)?.count ?? 0));
    if (!up.length) return;
    const delay = (wait.value = up.some((r) => r.id === 'me') ? BACK_MS : 0);
    if (calm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const { id } of up) {
        faces.get(id)?.animate([{}, { transform: 'translateY(-15px) scale(1.3) rotate(-8deg)', offset: 0.35 }, {}], { duration: 560, delay, easing: 'ease-out' });
        const [from, to] = [was.findIndex((r) => r.id === id), now.findIndex((r) => r.id === id)];
        for (const { id: hit } of was.slice(0, Math.max(0, from))) {
            if (now.findIndex((r) => r.id === hit) > to) faces.get(hit)?.animate([{}, { transform: 'translate(7px, 4px) scale(0.82) rotate(16deg)', offset: 0.35 }, {}], { duration: 560, delay: delay + 120, easing: 'ease-out' });
        }
    }
});
</script>

<template>
    <div class="race" :class="{ late, calm, final }" role="img" :aria-label="label">
        <div v-for="r in lanes" :key="r.id" class="lane" :class="{ me: r.id === 'me', first: r.at === 0 }" :style="{ transform: `translateX(${r.at * 100}%)`, transitionDelay: `${wait}ms`, '--nth': r.at }">
            <div class="well">
                <div class="step" :style="{ transform: `translateY(calc(var(--high) * ${r.low}))`, transitionDelay: `${wait}ms` }">
                    <span :ref="(el) => keep(r.id, el)" class="face"><img :src="s.face(r.id as PersonId | 'me')" alt="" /><i v-if="r.id === 'me'">你</i></span>
                    <b><span :key="r.count">{{ r.count }}</span></b>
                </div>
            </div>
            <small v-if="r.g !== null">{{ r.g }}克</small>
        </div>
    </div>
</template>

<style scoped>
.race { --high: 58px; --face: 46px; position: relative; align-self: center; width: min(100%, 340px); height: calc(var(--high) + var(--face)); border-bottom: 4px solid var(--ink); }
.lane { position: absolute; inset: 0 auto 0 0; width: 20%; transition: transform 0.6s cubic-bezier(0.3, 1.45, 0.5, 1); }
.me { z-index: 1; }
/* 台子往下沉的部分切掉，上面和兩邊留給跳起來的臉 */
.well { height: 100%; clip-path: inset(-40px -20px 0); }
.step { display: flex; flex-direction: column; align-items: center; transition: transform 0.6s cubic-bezier(0.25, 1.75, 0.45, 1); }
.calm :is(.lane, .step) { transition: transform 1s ease-in-out; }
.face { position: relative; z-index: 1; flex: none; }
.face img { display: block; width: var(--face); height: var(--face); border: 3px solid #fff; border-radius: 4px; background: #a9cfe8; box-shadow: 0 2px 4px rgb(0 0 0 / 0.4); object-fit: cover; object-position: 50% 20%; }
/* 分得出哪個是自己，不靠顏色 */
.me img { border-color: var(--neon); }
.face i { position: absolute; bottom: -5px; left: -5px; padding: 0 5px; background: var(--neon); clip-path: var(--cut); color: var(--ink); font-size: 15px; font-style: normal; line-height: 1.3; }
.step b { width: calc(100% - 3px); height: calc(var(--high) * 1.6); background: linear-gradient(#4a8cf0, #1f4fb4 60px); box-shadow: inset 0 3px rgb(255 255 255 / 0.45); color: #fff; font-family: 'Shrimp Sign', sans-serif; font-size: 27px; font-weight: 400; line-height: 31px; text-align: center; text-shadow: 0 2px 0 rgb(0 0 0 / 0.45); }
.step b span { display: block; animation: pip 0.35s cubic-bezier(0.3, 1.8, 0.5, 1); }
.me b { background: linear-gradient(#ff5a48, #c81a16 60px); }
.first b { background: linear-gradient(#ffd84a, #f09a00 60px); color: #7c1206; text-shadow: 0 1px 0 rgb(255 255 255 / 0.5); }
@keyframes pip { from { scale: 2; } }
.lane small { position: absolute; top: calc(100% + 5px); left: 50%; padding: 0 4px 1px; background: var(--cream); color: var(--ink); font-size: 14px; font-variant-numeric: tabular-nums; line-height: 1.3; white-space: nowrap; translate: -50%; }

/* 最後二十秒：整排變大，第一名的臉一直抖，等人來搶 */
.late { --high: 66px; --face: 50px; width: min(100%, 370px); border-color: var(--neon); }
.late .step b { font-size: 32px; line-height: 35px; }
.late:not(.calm) .first img { animation: strain 0.32s steps(2, jump-none) infinite alternate; }
@keyframes strain { from { rotate: -4deg; } to { rotate: 4deg; scale: 1.06; } }

/* 線在水裡：縮到右上角，不疊在對岸的人臉上 */
.calm { --high: 38px; --face: 26px; align-self: flex-end; width: 150px; margin-top: -54px; }
.calm small { display: none; }
.calm .step b { font-size: 21px; line-height: 23px; }
.calm .face img { border-width: 2px; border-radius: 3px; }
.calm .face i { display: none; }

/* 比完：一個一個跳出來，第一名最後 */
.final { --high: 74px; --face: 58px; width: min(100vw - 24px, 380px); }
.final .step b { font-size: 34px; line-height: 38px; }
.final :is(.well, small) { animation: rise 0.34s calc(0.2s + (4 - var(--nth)) * 0.13s) cubic-bezier(0.2, 1.5, 0.4, 1) both; }
.final .step b span { animation: none; }
@keyframes rise { from { opacity: 0; transform: translateY(50px); } }

/* 橫的手機很矮：擺到時間和設定中間 */
@media (max-height: 480px) and (min-width: 640px) {
    .race { --high: 44px; --face: 36px; margin-top: -56px; width: min(100% - 350px, 340px); }
    .race.calm { --high: 38px; --face: 26px; width: 150px; }
    .race.final { margin-top: 0; width: 330px; }
    .race .step b { font-size: 22px; line-height: 25px; }
}
@media (prefers-reduced-motion: reduce) {
    .lane, .step { transition: none; }
    .step b span, .late:not(.calm) .first img, .final :is(.well, small) { animation: none; }
}
</style>
