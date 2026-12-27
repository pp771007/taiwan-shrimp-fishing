<script setup lang="ts">
import { onUnmounted, useTemplateRef } from 'vue';
import { useSession } from '../app/session.ts';
import { drinkOf } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Words from './Words.vue';

/** 不用按、自己會消失的東西：旁人講話、大字、小條、老闆請的飲料 */
const { bubble, shout, notes, gift, screen, world, onFrame } = useSession();
const box = useTemplateRef<HTMLElement>('box');
const words = useTemplateRef<HTMLElement>('words');
const MARGIN = 12;
/** 大字貼在浮標尖上面：眼睛本來就在看那裡 */
const ABOVE_PX = 12;
const TOP_PX = 60;
/** 上面那排牌子的底 */
const HUD_PX = 66;
/** 剛釣到的蝦，頭的周圍留這麼多不准蓋 */
const FACE_PX = 34;
const stick = () => {
    const el = words.value;
    if (!el || screen.value !== 'fish') return;
    const { x, y, under } = world.where();
    const half = el.offsetWidth / 2 + MARGIN;
    el.style.left = `${Math.max(half, Math.min(window.innerWidth - half, x))}px`;
    el.style.top = `${Math.max(TOP_PX, Math.min(window.innerHeight - el.offsetHeight - MARGIN, under ? y + ABOVE_PX : y - el.offsetHeight - ABOVE_PX))}px`;
};
onFrame.add(stick);
onUnmounted(() => onFrame.delete(stick));
const follow = () => {
    const el = box.value;
    const b = bubble.value;
    if (!el || !b) return;
    const at = world.speaker(b.who);
    const w = el.offsetWidth;
    const x = at?.x ?? window.innerWidth / 2;
    const left = Math.min(window.innerWidth - w - MARGIN, Math.max(MARGIN, x - w / 2));
    // 頭頂沒位置就放到下巴底下，尾巴朝上，不然會變成水在講話
    const above = (at?.y ?? 160) - el.offsetHeight - 14;
    // 橫的畫面上面很矮，但牌子只在兩邊：中間沒擋到就可以貼到最上面
    const signs = [...document.querySelectorAll('.fish .led, .fish .right > *')].map((sign) => sign.getBoundingClientRect());
    const lid = signs.length && !signs.some((r) => r.left < left + w && r.right > left) ? MARGIN : HUD_PX;
    const under = !!at && above < lid;
    let top = under ? Math.max(HUD_PX, at.chin + 14) : Math.max(lid, above);
    el.classList.toggle('under', under);
    // 釣上來的蝦提在前面，頭不可以被話蓋住：往上讓
    const heads = world.prizes().map((p) => new DOMRect(p.x - FACE_PX, p.y - FACE_PX, FACE_PX * 2, FACE_PX * 2));
    const hit = heads.filter((r) => r.right > left && r.left < left + w && r.bottom > top && r.top < top + el.offsetHeight);
    if (hit.length && !under) top = Math.max(lid, Math.min(...hit.map((r) => r.top)) - el.offsetHeight - 4);
    // 矮螢幕的櫃台會頂到老闆頭上，橫著拿的大字會跟人頭同高；沒地方放就先不放，不要互相蓋住
    const taken = [...document.querySelectorAll('.desk, .shout > *, .gift, .card .sign, .card .streak, .telling')].map((other) => other.getBoundingClientRect());
    taken.push(...heads);
    const crowded = taken.some((r) => r.left < left + w && r.right > left && r.top < top + el.offsetHeight && r.bottom > top);
    el.style.visibility = crowded ? 'hidden' : '';
    el.style.transform = `translate(${left}px, ${top}px)`;
    el.style.setProperty('--tail', `${Math.min(w - 26, Math.max(26, x - left))}px`);
};
onFrame.add(follow);
onUnmounted(() => onFrame.delete(follow));
</script>

<template>
    <div class="over">
        <div v-if="bubble" ref="box" class="bubble"><p :key="bubble.key"><Words :text="bubble.text" /></p></div>

        <Transition name="pop">
            <div v-if="shout" ref="words" :key="shout.key" class="shout" :class="shout.tone" role="status"><b class="sign huge">{{ shout.text }}</b><span v-if="shout.sub">{{ shout.sub }}</span></div>
        </Transition>

        <TransitionGroup name="pop" tag="div" class="notes">
            <p v-for="n in notes" :key="n.key" class="led"><Icon :name="n.icon" />{{ n.text }}</p>
        </TransitionGroup>

        <Transition name="pop">
            <div v-if="gift" :key="gift.key" class="gift">
                <Icon :name="`drink:${gift.drink}`" />
                <div><p>{{ gift.why }}</p><b>{{ drinkOf(gift.drink).name }}</b><p class="dim"><Words :text="drinkOf(gift.drink).effect" /></p></div>
            </div>
        </Transition>
    </div>
</template>

<style scoped>
.over { position: absolute; inset: 0; overflow: hidden; }
.bubble { position: absolute; top: 0; left: 0; max-width: min(100% - 24px, 300px); padding: 9px 16px 10px; border: 3px solid var(--ink); border-radius: 26px 18px 30px 20px / 20px 28px 18px 26px; background: #fff; box-shadow: 0 4px 8px rgb(0 0 0 / 0.3); font-size: 20px; line-height: 1.3; }
.bubble::before, .bubble::after { content: ''; position: absolute; top: 100%; left: var(--tail, 50%); border: 11px solid transparent; border-top: 13px solid var(--ink); border-bottom: 0; translate: -50% 0; }
.bubble::after { border-width: 7px; border-top: 9px solid #fff; border-bottom: 0; }
.bubble.under::before, .bubble.under::after { top: auto; bottom: 100%; rotate: 180deg; }
.bubble p { text-wrap: pretty; animation: pop 0.24s cubic-bezier(0.2, 1.5, 0.4, 1); }

.shout { position: absolute; top: 27%; left: 50%; width: max-content; max-width: 100%; translate: -50% 0; display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
.shout b { --o: #3b2219; color: #fff; font-size: min(44px, 11vw); line-height: 1.05; rotate: -3deg; }
.shout.bad b { --o: #a3150f; }
.shout.good b { --o: #126845; color: #ffe95a; }
.shout.plain b { font-size: 34px; }
.shout span { padding: 5px 18px 6px; background: var(--grain), #f8efd6; clip-path: var(--torn); font-size: 20px; line-height: 1.2; }

.notes { position: absolute; top: calc(var(--edge-t) + 106px); right: 0; left: 0; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.notes .led { font-size: 20px; }

/* 老闆順手撕一張螢光紙寫的 */
.gift { position: absolute; top: 24%; left: 50%; display: flex; align-items: center; gap: 12px; width: max-content; max-width: calc(100% - 28px); padding: 16px 24px 17px 14px; background: var(--grain), var(--neon); clip-path: var(--cut); translate: -50% 0; line-height: 1.3; }
.gift .icon { width: 64px; height: 64px; animation: wobble 0.7s ease-in-out 2; }
.gift b { color: var(--red); font-size: 28px; font-weight: 400; }
.gift .dim { font-size: 18px; }
@keyframes wobble { 25% { rotate: -9deg; } 75% { rotate: 9deg; } }
@media (min-aspect-ratio: 1/1) { .notes { top: var(--edge-t); } }
</style>
