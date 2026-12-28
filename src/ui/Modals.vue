<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { RENEW_PRICE } from '../engine/balance.ts';
import HourSlip from './HourSlip.vue';
import Icon from './Icon.vue';
import Price from './Price.vue';
import PrizeCard from './PrizeCard.vue';
import Words from './Words.vue';
import { jin, money } from './text.ts';

const s = useSession();
const { g, modal } = s;
const m = modal;
const short = computed(() => RENEW_PRICE - g.value.save.coins);
const renew = () => {
    if (s.renew()) s.closeModal();
};
const reload = () => location.reload();
const leave = () => {
    s.closeModal();
    s.toCounter();
};
const table = computed(() => {
    if (m.value?.kind !== 'matchEnd') return [];
    const { match } = m.value;
    return [...match.rivals, { id: 'me', name: g.value.save.me.name, count: match.count, g: match.g }].sort((a, b) => b.count - a.count || b.g - a.g);
});
const COOKED = ['沒什麼吃到', '墊墊胃', '吃得剛好', '吃得好飽'];
/** 贏了給獎狀，算帳給單子，其他老闆寫一張海報 */
const look = computed(() => {
    const it = m.value;
    if (it?.kind === 'ticketEnd' || it?.kind === 'hour') return 'slip';
    if (it?.kind === 'king') return 'award';
    if (it?.kind === 'matchEnd') return it.match.won ? 'award' : 'slip';
    return 'pop';
});
</script>

<template>
    <!-- 連著領好幾個獎：每張都是新的紙，不沿用上一張 -->
    <PrizeCard v-if="m?.kind === 'prize'" :key="m.key" :prize="m.prize" />
    <div v-else-if="m" class="veil">
        <div :key="m.kind" class="board" :class="look" role="dialog" aria-modal="true">
            <template v-if="m.kind === 'ticketEnd'">
                <h2 class="led up">時間到</h2>
                <HourSlip :hour="m.hour" />
                <p v-if="g.save.trip.count > m.hour.count" class="trip">這張單 {{ g.save.trip.count }} 隻，{{ jin(g.save.trip.g) }}</p>
                <button class="btn red big wide" :disabled="short > 0" @click="renew">續一小時<Price :n="-RENEW_PRICE" /></button>
                <p v-if="short > 0" class="short"><Words :text="`差 ${money(short)}${g.save.net.length ? '，先去回蝦' : ''}`" /></p>
                <button class="btn wide" :class="{ gold: short > 0 }" @click="leave"><Icon :name="g.save.net.length ? 'scale' : 'door'" />{{ g.save.net.length ? '去回蝦' : '回櫃台' }}</button>
            </template>

            <template v-else-if="m.kind === 'hour'">
                <h2 class="title">這一小時</h2>
                <HourSlip :hour="m.hour" />
                <button class="btn red big wide" @click="s.closeModal()">{{ s.screen.value === 'fish' ? '繼續釣' : '好' }}</button>
            </template>

            <template v-else-if="m.kind === 'matchEnd'">
                <h2 class="title">{{ m.match.won ? '第一名' : '比賽結束' }}</h2>
                <ol class="table">
                    <li v-for="(r, i) in table" :key="r.id" :class="{ me: r.id === 'me' }"><b class="pen">{{ i + 1 }}</b><span class="grow" :class="{ who: r.id === 'me' }">{{ r.name }}</span><span class="pen">{{ r.count }} 隻</span><span class="pen w">{{ jin(r.g) }}</span></li>
                </ol>
                <button class="btn red big wide" @click="s.closeModal(), s.toCounter()">{{ m.match.won ? '領獎' : '回櫃台' }}</button>
            </template>

            <template v-else-if="m.kind === 'elsewhere'">
                <h2 class="title"><Words :text="['另一個', '分頁在玩']" /></h2>
                <button class="btn red big wide" @click="reload">換到這裡玩</button>
            </template>

            <template v-else-if="m.kind === 'king'">
                <h2 class="title">鎮店蝦</h2>
                <div class="king"><img :src="s.photo('king')" alt="" /><i class="seal" aria-hidden="true">蝦場<br />之印</i></div>
                <p class="sum"><span class="pen">{{ m.g }}</span> 克</p>
                <p class="cite">整間店的人都站起來了。</p>
                <button class="btn red big wide" @click="s.closeModal()">{{ g.save.prizes.length ? '領獎' : '繼續釣' }}</button>
            </template>

            <template v-else>
                <h2 class="title">{{ COOKED[m.stars] }}</h2>
                <div class="stars"><Icon v-for="i in 3" :key="i" :name="i <= m.stars ? 'star' : 'starOff'" /></div>
                <p v-if="m.stars"><Words text="手穩了，這張單的線比較不容易斷。" /></p>
                <p v-else>{{ { burnt: '焦掉的不算。', raw: '沒烤熟的不算。', few: '多放幾隻才吃得飽。' }[m.why] }}</p>
                <button class="btn red big wide" @click="s.closeModal()">好</button>
            </template>
        </div>
    </div>
</template>

<style scoped>
.up { flex: none; padding: 12px 24px; font-size: 48px; }
.slip .title { color: var(--red); font-family: 'Shrimp Sign', sans-serif; font-size: 32px; line-height: 1.15; }
.cite { font-family: 'Shrimp Hand', serif; font-size: 21px; }
.sum { font-size: 21px; }
.sum .pen { font-size: 38px; font-weight: 400; line-height: 1.1; }
.trip { font-size: 18px; }
.table { width: 100%; margin: 0; padding: 0; list-style: none; }
.table li { display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; padding: 6px 8px; border-bottom: 1px solid #d98f86; font-size: 19px; text-align: left; }
.table b { width: 22px; font-weight: 400; }
.table .grow { flex: 1 0 auto; }
.table .pen { font-size: 21px; }
.table .w { min-width: 5.2em; margin-left: auto; text-align: right; }
.table .me { background: linear-gradient(transparent 12%, var(--neon) 12% 88%, transparent 88%); }
.king { position: relative; width: 100%; border: 5px solid #fff; background: radial-gradient(circle, #ffe27a, #e02a1c); box-shadow: 0 2px 6px rgb(60 30 0 / 0.45); }
.king img { display: block; width: 100%; max-height: 220px; object-fit: contain; }
.king .seal { right: 4px; mix-blend-mode: normal; background: #fffaf0; }
.stars { display: flex; gap: 6px; }
.stars .icon { width: 62px; height: 62px; }
/* 矮的手機：兩顆按鈕都要看得到，整張單的合計就不寫了 */
@media (max-height: 660px) {
    .slip .up { padding: 6px 18px; font-size: 30px; }
    .trip { display: none; }
}
@media (max-height: 620px) {
    .board { gap: 7px; }
    .award .title { font-size: 34px; }
}
@media (max-height: 440px) {
    .board .title { font-size: 30px; }
    .king img { max-height: 120px; }
    .slip .up { padding: 3px 14px; font-size: 24px; }
    .table li { padding-block: 1px; }
}
/* 橫著拿：照片一欄、其他的一欄，才不會被按鈕蓋住 */
@media (max-height: 440px) and (min-aspect-ratio: 1/1) {
    .slip { display: grid; grid-template-columns: 1fr 1fr; place-items: center; gap: 4px 12px; width: min(100%, 580px); padding-top: 24px; padding-bottom: 10px; }
    .slip > :not(.btn), .slip > .btn:only-of-type { grid-column: 1 / -1; }
    /* 兩顆鈕才會在同一排 */
    .slip > .btn { order: 1; }
    .award { display: grid; grid-template-columns: auto minmax(0, 1fr); place-items: center; gap: 5px 14px; width: min(100%, 580px); padding-block: 0 4px; }
    .award > * { grid-column: 2; }
    .award > .title, .award > .btn.red { grid-column: 1 / -1; }
    .award > .king { grid-row: 2 / span 3; grid-column: 1; width: 200px; margin: 0 34px 10px 12px; }
    .award > .table { grid-column: 1 / -1; }
}
@media (max-width: 350px) {
    .table li { gap: 0 5px; padding: 4px 2px; font-size: 16px; }
    .table .pen { font-size: 17px; }
    .table b { width: 14px; }
    .table .w { min-width: 4.4em; }
}
</style>
