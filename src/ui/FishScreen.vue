<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { useSession } from '../app/session.ts';
import { HOUR_MS, RIVALS } from '../engine/balance.ts';
import { DUEL_HURRY_MS } from '../engine/game.ts';
import CatchCard from './CatchCard.vue';
import DuelCard from './DuelCard.vue';
import DuelEnd from './DuelEnd.vue';
import Coins from './Coins.vue';
import GuideHand from './GuideHand.vue';
import Icon from './Icon.vue';
import Words from './Words.vue';
import { clock, jin, rivalFaces } from './text.ts';

const s = useSession();
const { g, card, finale } = s;
const LOW_MS = 50_000;
const FLY_MS = 480;
/** 兩行字，第一次看到的人讀得完：中文字幕一秒最多九個字，再加上眼睛轉過去的時間 */
const TELL_S = 3.6;
const left = computed(() => (g.value.match ? g.value.match.leftMs : g.value.save.ticketMs));
const rival = computed(() => RIVALS[g.value.save.rank]);
/** 收進網子的重量飛上去，總重跟著往上跳 */
const total = computed(() => g.value.save.window.g);
const shown = ref(total.value);
const progress = computed(() => Math.min(1, shown.value / (rival.value?.hourG ?? 1)));
/** 離下一個對手還差多少。坐下來、收進一隻的時候講一次就收起來，不掛在那裡擋畫面 */
const telling = ref(!g.value.match && g.value.save.stats.caught > 0);
let tellS = TELL_S;
const num = useTemplateRef<HTMLElement>('num');
const gain = shallowRef<{ g: number; key: number; from: string; to: string } | null>(null);
let wait = 0;
watch(total, (now, was) => {
    const from = document.querySelector('.card .weight b')?.getBoundingClientRect();
    const to = num.value?.getBoundingClientRect();
    if (now <= was || !from || !to) {
        shown.value = now;
        gain.value = null;
        return;
    }
    wait = FLY_MS / 1000;
    telling.value = true;
    tellS = TELL_S + wait;
    gain.value = { g: now - was, key: (gain.value?.key ?? 0) + 1, from: `${from.x + from.width / 2}px ${from.y + from.height / 2}px`, to: `${to.x + to.width / 2}px ${to.y + to.height / 2}px` };
});
const roll = (dt: number) => {
    if (!settled.value) settled.value = ++frames > 1;
    if (telling.value && (tellS -= dt) <= 0) telling.value = false;
    if (shown.value === total.value || (wait -= dt) > 0) return;
    gain.value = null;
    const step = Math.max(1, Math.round(Math.abs(total.value - shown.value) * Math.min(1, dt * 10)));
    shown.value = Math.min(total.value, shown.value + step);
};
s.onFrame.add(roll);
onUnmounted(() => s.onFrame.delete(roll));
const drinks = computed(() => Object.values(g.value.save.drinks).reduce((a, b) => a + b, 0));
/** 還在飛過來的先不算 */
const cans = computed(() => drinks.value - s.incoming.value.drinks);
const uses = computed(() => g.value.save.baits[g.value.save.bait]);
const ranking = computed(() => {
    const m = g.value.match;
    if (!m) return [];
    return [...m.rivals.map((r) => ({ id: r.id, name: r.name, count: r.count, g: r.g })), { id: 'me', name: g.value.save.me.name, count: m.count, g: m.g }].sort((a, b) => b.count - a.count || b.g - a.g);
});
const fighting = computed(() => g.value.fishing.phase === 'fight');
/** 下面那排鈕晚一格才組：整個畫面一次組完，慢的手機坐下來會頓 */
const settled = ref(false);
/** 組好畫面的那一格自己也會叫一次 `onFrame`，第二次才是下一格 */
let frames = 0;
/** 線在水裡：眼睛只看浮標，其他的退到後面 */
const watching = computed(() => g.value && s.watching);
</script>

<template>
    <div class="fish" :class="{ watching, fighting, landed: card, finale }">
        <div class="top">
            <div class="row">
                <button class="led" :class="{ low: left < LOW_MS }" :aria-label="`暫停，還剩 ${clock(left)}`" @click="s.sheet.value = 'time'"><i class="pause" />{{ clock(left) }}</button>
                <div class="right">
                    <Coins v-if="!g.match" v-show="s.sheet.value !== 'gear'" />
                    <button class="bare" aria-label="設定" @click="s.sheet.value = 'settings'"><Icon name="gear" /></button>
                </div>
            </div>
            <ol v-if="g.match" class="score">
                <li v-for="r in ranking" :key="r.id" :class="{ me: r.id === 'me' }"><span :class="{ who: r.id === 'me' }">{{ r.name }}</span><b>{{ r.count }}</b></li>
            </ol>
            <div v-else-if="g.duel?.on" class="goal duel" :class="{ late: g.duel.extra || g.duel.leftMs <= DUEL_HURRY_MS }" role="img" :aria-label="`你 ${g.duel.mine} 隻，對手 ${g.duel.theirs} 隻，${g.duel.extra ? '加賽' : ''}還剩 ${clock(g.duel.leftMs)}`">
                <img :src="s.face('me')" alt="" /><b :key="`me${g.duel.mine}`" class="got">{{ g.duel.mine }}</b>
                <span class="left"><i v-if="g.duel.extra">加賽</i>{{ clock(g.duel.leftMs) }}</span>
                <b :key="`you${g.duel.theirs}`" class="got">{{ g.duel.theirs }}</b><img :src="s.face(g.duel.id)" alt="" />
            </div>
            <div v-else-if="rival && !finale" class="goal next" :class="{ telling }">
                <span class="faces"><img v-for="f in rivalFaces(rival.id)" :key="f" :src="s.face(f)" alt="" /></span>
                <div>
                    <p class="now">這小時 <b ref="num">{{ shown }}</b> 克</p>
                    <span class="bar"><i :style="{ width: `${progress * 100}%` }" /></span>
                    <p><Words :text="[`再 ${Math.max(0, rival.hourG - shown)} 克`, `贏過${rival.name}`]" /></p>
                </div>
            </div>
        </div>

        <Transition name="fade">
            <div v-if="settled && !card && !fighting && !finale" class="tools">
                <button class="cell" @click="s.sheet.value = 'net'"><Icon name="net" /><span class="tape">蝦網</span><span v-if="g.save.net.length" class="count">{{ g.save.net.length }}</span></button>
                <button class="cell" @click="s.sheet.value = 'gear'"><Icon :name="`bait:${g.save.bait}`" /><span class="tape">餌</span><span v-if="uses" class="count">{{ uses }}</span></button>
                <button v-if="g.save.sip || drinks" class="cell" data-bag="drink" @click="s.sheet.value = 'drinks'">
                    <Icon :name="g.save.sip ? `drink:${g.save.sip.drink}` : 'drink'" />
                    <span class="tape">{{ g.save.sip ? clock(g.save.sip.leftMs) : '飲料' }}</span>
                    <span v-if="cans > 0" :key="cans" class="count">{{ cans }}</span>
                </button>
                <span v-if="g.save.fullness" class="cell"><Icon name="grill" /><span class="tape">手穩</span></span>
            </div>
        </Transition>

        <b v-if="gain" :key="gain.key" class="gain" aria-hidden="true" :style="{ '--from': gain.from, '--to': gain.to, animationDuration: `${FLY_MS}ms` }">+{{ gain.g }}</b>
        <GuideHand />
        <Transition name="rise"><DuelCard v-if="g.duel && !g.duel.on && g.fishing.phase === 'ready'" /></Transition>
        <DuelEnd v-if="finale" :end="finale" />
        <!-- 旁邊的人拿手機拍一張 -->
        <i v-if="card?.cheer === 'grand' && s.tally.value >= 1" class="flash" />
        <Transition name="rise"><CatchCard v-if="card" :card="card" /></Transition>
        <span class="sr" role="status">{{ g.save.window.count }} 隻 {{ jin(g.save.window.g) }}，每 {{ HOUR_MS / 60000 }} 分鐘重算</span>
    </div>
</template>

<style scoped>
.fish { position: absolute; inset: 0; overflow: hidden; }
.top { position: absolute; top: var(--edge-t); left: var(--edge-l); right: var(--edge-r); display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.led:not(.low), .right, .goal, .score, .tools { transition: opacity 0.35s, visibility 0.35s, filter 0.35s; }
/* 時間後面是跑馬燈和價目表，變透明會跟它們的字疊在一起，所以是變暗 */
.watching .led:not(.low) { filter: brightness(0.45); }
.watching :is(.duel, .score, .tools) { opacity: 0.4; }
.watching :is(.right, .goal:not(.duel)), .fighting :is(.duel, .score) { opacity: 0; visibility: hidden; }
.row { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px; width: 100%; }
.right { flex: 1 0 min-content; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.pause { flex: none; width: 13px; height: 17px; margin-right: 9px; border: solid currentColor; border-width: 0 4.5px; }
.led.low { animation: blink 1s steps(2, jump-none) infinite; }
@keyframes blink { 50% { --lit: #ffd23f; --haze: rgb(255 60 20 / 0.8); } }

.goal { display: flex; align-items: center; clip-path: var(--torn); font-size: 17px; }
/* 要贏的那個人：貼在紙膠帶上，釣多重畫在尺上 */
.next { gap: 11px; padding: 7px 17px 8px 7px; background: var(--grain), #f8efd6; line-height: 1.25; }
.next:not(.telling) { opacity: 0; visibility: hidden; }
.next p { font-variant-numeric: tabular-nums; }
.now b { color: var(--red); font-family: 'Shrimp Sign', sans-serif; font-size: 25px; font-weight: 400; line-height: 1; }
.faces { flex: none; display: flex; }
.faces img { width: 52px; height: 52px; border: 2.5px solid #fff; background: #bfe3d3; object-fit: cover; object-position: 50% 20%; rotate: -3deg; }
.faces img + img { margin-left: -14px; rotate: 4deg; }
.duel { gap: 9px; padding: 5px 12px 6px; background: var(--grain), var(--neon); }
.duel img { width: 42px; height: 42px; border-radius: 3px; background: #a9cfe8; box-shadow: 0 0 0 2px #fff; object-fit: cover; object-position: 50% 20%; }
.duel b { min-width: 0.7em; color: var(--red); font-family: 'Shrimp Sign', sans-serif; font-size: 32px; font-weight: 400; line-height: 1; text-align: center; }
.duel .got { animation: pip 0.35s cubic-bezier(0.3, 1.8, 0.5, 1); }
.left { display: grid; min-width: 2.4em; font-size: 20px; font-variant-numeric: tabular-nums; line-height: 1.1; text-align: center; }
.left i { font-size: 15px; font-style: normal; }
/* 最後二十秒和加賽 */
.duel.late { background: var(--grain), #ffb03a; }
@keyframes pip { from { scale: 2.2; } }
.bar { display: block; height: 15px; margin-block: 2px 3px; background: var(--ruler) 0 100% / 8px 15px repeat-x; }
.bar i { display: block; height: 9px; background: var(--red); clip-path: polygon(0 20%, 100% 0, calc(100% - 2px) 100%, 0 88%); }

/* 自己留一層：動畫一結束就併回去的話，瀏覽器要重畫整頁，會頓一下 */
.flash { position: absolute; inset: 0; background: #fff; opacity: 0; animation: flash 0.45s ease-out; pointer-events: none; will-change: opacity; }
@keyframes flash { from { opacity: 0; } 18% { opacity: 0.85; } }
@media (prefers-reduced-motion: reduce) { .flash { animation: none; } }
.gain { position: fixed; top: 0; left: 0; z-index: 2; color: var(--red); font-family: 'Shrimp Sign', sans-serif; font-size: 44px; font-weight: 400; line-height: 1; text-shadow: 2px 0 #fff, -2px 0 #fff, 0 2px #fff, 0 -2px #fff; animation: fly cubic-bezier(0.5, 0, 0.7, 1) both; pointer-events: none; }
@keyframes fly { from { translate: var(--from); transform: translate(-50%, -50%); } 25% { translate: var(--from); transform: translate(-50%, -80%) scale(1.15); } to { translate: var(--to); transform: translate(-50%, -50%) scale(0.45); } }

/* 比賽的計分看板 */
.score { display: grid; gap: 1px; min-width: 138px; margin: 0; padding: 7px 8px; border: 4px solid; border-color: #b9bcbd #8d9193 #6f7375 #a3a7a9; border-radius: 4px; background: radial-gradient(circle, transparent 0.9px, rgb(0 0 0 / 0.5) 1.4px) 0 0 / 3px 3px, #160705; box-shadow: 0 4px 8px rgb(0 0 0 / 0.42); color: #ffb13b; font-family: 'Shrimp LED', 'Shrimp UI', monospace; font-size: 17px; text-shadow: 0 0 7px currentcolor; list-style: none; }
.score li { display: flex; justify-content: space-between; gap: 14px; padding: 2px 5px; }
.score b { font-size: 20px; font-weight: 400; line-height: 1.2; }
.score .me { background: #ff5a2c; color: #160705; text-shadow: none; }

.tools { position: absolute; right: var(--edge-r); bottom: var(--edge-b); left: var(--edge-l); display: flex; align-items: flex-end; gap: 6px; }
.tools .icon { width: 54px; height: 54px; }
.tools .count { animation: pip 0.35s cubic-bezier(0.3, 1.8, 0.5, 1); }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
