<script setup lang="ts">
import { computed } from 'vue';
import { scaleAt, useSession, type Card } from '../app/session.ts';
import { SIZES, SPECIES, nameBits, speciesOf } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Words from './Words.vue';

const props = defineProps<{ card: Card }>();
const s = useSession();
const two = computed(() => props.card.items.length > 1);
/** 前幾次才教 */
const teach = computed(() => s.game.save.stats.caught < 3);
/** 磅秤跳完了，該喊的才喊出來 */
const done = computed(() => s.tally.value >= 1);
const title = computed(() => {
    if (s.g.value.duel?.extra) return '先釣到了！';
    if (two.value) return '雙弓！';
    const c = props.card.items[0]!;
    if (!done.value) return '';
    return c.fresh ? '第一次釣到！' : c.top ? '個人最重！' : c.beat ? '破紀錄！' : '';
});
/** 加上這一隻，圖鑑有幾種了 */
const kinds = computed(() => new Set([...Object.keys(s.game.save.dex), ...props.card.items.map((c) => c.species)]).size);
</script>

<template>
    <!-- 手指穿過卡片點到場景，整個畫面都能收 -->
    <div class="card">
        <strong v-if="title" :key="title" class="sign huge">{{ title }}</strong>
        <span v-if="card.streak > 1" class="tape streak" :class="{ most: card.topStreak }">連中 {{ card.streak }}<small v-if="card.topStreak">最多的一次！</small></span>
        <div class="pop" :class="{ two }">
            <section v-for="(c, i) in card.items" :key="i">
                <h3 :class="c.color"><Words :text="nameBits(c)" /></h3>
                <p class="weight" :class="{ hit: done && (c.beat || c.fresh) }"><b>{{ scaleAt(c, s.tally.value) }}</b><small>克</small></p>
                <i v-if="c.size && done" class="seal flat size" :class="`s${c.size}`">{{ SIZES[c.size - 1]!.name }}</i>
                <span v-if="done && c.beat" class="tape up">{{ two ? '破紀錄 ' : '' }}+{{ c.g - c.best! }} 克</span>
                <span v-else-if="done && c.fresh && two" class="tape up">第一次釣到</span>
                <span v-else-if="done && c.best === null" class="tape up">圖鑑 {{ kinds }}／{{ SPECIES.length }}</span>
                <span v-else-if="c.best !== null" class="best">最重 {{ c.best }} 克</span>
                <span v-else class="best">&nbsp;</span>
                <p v-if="c.best === null && !two" class="note"><Words :text="speciesOf(c.species).note" /></p>
            </section>
        </div>
        <p v-if="teach" class="tape tip"><kbd v-if="s.byKey.value">空白鍵</kbd><template v-else><Icon name="hand" />點一下，</template>收進網子</p>
    </div>
</template>

<style scoped>
.card { position: absolute; right: 0; bottom: max(26px, var(--edge-b)); left: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; padding-inline: 18px; filter: drop-shadow(0 4px 9px rgb(0 0 0 / 0.45)); }
.pop { position: relative; display: flex; justify-content: center; width: min(100%, 330px); padding: 24px 22px 22px; rotate: -1.2deg; text-align: center; }
/* 兩隻並排，名字再放大就會一個字一行 */
.pop.two { -webkit-text-size-adjust: none; text-size-adjust: none; width: min(100%, 370px); padding-inline: 14px; }
section { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; }
.two section + section { border-left: 3px dotted var(--red); }
h3 { color: var(--navy); font-size: 25px; line-height: 1.2; }
/* 變色的：名字反白在那個顏色上 */
h3[class] { padding: 2px 14px 3px; clip-path: var(--torn); }
h3.white { background: linear-gradient(100deg, #fff 30%, #dfe9f5 50%, #fff 70%); box-shadow: inset 0 0 0 2px #b9c6d6; }
h3.pink { background: #ff86ad; color: #5d0626; }
h3.black { background: #17141f; color: #e9d9ff; }
h3.gold { background: linear-gradient(100deg, #f7b500 20%, #fff0a8 46%, #f0a400 72%); color: #5a2d00; }
section { position: relative; }
.size { right: -8px; bottom: auto; top: 34px; font-size: 21px; animation: stamp 0.4s 0.25s cubic-bezier(0.3, 1.6, 0.5, 1) both; }
.size.s2 { font-size: 25px; }
.size.s3 { font-size: 27px; border-width: 4px; }
.two .size { position: static; margin-top: 4px; }
@keyframes stamp { from { opacity: 0; transform: scale(2.6); } }
.streak { position: relative; z-index: 1; margin-bottom: -26px; padding-inline: 16px; background: var(--red); color: #fff; font-size: 22px; rotate: -4deg; animation: stamp 0.35s cubic-bezier(0.3, 1.6, 0.5, 1) both; }
.streak.most { background: var(--grain), #ffd23f; color: var(--red); }
.streak small { margin-left: 8px; font-size: 17px; }
.weight { color: var(--red); line-height: 1; white-space: nowrap; }
.weight b { font-family: 'Shrimp Sign', sans-serif; font-size: 62px; font-weight: 400; letter-spacing: -0.02em; }
.two .weight b { font-size: 48px; }
.weight small { margin-left: 4px; font-size: 24px; }
.note { margin-top: 4px; color: var(--navy); font-size: 18px; line-height: 1.3; }
/* 換成紅膠帶的時候高度不變，底下的字才不會跳 */
.best, section .tape { min-height: 32px; margin-top: 5px; font-size: 18px; line-height: 25px; }
.best { color: var(--navy); }
section .tape { background: var(--red); color: #fff; animation: stamp 0.35s cubic-bezier(0.3, 1.6, 0.5, 1) both; }
/* 蓋章、跳大字的自己留一層，動畫結束才不用重畫整張紙 */
strong, .size, .up, .hit b { will-change: transform; }
.hit b { display: inline-block; animation: hit 0.5s cubic-bezier(0.3, 1.6, 0.5, 1); }
@keyframes hit { from { scale: 1.6; rotate: -5deg; } }
/* 六個字也要一排放得下，不然會折成兩排蓋住蝦子 */
strong { --o: #a3150f; color: #ffe95a; font-size: min(62px, 14vw); -webkit-text-size-adjust: none; text-size-adjust: none; line-height: 1; white-space: nowrap; animation: slam 0.5s cubic-bezier(0.2, 1.6, 0.4, 1); }
@keyframes slam { from { opacity: 0; transform: scale(2.4) rotate(-9deg); } }
.tip { display: flex; align-items: center; gap: 4px; font-size: 18px; }
.tip :is(.icon, kbd) { animation: poke 1.2s ease-in-out infinite; }
@keyframes poke { 50% { transform: translateY(5px) scale(0.9); } }
@media (max-width: 350px) { .two h3 { font-size: 21px; } }
@media (max-height: 700px) {
    strong { font-size: min(44px, 14vw); }
    .weight b, .two .weight b { font-size: 38px; }
    .weight small { font-size: 18px; }
}
@media (min-aspect-ratio: 1/1) {
    .card { right: auto; left: 50%; width: 400px; bottom: 14px; translate: -50% 0; }
}
/* 手機橫放：紙擺右邊，蝦子掛在左邊，不要蓋住牠 */
@media (min-aspect-ratio: 1/1) and (max-height: 440px) {
    .card { right: max(6px, var(--edge-r)); left: auto; width: min(400px, 48%); translate: none; }
    strong { position: absolute; right: calc(100% + 34px); bottom: 12px; font-size: min(56px, 7vw); }
}
</style>
