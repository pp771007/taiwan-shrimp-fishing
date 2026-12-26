<script setup lang="ts">
import { computed } from 'vue';
import { useSession, type Card } from '../app/session.ts';
import { speciesOf } from '../engine/balance.ts';
import Icon from './Icon.vue';

const props = defineProps<{ card: Card }>();
const s = useSession();
const two = computed(() => props.card.items.length > 1);
/** 前幾次才教 */
const teach = computed(() => s.game.save.stats.caught < 3);
</script>

<template>
    <!-- 手指穿過卡片點到場景，整個畫面都能收 -->
    <div class="card">
        <strong v-if="two">雙弓！</strong>
        <div class="tag" :class="{ two }">
            <section v-for="(c, i) in card.items" :key="i">
                <h3>{{ speciesOf(c.species).name }}</h3>
                <p class="pen">{{ c.g }}<small>克</small></p>
                <span v-if="c.fresh" class="stamp"><Icon name="dex" />第一次釣到</span>
                <span v-else-if="c.record" class="stamp"><Icon name="crown" />最大的一隻</span>
                <p v-if="c.fresh && !two" class="note">{{ speciesOf(c.species).note }}</p>
            </section>
        </div>
        <p v-if="teach" class="tip"><Icon name="hand" />點一下，收進網子</p>
    </div>
</template>

<style scoped>
.card { position: absolute; right: 0; bottom: max(26px, var(--edge-b)); left: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; padding-inline: 18px; }
/* 綁在蝦子上的吊牌：左右斜切、上面一個洞 */
.tag { position: relative; display: flex; justify-content: center; width: min(100%, 330px); padding: 30px 18px 16px; background: linear-gradient(#fffdf6, #fff1cd); clip-path: polygon(34px 0, calc(100% - 34px) 0, 100% 30px, 100% 100%, 0 100%, 0 30px); text-align: center; }
.tag::before { content: ''; position: absolute; top: 9px; left: 50%; width: 15px; height: 15px; border: 3px solid #c8372c; border-radius: 50%; background: #35594a; translate: -50% 0; }
.card { filter: drop-shadow(0 4px 9px rgb(0 0 0 / 0.45)); }
.tag.two { width: min(100%, 370px); padding-inline: 8px; }
section { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; }
.two section + section { border-left: 2px dashed var(--paper-line); }
h3 { font-size: 23px; line-height: 1.25; }
.pen { font-size: 52px; line-height: 1; white-space: nowrap; }
.two .pen { font-size: 42px; }
.pen small { margin-left: 4px; font-size: 22px; }
.note { margin-top: 4px; color: var(--dim); font-size: 16px; }
.stamp { display: inline-flex; align-items: center; gap: 5px; margin-top: 4px; padding: 3px 12px 4px 7px; border-radius: 16px; background: #e8352a; color: #fff; font-size: 16px; line-height: 1.2; }
.stamp .icon { width: 22px; height: 22px; }
.stamp :deep(.halo) { display: none; }
strong {
    color: #ffe95a;
    font-family: 'Shrimp Sign', sans-serif;
    font-size: 62px;
    font-weight: 400;
    line-height: 1;
    --o: #a3150f;
    text-shadow: 3px 0 var(--o), -3px 0 var(--o), 0 3px var(--o), 0 -3px var(--o), 2px 2px var(--o), -2px 2px var(--o), 2px -2px var(--o), -2px -2px var(--o), 0 7px var(--o);
    animation: slam 0.5s cubic-bezier(0.2, 1.6, 0.4, 1);
}
@keyframes slam { from { opacity: 0; transform: scale(2.4) rotate(-9deg); } }
.tip { display: flex; align-items: center; gap: 4px; padding: 2px 16px 3px 8px; border-radius: 20px; background: rgb(18 26 22 / 0.72); color: #fff; font-size: 17px; }
.tip .icon { animation: poke 1.2s ease-in-out infinite; }
@keyframes poke { 50% { transform: translateY(5px) scale(0.9); } }
@media (max-height: 700px) {
    strong { font-size: 44px; }
    .pen, .two .pen { font-size: 36px; }
    .pen small { font-size: 17px; }
}
@media (min-aspect-ratio: 1/1) {
    .card { right: auto; left: 50%; width: 400px; bottom: 14px; translate: -50% 0; }
    .tag { padding-top: 26px; }
}
</style>
