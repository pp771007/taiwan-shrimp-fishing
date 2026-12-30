<script setup lang="ts">
import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue';
import { useSession } from '../app/session.ts';
import { buzz } from '../app/settings.ts';
import Icon from './Icon.vue';

/** 刷池子：手指就是刷子，青苔刷掉九成就算完 */
const s = useSession();
const board = useTemplateRef<HTMLCanvasElement>('board');
const brush = useTemplateRef<HTMLElement>('brush');
const left = ref(1);
const done = ref(false);
const COLS = 18;
const ENOUGH = 0.1;
let rows = 0;
let grime: boolean[] = [];
let g: CanvasRenderingContext2D;
let last: { x: number; y: number } | null = null;
let since = 0;

const lay = () => {
    const el = board.value!;
    const px = Math.min(2, window.devicePixelRatio);
    el.width = el.clientWidth * px;
    el.height = el.clientHeight * px;
    g = el.getContext('2d')!;
    const { width: w, height: h } = el;
    // 一層滑滑的青苔：先整片鋪滿，再暈開深淺，最後是水往下流的痕跡
    g.fillStyle = 'rgba(92,118,52,.86)';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 170; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = (0.08 + Math.random() * 0.24) * w;
        const tone = ['64,92,38', '116,138,62', '78,104,42', '132,126,66'][i % 4]!;
        const blob = g.createRadialGradient(x, y, 0, x, y, r);
        blob.addColorStop(0, `rgba(${tone},.34)`);
        blob.addColorStop(1, `rgba(${tone},0)`);
        g.fillStyle = blob;
        g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const long = (0.05 + Math.random() * 0.22) * h;
        const flow = g.createLinearGradient(0, y, 0, y + long);
        const tone = i % 3 ? '58,82,34' : '150,160,84';
        flow.addColorStop(0, `rgba(${tone},0)`);
        flow.addColorStop(0.7, `rgba(${tone},.3)`);
        flow.addColorStop(1, `rgba(${tone},0)`);
        g.strokeStyle = flow;
        g.lineWidth = (2 + Math.random() * 11) * px;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + (Math.random() - 0.5) * 26 * px, y + long / 2, x + (Math.random() - 0.5) * 18 * px, y + long);
        g.stroke();
    }
    for (let i = 0; i < 420; i++) {
        g.fillStyle = i % 2 ? 'rgba(186,196,112,.4)' : 'rgba(40,58,24,.4)';
        g.beginPath();
        g.arc(Math.random() * w, Math.random() * h, (0.6 + Math.random() * 1.7) * px, 0, 7);
        g.fill();
    }
    rows = Math.ceil((h / w) * COLS);
    grime = Array.from({ length: COLS * rows }, () => true);
    g.globalCompositeOperation = 'destination-out';
};

/** 手機把遊戲放到背後會收走畫布的內容：青苔重鋪一次，刷過的地方照樣是乾淨的 */
const relay = () => {
    const was = grime;
    lay();
    grime = was;
    const cell = board.value!.width / COLS;
    grime.forEach((dirty, i) => {
        if (!dirty) g.clearRect((i % COLS) * cell, Math.floor(i / COLS) * cell, cell + 1, cell + 1);
    });
};

/** 刷子移到這裡（畫面上的位置）；`wet` 是有壓在牆上 */
const rub = (atX: number, atY: number, wet: boolean) => {
    if (done.value) return;
    const el = board.value!;
    const box = el.getBoundingClientRect();
    // 網址列收放、轉向會改變大小；青苔不重鋪，只換算比例
    const x = ((atX - box.left) * el.width) / box.width;
    const y = ((atY - box.top) * el.height) / box.height;
    if (brush.value) brush.value.style.transform = `translate(${atX - box.left}px, ${atY - box.top}px) translate(-24%, -78%)`;
    if (!wet) {
        last = null;
        return;
    }
    const size = el.width * 0.17;
    const from = last ?? { x: x - 1, y };
    g.lineWidth = size;
    // 刷毛：一整條再加幾道，邊緣有刷痕
    g.strokeStyle = 'rgba(0,0,0,.85)';
    g.beginPath();
    g.moveTo(from.x, from.y);
    g.lineTo(x, y);
    g.stroke();
    g.lineWidth = size * 0.07;
    g.strokeStyle = 'rgba(0,0,0,.6)';
    for (const k of [-0.6, -0.54, 0.55, 0.62]) {
        g.beginPath();
        g.moveTo(from.x + size * k * 0.9, from.y + size * k * 0.5);
        g.lineTo(x + size * k * 0.9, y + size * k * 0.5);
        g.stroke();
    }
    last = { x, y };
    const cell = el.width / COLS;
    for (let i = 0; i < grime.length; i++) {
        if (!grime[i]) continue;
        const cx = ((i % COLS) + 0.5) * cell;
        const cy = (Math.floor(i / COLS) + 0.5) * cell;
        const t = Math.max(0, Math.min(1, ((cx - from.x) * (x - from.x) + (cy - from.y) * (y - from.y)) / ((x - from.x) ** 2 + (y - from.y) ** 2 || 1)));
        if (Math.hypot(cx - from.x - (x - from.x) * t, cy - from.y - (y - from.y) * t) < size * 0.5) grime[i] = false;
    }
    const now = performance.now();
    if (now - since > 95) {
        since = now;
        s.audio.play('scrub');
        buzz(20);
    }
    left.value = grime.filter(Boolean).length / grime.length;
    if (left.value < ENOUGH) finish();
};
let timer = 0;
const finish = () => {
    done.value = true;
    s.audio.play('fresh');
    s.chored();
    timer = window.setTimeout(() => s.leaveChore(), 1300);
};
const scrub = (e: PointerEvent) => rub(e.clientX, e.clientY, e.buttons > 0 || e.pointerType !== 'mouse');

/** 用鍵盤的人：方向鍵推著刷子走，一秒刷過整個畫面的寬 */
const keys = new Set<string>();
const hand = { x: window.innerWidth * 0.42, y: window.innerHeight * 0.52 };
const axis = (less: string, more: string) => (keys.has(more) ? 1 : 0) - (keys.has(less) ? 1 : 0);
const push = (dt: number) => {
    const dx = axis('ArrowLeft', 'ArrowRight');
    const dy = axis('ArrowUp', 'ArrowDown');
    if (!dx && !dy) return;
    const { innerWidth: w, innerHeight: h } = window;
    const step = Math.max(w, h) * dt;
    hand.x = Math.max(0, Math.min(w, hand.x + dx * step));
    hand.y = Math.max(0, Math.min(h, hand.y + dy * step));
    rub(hand.x, hand.y, true);
};
const key = (e: KeyboardEvent) => {
    if (e.type === 'keyup') keys.delete(e.key);
    else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        if (!keys.size) last = null;
        keys.add(e.key);
    }
};
s.onFrame.add(push);
window.addEventListener('keydown', key);
window.addEventListener('keyup', key);
onUnmounted(() => {
    s.onFrame.delete(push);
    window.removeEventListener('keydown', key);
    window.removeEventListener('keyup', key);
    window.clearTimeout(timer);
});
const down = (e: PointerEvent) => {
    board.value!.setPointerCapture(e.pointerId);
    last = null;
    scrub(e);
};
const lift = () => (last = null);
onMounted(lay);
</script>

<template>
    <div class="chore solid">
        <div class="wall" :class="{ done }">
            <canvas ref="board" @contextrestored="relay" @pointerdown="down" @pointermove="scrub" @pointerup="lift" @pointercancel="lift" />
            <div ref="brush" class="brush"><Icon name="brush" /></div>
            <i v-if="done" class="shine" />
        </div>
        <button v-if="!done" class="btn small green back" @click="s.toCounter()"><Icon name="door" />櫃台</button>
        <div class="meter"><Icon name="brush" /><span><i :style="{ width: `${Math.min(1, (1 - left) / (1 - ENOUGH)) * 100}%` }" /></span></div>
    </div>
</template>

<style scoped>
.chore { position: absolute; inset: 0; background: #0f5a55; }
.wall { position: absolute; inset: 0; background: linear-gradient(rgb(255 255 255 / 0.14), transparent 40%), conic-gradient(#e9f7f2 25%, transparent 0) 0 0 / 0 0, repeating-linear-gradient(0deg, #e4f1ec 0 4px, transparent 4px 58px), repeating-linear-gradient(90deg, #e4f1ec 0 4px, transparent 4px 58px), linear-gradient(135deg, #38a9c4, #1f86a6); }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: none; }
.brush { position: absolute; top: 0; left: 0; transform: translate(42vw, 52vh); pointer-events: none; }
.brush .icon { width: 118px; height: 118px; filter: drop-shadow(0 7px 7px rgb(0 0 0 / 0.4)); }
.done canvas { opacity: 0; transition: opacity 0.4s; }
.done .brush { opacity: 0; transition: opacity 0.3s; }
.shine { position: absolute; inset: 0; background: linear-gradient(115deg, transparent 40%, rgb(255 255 255 / 0.85) 50%, transparent 60%) 0 0 / 300% 100%; animation: shine 0.9s 0.2s both; }
@keyframes shine { from { background-position: 110% 0; } to { background-position: -10% 0; } }
.meter { position: absolute; top: calc(var(--edge-t) + 4px); left: 50%; display: flex; align-items: center; gap: 8px; width: min(76%, 320px); padding: 8px 20px 8px 12px; background: var(--grain), #f8efd6; clip-path: var(--torn); translate: -50% 0; pointer-events: none; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); }
@media (max-width: 600px) { .meter { top: calc(var(--edge-t) + 58px); } }
.meter span { flex: 1; height: 17px; background: var(--ruler) 0 100% / 10% 17px repeat-x; }
.meter i { display: block; height: 11px; background: #1f9a55; clip-path: polygon(0 20%, 100% 0, calc(100% - 2px) 100%, 0 88%); }
</style>
