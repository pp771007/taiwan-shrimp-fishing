<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef } from 'vue';
import { useSession } from '../app/session.ts';
import { CARD, TICKETS, nameBits } from '../engine/balance.ts';
import { isOpen, lacking, offers } from '../engine/ways.ts';
import { edition } from '../pwa.ts';
import Words from './Words.vue';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Price from './Price.vue';
import { clock, jin, money, placeOf } from './text.ts';

const s = useSession();
const { g, world, onFrame } = s;
const quote = computed(() => g.value.quote());
const selling = computed(() => g.value.save.net.length > 0);
const timed = computed(() => g.value.save.ticketMs > 0);
/** 剛剛那張椅子還空著 */
const seat = computed(() => (g.value && s.lastSeat.value !== null && s.seatFree(s.lastSeat.value) ? s.lastSeat.value : null));

const desk = useTemplateRef<HTMLElement>('desk');
const follow = () => (world.deskPx = desk.value && innerHeight > innerWidth ? desk.value.offsetHeight : 0);
onFrame.add(follow);
onUnmounted(() => onFrame.delete(follow));
/** 收太多、老闆算便宜的時候幾折。九折寫 9，不是 90 */
const cut = computed(() => {
    const n = Math.round(quote.value.factor * 100);
    return n < 100 ? (n % 10 ? n : n / 10) : null;
});
/** 集點卡：集滿了就亮起來；全部換完就收掉 */
const card = computed(() => (isOpen(g.value.save, 'card') && lacking(g.value.save, 'card').length ? Math.min(CARD.full, g.value.save.stamps) : null));
/** 客人想拿東西來換蝦。網子裡的已經夠了就亮起來 */
const wanted = computed(() => (isOpen(g.value.save, 'trade') ? offers(g.value.save) : []));
const saves = (t: { hours: number; price: number }) => t.hours * TICKETS[0]!.price - t.price;
</script>

<template>
    <div class="counter" :class="{ solid: s.dealing.value }" @click="s.hurry()">
        <div class="top">
            <button class="bare" :aria-label="edition === 'ready' ? '設定，有新版' : '設定'" @click="s.sheet.value = 'settings'"><span :class="{ news: edition === 'ready' }"><Icon name="gear" /></span></button>
            <Coins v-show="s.sheet.value !== 'gear'" />
        </div>

        <div ref="desk" class="desk"><div class="pile">
            <button v-if="g.save.remote === 'held'" class="btn gold wide" @click.stop="s.returnRemote()"><Icon name="remote" />還老闆遙控器</button>
            <div v-if="selling || (!timed && !s.dealing.value)" class="paper slip">
                <template v-if="selling">
                    <header><Icon name="scale" /><h2>回蝦</h2><i v-if="cut" class="seal flat cut">{{ cut }} 折</i><span class="end pen">{{ jin(quote.g) }}</span></header>
                    <div class="body list">
                        <div v-for="l in quote.lines" :key="`${l.species}:${l.color}`" class="line">
                            <img :src="s.photo(l.species, l.color)" alt="" />
                            <span class="grow"><Words :text="nameBits(l)" /></span>
                            <span class="pen many">{{ l.count }} 隻</span>
                            <span class="pen sum">{{ money(l.coins) }}</span>
                        </div>
                    </div>
                    <footer><button class="btn red big wide" @click.stop="s.sell()">回蝦<Price :n="quote.total" /></button></footer>
                </template>

                <template v-else-if="g.broke">
                    <header><Icon name="brush" /><h2>錢不夠開單</h2></header>
                    <button class="btn red big wide" @click="s.toChore()">刷池子，換半小時</button>
                </template>

                <header v-else><Icon name="clock" /><h2>開單</h2></header>
                <div v-if="!timed && !g.broke" class="tickets" :class="{ slim: selling }">
                    <div v-for="t in TICKETS" :key="t.hours">
                        <button class="ticket" :disabled="g.save.coins < t.price" @click="s.buyTicket(t.hours)">
                            <b>{{ t.hours }}</b><span>小時</span>
                            <Price :n="-t.price" />
                        </button>
                        <span v-if="saves(t)" class="save">省 {{ saves(t) }}</span>
                        <p v-if="g.save.coins < t.price" class="short">差 {{ money(t.price - g.save.coins) }}</p>
                    </div>
                </div>
            </div>

            <div v-if="timed" class="meter">
                <span class="left"><span class="tape">剩餘時間</span><span class="led">{{ clock(g.save.ticketMs) }}</span></span>
                <button class="btn green big" @click="s.resume()">{{ seat === null ? '找位子' : '繼續釣' }}<i v-if="seat !== null" class="number">{{ seat + 1 }}</i></button>
            </div>

            <nav>
                <button class="cell" @click="s.sheet.value = 'gear'"><Icon name="rod" /><span class="tape">裝備</span></button>
                <button v-if="g.save.stats.caught" class="cell" @click="s.sheet.value = 'dex'"><Icon name="dex" /><span class="tape">圖鑑</span></button>
                <button class="cell" :aria-label="`高手榜，你第 ${placeOf(g.save.rank)} 名`" @click="s.sheet.value = 'board'"><Icon name="podium" /><span class="tape">第 {{ placeOf(g.save.rank) }} 名</span></button>
                <button v-if="g.save.stats.caught" class="cell" @click="s.sheet.value = 'records'"><Icon name="medal" /><span class="tape">紀錄</span></button>
                <button class="cell" @click="s.toLook()"><Icon name="shirt" /><span class="tape">造型</span></button>
                <button v-if="g.canCompete" class="cell hot" @click="s.sheet.value = 'match'"><Icon name="trophy" /><span class="tape">蝦王賽</span></button>
                <button v-if="card !== null" class="cell" :class="{ hot: card === CARD.full }" @click="s.sheet.value = 'card'"><Icon name="card" /><span class="tape">集點 {{ card }}/{{ CARD.full }}</span></button>
                <button v-if="wanted.length" class="cell" :class="{ hot: wanted.some((t) => g.has(t) >= t.count) }" @click="s.sheet.value = 'trade'"><Icon name="swap" /><span class="tape">拿蝦換</span></button>
            </nav>
        </div></div>
    </div>
</template>

<style scoped>
.counter { position: absolute; inset: 0; }
.top { position: absolute; top: var(--edge-t); left: var(--edge-l); right: var(--edge-r); display: flex; justify-content: space-between; }
/* 櫃台桌面：木紋美耐板，前緣包一條鋁邊；單子跟東西都擺在上面 */
.desk {
    position: absolute;
    inset: auto 0 0;
    display: flex;
    flex-direction: column;
    max-height: calc(100% - var(--edge-t) - 60px);
}
/* 放不下就整疊往上捲，東西不互相壓 */
.pile { display: flex; flex-direction: column; gap: 8px; min-height: 0; padding: 0 var(--edge-r) var(--edge-b) var(--edge-l); overflow: hidden auto; }
.pile > * { flex: none; }
.desk::before {
    content: '';
    position: absolute;
    inset: 44px 0 0;
    z-index: -1;
    background:
        linear-gradient(#f4f6f6, #b9bfc1 55%, #7f8689) 0 0 / 100% 9px no-repeat,
        linear-gradient(rgb(0 0 0 / 0.28), transparent) 0 9px / 100% 16px no-repeat,
        repeating-linear-gradient(88.6deg, rgb(90 45 10 / 0.16) 0 2px, transparent 2px 9px, rgb(255 220 170 / 0.12) 9px 11px, transparent 11px 23px),
        var(--grain), #c08a52;
    box-shadow: 0 -6px 14px rgb(0 0 0 / 0.35);
}
.desk .paper { margin: 9px 10px 0 2px; padding: 30px 14px 14px; box-shadow: 5px -5px 0 -1px #f6b9c6, 9px -9px 0 -2px #b5dbe8, 0 6px 10px rgb(50 25 0 / 0.4); rotate: -0.5deg; }
header { margin-bottom: 6px; }
header .end { font-size: 25px; }
header .cut { position: static; margin-left: 8px; font-size: 18px; rotate: -3deg; }
header .led { min-height: 42px; font-size: 24px; }
/* 矮螢幕也要露出下一列的頭，不然看起來像只有一種 */
.list { min-height: 3em; max-height: min(24vh, 100vh - 490px); }
.list img { width: 44px; height: 36px; margin: 0 -13px 0 -7px; object-fit: contain; }
.line { flex-wrap: nowrap; padding-block: 0; }
.line .grow { flex-basis: 2.3em; }
.line .pen { font-size: 21px; }
/* 估價單的直格線 */
.many, .sum { align-self: stretch; display: grid; align-items: center; min-height: 44px; padding-left: 8px; border-left: 1px solid var(--rule); }
.sum { min-width: 2.7em; text-align: right; }
/* 擺在桌上的計時器，旁邊就是回座位的鈕。要捲的時候黏在底下，一直按得到 */
.meter { position: sticky; bottom: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: stretch; gap: 10px; margin: 3px 2px 0; }
.left { display: flex; flex: 1 1 3.8em; flex-direction: column; font-size: 30px; }
.left .tape { z-index: 1; align-self: flex-start; margin: 0 0 -11px 8px; font-size: 15px; line-height: 1.25; }
.left .led { flex: 1; justify-content: center; min-height: 58px; padding-top: 10px; font-size: 30px; }
.meter .btn { flex: 1.5 1 6.6em; min-height: 70px; font-size: 27px; white-space: nowrap; }
.number { display: inline-grid; place-items: center; min-width: 36px; height: 34px; margin-left: 10px; border-radius: 3px; background: var(--grain), #f7c93a; box-shadow: inset 0 0 0 2.6px #f7c93a, inset 0 0 0 4px var(--navy), 0 2px 3px rgb(0 0 0 / 0.4); color: var(--navy); font-family: 'Shrimp Sign', sans-serif; font-size: 18px; font-style: normal; line-height: 1; }
nav { display: flex; flex-wrap: wrap; gap: 6px 4px; }
nav .cell { flex: 1 0 auto; min-width: 0; }
.hot .tape { background: var(--grain), var(--neon); color: var(--red); }

.tickets { display: flex; flex-wrap: wrap; gap: 12px 8px; margin: 0 -8px -6px -4px; padding: 14px 8px 8px 4px; }
.tickets > div { flex: 1 0 74px; }
.tickets p { margin-top: 5px; text-align: center; }
/* 撕下來的票：左右兩邊各咬一個半圓 */
.ticket {
    position: relative;
    display: grid;
    grid-template-columns: auto auto;
    place-content: center;
    align-items: baseline;
    justify-items: center;
    gap: 2px 5px;
    width: 100%;
    min-height: 118px;
    padding: 14px 4px 12px;
    background:
        linear-gradient(90deg, #0000 12px, rgb(214 35 28 / 0.55) 12px calc(100% - 12px), #0000 0) 0 63% / 6px 1.5px repeat-x,
        linear-gradient(#e8483c 0 0) 50% 5px / calc(100% - 12px) 2px no-repeat,
        linear-gradient(#e8483c 0 0) 50% calc(100% - 5px) / calc(100% - 12px) 2px no-repeat,
        var(--grain),
        radial-gradient(circle at 0 63%, #0000 7px, #ffb9c4 7.5px) left / 51% 100% no-repeat,
        radial-gradient(circle at 100% 63%, #0000 7px, #ffb9c4 7.5px) right / 51% 100% no-repeat;
    -webkit-mask: radial-gradient(circle at 0 63%, #0000 7px, #000 7.5px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 63%, #0000 7px, #000 7.5px) right / 51% 100% no-repeat;
    mask: radial-gradient(circle at 0 63%, #0000 7px, #000 7.5px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 63%, #0000 7px, #000 7.5px) right / 51% 100% no-repeat;
    color: var(--red);
    transition: transform 0.09s;
}
.tickets > div { position: relative; filter: drop-shadow(0 3px 2px rgb(80 40 0 / 0.35)); }
.tickets > div:nth-child(1) { rotate: -1.4deg; }
.tickets > div:nth-child(3) { rotate: 1.6deg; }
.ticket:active:not(:disabled) { transform: translateY(2px) scale(0.97); }
.ticket b { font-family: 'Shrimp Sign', sans-serif; font-size: 48px; font-weight: 400; line-height: 0.95; }
.ticket .price { grid-column: 1 / -1; margin-top: 10px; padding: 0; font-size: 19px; rotate: none; }
.ticket .price::before { display: none; }
.save { position: absolute; top: -11px; right: -7px; padding: 3px 9px 4px; background: var(--red); clip-path: var(--torn); color: #fff; font-size: 16px; line-height: 1.2; rotate: 7deg; pointer-events: none; }
.ticket:disabled { filter: grayscale(0.85) opacity(0.6); cursor: default; }
/* 上面還有回蝦單的時候，票縮成一排矮的 */
.slim { margin-top: 2px; padding-top: 12px; }
.slim .ticket { min-height: 74px; padding: 9px 4px 8px; }
.slim .ticket b { font-size: 30px; }
.slim .ticket .price { margin-top: 3px; font-size: 17px; }
.slim p { margin-top: 1px; font-size: 16px; line-height: 1.2; }
.slim .save { font-size: 14px; }

/* 最窄的手機：票跟計時器還是要排成一排，老闆的臉才露得出來 */
@media (max-width: 350px) {
    .tickets { column-gap: 5px; }
    .ticket { padding-inline: 2px; }
    .ticket b { font-size: 40px; }
    .ticket .price { font-size: 16px; }
    .left .led { padding-inline: 8px; font-size: 26px; }
    .left { flex-basis: 86px; }
    .meter .btn { flex-basis: 150px; font-size: 24px; }
}

@media (min-aspect-ratio: 1/1) {
    .desk { inset: 0 0 0 auto; justify-content: center; width: min(430px, 48%); max-height: none; padding: 62px 0 0 9px; }
    .pile { padding: 8px var(--edge-r) 14px 15px; }
    .desk::before { inset: 0 0 0 9px; background: linear-gradient(90deg, #f4f6f6, #b9bfc1 55%, #7f8689) 0 0 / 9px 100% no-repeat, repeating-linear-gradient(1.4deg, rgb(90 45 10 / 0.16) 0 2px, transparent 2px 9px, rgb(255 220 170 / 0.12) 9px 11px, transparent 11px 23px), var(--grain), #c08a52; }
    .list { max-height: 34vh; }
}
@media (min-aspect-ratio: 1/1) and (max-height: 440px) {
    .desk { padding-top: 50px; }
    .pile { gap: 5px; padding-block: 6px 8px; }
    .list { min-height: 0; max-height: 66px; }
    .desk .paper { padding: 24px 14px 8px; }
    .desk footer { display: flex; gap: 6px; padding-top: 6px; }
    .desk .btn.red.wide.big { flex: 1; min-height: 50px; font-size: 21px; }
    .meter .btn { min-height: 50px; font-size: 22px; }
    .left .led { min-height: 46px; font-size: 25px; }
    .ticket .price { font-size: 17px; }
    nav .icon { width: 30px; height: 30px; }
    nav .cell { min-height: 46px; }
}
</style>
