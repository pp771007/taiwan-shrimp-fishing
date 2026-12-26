<script setup lang="ts">
import { onUnmounted, useTemplateRef, ref } from 'vue';
import { useSession } from '../app/session.ts';

/** 拉扯時唯一要看的東西：線多緊，現在該拉還是該放 */
const { game, onFrame } = useSession();
const needle = useTemplateRef<SVGGElement>('needle');
const fill = useTemplateRef<SVGPathElement>('fill');
const word = ref<'拉' | '放'>('拉');
const hot = ref(false);
const X0 = 18;
const X1 = 262;
const Y = 66;
const TOP = 6;
let shown = 0;
const at = (t: number) => ({ x: X0 + (X1 - X0) * t, y: (1 - t) * (1 - t) * Y + 2 * (1 - t) * t * TOP + t * t * Y });

const draw = (dt: number) => {
    const f = game.fishing.fight;
    if (!f || !needle.value || !fill.value) return;
    const v = Math.min(1, f.tension / f.breakAt);
    shown += (v - shown) * Math.min(1, dt * 22);
    const p = at(shown);
    const q = at(Math.min(1, shown + 0.01));
    const angle = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
    needle.value.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${angle})`);
    fill.value.style.strokeDashoffset = String(1 - shown);
    word.value = f.flicking || f.warning || v > 0.82 ? '放' : '拉';
    hot.value = v > 0.72;
};
onFrame.add(draw);
onUnmounted(() => onFrame.delete(draw));
</script>

<template>
    <div class="fight" :class="{ hot }">
        <b :class="word === '放' ? 'let' : 'pull'">{{ word === '放' ? '放！' : '拉' }}</b>
        <svg viewBox="0 0 280 84" role="img" aria-label="線的鬆緊">
            <defs>
                <linearGradient id="strain"><stop offset="0" stop-color="#7fe07a" /><stop offset=".55" stop-color="#ffd23f" /><stop offset=".8" stop-color="#ff7a2a" /><stop offset="1" stop-color="#e8261a" /></linearGradient>
            </defs>
            <path d="M18 66Q140 6 262 66" class="rim" /><path d="M18 66Q140 6 262 66" class="bed" />
            <path ref="fill" d="M18 66Q140 6 262 66" class="fill" pathLength="1" stroke="url(#strain)" />
            <path d="M213 45.500l4-13M236 55l6-12" class="limit" />
            <g ref="needle"><path d="M0 14L-9 -8Q0 -14 9 -8Z" class="needle" /></g>
        </svg>
    </div>
</template>

<style scoped>
.fight { position: absolute; bottom: max(17%, 96px); left: 50%; width: min(78%, 320px); translate: -50% 0; text-align: center; filter: drop-shadow(0 3px 5px rgb(0 0 0 / 0.45)); }
svg { display: block; width: 100%; overflow: visible; }
path { fill: none; stroke-linecap: round; }
.rim { stroke: #fff; stroke-width: 28; }
.bed { stroke: #2a1a14; stroke-width: 21; }
.fill { stroke-width: 15; stroke-dasharray: 1 2; }
.limit { stroke: #fff; stroke-width: 3; opacity: 0.55; }
.needle { fill: #fff; stroke: #3b2219; stroke-width: 3; stroke-linejoin: round; }
b {
    display: inline-block;
    margin-bottom: -26px;
    color: #fff;
    font-family: 'Shrimp Sign', sans-serif;
    font-size: 58px;
    font-weight: 400;
    line-height: 1;
    --o: #126845;
    text-shadow: 3px 0 var(--o), -3px 0 var(--o), 0 3px var(--o), 0 -3px var(--o), 2px 2px var(--o), -2px 2px var(--o), 2px -2px var(--o), -2px -2px var(--o), 0 6px var(--o);
}
.let { --o: #a3150f; color: #ffe95a; animation: shake 0.16s linear infinite; }
.hot svg { animation: shake 0.12s linear infinite; }
@keyframes shake { 25% { transform: translateX(-3px) rotate(-1.5deg); } 75% { transform: translateX(3px) rotate(1.5deg); } }
</style>
