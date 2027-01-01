<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import { drinkOf } from '../engine/balance.ts';
import { DUEL_ASK_MS, knowsColor } from '../engine/game.ts';
import Icon from './Icon.vue';
import SkinPic from './SkinPic.vue';
import Words from './Words.vue';
import { skinName } from './text.ts';

/** 店裡的人下戰帖：不想比就繼續釣，他等一下就算了 */
const s = useSession();
const { g, dare } = s;
const duel = computed(() => g.value.duel);
const left = computed(() => Math.max(0, (duel.value?.leftMs ?? 0) / DUEL_ASK_MS));
</script>

<template>
    <div v-if="duel" class="dare solid">
        <img class="face" :src="s.face(duel.id)" alt="" />
        <div class="say"><b><Words :text="dare" /></b><p><Words :text="['比兩分鐘，', '釣得多的', `贏${duel.stake ? skinName(duel.stake) : knowsColor(g.save) ? drinkOf('rainbow').name : '一罐飲料'}`]" /></p></div>
        <div class="bet">
            <SkinPic v-if="duel.stake" :skin="duel.stake" />
            <Icon v-else-if="knowsColor(g.save)" name="drink:rainbow" class="can" />
            <button class="btn red" @click="s.acceptDuel()">來比</button>
        </div>
        <i class="wait" :style="{ scale: `${left} 1` }" />
    </div>
</template>

<style scoped>
.dare { position: absolute; right: var(--edge-r); bottom: calc(var(--edge-b) + 104px); left: var(--edge-l); display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px 11px; max-width: 420px; margin-inline: auto; padding: 10px 14px 14px 10px; border: 3px solid var(--ink); border-radius: 26px 18px 30px 20px / 20px 28px 18px 26px; background: #fff; box-shadow: 0 5px 12px rgb(0 0 0 / 0.4); }
.face { width: 58px; height: 58px; flex: none; border-radius: 50%; background: #a9cfe8; object-fit: cover; object-position: 50% 20%; }
.say { flex: 1 1 8em; min-width: 0; line-height: 1.25; }
.say b { font-size: 21px; font-weight: 400; }
.say p { color: var(--dim); font-size: 17px; }
.bet { --pic: 76px; display: grid; justify-items: center; gap: 8px; margin-left: auto; }
.bet .can { width: 54px; height: 54px; }
.bet .pic { rotate: 3deg; }
.wait { position: absolute; right: 22px; bottom: 5px; left: 22px; height: 4px; border-radius: 2px; background: var(--red); transform-origin: 0 50%; }
/* 擺中間，螢幕不夠寬就往右讓，左下角四個東西都要按得到 */
@media (min-aspect-ratio: 1/1) { .dare { right: max(var(--edge-r), min(50% - 200px, 100% - 700px)); bottom: var(--edge-b); left: auto; width: min(400px, 100% - 310px); } }
</style>
