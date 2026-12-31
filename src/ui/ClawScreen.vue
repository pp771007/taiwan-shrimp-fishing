<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { buzz } from '../app/settings.ts';
import { CLAW } from '../engine/balance.ts';
import type { ClawEvent, ClawPhase } from '../engine/claw.ts';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Price from './Price.vue';
import StickPad from './StickPad.vue';
import { money } from './text.ts';

/** 夾娃娃機：左邊搖桿、右邊一顆大鈕。鈕上的字跟著現在能做的事換：下爪、下到一半變成收爪 */
const s = useSession();
const { g, audio, onFrame, clawAside } = s;
const claw = s.claw!;
const phase = ref<ClawPhase>(claw.phase);
/** 馬達聲隔多久（秒）一下 */
const WHIRR_S = 0.17;
let whirr = 0;

const heard = (e: ClawEvent) => {
    if (e === 'touch') audio.play('clunk');
    else if (e === 'lift') buzz(40);
    else if (e === 'slip') audio.play('clunk');
    else if (e === 'won') {
        audio.play('thud');
        buzz(90);
    } else if (e === 'done' && claw.won.length) s.clawed(claw.won.splice(0));
};
const tick = (dt: number) => {
    if (s.covered) return;
    claw.tick(dt * 1000);
    const driving = claw.phase === 'steer' && (claw.stick.x || claw.stick.z);
    const busy = driving || claw.phase === 'down' || claw.phase === 'up' || claw.phase === 'home';
    whirr = busy ? whirr - dt : 0;
    if (busy && whirr <= 0) {
        whirr = WHIRR_S;
        audio.play('whirr');
    }
    for (const e of claw.drain()) heard(e);
    phase.value = claw.phase;
};
onFrame.add(tick);

const left = computed(() => g.value.clawLeft);
const sure = computed(() => left.value <= 0);
const lack = computed(() => (sure.value ? 0 : Math.min(CLAW.price, left.value) - g.value.save.coins));
/** 搖桿照畫面的方向推：探頭看旁邊的時候，畫面的右邊是機台的裡面 */
const steer = (x: number, y: number) => (clawAside.value ? claw.steer(-y, -x) : claw.steer(x, -y));
const press = () => {
    if (!claw.busy) s.payClaw();
    else claw.press();
};
const key = (e: KeyboardEvent) => {
    if (e.key !== ' ' || s.covered) return;
    e.preventDefault();
    if (!e.repeat) press();
};
window.addEventListener('keydown', key);
onUnmounted(() => {
    onFrame.delete(tick);
    window.removeEventListener('keydown', key);
    claw.steer(0, 0);
});
</script>

<template>
    <div class="claw">
        <button class="btn small green back" @click="s.leaveClaw()"><Icon name="door" />店裡</button>
        <Coins class="purse" />
        <button class="btn small side" @click="s.aside(!clawAside), audio.play('tap')"><Icon name="eye" />{{ clawAside ? '正面' : '側面' }}</button>
        <div class="foot">
            <template v-if="phase === 'idle'">
                <div class="aside">
                    <button v-if="!sure" class="btn small" :disabled="left > g.save.coins" @click="s.payClaw(true)">補到保夾<Price :n="-left" /></button>
                    <button class="btn small" @click="s.tidyClaw()">重新擺好</button>
                </div>
                <div class="main">
                    <button class="btn red big" :disabled="lack > 0" @click="press"><template v-if="sure">夾到出貨</template><template v-else>投幣<Price :n="-Math.min(CLAW.price, left)" /></template></button>
                    <p v-if="lack > 0" class="tape short">差 {{ money(lack) }}</p>
                </div>
            </template>
            <template v-else>
                <StickPad class="stick" :class="{ off: phase !== 'steer' }" @push="steer" />
                <button class="go" :disabled="phase !== 'steer' && phase !== 'down'" @pointerdown="press" @contextmenu.prevent>{{ phase === 'down' ? '收爪' : '下爪' }}</button>
            </template>
        </div>
    </div>
</template>

<style scoped>
.claw { position: absolute; inset: 0; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); }
.purse { position: absolute; top: var(--edge-t); right: var(--edge-r); }
.side { position: absolute; top: 44%; right: var(--edge-r); flex-direction: column; gap: 0; min-width: 52px; min-height: 58px; padding: 4px 6px; font-size: 15px; }
.foot { position: absolute; inset: auto var(--edge-r) var(--edge-b) var(--edge-l); display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; max-width: max(520px, 190vh); margin-inline: auto; }
.aside { display: grid; gap: 8px; justify-items: start; }
.main { display: grid; gap: 6px; justify-items: end; }
.main .btn { min-height: 88px; min-width: 150px; font-size: 27px; }
.go { width: 128px; height: 128px; border: 7px solid #f7f3e6; border-radius: 50%; background: radial-gradient(circle at 40% 30%, #ff7a66, #f0281c 45%, #b80d0a); box-shadow: 0 7px 0 #8d8676, 0 12px 14px rgb(0 0 0 / 0.45), inset 0 -8px 12px rgb(90 0 0 / 0.45); color: #fff; font-size: 30px; text-shadow: 0 2px 3px rgb(90 0 0 / 0.8); touch-action: none; }
.go:active:not(:disabled) { box-shadow: 0 2px 0 #8d8676, 0 4px 6px rgb(0 0 0 / 0.45), inset 0 -4px 8px rgb(90 0 0 / 0.45); translate: 0 5px; }
.go:disabled { filter: saturate(0.3) brightness(0.75); }
.stick { transition: opacity 0.2s; }
.off { opacity: 0.4; }
</style>
