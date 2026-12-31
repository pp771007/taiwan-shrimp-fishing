<script setup lang="ts">
import { computed, onUnmounted, ref, useTemplateRef, watch } from 'vue';
import { useSession } from '../app/session.ts';
import { NPC_NAMES } from '../app/lines.ts';
import { GRILL_FROM_COINS, speciesOf } from '../engine/balance.ts';
import type { NpcId } from '../engine/game.ts';
import { WAITS, isOpen, offers } from '../engine/ways.ts';
import { BUBBLES, SEATS } from '../engine/pool.ts';
import type { Place } from '../world/stroll.ts';
import Icon from './Icon.vue';
import SkinPic from './SkinPic.vue';
import { BLANK } from '../world/kit.ts';
import WalkPad from './WalkPad.vue';
import Words from './Words.vue';
import { money, myTitle, skinName } from './text.ts';

/** 自己在店裡走，走到空椅子旁邊就坐得下去 */
const s = useSession();
const { g, world, onFrame } = s;
/** 走這麼遠就是會走了，不用再講 */
const LEARNED_M = 1.5;
/** 鐵門還關著的那一次是先攤開來畫的（見 App.vue），字最多、有紅鈕的那張紙也要畫到 */
const rehearsal = !s.ready.value;
const picked = ref<number | null>(rehearsal ? 0 : null);
const place = ref<Place | null>(null);
const DO: Record<Place, string> = { mirror: '換造型', grill: '烤蝦', board: '看榜', counter: '到櫃台', claw: '夾娃娃' };
const walking = ref(false);
/** 坐在店裡、想跟你換蝦的人。走到旁邊才換得到 */
const traders = computed(() => (isOpen(g.value.save, 'trade') ? offers(g.value.save) : []).flatMap((deal) => {
    const npc = g.value.npcs.find((n) => n.id === deal.who);
    return npc ? [{ deal, who: deal.who, want: deal.want, count: deal.count, seat: npc.seat, have: g.value.has(deal), photo: s.photo(deal.want) }] : [];
}));
const hosts = computed(() => traders.value.map((t) => ({ ...t, photo: t.photo === BLANK ? null : t.photo })));
watch(hosts, (list) => void world.stroll.setTraders(list).catch(() => {}), { immediate: true });
const guest = ref<NpcId | null>(null);
const deal = computed(() => traders.value.find((t) => t.who === guest.value));
watch(() => deal.value?.who ?? null, (who) => s.meet(who));
const fame = useTemplateRef<HTMLElement>('fame');
const look = () => {
    const { near } = world.stroll;
    place.value = near !== null && near in DO ? (near as Place) : null;
    guest.value = typeof near === 'string' && !place.value ? (near as NpcId) : null;
    picked.value = typeof near === 'number' ? near : null;
    walking.value = world.stroll.walked > LEARNED_M;
    if (!fame.value) return;
    // 走到椅子或櫃台旁邊，那裡的牌子就在頭上，稱號先讓開
    const at = near === null ? world.crownAt : null;
    fame.value.classList.toggle('off', !at);
    if (at) fame.value.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -100%)`;
};
onFrame.add(look);
const act = () => {
    if (picked.value !== null) s.sit(picked.value);
    else if (place.value) s.visit(place.value);
    else if (deal.value && deal.value.have >= deal.value.count) s.trade(deal.value.deal);
};
/** 左手還推著搖桿的時候，瀏覽器不替第二根手指產生「點一下」 */
const second = (e: PointerEvent, press: () => void) => {
    if (!e.isPrimary && e.pointerType === 'touch') press();
};
const key = (e: KeyboardEvent) => {
    if (rehearsal || s.covered || e.repeat || (e.key !== ' ' && e.key !== 'Enter') || e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
    act();
};
window.addEventListener('keydown', key);
onUnmounted(() => {
    onFrame.delete(look);
    window.removeEventListener('keydown', key);
});

const free = computed(() => SEATS.filter((x) => g.value && s.seatFree(x.id)));
/** 這張椅子有什麼：水泡、隔壁是誰。好不好讓玩家自己判斷 */
const traits = computed(() => {
    const seat = SEATS[picked.value ?? -1];
    if (!seat) return [];
    const out: string[] = [];
    const x = seat.x - Math.sin(seat.yaw) * 1.7;
    const z = seat.z - Math.cos(seat.yaw) * 1.7;
    if (BUBBLES.some((b) => Math.hypot(b.x - x, b.z - z) < 1.15)) out.push('水泡旁');
    for (const n of g.value.npcs) if (Math.hypot(n.seat.x - seat.x, n.seat.z - seat.z) < 1.95) out.push(`${NPC_NAMES[n.id]}隔壁`);
    // 還在湊「在 10 個位子釣到蝦」的人，要分得出哪張坐過了
    if (!g.value.save.deeds.includes('seats') && g.value.save.sat.includes(seat.id)) out.push('釣到過');
    return out;
});
</script>

<template>
    <div class="seats">
        <button class="btn small green back" @click="s.toCounter()" @pointerup="second($event, () => s.toCounter())"><Icon name="door" />櫃台</button>
        <b v-if="myTitle(g.save)" ref="fame" class="fame off">{{ myTitle(g.save) }}</b>
        <WalkPad v-if="!s.covered" class="walk" />
        <Transition name="rise">
            <div v-if="picked !== null" class="paper foot">
                <div class="which"><b class="sign">{{ picked + 1 }} 號</b><span v-for="t in traits" :key="t" class="tape">{{ t }}</span></div>
                <button class="btn red big wide" @click="act" @pointerup="second($event, act)">坐這裡</button>
            </div>
            <div v-else-if="deal" :key="deal.who" class="paper foot swap">
                <div class="goods">
                    <span><img :src="deal.photo" alt="" />{{ speciesOf(deal.want).name }} {{ Math.min(deal.have, deal.count) }}/{{ deal.count }}</span>
                    <i aria-hidden="true">›</i>
                    <span><SkinPic :skin="deal.deal.get" />{{ skinName(deal.deal.get) }}</span>
                </div>
                <button v-if="deal.have >= deal.count" class="btn red wide" @click="act" @pointerup="second($event, act)">換</button>
                <p v-else>還差 {{ deal.count - deal.have }} 隻</p>
            </div>
            <div v-else-if="place === 'grill' && !g.save.grillOpen" class="paper foot"><p>存到 <Icon name="coin" />{{ money(GRILL_FROM_COINS) }}<br />就能烤蝦</p></div>
            <div v-else-if="place === 'grill' && !g.save.net.length" class="paper foot"><p><Words text="釣到蝦，再來烤。" /></p></div>
            <div v-else-if="place === 'claw' && !s.clawOpen" class="paper foot"><p><Words :text="[`再釣 ${WAITS.claw(g.save)} 隻蝦`, '就能夾']" /></p></div>
            <div v-else-if="place" class="paper foot"><button class="btn red big wide" @click="act" @pointerup="second($event, act)">{{ DO[place] }}</button></div>
            <div v-else-if="!walking" class="paper foot"><p><Words text="找張空椅子坐下" /></p></div>
        </Transition>
        <!-- 看不到畫面的人不用走過去 -->
        <div class="sr"><button v-for="x in free" :key="x.id" @click="s.sit(x.id)">坐 {{ x.id + 1 }} 號</button><button v-for="t in traders.filter((x) => x.have >= x.count)" :key="t.who" @click="s.trade(t.deal)">給{{ NPC_NAMES[t.who] }} {{ t.count }} 隻{{ speciesOf(t.want).name }}，換{{ skinName(t.deal.get) }}</button></div>
    </div>
</template>

<style scoped>
.seats { position: absolute; inset: 0; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); }
.fame { position: absolute; top: -10px; left: 0; transition: opacity 0.18s; pointer-events: none; }
.fame.off { opacity: 0; }
.walk { position: absolute; bottom: calc(var(--edge-b) + 6px); left: calc(var(--edge-l) + 4px); }
/* 拇指按偏一點也算按到搖桿，不然會變成轉鏡頭 */
.walk::before { content: ''; position: absolute; inset: -20px; border-radius: 50%; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
/* 牆上那種黃底紅框的告示，貼在搖桿右邊。只有鈕按得到：右手拇指就在這裡，從紙上開始拖也要能轉鏡頭 */
.foot { z-index: 2; position: absolute; inset: auto var(--edge-r) var(--edge-b) calc(var(--edge-l) + 132px); padding: 20px 20px 18px; pointer-events: none !important; }
/* 只剪這張紙，不剪上面的鈕：鈕也跟著剪的話，瀏覽器第一次畫要多準備十幾種畫法，走到一半會頓 */
.foot::after { content: ''; position: absolute; z-index: -1; inset: 0; background: var(--grain), var(--yellow); clip-path: var(--cut); }
.foot::before { content: ''; position: absolute; inset: 7px; border: 2.4px solid var(--red); border-radius: 180px 8px 220px 9px / 9px 160px 8px 180px; pointer-events: none; }
/* 錢幣跟字一樣高 */
.foot p .icon { display: inline-block; width: 1.2em; height: 1.2em; margin-right: 2px; vertical-align: -0.24em; }
.foot p { color: var(--navy); font-size: 20px; line-height: 1.4; text-align: center; }
.goods { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 4px; margin-bottom: 6px; color: var(--navy); font-size: 16px; line-height: 1.2; text-align: center; }
.goods span { display: grid; justify-items: center; gap: 1px; }
.goods img { width: 52px; height: 38px; object-fit: contain; }
.goods :deep(.pic) { --pic: 40px; border-width: 3px; object-fit: cover; }
/* 矮一點，才不會蓋到坐著的那個人：鏡頭不會為了這張紙讓開 */
.swap { padding: 13px 14px 12px; }
.goods i { font-size: 28px; font-style: normal; }
.which { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 12px; padding-inline: 4px; }
.which b { --o: #fffbe0; margin-right: 6px; color: var(--red); font-size: 36px; line-height: 1.1; }
@media (min-aspect-ratio: 1/1) {
    .foot { inset: auto auto 14px 50%; width: min(420px, 60%); translate: -50% 0; }
}
/* 橫著拿的手機：紙放右下角，中間的路才看得到 */
@media (min-aspect-ratio: 1/1) and (max-height: 440px) {
    .foot { inset: auto var(--edge-r) 14px auto; width: 230px; translate: none; }
}
</style>
