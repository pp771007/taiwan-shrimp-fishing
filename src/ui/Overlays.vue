<script setup lang="ts">
import { onUnmounted, useTemplateRef } from 'vue';
import { useSession } from '../app/session.ts';
import { drinkOf } from '../engine/balance.ts';
import Icon from './Icon.vue';

/** 不用按、自己會消失的東西：旁人講話、大字、小條、老闆請的飲料 */
const { bubble, shout, notes, gift, world, onFrame } = useSession();
const box = useTemplateRef<HTMLElement>('box');
const MARGIN = 12;
const follow = () => {
    const el = box.value;
    const b = bubble.value;
    if (!el || !b) return;
    const at = world.speaker(b.who);
    const w = el.offsetWidth;
    const x = at?.x ?? window.innerWidth / 2;
    const left = Math.min(window.innerWidth - w - MARGIN, Math.max(MARGIN, x - w / 2));
    const top = Math.max(66, (at?.y ?? 160) - el.offsetHeight - 14);
    // 矮螢幕配大字時，櫃台的紙會頂到老闆頭上；沒地方放就不放，不要蓋住鈕
    const desk = document.querySelector('.desk')?.getBoundingClientRect();
    const hidden = desk && desk.left < left + w && desk.top < top + el.offsetHeight;
    el.style.visibility = hidden ? 'hidden' : '';
    el.style.transform = `translate(${left}px, ${top}px)`;
    el.style.setProperty('--tail', `${Math.min(w - 26, Math.max(26, x - left))}px`);
};
onFrame.add(follow);
onUnmounted(() => onFrame.delete(follow));
</script>

<template>
    <div class="over">
        <div v-if="bubble" ref="box" class="bubble"><p :key="bubble.key">{{ bubble.text }}</p></div>

        <Transition name="pop">
            <div v-if="shout" :key="shout.key" class="shout" :class="shout.tone" role="status"><b>{{ shout.text }}</b><span v-if="shout.sub">{{ shout.sub }}</span></div>
        </Transition>

        <TransitionGroup name="pop" tag="div" class="notes">
            <p v-for="n in notes" :key="n.key" class="chip"><Icon :name="n.icon" />{{ n.text }}</p>
        </TransitionGroup>

        <Transition name="pop">
            <div v-if="gift" :key="gift.key" class="gift">
                <Icon :name="`drink:${gift.drink}`" />
                <div><p>{{ gift.why === 'double' ? '老闆請你' : '彩帶蝦換到' }}</p><b>{{ drinkOf(gift.drink).name }}</b><p class="dim">{{ drinkOf(gift.drink).effect }}</p></div>
            </div>
        </Transition>
    </div>
</template>

<style scoped>
.over { position: absolute; inset: 0; overflow: hidden; }
.bubble { position: absolute; top: 0; left: 0; max-width: min(78%, 300px); padding: 9px 16px 10px; border: 3px solid var(--ink); border-radius: 20px; background: #fff; box-shadow: 0 4px 8px rgb(0 0 0 / 0.3); font-size: 18px; line-height: 1.35; }
.bubble::before, .bubble::after { content: ''; position: absolute; top: 100%; left: var(--tail, 50%); border: 11px solid transparent; border-top: 13px solid var(--ink); border-bottom: 0; translate: -50% 0; }
.bubble::after { border-width: 7px; border-top: 9px solid #fff; border-bottom: 0; }
.bubble p { animation: pop 0.24s cubic-bezier(0.2, 1.5, 0.4, 1); }

.shout { position: absolute; top: 27%; right: 0; left: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
.shout b {
    --o: #3b2219;
    color: #fff;
    font-family: 'Shrimp Sign', sans-serif;
    font-size: 50px;
    font-weight: 400;
    line-height: 1.05;
    rotate: -3deg;
    text-shadow: 3px 0 var(--o), -3px 0 var(--o), 0 3px var(--o), 0 -3px var(--o), 2px 2px var(--o), -2px 2px var(--o), 2px -2px var(--o), -2px -2px var(--o), 0 6px var(--o);
}
.shout.bad b { --o: #a3150f; }
.shout.good b { --o: #126845; color: #ffe95a; }
.shout.plain b { font-size: 36px; }
.shout span { padding: 4px 16px 5px; border-radius: 18px; background: rgb(20 14 10 / 0.72); color: #fff; font-size: 18px; }

.notes { position: absolute; top: calc(var(--edge-t) + 106px); right: 0; left: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.notes .chip { padding-right: 16px; font-size: 17px; }

.gift { position: absolute; top: 24%; left: 50%; display: flex; align-items: center; gap: 12px; width: max-content; max-width: calc(100% - 28px); padding: 12px 20px 13px 12px; border: 3px solid #126845; border-radius: 20px; background: linear-gradient(#fffdf6, #e4f6ea); box-shadow: 0 6px 14px rgb(0 0 0 / 0.4); translate: -50% 0; line-height: 1.3; }
.gift .icon { width: 64px; height: 64px; animation: wobble 0.7s ease-in-out 2; }
.gift b { font-size: 24px; font-weight: 400; }
.gift .dim { font-size: 16px; }
@keyframes wobble { 25% { rotate: -9deg; } 75% { rotate: 9deg; } }
@media (min-aspect-ratio: 1/1) { .notes { top: var(--edge-t); } .shout { top: 18%; } }
</style>
