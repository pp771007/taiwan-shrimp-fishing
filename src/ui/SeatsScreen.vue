<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { BUBBLES, SEATS } from '../engine/pool.ts';
import type { NpcId } from '../engine/game.ts';
import Icon from './Icon.vue';

const s = useSession();
const { g, world, onFrame } = s;
const picked = ref<number | null>(null);
const free = computed(() => SEATS.filter((x) => !g.value.npcs.some((n) => n.seat.id === x.id)));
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

const NAMES: Record<NpcId, string> = { uncle: '阿土伯', kid: '小寶', him: '阿哲', her: '小雯', pro: '小高', rider: '阿凱', teacher: '林老師', chef: '鴻哥' };
/** 這張椅子有什麼：角落、水泡、隔壁是誰。好不好讓玩家自己判斷 */
const traits = computed(() => {
    const seat = SEATS[picked.value ?? -1];
    if (!seat) return [];
    const out: string[] = [];
    const x = seat.x - Math.sin(seat.yaw) * 1.7;
    const z = seat.z - Math.cos(seat.yaw) * 1.7;
    if (BUBBLES.some((b) => Math.hypot(b.x - x, b.z - z) < 1.15)) out.push('水泡旁');
    if (seat.corner) out.push('角落');
    for (const n of g.value.npcs) if (Math.hypot(n.seat.x - seat.x, n.seat.z - seat.z) < 1.95) out.push(`${NAMES[n.id]}隔壁`);
    return out.slice(0, 3);
});
const pick = (id: number) => {
    picked.value = id;
    s.audio.play('tap');
};
</script>

<template>
    <div class="seats">
        <button
            v-for="x in free" :key="x.id" :ref="keep(x.id)" class="plate" :class="{ on: picked === x.id }" :aria-label="`${x.id + 1} 號座位`"
            @click="pick(x.id)"
        ><span>{{ x.id + 1 }}</span></button>

        <button class="btn small back" @click="s.toCounter()"><Icon name="door" />櫃台</button>

        <div class="paper foot">
            <template v-if="picked === null"><p>挑一張空椅子。看誰一直中，就坐他旁邊。</p></template>
            <template v-else>
                <div class="which"><b class="pen">{{ picked + 1 }} 號</b><span v-for="t in traits" :key="t" class="tag">{{ t }}</span></div>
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
    width: 36px;
    height: 36px;
    border: 3px solid #6b4a00;
    border-radius: 9px;
    background: linear-gradient(#ffe98f, #ffc72e);
    box-shadow: inset 0 -3px 0 #d99a12, 0 3px 5px rgb(0 0 0 / 0.4);
    font-size: 20px;
    line-height: 1;
    transition: scale 0.16s cubic-bezier(0.2, 1.6, 0.4, 1);
}
.plate.on { z-index: 1; }
.plate.on span { scale: 1.42; border-color: #5d0d08; background: linear-gradient(#ff8468, #e8352a 60%); box-shadow: inset 0 -3px 0 #a3150f, 0 0 0 3px #fff, 0 5px 9px rgb(0 0 0 / 0.5); color: #fff; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); }
.foot { position: absolute; inset: auto 0 0; padding-top: 22px; }
.foot p { padding: 4px 0 8px; text-align: center; font-size: 18px; }
.which { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; }
.which b { margin-right: 4px; font-size: 32px; font-weight: 400; line-height: 1.1; }
.tag { padding: 3px 11px 4px; border-radius: 14px; background: #dff0e4; color: #17573d; font-size: 15px; }
@media (min-aspect-ratio: 1/1) {
    .foot { inset: auto auto 14px 50%; width: min(420px, 60%); translate: -50% 0; }
}
</style>
