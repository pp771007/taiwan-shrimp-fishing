<script setup lang="ts">
import { onUnmounted, reactive, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { buzz } from '../app/settings.ts';
import Icon from './Icon.vue';
import Words from './Words.vue';

/**
 * 每一隻烤兩面：指針走進綠色那一段就點，第一下翻面、第二下夾起來。
 * 小隻的熟得快，大家的速度錯開，才會手忙腳亂。
 */
const s = useSession();
const SIDE_S = 6.2;
/** 剛好的那一段；再過去就開始焦 */
const GOOD = [0.8, 1.16] as const;
const BURN = 1.45;
const FULL = 1.6;
const list = reactive(
    s.grillPick.map((i, k) => {
        const g = s.game.save.net[i]!.g;
        return { side: 0, heat: [0, 0] as [number, number], done: false, speed: (1 + (k % 3) * 0.13) / (SIDE_S * (0.75 + Math.min(1.2, g / 160))), x: 0, y: 0, note: '' };
    }),
);
const over = ref(false);
const asking = ref(false);

/** 一面烤得多好 0–1 */
const score = (h: number) => (h < GOOD[0] ? Math.max(0, (h - 0.25) / (GOOD[0] - 0.25)) : h <= GOOD[1] ? 1 : Math.max(0, 1 - (h - GOOD[1]) / (BURN - GOOD[1])));
const ripe = (h: number) => h >= GOOD[0] && h <= GOOD[1];

const cook = (dt: number) => {
    if (over.value || asking.value) return;
    const spots = s.world.grillSpots();
    list.forEach((x, i) => {
        const at = spots[i];
        if (at) Object.assign(x, at);
        if (x.done) return;
        const was = x.heat[x.side as 0 | 1];
        const now = Math.min(FULL, was + dt * x.speed);
        x.heat[x.side as 0 | 1] = now;
        // 焦掉的那一面蓋不掉
        const worst = Math.max(x.heat[0], x.heat[1]);
        s.world.heatGrill(i, worst > GOOD[1] ? worst : (x.heat[0] + x.heat[1]) / 2);
        if (was < GOOD[0] && now >= GOOD[0]) {
            s.audio.play('tap');
            buzz(25);
        }
        if (was < BURN && now >= BURN) {
            s.audio.play('burnt');
        }
    });
};
s.onFrame.add(cook);
onUnmounted(() => s.onFrame.delete(cook));

const poke = (i: number) => {
    const x = list[i]!;
    if (x.done || over.value) return;
    const q = score(x.heat[x.side as 0 | 1]);
    x.note = q >= 1 ? '剛好' : x.heat[x.side as 0 | 1] < GOOD[0] ? '還生' : q > 0 ? '有點焦' : '焦了';
    buzz(30);
    if (x.side === 0) {
        x.side = 1;
        s.audio.play('flip');
        s.world.flipGrill(i);
        return;
    }
    x.done = true;
    s.audio.play('done');
    s.world.takeGrill(i);
    s.audio.sizzle(list.filter((y) => !y.done).length / list.length);
    if (list.every((y) => y.done)) {
        over.value = true;
        const burnt = list.filter((y) => Math.max(...y.heat) >= BURN).length;
        const raw = list.filter((y) => Math.min(...y.heat) < GOOD[0]).length;
        const why = burnt && burnt >= raw ? 'burnt' : raw ? 'raw' : 'few';
        window.setTimeout(() => s.finishGrill(list.map((y) => (Math.max(...y.heat) >= BURN ? 0 : (score(y.heat[0]) + score(y.heat[1])) / 2)), why), 700);
    }
};
/** 還沒有一隻走到綠色、也沒翻過：蝦還是生的，放回網子 */
const raw = () => list.every((x) => !x.side && x.heat[0] < GOOD[0]);
const leave = () => {
    if (over.value) return;
    if (raw()) s.quitGrill(false);
    else asking.value = !asking.value;
};
s.leaving = leave;
onUnmounted(() => (s.leaving = null));
const R = 40;
const LEN = Math.PI * 2 * R;
const turn = (h: number) => (h / FULL) * 360;
</script>

<template>
    <div class="grill">
        <button v-if="!over" class="btn small green back" @click="leave"><Icon name="door" />店裡</button>
        <p class="how"><Words text="走到綠色就點：先翻面，再夾起來" /></p>
        <button v-for="(x, i) in list" :key="i" class="spot" :class="{ ripe: ripe(x.heat[x.side as 0 | 1]), done: x.done }" :style="{ transform: `translate(${x.x}px, ${x.y}px) translate(-50%, -50%)` }" @click="poke(i)">
            <svg viewBox="0 0 100 100">
                <circle cx="50" cy="50" :r="R" class="rim" /><circle cx="50" cy="50" :r="R" class="bed" />
                <circle cx="50" cy="50" :r="R" class="good" :stroke-dasharray="`${((GOOD[1] - GOOD[0]) / FULL) * LEN} ${LEN}`" :transform="`rotate(${turn(GOOD[0]) - 90} 50 50)`" />
                <circle cx="50" cy="50" :r="R" class="burn" :stroke-dasharray="`${((FULL - GOOD[1]) / FULL) * LEN} ${LEN}`" :transform="`rotate(${turn(GOOD[1]) - 90} 50 50)`" />
                <g :transform="`rotate(${turn(x.heat[x.side as 0 | 1])} 50 50)`"><path d="M50 21L42 5h16z" class="hand" /></g>
            </svg>
            <span>{{ x.done ? '' : x.side ? '夾' : '翻' }}</span>
            <i v-if="x.note" :key="`${x.side}${x.done}`" :class="{ ok: x.note === '剛好' }">{{ x.note }}</i>
        </button>
        <Transition name="pop"><div v-if="asking" class="veil" @click.self="asking = false">
            <div class="board pop" role="dialog" aria-modal="true">
                <h2 class="title">不烤了？</h2>
                <p><Words text="烤架上的蝦不能放回網子。" /></p>
                <button class="btn red big wide" @click="asking = false">繼續烤</button>
                <button class="btn wide" @click="s.quitGrill(true)">不烤了</button>
            </div>
        </div></Transition>
    </div>
</template>

<style scoped>
.grill { position: absolute; inset: 0; overflow: hidden; }
.veil { z-index: 2; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); z-index: 1; }
.how { position: absolute; top: calc(var(--edge-t) + 14px); left: 50%; width: max-content; max-width: calc(100% - 24px); padding: 12px 24px 14px; background: var(--grain), var(--yellow); clip-path: var(--cut); color: var(--navy); font-size: 21px; line-height: 1.3; translate: -50% 0; }
/* 直拿：左上角有鈕，往下讓 */
@media (max-width: 600px) { .how { top: calc(var(--edge-t) + 58px); } }
.spot { position: absolute; top: 0; left: 0; width: 124px; height: 124px; }
.spot svg { width: 100%; height: 100%; overflow: visible; }
circle { fill: none; }
.rim { stroke: #fff; stroke-width: 13; }
.bed { stroke: #3a2a22; stroke-width: 9; opacity: 0.85; }
.good { stroke: #6fe05e; stroke-width: 9; }
.burn { stroke: #6b1410; stroke-width: 9; }
.hand { fill: #fff; stroke: #3b2219; stroke-width: 2.500; stroke-linejoin: round; }
.spot span { position: absolute; right: -2px; bottom: -2px; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 48% 52% 50% 50% / 52% 48% 52% 48%; background: var(--grain), #f8efd6; box-shadow: 0 2px 4px rgb(0 0 0 / 0.45); font-size: 24px; line-height: 1; }
.ripe span { background: #1f9a55; color: #fff; animation: beat 0.36s ease-in-out infinite alternate; }
@keyframes beat { to { scale: 1.2; } }
.done svg, .done span { opacity: 0; transition: opacity 0.2s; }
.spot i { position: absolute; top: 26%; left: 50%; color: #ffe0d8; font-family: 'Shrimp Sign', sans-serif; font-size: 30px; font-style: normal; text-shadow: 2px 0 #7d110b, -2px 0 #7d110b, 0 2px #7d110b, 0 -2px #7d110b, 0 4px #7d110b; white-space: nowrap; translate: -50% 0; animation: up 1.1s forwards; pointer-events: none; }
.spot i.ok { color: #fff; text-shadow: 2px 0 #126845, -2px 0 #126845, 0 2px #126845, 0 -2px #126845, 0 4px #126845; }
@keyframes up { 20% { scale: 1.15; } 60% { opacity: 1; } to { opacity: 0; translate: -50% -46px; } }
</style>
