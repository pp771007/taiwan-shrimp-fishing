<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { HOUR_MS, RIVALS } from '../engine/balance.ts';
import CatchCard from './CatchCard.vue';
import CoachPanel from './CoachPanel.vue';
import Coins from './Coins.vue';
import FightGauge from './FightGauge.vue';
import Icon from './Icon.vue';
import { clock, jin, rivalFaces } from './text.ts';

const s = useSession();
const { g, card, coach } = s;
const LOW_MS = 50_000;
const left = computed(() => (g.value.match ? g.value.match.leftMs : g.value.save.ticketMs));
const rival = computed(() => RIVALS[g.value.save.rank]);
const progress = computed(() => Math.min(1, g.value.save.window.g / (rival.value?.hourG ?? 1)));
const drinks = computed(() => Object.values(g.value.save.drinks).reduce((a, b) => a + b, 0));
const uses = computed(() => g.value.save.baits[g.value.save.bait]);
const ranking = computed(() => {
    const m = g.value.match;
    if (!m) return [];
    return [...m.rivals.map((r) => ({ id: r.id, name: r.name, count: r.count, g: r.g })), { id: 'me', name: '你', count: m.count, g: m.g }].sort((a, b) => b.count - a.count || b.g - a.g);
});
/** 看戰利品、拉扯的時候，旁邊的鈕先收起來 */
const quiet = computed(() => card.value !== null || g.value.fishing.phase === 'fight');
</script>

<template>
    <div class="fish">
        <div class="top">
            <div class="row">
                <button class="led" :class="{ low: left < LOW_MS }" aria-label="剩下的時間" @click="s.sheet.value = 'time'">{{ clock(left) }}</button>
                <div class="right">
                    <Coins v-if="!g.match" v-show="s.sheet.value !== 'gear'" />
                    <button class="chip round" aria-label="設定" @click="s.sheet.value = 'settings'"><Icon name="gear" /></button>
                </div>
            </div>
            <ol v-if="g.match" class="score">
                <li v-for="r in ranking" :key="r.id" :class="{ me: r.id === 'me' }"><span>{{ r.name }}</span><b>{{ r.count }}</b></li>
            </ol>
            <div v-else-if="rival" class="goal" role="img" :aria-label="`這小時 ${g.save.window.g} 克，贏過${rival.name}要 ${rival.hourG} 克`">
                <span class="faces"><img v-for="f in rivalFaces(rival.id)" :key="f" :src="s.face(f)" alt="" /></span>
                <span class="bar"><i :style="{ width: `${progress * 100}%` }" /></span>
                <span class="num">{{ g.save.window.g }}<small>/{{ rival.hourG }}g</small></span>
            </div>
        </div>

        <Transition name="fade">
            <div v-if="!quiet" class="tools">
                <button class="cell" @click="s.sheet.value = 'net'"><Icon name="net" />蝦網<span v-if="g.save.net.length" class="count">{{ g.save.net.length }}</span></button>
                <span class="gap" />
                <button v-if="g.save.sip || drinks" class="cell" @click="s.sheet.value = 'drinks'">
                    <Icon :name="g.save.sip ? `drink:${g.save.sip.drink}` : 'drink'" />
                    <template v-if="g.save.sip">{{ clock(g.save.sip.leftMs) }}</template><template v-else>飲料</template>
                    <span v-if="drinks" class="count">{{ drinks }}</span>
                </button>
                <button class="cell" @click="s.sheet.value = 'gear'"><Icon :name="`bait:${g.save.bait}`" />餌<span v-if="uses" class="count">{{ uses }}</span></button>
            </div>
        </Transition>

        <FightGauge v-if="g.fishing.phase === 'fight'" />
        <CoachPanel v-if="coach" />
        <Transition name="rise"><CatchCard v-if="card" :card="card" /></Transition>
        <span class="sr" role="status">{{ g.save.window.count }} 隻 {{ jin(g.save.window.g) }}，每 {{ HOUR_MS / 60000 }} 分鐘重算</span>
    </div>
</template>

<style scoped>
.fish { position: absolute; inset: 0; overflow: hidden; }
.top { position: absolute; top: var(--edge-t); left: var(--edge-l); right: var(--edge-r); display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
.row { display: flex; align-items: flex-start; gap: 8px; width: 100%; }
.right { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.led.low { animation: blink 1s steps(2, jump-none) infinite; }
@keyframes blink { 50% { color: #ffd23f; box-shadow: inset 0 0 18px rgb(255 60 20 / 0.7), 0 0 0 1.5px #ff5a2c, 0 4px 8px rgb(0 0 0 / 0.4); } }

.goal { display: flex; align-items: center; gap: 7px; height: 38px; padding: 3px 12px 3px 4px; border-radius: 20px; background: rgb(18 26 22 / 0.62); color: #fff; font-size: 16px; }
.faces { display: flex; }
.faces img { width: 32px; height: 32px; border: 2px solid #fff; border-radius: 50%; background: #bfe3d3; object-fit: cover; object-position: 50% 20%; }
.faces img + img { margin-left: -12px; }
.bar { width: 62px; height: 11px; overflow: hidden; border: 2px solid #fff; border-radius: 8px; background: rgb(0 0 0 / 0.4); }
.bar i { display: block; height: 100%; background: linear-gradient(#ffe98f, #ffb01f); transition: width 0.5s; }
.num { font-variant-numeric: tabular-nums; }
.num small { margin-left: 1px; font-size: 14px; opacity: 0.8; }

.score { display: grid; gap: 2px; min-width: 128px; margin: 0; padding: 7px 10px; border-radius: 12px; background: rgb(18 26 22 / 0.7); color: #fff; font-size: 16px; list-style: none; }
.score li { display: flex; justify-content: space-between; gap: 12px; padding: 1px 6px; border-radius: 6px; }
.score b { font-family: 'Shrimp LED', sans-serif; font-size: 19px; font-weight: 400; line-height: 1.2; }
.score .me { background: #ffd23f; color: var(--ink); }

.tools { position: absolute; right: var(--edge-r); bottom: var(--edge-b); left: var(--edge-l); display: flex; align-items: flex-end; gap: 9px; }
.gap { flex: 1; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
