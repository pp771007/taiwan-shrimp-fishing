<script setup lang="ts">
import { useSession, type Hand } from '../app/session.ts';
import Icon from './Icon.vue';

const s = useSession();
const { coach, byKey } = s;
/** 同一個動作，用鍵盤的人按哪裡 */
const KEYS: Record<Hand, string> = { drag: '方向鍵', tap: '空白鍵', hold: '空白鍵', release: '空白鍵', swipe: '↑', 'swipe-left': '←＋↑', 'swipe-right': '→＋↑', left: '←', right: '→', wait: '' };
</script>

<template>
    <div v-if="coach" class="coach">
        <div class="say"><img :src="s.face('uncle')" alt="阿土伯" /><p role="status"><span v-for="(bit, i) in coach.text.split(/(?<=[，。！？])/)" :key="i">{{ bit }}</span></p></div>
        <div v-if="coach.hand" :key="coach.hand" class="hand" :class="coach.hand">
            <kbd v-if="byKey && KEYS[coach.hand]" class="icon">{{ KEYS[coach.hand] }}</kbd>
            <template v-else><i /><Icon name="hand" /></template>
        </div>
    </div>
</template>

<style scoped>
.say { position: absolute; top: calc(var(--edge-t) + 104px); left: 50%; display: flex; align-items: center; gap: 10px; width: max-content; max-width: calc(100% - 28px); padding: 8px 20px 9px 10px; border: 3px solid var(--ink); border-radius: 30px 42px 34px 46px / 36px 30px 44px 32px; background: #fff; box-shadow: 0 5px 10px rgb(0 0 0 / 0.35); translate: -50% 0; animation: pop 0.3s cubic-bezier(0.2, 1.5, 0.4, 1); }
.say img { width: 50px; height: 50px; flex: none; border-radius: 50%; background: #bfe3d3; object-fit: cover; object-position: 50% 20%; }
.say p { font-size: 21px; line-height: 1.3; }
/* 放不下就整句換行，不要把一個詞拆成兩半 */
.say span { display: inline-block; }
.hand { position: absolute; top: 58%; left: 34%; }
/* 拉扯的時候中間是「拉／放」，手讓到左邊 */
.hand.hold, .hand.release { left: 9%; }
/* 等的時候要看浮標旁邊，手讓到底下 */
.hand.wait { top: 72%; left: 7%; }
.wait .icon { animation: release 1.2s ease-in-out infinite; }
.hand.left { top: 47%; left: 17%; }
/* 往右帶會帶到畫面中間，從最左邊開始才不會蓋住蝦 */
.hand.right { top: 47%; left: 4%; }
.hand kbd.icon { display: grid; place-items: center; width: auto; min-width: 58px; height: 52px; padding: 0 14px; border: 3px solid var(--ink); border-bottom-width: 7px; border-radius: 9px; background: #fff; color: var(--ink); font-family: inherit; font-size: 22px; white-space: nowrap; }
.swipe-left .icon { animation: swipe-left 1.05s cubic-bezier(0.3, 0, 0.2, 1) infinite; }
.swipe-right .icon { animation: swipe-right 1.05s cubic-bezier(0.3, 0, 0.2, 1) infinite; }
.left .icon { animation: left 1.1s ease-in-out infinite; }
.right .icon { animation: right 1.1s ease-in-out infinite; }
.hand .icon { position: relative; display: block; width: 76px; height: 76px; filter: drop-shadow(0 4px 5px rgb(0 0 0 / 0.4)); }
.hand i { position: absolute; top: -16px; left: 0; width: 54px; height: 54px; border: 4px solid #fff; border-radius: 50%; opacity: 0; }
.drag .icon { animation: drag 2.4s ease-in-out infinite; }
.tap .icon { animation: tap 1.3s ease-in-out infinite; }
.tap i { animation: ring 1.3s ease-out infinite; }
.swipe .icon { animation: swipe 1.05s cubic-bezier(0.3, 0, 0.2, 1) infinite; }
.hold .icon { scale: 0.9; }
.hold i { opacity: 1; animation: press 0.9s ease-in-out infinite; }
.release .icon { animation: release 1.2s ease-in-out infinite; }
@keyframes drag { 0% { transform: translate(-30px, 34px); opacity: 0; } 15% { opacity: 1; } 70% { transform: translate(44px, -42px); opacity: 1; } 100% { transform: translate(44px, -62px); opacity: 0; } }
@keyframes tap { 0%, 100% { transform: translateY(-9px); } 45% { transform: none; } }
@keyframes ring { 0%, 40% { scale: 0.4; opacity: 0; } 50% { opacity: 1; } 100% { scale: 1.3; opacity: 0; } }
@keyframes swipe { 0% { transform: translateY(70px); opacity: 0; } 20% { opacity: 1; } 70% { transform: translateY(-90px); opacity: 1; } 100% { transform: translateY(-110px); opacity: 0; } }
@keyframes swipe-left { 0% { transform: translate(40px, 60px); opacity: 0; } 20% { opacity: 1; } 70% { transform: translate(-50px, -70px); opacity: 1; } 100% { transform: translate(-60px, -86px); opacity: 0; } }
@keyframes swipe-right { 0% { transform: translate(-40px, 60px); opacity: 0; } 20% { opacity: 1; } 70% { transform: translate(50px, -70px); opacity: 1; } 100% { transform: translate(60px, -86px); opacity: 0; } }
@keyframes left { 0% { transform: translateX(40px); opacity: 0; } 25% { opacity: 1; } 75%, 100% { transform: translateX(-50px); opacity: 1; } }
@keyframes right { 0% { transform: translateX(-40px); opacity: 0; } 25% { opacity: 1; } 75%, 100% { transform: translateX(50px); opacity: 1; } }
@keyframes press { 50% { scale: 1.25; } }
@keyframes release { 0%, 100% { transform: translateY(0); opacity: 0.95; } 50% { transform: translateY(-26px) rotate(-8deg); opacity: 0.7; } }
@media (min-aspect-ratio: 1/1) { .say { top: calc(var(--edge-t) + 6px); } .hand { left: 40%; } }
</style>
