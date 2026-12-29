<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { useSession } from '../app/session.ts';
import { DUEL_HURRY_MS } from '../engine/game.ts';
import type { PersonId } from '../world/people.ts';
import { clock } from './text.ts';

/** `calm`：線在水裡，眼睛要看浮標，條子慢慢滑過去就好，不撞不閃 */
const { id, mine, theirs, leftMs, extra, calm } = defineProps<{ id: PersonId; mine: number; theirs: number; leftMs?: number | undefined; extra?: boolean; calm?: boolean }>();
const s = useSession();
/** 最多推到離中間幾趴：落後再多，自己那邊也還剩一截 */
const FAR = 29;
/** 差一隻就推掉剩下的幾成，所以差一隻看得很清楚，後面越推越少 */
const EACH = 0.45;
/** 加賽一隻就分勝負，直接推到底 */
const DECIDED = 30;
/** 自己那隻離水的時候，條子才剛從淡掉變回來，等看得到再推 */
const BACK_MS = 380;
const wait = ref(0);

const late = computed(() => extra || (leftMs ?? 0) <= DUEL_HURRY_MS);
const lead = computed(() => mine - theirs);
const at = computed(() => 50 + Math.sign(lead.value) * (extra ? DECIDED : FAR * (1 - (1 - EACH) ** Math.abs(lead.value))));

const [bar, spark, me, him] = [useTemplateRef<HTMLElement>('bar'), useTemplateRef<HTMLElement>('spark'), useTemplateRef<HTMLElement>('me'), useTemplateRef<HTMLElement>('him')];
/** 誰中了就往對面撞：臉衝出去，另一張臉被頂開，條子跟著晃，交界爆一下 */
const push = (dir: 1 | -1) => {
    const delay = (wait.value = dir > 0 ? BACK_MS : 0);
    if (calm || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [from, to] = dir > 0 ? [me, him] : [him, me];
    from.value?.animate([{}, { transform: `translateX(${dir * 13}px) scale(1.24) rotate(${dir * 7}deg)`, offset: 0.3 }, {}], { duration: 460, delay, easing: 'ease-out' });
    to.value?.animate([{}, { transform: `translateX(${dir * 6}px) scale(0.86) rotate(${dir * 11}deg)`, offset: 0.4 }, {}], { duration: 520, delay: delay + 90, easing: 'ease-out' });
    bar.value?.animate([{}, { transform: `translateX(${dir * 7}px)` }, { transform: `translateX(${dir * -4}px)` }, { transform: `translateX(${dir * 2}px)` }, {}], { duration: 380, delay: delay + 110 });
    spark.value?.animate([{}, { transform: 'scale(2.1) rotate(50deg)', offset: 0.25 }, {}], { duration: 620, delay: delay + 60, easing: 'ease-out' });
};
watch(() => mine, (now, was) => now > was && push(1));
watch(() => theirs, (now, was) => now > was && push(-1));
</script>

<template>
    <div class="duel" :class="{ late, calm }" role="img" :aria-label="`你 ${mine} 隻，對手 ${theirs} 隻，${extra ? '加賽，先釣到的贏，' : ''}${leftMs === undefined ? '' : `還剩 ${clock(leftMs)}`}`">
        <span ref="me" class="face mine"><img :src="s.face('me')" alt="" /><i>你</i></span>
        <div ref="bar" class="bar">
            <div class="side" :style="{ transform: `translateX(${at - 100}%)`, transitionDelay: `${wait}ms` }" />
            <div class="seam" :style="{ transform: `translateX(${at}%)`, transitionDelay: `${wait}ms` }"><i><svg ref="spark" viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0-19 4-8 14-13 9-3 19 1 9 5 12 15 3 9-2 19-5 8-15 13-9 3-19-1-9-6-12-15-3-9Z" /></svg></i></div>
            <b :key="`me${mine}`">{{ mine }}</b><b :key="`him${theirs}`">{{ theirs }}</b>
        </div>
        <span ref="him" class="face"><img :src="s.face(id)" alt="" /></span>
        <span v-if="leftMs !== undefined" class="left"><small v-if="extra">先釣到的贏</small>{{ clock(leftMs) }}</span>
    </div>
</template>

<style scoped>
.duel { position: relative; align-self: center; display: flex; align-items: center; width: min(100%, 440px); padding-bottom: 20px; }
.face { position: relative; z-index: 1; flex: none; }
.face img { display: block; width: 50px; height: 50px; border: 3px solid #fff; border-radius: 4px; background: #a9cfe8; box-shadow: 0 2px 4px rgb(0 0 0 / 0.4); object-fit: cover; object-position: 50% 20%; }
/* 分得出哪邊是自己，不靠顏色 */
.mine img { border-color: var(--neon); }
.mine i { position: absolute; bottom: -9px; left: 50%; padding: 0 6px; background: var(--neon); clip-path: var(--cut); color: var(--ink); font-size: 15px; font-style: normal; line-height: 1.35; translate: -50%; }
.bar { position: relative; flex: 1; height: 34px; margin-inline: -14px; border: solid var(--ink); border-width: 3px 0; background: linear-gradient(#4a8cf0, #1f4fb4); overflow: hidden; }
.side, .seam { position: absolute; inset: 0; transition: transform 0.6s cubic-bezier(0.25, 1.75, 0.45, 1); }
.side { background: linear-gradient(90deg, transparent calc(100% - 50px), rgb(255 235 120 / 0.75)), linear-gradient(#ff5a48, #c81a16); }
.calm :is(.side, .seam) { transition: transform 1s ease-in-out; }
/* 寬度跟條子一樣，平移的趴數才會跟紅色那片對在一起；尖的那顆掛在它的左邊 */
.seam > i { position: absolute; left: -17px; top: -3px; width: 34px; height: 34px; }
.seam svg { display: block; width: 100%; height: 100%; fill: #fff; stroke: #ffc21a; stroke-width: 3; stroke-linejoin: round; }
.bar b { position: absolute; top: 0; left: 24px; color: #fff; font-family: 'Shrimp Sign', sans-serif; font-size: 29px; font-weight: 400; line-height: 28px; text-shadow: 0 2px 0 rgb(0 0 0 / 0.45); animation: pip 0.35s cubic-bezier(0.3, 1.8, 0.5, 1); }
.bar b + b { right: 24px; left: auto; }
@keyframes pip { from { scale: 2; } }
.left { position: absolute; bottom: 0; left: 50%; padding: 1px 12px 2px; background: var(--cream); clip-path: polygon(0 0, 100% 0, calc(100% - 7px) 100%, 7px 100%); color: var(--ink); font-size: 18px; font-variant-numeric: tabular-nums; line-height: 1.2; white-space: nowrap; translate: -50%; }

/* 最後二十秒和加賽：條子變厚、時間變大，交界的火花一直抖 */
.late .bar { height: 42px; border-color: var(--neon); }
.late .bar b { font-size: 35px; line-height: 36px; }
.late .seam > i { width: 42px; height: 42px; left: -21px; }
.late .left { padding-inline: 15px; background: var(--neon); color: var(--red); font-size: 23px; }
.late:not(.calm) .seam > i { animation: strain 0.32s steps(2, jump-none) infinite alternate; }
@keyframes strain { from { rotate: -9deg; scale: 0.94; } to { rotate: 9deg; scale: 1.12; } }
/* 線在水裡：縮到右上角，不疊在對手臉上 */
.left small { margin-right: 7px; font-size: 0.78em; }
.calm { align-self: flex-end; width: calc(100% - 150px); margin-top: -54px; }
.calm .mine i { display: none; }
.calm .face img { width: 42px; height: 42px; }
.calm .bar { height: 28px; }
.calm .bar b { font-size: 24px; line-height: 22px; }
.calm .seam > i { left: -14px; width: 28px; height: 28px; }
.calm .left { padding-inline: 10px; font-size: 18px; }
/* 橫的手機很矮：擺到時間和錢中間，才不會壓到浮標 */
@media (max-height: 480px) and (min-width: 640px) {
    .duel { width: min(100% - 350px, 440px); margin-top: -56px; }
    .duel.calm { width: 270px; }
}
@media (prefers-reduced-motion: reduce) {
    .side, .seam { transition: none; }
    .bar b, .late:not(.calm) .seam > i { animation: none; }
}
</style>
