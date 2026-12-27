<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { NPC_NAMES } from '../app/lines.ts';
import { BUBBLES, SEATS } from '../engine/pool.ts';
import Icon from './Icon.vue';
import Words from './Words.vue';

const s = useSession();
const { g, world, onFrame } = s;
const picked = ref<number | null>(null);
const free = computed(() => SEATS.filter((x) => g.value && s.seatFree(x.id)));
const plates = new Map<number, HTMLElement>();
const keep = (id: number) => (el: unknown) => {
    if (el instanceof HTMLElement) plates.set(id, el);
    else plates.delete(id);
};
const follow = () => {
    for (const p of world.freeSeats()) {
        const el = plates.get(p.id);
        if (el) el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
    }
};
onFrame.add(follow);
onUnmounted(() => onFrame.delete(follow));

/** 這張椅子有什麼：水泡、隔壁是誰。好不好讓玩家自己判斷 */
const traits = computed(() => {
    const seat = SEATS[picked.value ?? -1];
    if (!seat) return [];
    const out: string[] = [];
    const x = seat.x - Math.sin(seat.yaw) * 1.7;
    const z = seat.z - Math.cos(seat.yaw) * 1.7;
    if (BUBBLES.some((b) => Math.hypot(b.x - x, b.z - z) < 1.15)) out.push('水泡旁');
    for (const n of g.value.npcs) if (Math.hypot(n.seat.x - seat.x, n.seat.z - seat.z) < 1.95) out.push(`${NPC_NAMES[n.id]}隔壁`);
    return out.slice(0, 3);
});
const pick = (id: number) => {
    picked.value = id;
    world.seatMe(id);
    s.audio.play('tap');
};
</script>

<template>
    <div class="seats">
        <button
            v-for="x in free" :key="x.id" :ref="keep(x.id)" class="plate" :class="{ on: picked === x.id }" :aria-label="`${x.id + 1} 號座位`"
            @click="pick(x.id)"
        ><span>{{ x.id + 1 }}</span></button>

        <button class="btn small green back" @click="s.toCounter()"><Icon name="door" />櫃台</button>

        <div class="paper foot" :class="{ hint: picked === null }">
            <template v-if="picked === null"><p><Words text="挑一張空椅子。看誰一直中，就坐他旁邊。" /></p></template>
            <template v-else>
                <div class="which"><b class="sign">{{ picked + 1 }} 號</b><span v-for="t in traits" :key="t" class="tape">{{ t }}</span></div>
                <button class="btn red big wide" @click="s.sit(picked)">坐這裡</button>
            </template>
        </div>
    </div>
</template>

<style scoped>
.seats { position: absolute; inset: 0; }
.plate { position: absolute; left: 0; top: 0; display: grid; place-items: center; width: 48px; height: 48px; }
.plate span {
    display: grid;
    place-items: center;
    width: 38px;
    height: 36px;
    border-radius: 3px;
    background: var(--grain), #f7c93a;
    box-shadow: inset 0 0 0 3px #f7c93a, inset 0 0 0 4.6px var(--navy), 0 3px 5px rgb(0 0 0 / 0.5);
    color: var(--navy);
    font-family: 'Shrimp Sign', sans-serif;
    font-size: 19px;
    line-height: 1;
    transition: scale 0.16s cubic-bezier(0.2, 1.6, 0.4, 1);
}
.plate.on { z-index: 1; }
.plate.on span { scale: 1.46; background: var(--red); box-shadow: inset 0 0 0 2px var(--red), inset 0 0 0 3.2px #ffd23f, 0 0 0 2px var(--cream), 0 5px 9px rgb(0 0 0 / 0.55); color: #fffdf0; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); }
/* 牆上那種黃底紅框的告示 */
.foot { z-index: 2; position: absolute; inset: auto 10px max(12px, env(safe-area-inset-bottom)); padding: 20px 20px 18px; background: var(--grain), var(--yellow); box-shadow: 0 5px 12px rgb(0 0 0 / 0.45); clip-path: var(--cut); }
.foot::before { content: ''; position: absolute; inset: 7px; border: 2.4px solid var(--red); border-radius: 180px 8px 220px 9px / 9px 160px 8px 180px; pointer-events: none; }
.foot p { color: var(--navy); font-size: 20px; line-height: 1.4; text-align: center; }
.which { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 12px; padding-inline: 4px; }
.which b { --o: #fffbe0; margin-right: 6px; color: var(--red); font-size: 36px; line-height: 1.1; }
@media (min-aspect-ratio: 1/1) {
    .foot { inset: auto auto 14px 50%; width: min(420px, 60%); translate: -50% 0; }
}
/* 橫著拿的手機：紙放右邊，池子往左讓（world.ts 的 liftView），前排的椅子才看得到 */
@media (min-aspect-ratio: 1/1) and (max-height: 440px) {
    .foot { inset: auto var(--edge-r) 14px auto; width: 230px; translate: none; }
}
</style>
