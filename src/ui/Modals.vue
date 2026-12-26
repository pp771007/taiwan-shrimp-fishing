<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { MATCH_PRIZE, RENEW_PRICE, drinkOf } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Price from './Price.vue';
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
    return [...match.rivals, { id: 'me', name: '你', count: match.count, g: match.g }].sort((a, b) => b.count - a.count || b.g - a.g);
});
const COOKED = ['沒什麼吃到', '墊墊胃', '吃得剛好', '吃得好飽'];
</script>

<template>
    <div v-if="m" class="veil">
        <div :key="m.kind" class="board" role="dialog" aria-modal="true">
            <template v-if="m.kind === 'ticketEnd'">
                <h2 class="title">時間到</h2>
                <p class="sum two"><span><b class="pen">{{ g.save.trip.count }}</b> 隻</span><b class="pen">{{ jin(g.save.trip.g) }}</b></p>
                <button class="btn red big wide" :disabled="short > 0" @click="renew">續一小時<Price :n="-RENEW_PRICE" /></button>
                <p v-if="short > 0" class="short">差 {{ money(short) }}{{ g.save.net.length ? '，先去回蝦' : '' }}</p>
                <button class="btn wide" :class="{ gold: short > 0 }" @click="leave"><Icon name="scale" />{{ g.save.net.length ? '去回蝦' : '回櫃台' }}</button>
            </template>

            <template v-else-if="m.kind === 'rankUp'">
                <h2 class="title">第 {{ placeOf(m.rank) }} 名</h2>
                <div class="faces"><img v-for="f in rivalFaces(m.rival.id)" :key="f" :src="s.face(f)" alt="" /></div>
                <p class="quote">{{ m.rival.line }}</p>
                <p>贏過{{ m.rival.name }}了</p>
                <div class="loot">
                    <Price v-if="m.rival.reward.coins" :n="m.rival.reward.coins" />
                    <span v-for="d in m.rival.reward.drinks" :key="d"><Icon :name="`drink:${d}`" />{{ drinkOf(d).name }}</span>
                </div>
                <button class="btn red big wide" @click="s.closeModal()">收下</button>
            </template>

            <template v-else-if="m.kind === 'matchEnd'">
                <h2 class="title">{{ m.match.won ? '你是蝦王！' : '比賽結束' }}</h2>
                <Icon v-if="m.match.won" name="trophy" class="cup" />
                <ol class="table">
                    <li v-for="(r, i) in table" :key="r.id" :class="{ me: r.id === 'me' }"><b class="pen">{{ i + 1 }}</b><span class="grow">{{ r.name }}</span><span class="pen">{{ r.count }} 隻</span><span class="pen w">{{ jin(r.g) }}</span></li>
                </ol>
                <p v-if="m.match.won" class="loot"><Price :n="MATCH_PRIZE" /></p>
                <button class="btn red big wide" @click="s.closeModal(), s.toCounter()">{{ m.match.won ? '領獎' : '回櫃台' }}</button>
            </template>

            <template v-else-if="m.kind === 'elsewhere'">
                <h2 class="title">另一個分頁在玩</h2>
                <button class="btn red big wide" @click="reload">換到這裡玩</button>
            </template>

            <template v-else-if="m.kind === 'king'">
                <h2 class="title">蝦王</h2>
                <img class="king" :src="s.photo('king')" alt="" />
                <p class="sum"><span class="pen">{{ m.g }}</span> 克</p>
                <p>整間店的人都站起來了。</p>
                <button class="btn red big wide" @click="s.closeModal()">繼續釣</button>
            </template>

            <template v-else>
                <h2 class="title">{{ COOKED[m.stars] }}</h2>
                <div class="stars"><Icon v-for="i in 3" :key="i" :name="i <= m.stars ? 'star' : 'starOff'" /></div>
                <p v-if="m.stars">手穩了，這張單的線比較不容易斷。</p>
                <p v-else>{{ m.burnt ? '焦掉的不算。' : '多放幾隻才吃得飽。' }}</p>
                <button class="btn red big wide" @click="s.closeModal()">好</button>
            </template>
        </div>
    </div>
</template>

<style scoped>
.sum { font-size: 20px; }
.sum .pen { font-size: 36px; font-weight: 400; line-height: 1.1; }
.sum.two { display: flex; align-items: baseline; gap: 22px; }
.faces { display: flex; justify-content: center; }
.faces img { width: 112px; height: 112px; border: 4px solid #fff; border-radius: 50%; background: #bfe3d3; box-shadow: 0 0 0 3px #c9a674; }
.faces img + img { margin-left: -26px; }
.quote { position: relative; padding: 9px 17px 10px; border: 3px solid var(--ink); border-radius: 20px; background: #fff; font-size: 19px; line-height: 1.35; }
.quote::before { content: ''; position: absolute; bottom: 100%; left: 50%; border: 10px solid transparent; border-top: 0; border-bottom: 12px solid var(--ink); translate: -50% 0; }
.loot { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 16px; font-size: 19px; }
.loot > span { display: inline-flex; align-items: center; gap: 4px; }
.loot .price { font-size: 25px; background: none; }
.cup { width: 92px; height: 92px; }
.table { width: 100%; margin: 0; padding: 0; list-style: none; }
.table li { display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; padding: 6px 8px; border-bottom: 1.5px dashed var(--paper-line); font-size: 18px; text-align: left; }
.table b { width: 22px; font-weight: 400; }
.table .grow { flex: 1 0 auto; }
.table .pen { font-size: 20px; }
.table .w { min-width: 5.2em; margin-left: auto; text-align: right; }
.table .me { border-radius: 10px; background: #ffd65c; }
.king { width: 100%; max-height: 230px; object-fit: contain; border-radius: 16px; background: radial-gradient(circle, #fff3b8, #ffc72e); }
.stars { display: flex; gap: 6px; }
.stars .icon { width: 62px; height: 62px; }
</style>
