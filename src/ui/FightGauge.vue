<script setup lang="ts">
import { onUnmounted, useTemplateRef, ref } from 'vue';
import { useSession } from '../app/session.ts';

/** 拉扯時唯一要看的東西：線多緊，現在該拉還是該放 */
const { game, onFrame } = useSession();
const needle = useTemplateRef<SVGGElement>('needle');
const word = ref<'拉' | '放'>('拉');
const hot = ref(false);
/** 指針秤的錶面：圓心、半徑、從正上方往兩邊各轉幾度 */
const CX = 130;
const CY = 128;
const SWING = 64;
const at = (t: number, r: number) => {
    const a = ((t * 2 - 1) * SWING * Math.PI) / 180;
    return `${(CX + Math.sin(a) * r).toFixed(1)} ${(CY - Math.cos(a) * r).toFixed(1)}`;
};
const arc = (from: number, to: number, r: number) => `M${at(from, r)}A${r} ${r} 0 0 1 ${at(to, r)}`;
const ZONES = [
    { d: arc(0, 0.55, 91), color: '#3fae5a' },
    { d: arc(0.55, 0.8, 91), color: '#ffc21f' },
    { d: arc(0.8, 1, 91), color: '#d6231c' },
];
const TICKS = Array.from({ length: 21 }, (_, i) => `M${at(i / 20, 82)}L${at(i / 20, i % 5 ? 76 : 68)}`).join('');
let shown = 0;

const draw = (dt: number) => {
    const f = game.fishing.fight;
    if (!f || !needle.value) return;
    const v = Math.min(1, f.tension / f.breakAt);
    shown += (v - shown) * Math.min(1, dt * 22);
    needle.value.setAttribute('transform', `rotate(${(shown * 2 - 1) * SWING} ${CX} ${CY})`);
    word.value = f.flicking || f.warning || v > 0.82 ? '放' : '拉';
    hot.value = v > 0.72;
};
onFrame.add(draw);
onUnmounted(() => onFrame.delete(draw));
</script>

<template>
    <div class="fight" :class="{ hot }">
        <!-- 菜市場那種綠殼的指針秤 -->
        <svg viewBox="0 0 260 142" role="img" aria-label="線的鬆緊">
            <path d="M14 136V128A116 116 0 0 1 246 128V136Q246 141 241 141H19Q14 141 14 136Z" class="shell" />
            <path d="M24 128A106 106 0 0 1 236 128V132H24Z" class="face" />
            <path v-for="z in ZONES" :key="z.color" :d="z.d" :stroke="z.color" class="zone" />
            <path :d="TICKS" class="ticks" />
            <g ref="needle"><path :d="`M${CX - 5} ${CY}L${CX} 30L${CX + 5} ${CY}Z`" class="needle" /></g>
            <path d="M50 62Q80 30 122 27" class="glare" />
        </svg>
        <b class="sign huge" :class="word === '放' ? 'let' : 'pull'">{{ word === '放' ? '放！' : '拉' }}</b>
    </div>
</template>

<style scoped>
.fight { position: absolute; bottom: max(16%, 92px); left: 50%; width: min(66%, 270px); translate: -50% 0; text-align: center; filter: drop-shadow(0 4px 6px rgb(0 0 0 / 0.45)); }
svg { display: block; width: 100%; overflow: visible; }
.shell { fill: #1f7f56; stroke: #0d3d29; stroke-width: 3; }
.face { fill: #fffbe9; stroke: #cfd6cf; stroke-width: 3; }
.zone { fill: none; stroke-width: 15; }
.ticks { fill: none; stroke: #2a1d18; stroke-width: 2; }
.needle { fill: #d6231c; stroke: #7d0806; stroke-width: 1.5; stroke-linejoin: round; }
.glare { fill: none; stroke: #fff; stroke-width: 6; stroke-linecap: round; opacity: 0.55; }
b { --o: #126845; position: absolute; right: 0; bottom: -24px; left: 0; color: #fff; font-size: 56px; line-height: 1; }
.let { --o: #a3150f; color: #ffe95a; animation: shake 0.16s linear infinite; }
.hot svg { animation: shake 0.12s linear infinite; }
@keyframes shake { 25% { transform: translateX(-3px) rotate(-1.5deg); } 75% { transform: translateX(3px) rotate(1.5deg); } }
</style>
