<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { TICKETS, nameOf } from '../engine/balance.ts';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Price from './Price.vue';
import { clock, jin, money } from './text.ts';

const s = useSession();
const { g } = s;
/** 蝦子先放著不賣，去做別的事 */
const later = ref(false);
const quote = computed(() => g.value.quote());
const mode = computed(() => {
    const { save } = g.value;
    if (save.net.length && !later.value) return 'sell';
    if (save.ticketMs > 0) return 'seat';
    return g.value.broke ? 'chore' : 'ticket';
});
const saves = (t: { hours: number; price: number }) => t.hours * TICKETS[0]!.price - t.price;
</script>

<template>
    <div class="counter">
        <div class="top">
            <button class="bare" aria-label="設定" @click="s.sheet.value = 'settings'"><Icon name="gear" /></button>
            <Coins v-show="s.sheet.value !== 'gear'" />
        </div>

        <div class="desk">
            <button v-if="g.save.remote === 'held'" class="btn gold wide" @click="s.returnRemote()"><Icon name="remote" />還老闆遙控器</button>
            <div class="paper slip">
                <template v-if="mode === 'sell'">
                    <header><Icon name="scale" /><h2>回蝦</h2><span class="end pen">{{ jin(quote.g) }}</span></header>
                    <div class="body list">
                        <div v-for="l in quote.lines" :key="`${l.species}:${l.color}`" class="line">
                            <img :src="s.photo(l.species, l.color)" alt="" />
                            <span class="grow">{{ nameOf(l) }}</span>
                            <span class="pen many">{{ l.count }} 隻</span>
                            <span class="pen sum">{{ money(l.coins) }}</span>
                        </div>
                    </div>
                    <footer>
                        <button class="btn red big wide" @click="s.sell()">回蝦<Price :n="quote.total" /></button>
                        <button class="later" @click="later = true, s.settle()">先放著</button>
                    </footer>
                </template>

                <template v-else-if="mode === 'seat'">
                    <header><Icon name="clock" /><h2>還有時間</h2><span class="end led">{{ clock(g.save.ticketMs) }}</span></header>
                    <button class="btn red big wide" @click="s.toSeats()">找位子</button>
                </template>

                <template v-else-if="mode === 'chore'">
                    <header><Icon name="brush" /><h2>錢不夠開單</h2></header>
                    <button class="btn red big wide" @click="s.toChore()">刷池子，換半小時</button>
                </template>

                <template v-else>
                    <header><Icon name="clock" /><h2>開單</h2></header>
                    <div class="tickets">
                        <div v-for="t in TICKETS" :key="t.hours">
                            <button class="ticket" :disabled="g.save.coins < t.price" @click="s.buyTicket(t.hours)">
                                <b>{{ t.hours }}</b><span>小時</span>
                                <Price :n="-t.price" />
                            </button>
                            <span v-if="saves(t)" class="save">省 {{ saves(t) }}</span>
                            <p v-if="g.save.coins < t.price" class="short">差 {{ money(t.price - g.save.coins) }}</p>
                        </div>
                    </div>
                </template>
            </div>

            <nav>
                <button v-if="g.save.net.length && later" class="cell" @click="later = false, s.settle()"><Icon name="scale" /><span class="tape">回蝦</span></button>
                <button class="cell" @click="s.sheet.value = 'gear'"><Icon name="rod" /><span class="tape">裝備</span></button>
                <button v-if="g.save.net.length" class="cell" @click="s.sheet.value = 'cook'"><Icon name="grill" /><span class="tape">烤蝦</span></button>
                <button class="cell" @click="s.sheet.value = 'dex'"><Icon name="dex" /><span class="tape">圖鑑</span></button>
                <button class="cell" @click="s.sheet.value = 'board'"><Icon name="crown" /><span class="tape">蝦王榜</span></button>
                <button v-if="g.canCompete" class="cell hot" @click="s.sheet.value = 'match'"><Icon name="trophy" /><span class="tape">蝦王賽</span></button>
            </nav>
        </div>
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
    gap: 8px;
    max-height: calc(100% - var(--edge-t) - 60px);
    padding: 0 var(--edge-r) var(--edge-b) var(--edge-l);
}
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
header .led { min-height: 42px; font-size: 24px; }
.list { min-height: 3em; max-height: 24vh; }
.desk > .btn, nav, footer, header { flex: none; }
.list img { width: 44px; height: 36px; object-fit: contain; }
.line { flex-wrap: nowrap; padding-block: 0; }
.line .grow { flex-basis: 2em; }
.line .pen { font-size: 21px; }
/* 估價單的直格線 */
.many, .sum { align-self: stretch; display: grid; align-items: center; min-height: 44px; padding-left: 10px; border-left: 1px solid var(--rule); }
.sum { min-width: 3.6em; text-align: right; }
.later { display: block; min-height: 44px; margin: 2px auto -8px; padding: 0 18px; color: var(--dim); font-size: 17px; text-decoration: underline wavy 1px; text-underline-offset: 5px; }
nav { display: flex; flex-wrap: wrap; gap: 6px 4px; }
nav .cell { flex: 1 0 auto; min-width: 0; }
.hot .tape { background: var(--grain), var(--neon); color: var(--red); }

.tickets { display: flex; flex-wrap: wrap; gap: 12px 8px; min-height: 0; margin: 0 -8px -6px -4px; padding: 14px 8px 8px 4px; overflow: hidden auto; }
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

@media (min-aspect-ratio: 1/1) {
    .desk { inset: 0 0 0 auto; justify-content: center; width: min(430px, 48%); max-height: none; padding: 70px var(--edge-r) 14px 24px; }
    .desk::before { inset: 0 0 0 9px; background: linear-gradient(90deg, #f4f6f6, #b9bfc1 55%, #7f8689) 0 0 / 9px 100% no-repeat, repeating-linear-gradient(1.4deg, rgb(90 45 10 / 0.16) 0 2px, transparent 2px 9px, rgb(255 220 170 / 0.12) 9px 11px, transparent 11px 23px), var(--grain), #c08a52; }
    .list { max-height: 34vh; }
}
@media (min-aspect-ratio: 1/1) and (max-height: 440px) {
    .desk { padding-block: 60px 8px; }
    .desk .paper { padding: 24px 14px 8px; }
    .desk footer { display: flex; gap: 6px; padding-top: 6px; }
    .desk .btn.red.wide.big { flex: 1; min-height: 50px; font-size: 21px; }
    .later { margin: 0; padding: 0 6px; }
    .ticket .price { font-size: 17px; }
    nav .icon { width: 38px; height: 38px; }
    nav .cell { min-height: 52px; }
}
</style>
