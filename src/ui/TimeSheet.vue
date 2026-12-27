<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { MATCH_FEE, RENEW_PRICE } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import Price from './Price.vue';
import Words from './Words.vue';
import { clock, money } from './text.ts';

const s = useSession();
const { g } = s;
const renew = () => {
    if (s.renew()) s.sheet.value = null;
};
/** 離開會少掉什麼：沒講的話，他以為什麼都不會少 */
const cost = computed(() => {
    const { phase, gathered } = g.value.fishing;
    return phase === 'fight' ? '蝦還在鉤上，現在離開牠就跑了。' : gathered > 1 ? '離開座位，聚過來的蝦會散掉。' : '離開座位，剩下的時間會留著。';
});
const quitting = ref(false);
const back = () => (s.sheet.value = null);
</script>

<template>
    <Paper v-if="g.match" title="蝦王賽" icon="trophy" look="poster">
        <template #footer>
            <!-- 確認的時候兩顆對調，連點兩下不會真的走掉 -->
            <div v-if="quitting" class="acts">
                <p><Words :text="`現在走，報名費 ${MATCH_FEE} 不退。`" /></p>
                <button class="btn wide" @click="s.toCounter()"><Icon name="door" />放棄比賽</button>
                <button class="btn red big wide" @click="back">繼續比</button>
            </div>
            <div v-else class="acts">
                <button class="btn red big wide" @click="back">繼續比</button>
                <button class="btn wide" @click="quitting = true">放棄比賽</button>
            </div>
        </template>
    </Paper>
    <Paper v-else title="暫停" icon="clock">
        <template #end><span class="led">{{ clock(g.save.ticketMs) }}</span></template>
        <div class="acts">
            <button class="btn red big wide" @click="back">繼續釣</button>
            <button class="btn wide" :disabled="g.save.coins < RENEW_PRICE" @click="renew">續一小時<Price :n="-RENEW_PRICE" /></button>
            <p v-if="g.save.coins < RENEW_PRICE" class="short">差 {{ money(RENEW_PRICE - g.save.coins) }}</p>
            <div class="two">
                <button class="btn" :disabled="g.save.ticketMs <= 0" @click="s.toSeats()">起來走走</button>
                <button class="btn" @click="s.toCounter()"><Icon name="door" />回櫃台</button>
            </div>
            <p v-if="g.save.ticketMs > 0" :class="g.fishing.phase === 'fight' ? 'short' : 'dim'"><Words :text="cost" /></p>
        </div>
    </Paper>
</template>

<style scoped>
.led { min-height: 42px; font-size: 24px; }
.acts { display: grid; gap: 12px; padding-top: 8px; }
.acts p { font-size: 17px; text-align: center; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style>
