<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue';
import { useSession } from '../app/session.ts';
import { buzz } from '../app/settings.ts';
import { CLAW } from '../engine/balance.ts';
import type { ClawEvent, ClawPhase } from '../engine/claw.ts';
import type { Skin } from '../engine/deeds.ts';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Price from './Price.vue';
import { money } from './text.ts';

/** 夾娃娃機：從頭到尾只有一顆鈕，位置不換。投幣、按住往右、再按住往裡面，剩下的爪子自己跑 */
const s = useSession();
const { g, audio, onFrame } = s;
const claw = s.claw!;
const phase = ref<ClawPhase>(claw.phase);
const down = ref(false);
const boxes = ref(claw.boxes.length);
/** 爪子上的是哪一件；掉進洞裡的那一刻它已經不在爪子上了 */
const caught = shallowRef<Skin | null>(null);
/** 馬達聲隔多久（秒）一下 */
const WHIRR_S = 0.17;
let whirr = 0;

const heard = (e: ClawEvent) => {
    if (e === 'stop' || e === 'touch') audio.play('clunk');
    else if (e === 'lift') buzz(40);
    else if (e === 'slip') {
        audio.play('thud');
        buzz(90);
    } else if (e === 'won') {
        audio.play('thud');
        s.clawed(caught.value!);
    }
};
const tick = (dt: number) => {
    if (s.covered) return;
    if (claw.held) caught.value = claw.held.item;
    claw.tick(dt * 1000);
    const busy = claw.moving || claw.phase === 'down' || claw.phase === 'up' || claw.phase === 'home';
    whirr = busy ? whirr - dt : 0;
    if (busy && whirr <= 0) {
        whirr = WHIRR_S;
        audio.play('whirr');
    }
    for (const e of claw.drain()) heard(e);
    phase.value = claw.phase;
    down.value = claw.moving;
    boxes.value = claw.boxes.length;
};
onFrame.add(tick);

const waiting = computed(() => phase.value === 'right' || phase.value === 'back');
const lack = computed(() => CLAW.price - g.value.save.coins);
const sure = computed(() => g.value.clawLeft);
/** 投幣那一下放開之後，再按下去才算在操作 */
const grab = (e: PointerEvent) => {
    if (!claw.waiting) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    claw.press(true);
};
const letGo = () => claw.press(false);
const pay = () => {
    if (!claw.busy) s.payClaw();
};
const key = (e: KeyboardEvent) => {
    if (e.key !== ' ' || s.covered) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.type === 'keyup') letGo();
    else if (claw.waiting) claw.press(true);
    else pay();
};
window.addEventListener('keydown', key);
window.addEventListener('keyup', key);
window.addEventListener('blur', letGo);
onUnmounted(() => {
    letGo();
    onFrame.delete(tick);
    window.removeEventListener('keydown', key);
    window.removeEventListener('keyup', key);
    window.removeEventListener('blur', letGo);
});
</script>

<template>
    <div class="claw">
        <button class="btn small green back" @click="s.leaveClaw()"><Icon name="door" />店裡</button>
        <Coins class="purse" />
        <div class="foot">
            <p v-if="!boxes && phase === 'idle'" class="tape">裡面的都被你夾光了</p>
            <template v-else>
                <span v-if="phase === 'idle'" class="tape">{{ sure > 1 ? `再 ${sure} 次保證夾到` : '這次保證夾到' }}</span>
                <button class="btn red big wide" :class="{ down }" :disabled="phase === 'idle' ? lack > 0 : !waiting" @click="pay" @pointerdown="grab" @pointerup="letGo" @pointercancel="letGo" @contextmenu.prevent>
                    <template v-if="phase === 'idle'">投幣<Price :n="-CLAW.price" /></template>
                    <template v-else-if="down">放開就停</template>
                    <template v-else-if="phase === 'right'"><Icon name="right" />按住往右</template>
                    <template v-else-if="phase === 'back'"><Icon name="up" />按住往裡面</template>
                    <template v-else>…</template>
                </button>
                <p v-if="phase === 'idle' && lack > 0" class="tape short">差 {{ money(lack) }}</p>
            </template>
        </div>
    </div>
</template>

<style scoped>
.claw { position: absolute; inset: 0; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); }
.purse { position: absolute; top: var(--edge-t); right: var(--edge-r); }
.foot { position: absolute; inset: auto var(--edge-r) var(--edge-b) var(--edge-l); display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: 420px; margin-inline: auto; }
.foot .tape { font-size: 19px; }
.foot .btn { min-height: 88px; font-size: 28px; touch-action: none; }
.foot .btn .icon { width: 1.4em; height: 1.4em; }
.down { transform: translateY(3px) scale(0.98); filter: brightness(1.16) !important; }
@media (min-aspect-ratio: 1/1) and (max-height: 440px) {
    .foot { inset: auto var(--edge-r) var(--edge-b) auto; width: 240px; }
}
</style>
