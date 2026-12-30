<script setup lang="ts">
import { onUnmounted, reactive, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { buzz } from '../app/settings.ts';
import { GRILL_NET, PLATE_Z, sideLook } from '../engine/grill.ts';
import { DISH_Z } from '../world/coals.ts';
import Icon from './Icon.vue';
import Words from './Words.vue';

/** 拖著蝦換位置、點一下翻面、拖到盤子上就是烤好了。熟了沒有看顏色，不放指針 */
const s = useSession();
const grill = s.grill!;
/** 手指動超過這麼多像素才算拖 */
const DRAG_PX = 9;
/** 手指會蓋住蝦，夾起來的時候往上讓 */
const FINGER_PX = 46;
/** 鍵盤按一下搬多遠（公尺） */
const STEP_M = 0.04;
/** 第一次烤，要他動手的時候火慢下來 */
const SLOW = 0.3;
const NOTES = { raw: '還生', good: '剛好', over: '烤過頭' } as const;

const list = reactive(grill.list.map(() => ({ x: 0, y: 0, note: '', key: 0, off: false })));
const over = ref(false);
const asking = ref(false);
let hand: { i: number; id: number; x: number; y: number; lift: number; moved: boolean } | null = null;

const say = (i: number, note: string) => Object.assign(list[i]!, { note, key: list[i]!.key + 1 });

/** 還沒做過的動作，手在旁邊做給他看：搬到旺火、翻面、夾到盤子 */
type Lesson = 'grillMove' | 'grillFlip' | 'grillPlate';
const guide = reactive({ kind: null as Lesson | null, x: 0, y: 0, dx: 0, dy: 0 });
const lesson = (): { kind: Lesson; i: number } | null => {
    if (hand?.moved) return null;
    const find = (ok: (x: (typeof grill.list)[number]) => boolean) => grill.list.findIndex((x) => !x.off && !x.held && ok(x));
    const done = find((x) => x.heat.every((h) => sideLook(h) !== 'raw'));
    if (done >= 0 && !s.knows('grillPlate')) return { kind: 'grillPlate', i: done };
    const turn = find((x) => sideLook(x.heat[x.down]) === 'good' && sideLook(x.heat[x.down ? 0 : 1]) === 'raw');
    if (turn >= 0 && !s.knows('grillFlip')) return { kind: 'grillFlip', i: turn };
    const cold = find((x) => grill.hotAt(x.x, x.z) < 0.3);
    return cold >= 0 && !s.knows('grillMove') ? { kind: 'grillMove', i: cold } : null;
};
const teach = () => {
    const now = over.value || asking.value ? null : lesson();
    guide.kind = now?.kind ?? null;
    if (!now) return;
    const from = list[now.i]!;
    const to = now.kind === 'grillMove' ? s.world.grillAt(grill.fire.x, grill.fire.z) : now.kind === 'grillPlate' ? s.world.grillAt(0, DISH_Z) : from;
    Object.assign(guide, { x: from.x, y: from.y, dx: to.x - from.x, dy: to.y - from.y });
};

const end = () => {
    if (over.value) return;
    over.value = true;
    hand = null;
    window.setTimeout(() => s.finishGrill(), 900);
};
const frame = (dt: number) => {
    s.world.grillSpots().forEach((at, i) => Object.assign(list[i]!, at, { off: grill.list[i]!.off !== null }));
    teach();
    if (over.value || asking.value) return;
    grill.tick(dt * 1000 * (guide.kind && guide.kind !== 'grillMove' ? SLOW : 1));
    s.audio.sizzle(Math.min(1, grill.list.reduce((sum, x) => sum + (x.off || x.held ? 0 : 0.15 + 0.35 * grill.hotAt(x.x, x.z)), 0) * grill.power));
    for (const e of grill.events.splice(0)) {
        if (e.type === 'spark') buzz(20);
        if (e.type === 'flame') s.audio.play('flare');
        if (e.type === 'burnt') {
            say(e.i, '焦了');
            s.audio.play('burnt');
            buzz(60);
        }
    }
    if (grill.over) end();
};
s.onFrame.add(frame);
onUnmounted(() => s.onFrame.delete(frame));

const flip = (i: number) => {
    const look = over.value ? null : grill.flip(i);
    if (!look) return;
    if (look === 'good') s.learn('grillFlip');
    say(i, NOTES[look]);
    s.audio.play('flip');
    s.world.flipGrill(i);
    buzz(30);
};
const put = (i: number, x: number, z: number) => {
    grill.drop(i, x, z);
    const it = grill.list[i]!;
    if (it.off === 'plate') {
        const looks = it.heat.map(sideLook);
        const look = looks.includes('raw') ? 'raw' : looks.includes('over') ? 'over' : 'good';
        if (look !== 'raw') s.learn('grillPlate');
        say(i, look === 'good' ? '漂亮' : NOTES[look]);
        s.audio.play(look === 'good' ? 'done' : 'tap');
        buzz(30);
    } else if (grill.hotAt(it.x, it.z) > 0.5) s.learn('grillMove');
};

const down = (i: number, e: PointerEvent) => {
    if (hand || over.value || list[i]!.off) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    hand = { i, id: e.pointerId, x: e.clientX, y: e.clientY, lift: e.pointerType === 'mouse' ? 0 : FINGER_PX, moved: false };
};
const at = (e: PointerEvent) => s.world.grillPoint(e.clientX, e.clientY - hand!.lift);
const move = (e: PointerEvent) => {
    if (hand?.id !== e.pointerId) return;
    if (!hand.moved) {
        if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < DRAG_PX) return;
        // 按著還沒動的時候焦掉了，就沒得夾
        if (!grill.lift(hand.i)) {
            hand = null;
            return;
        }
        hand.moved = true;
    }
    const p = at(e);
    s.world.carryGrill(hand.i, p.x, p.z);
};
const up = (e: PointerEvent) => {
    if (hand?.id !== e.pointerId) return;
    if (hand.moved) {
        const p = at(e);
        put(hand.i, p.x, p.z);
    } else if (e.type === 'pointerup') flip(hand.i);
    hand = null;
};
const KEYS: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const key = (i: number, e: KeyboardEvent) => {
    const way = KEYS[e.key];
    if (!way || hand || over.value) return;
    e.preventDefault();
    const { x, z } = grill.list[i]!;
    const to = z + way[1] * STEP_M;
    // 已經在最靠自己的那一排，再往下就是盤子
    if (grill.lift(i)) put(i, x + way[0] * STEP_M, to > GRILL_NET.z + STEP_M / 2 ? PLATE_Z + STEP_M : to);
};
/** 手指點的已經在放開的時候算過了，這裡只收鍵盤 */
const press = (i: number, e: MouseEvent) => {
    if (e.detail === 0) flip(i);
};

const leave = () => {
    if (over.value) return;
    if (grill.fresh) s.quitGrill(false);
    else asking.value = !asking.value;
};
s.leaving = leave;
onUnmounted(() => (s.leaving = null));
</script>

<template>
    <div class="grill">
        <button v-if="!over" class="btn small green back" @click="leave"><Icon name="door" />店裡</button>
        <template v-for="(x, i) in list" :key="i">
            <button v-show="!x.off" class="spot" :aria-label="`第 ${i + 1} 隻蝦，翻面`" :style="{ transform: `translate(${x.x}px, ${x.y}px) translate(-50%, -50%)` }" @pointerdown="down(i, $event)" @pointermove="move" @pointerup="up" @pointercancel="up" @click="press(i, $event)" @keydown="key(i, $event)" />
            <i v-if="x.note" :key="`n${x.key}`" class="note" role="status" :class="{ ok: x.note === '剛好' || x.note === '漂亮' }" :style="{ left: `${x.x}px`, top: `${x.y}px` }">{{ x.note }}</i>
        </template>
        <div v-if="guide.kind" :key="guide.kind" class="hand" :class="{ tap: guide.kind === 'grillFlip' }" aria-hidden="true" :style="{ left: `${guide.x}px`, top: `${guide.y}px`, '--dx': `${guide.dx}px`, '--dy': `${guide.dy}px` }"><Icon name="hand" /></div>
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
.grill { position: absolute; inset: 0; overflow: hidden; touch-action: none; }
.veil { z-index: 3; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); z-index: 2; }
.spot { position: absolute; top: 0; left: 0; width: 92px; height: 72px; border-radius: 50%; background: none; cursor: grab; touch-action: none; }
.spot:active { cursor: grabbing; }
.note { position: absolute; z-index: 1; color: #ffe0d8; font-family: 'Shrimp Sign', sans-serif; font-size: 30px; font-style: normal; text-shadow: 2px 0 #7d110b, -2px 0 #7d110b, 0 2px #7d110b, 0 -2px #7d110b, 0 4px #7d110b; white-space: nowrap; translate: -50% -130%; animation: up 1.1s forwards; pointer-events: none; }
.note.ok { color: #fff; text-shadow: 2px 0 #126845, -2px 0 #126845, 0 2px #126845, 0 -2px #126845, 0 4px #126845; }
@keyframes up { 20% { scale: 1.15; } 60% { opacity: 1; } to { opacity: 0; translate: -50% -230%; } }
.hand { position: absolute; z-index: 1; pointer-events: none; animation: carry 1.9s ease-in-out infinite; }
.hand .icon { position: absolute; top: 2px; left: -28px; width: 72px; height: 72px; filter: drop-shadow(0 4px 5px rgb(0 0 0 / 0.4)); }
@keyframes carry { 0%, 18% { translate: 0 0; opacity: 1; } 72%, 86% { translate: var(--dx) var(--dy); opacity: 1; } 100% { translate: var(--dx) var(--dy); opacity: 0; } }
.hand.tap { animation: none; }
.tap .icon { animation: tap 0.7s ease-in-out infinite alternate; }
@keyframes tap { from { translate: 8px 16px; } to { translate: 0 0; scale: 0.9; } }
</style>
