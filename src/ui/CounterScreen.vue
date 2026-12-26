<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { TICKETS, speciesOf } from '../engine/balance.ts';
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
            <button class="chip round" aria-label="設定" @click="s.sheet.value = 'settings'"><Icon name="gear" /></button>
            <Coins v-show="s.sheet.value !== 'gear'" />
        </div>

        <div class="desk">
            <button v-if="g.save.remote === 'held'" class="btn gold wide" @click="s.returnRemote()"><Icon name="remote" />還老闆遙控器</button>
            <div class="paper">
                <template v-if="mode === 'sell'">
                    <header><Icon name="scale" /><h2>回蝦</h2><span class="end pen">{{ jin(quote.g) }}</span></header>
                    <div class="body list">
                        <div v-for="l in quote.lines" :key="l.species" class="line">
                            <img :src="s.photo(l.species)" alt="" />
                            <span class="grow">{{ speciesOf(l.species).name }}</span>
                            <span class="pen">{{ l.count }} 隻</span>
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
                                <b class="pen">{{ t.hours }}</b><span>小時</span>
                                <Price :n="-t.price" />
                                <i v-if="saves(t)">省 {{ saves(t) }}</i>
                            </button>
                            <p v-if="g.save.coins < t.price" class="short">差 {{ money(t.price - g.save.coins) }}</p>
                        </div>
                    </div>
                </template>
            </div>

            <nav>
                <button v-if="g.save.net.length && later" class="cell" @click="later = false, s.settle()"><Icon name="scale" />回蝦</button>
                <button class="cell" @click="s.sheet.value = 'gear'"><Icon name="rod" />裝備</button>
                <button v-if="g.save.net.length" class="cell" @click="s.sheet.value = 'cook'"><Icon name="grill" />烤蝦</button>
                <button class="cell" @click="s.sheet.value = 'dex'"><Icon name="dex" />圖鑑</button>
                <button class="cell" @click="s.sheet.value = 'board'"><Icon name="crown" />蝦王榜</button>
                <button v-if="g.canCompete" class="cell hot" @click="s.sheet.value = 'match'"><Icon name="trophy" />蝦王賽</button>
            </nav>
        </div>
    </div>
</template>

<style scoped>
.counter { position: absolute; inset: 0; }
.top { position: absolute; top: var(--edge-t); left: var(--edge-l); right: var(--edge-r); display: flex; justify-content: space-between; }
.desk { position: absolute; inset: auto 0 0; display: flex; flex-direction: column; gap: 10px; max-height: calc(100% - var(--edge-t) - 60px); padding: 0 var(--edge-r) var(--edge-b) var(--edge-l); }
.desk .paper { padding: 18px 14px 14px; }
h2 { font: inherit; }
header .end { font-size: 24px; }
header .led { min-height: 38px; font-size: 22px; }
.list { min-height: 3em; max-height: 24vh; }
.desk > .btn, nav, footer, header { flex: none; }
.list img { width: 44px; height: 36px; object-fit: contain; }
.line { padding-block: 4px; }
.line .pen { font-size: 20px; }
.sum { min-width: 3.2em; text-align: right; }
.later { display: block; min-height: 44px; margin: 2px auto -8px; padding: 0 18px; color: var(--dim); font-size: 16px; text-decoration: underline; text-underline-offset: 4px; }
nav { display: flex; flex-wrap: wrap; gap: 8px; }
nav .cell { flex: 1 0 auto; min-width: 0; }
.hot { border-color: #7a4208; background: linear-gradient(#ffe98f, #ffbf2b); box-shadow: inset 0 -4px 0 #d17f0c, inset 0 0 0 1.5px rgb(255 255 255 / 0.6), 0 3px 5px rgb(0 0 0 / 0.3); }

.tickets { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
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
    min-height: 104px;
    padding: 12px 4px 11px;
    background: radial-gradient(circle at 0 62%, #0000 8px, #ffcf4a 8.5px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 62%, #0000 8px, #ffcf4a 8.5px) right / 51% 100% no-repeat;
    filter: drop-shadow(0 2px 0 #c98a0c) drop-shadow(0 3px 3px rgb(80 40 0 / 0.35));
    transition: transform 0.09s;
}
.ticket:active:not(:disabled) { transform: translateY(2px) scale(0.97); }
.ticket b { font-size: 46px; font-weight: 400; line-height: 0.95; }
.ticket .price { grid-column: 1 / -1; margin-top: 7px; font-size: 18px; }
.ticket i { position: absolute; top: -9px; right: -5px; padding: 2px 8px 3px; border-radius: 12px; background: #e8352a; color: #fff; font-size: 14px; font-style: normal; rotate: 6deg; }
.ticket:disabled { filter: grayscale(0.85) opacity(0.6); cursor: default; }

@media (min-aspect-ratio: 1/1) {
    .desk { inset: 0 0 0 auto; justify-content: center; width: min(430px, 48%); max-height: none; padding-block: 70px 14px; }
    .list { max-height: 34vh; }
}
</style>
