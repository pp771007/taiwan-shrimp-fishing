<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { MATCH_PRIZE, RENEW_PRICE, drinkOf } from '../engine/balance.ts';
import HourSlip from './HourSlip.vue';
import Icon from './Icon.vue';
import Price from './Price.vue';
import WonWear from './WonWear.vue';
import Words from './Words.vue';
import { jin, money, placeOf, rivalFaces } from './text.ts';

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
/** 連贏好幾個會一張接一張：每張都是新的紙，不沿用上一張 */
const page = computed(() => (m.value?.kind === 'rankUp' ? `rank${m.value.rank}` : m.value?.kind));
const COOKED = ['沒什麼吃到', '墊墊胃', '吃得剛好', '吃得好飽'];
/** 贏了給獎狀，算帳給單子，其他老闆寫一張海報 */
const look = computed(() => {
    const it = m.value;
    if (it?.kind === 'ticketEnd' || it?.kind === 'hour') return 'slip';
    if (it?.kind === 'rankUp' || it?.kind === 'king') return 'award';
    if (it?.kind === 'matchEnd') return it.match.won ? 'award' : 'slip';
    return 'pop';
});
</script>

<template>
    <div v-if="m" class="veil">
        <div :key="page" class="board" :class="look" role="dialog" aria-modal="true">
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

            <template v-else-if="m.kind === 'rankUp'">
                <h2 class="title">第 {{ placeOf(m.rank) }} 名</h2>
                <div class="faces"><img v-for="f in rivalFaces(m.rival.id)" :key="f" :src="s.face(f)" alt="" /><i class="seal" aria-hidden="true">蝦場<br />之印</i></div>
                <p class="quote"><Words :text="m.rival.line" /></p>
                <p class="cite"><span class="who">{{ g.save.me.name }}</span> 贏過{{ m.rival.name }}了</p>
                <div class="loot">
                    <Price v-if="m.rival.reward.coins" :n="m.rival.reward.coins" />
                    <span v-for="d in m.rival.reward.drinks" :key="d"><Icon :name="`drink:${d}`" />{{ drinkOf(d).name }}</span>
                </div>
                <WonWear :from="m.rival.id" />
                <button class="btn red big wide" @click="s.closeModal()">收下</button>
            </template>

            <template v-else-if="m.kind === 'matchEnd'">
                <h2 class="title">{{ m.match.won ? '蝦王' : '比賽結束' }}</h2>
                <div v-if="m.match.won" class="cup"><img :src="s.face('me')" alt="" /><Icon name="trophy" /><i class="seal" aria-hidden="true">蝦場<br />之印</i></div>
                <ol class="table">
                    <li v-for="(r, i) in table" :key="r.id" :class="{ me: r.id === 'me' }"><b class="pen">{{ i + 1 }}</b><span class="grow" :class="{ who: r.id === 'me' }">{{ r.name }}</span><span class="pen">{{ r.count }} 隻</span><span class="pen w">{{ jin(r.g) }}</span></li>
                </ol>
                <p v-if="m.match.won" class="loot"><Price :n="MATCH_PRIZE" /></p>
                <WonWear v-if="m.match.first" from="champion" />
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
                <WonWear v-if="g.save.dex.king?.count === 1" from="king" />
                <p v-else class="cite">整間店的人都站起來了。</p>
                <button class="btn red big wide" @click="s.closeModal()">繼續釣</button>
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
.faces { position: relative; display: flex; justify-content: center; }
.faces .seal { right: -34px; }
.faces img { width: 104px; height: 116px; border: 5px solid #fff; background: #a9cfe8; box-shadow: 0 2px 6px rgb(60 30 0 / 0.45); object-fit: cover; rotate: -2.5deg; }
.faces img + img { margin-left: -14px; rotate: 3deg; }
.quote { position: relative; padding: 9px 17px 10px; border: 3px solid var(--ink); border-radius: 26px 18px 30px 20px / 20px 28px 18px 26px; background: #fff; font-size: 21px; line-height: 1.3; }
.quote::before { content: ''; position: absolute; bottom: 100%; left: 50%; border: 10px solid transparent; border-top: 0; border-bottom: 12px solid var(--ink); translate: -50% 0; }
.loot { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px 16px; font-size: 20px; }
.loot > span { display: inline-flex; align-items: center; gap: 4px; }
.loot .price { font-size: 27px; rotate: none; }
.loot .price::before { display: none; }
.cup { position: relative; }
.cup img { display: block; width: 122px; height: 122px; border: 5px solid #fff; background: #a9cfe8; box-shadow: 0 2px 6px rgb(60 30 0 / 0.45); object-fit: cover; }
.cup .icon { position: absolute; left: -46px; bottom: -8px; width: 78px; height: 78px; }
.cup .seal { right: -52px; bottom: 4px; }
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
/* 小手機：照片縮一點，獎品才不用捲 */
@media (max-height: 620px) {
    .board { gap: 7px; }
    .award .title { font-size: 34px; }
    .faces img { width: 84px; height: 92px; }
    .cup img { width: 88px; height: 88px; }
    .cup .icon { width: 62px; height: 62px; }
}
@media (max-height: 440px) {
    .board .title { font-size: 30px; }
    .faces img { width: 70px; height: 78px; }
    .cup img { width: 72px; height: 72px; }
    .cup .icon { width: 52px; height: 52px; }
    .king img { max-height: 120px; }
    .slip .up { padding: 3px 14px; font-size: 24px; }
    .quote { display: none; }
    .table li { padding-block: 1px; }
}
/* 橫著拿：照片一欄、其他的一欄，獎品和名次才不會被按鈕蓋住 */
@media (max-height: 440px) and (min-aspect-ratio: 1/1) {
    .slip { display: grid; grid-template-columns: 1fr 1fr; place-items: center; gap: 4px 12px; width: min(100%, 580px); padding-top: 24px; padding-bottom: 10px; }
    .slip > :not(.btn), .slip > .btn:only-of-type { grid-column: 1 / -1; }
    /* 兩顆鈕才會在同一排 */
    .slip > .btn { order: 1; }
    .award { display: grid; grid-template-columns: auto minmax(0, 1fr); place-items: center; gap: 5px 14px; width: min(100%, 580px); padding-block: 0 4px; }
    .award > * { grid-column: 2; }
    .award > .title, .award > .btn.red { grid-column: 1 / -1; }
    .award > .faces, .award > .cup, .award > .king { grid-column: 1; margin: 0 34px 10px 12px; }
    .award > .faces, .award > .king { grid-row: 2 / span 3; }
    .award > .king { width: 200px; }
    .award > .cup { margin-inline: 46px 52px; }
    .award > .table { grid-row: 2 / span 3; }
    .award > .table ~ :not(.btn.red) { grid-column: 1; }
}
@media (max-width: 350px) {
    .table li { gap: 0 5px; padding: 4px 2px; font-size: 16px; }
    .table .pen { font-size: 17px; }
    .table b { width: 14px; }
    .table .w { min-width: 4.4em; }
    .faces .seal { right: -12px; }
}
</style>
