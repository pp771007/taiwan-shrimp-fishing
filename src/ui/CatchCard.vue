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
        <strong v-if="two" class="sign huge">雙弓！</strong>
        <div class="pop" :class="{ two }">
            <section v-for="(c, i) in card.items" :key="i">
                <h3>{{ speciesOf(c.species).name }}</h3>
                <p class="weight"><b>{{ c.g }}</b><small>克</small></p>
                <span v-if="c.fresh" class="tape">第一次釣到</span>
                <span v-else-if="c.record" class="tape">最大的一隻</span>
                <p v-if="c.fresh && !two" class="note">{{ speciesOf(c.species).note }}</p>
            </section>
        </div>
        <p v-if="teach" class="tape tip"><Icon name="hand" />點一下，收進網子</p>
    </div>
</template>

<style scoped>
.card { position: absolute; right: 0; bottom: max(26px, var(--edge-b)); left: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; padding-inline: 18px; filter: drop-shadow(0 4px 9px rgb(0 0 0 / 0.45)); }
.pop { position: relative; display: flex; justify-content: center; width: min(100%, 330px); padding: 24px 22px 22px; rotate: -1.2deg; text-align: center; }
.pop.two { width: min(100%, 370px); padding-inline: 14px; }
section { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; }
.two section + section { border-left: 3px dotted var(--red); }
h3 { color: var(--navy); font-size: 25px; line-height: 1.2; }
.weight { color: var(--red); line-height: 1; white-space: nowrap; }
.weight b { font-family: 'Shrimp Sign', sans-serif; font-size: 62px; font-weight: 400; letter-spacing: -0.02em; }
.two .weight b { font-size: 48px; }
.weight small { margin-left: 4px; font-size: 24px; }
.note { margin-top: 4px; color: var(--navy); font-size: 18px; line-height: 1.3; }
section .tape { margin-top: 5px; background: var(--red); color: #fff; font-size: 17px; }
strong { --o: #a3150f; color: #ffe95a; font-size: 62px; line-height: 1; animation: slam 0.5s cubic-bezier(0.2, 1.6, 0.4, 1); }
@keyframes slam { from { opacity: 0; transform: scale(2.4) rotate(-9deg); } }
.tip { display: flex; align-items: center; gap: 4px; font-size: 18px; }
.tip .icon { animation: poke 1.2s ease-in-out infinite; }
@keyframes poke { 50% { transform: translateY(5px) scale(0.9); } }
@media (max-height: 700px) {
    strong { font-size: 44px; }
    .weight b, .two .weight b { font-size: 38px; }
    .weight small { font-size: 18px; }
}
@media (min-aspect-ratio: 1/1) {
    .card { right: auto; left: 50%; width: 400px; bottom: 14px; translate: -50% 0; }
}
</style>
