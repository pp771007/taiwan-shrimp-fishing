<script setup lang="ts">
import { computed } from 'vue';
import { NPC_NAMES } from '../app/lines.ts';
import { useSession, type Finale } from '../app/session.ts';
import RaceBar from './RaceBar.vue';

/** 比完：先看對手的反應，再把輸贏蓋上去。點一下就收掉，不點也會自己收 */
const props = defineProps<{ end: Finale }>();
const s = useSession();
const WORD = { won: '贏了', lost: '輸了', draw: '平手' } as const;
const word = computed(() => {
    const { race, end } = props.end;
    if (!race) return WORD[end];
    return end === 'won' ? '冠軍！' : `第 ${race.findIndex((r) => r.id === 'me') + 1} 名`;
});
/** 蓋輸贏之前先講為什麼。自己先釣到的，蝦還提在手上就講過了 */
const why = computed(() => (props.end.race && props.end.mine === props.end.theirs ? '平手比重量' : props.end.extra && props.end.end === 'lost' ? `${NPC_NAMES[props.end.id]}先釣到` : props.end.timeUp || props.end.end === 'draw' ? '時間到' : ''));
const label = computed(() => `${word.value}，${props.end.mine} 比 ${props.end.theirs}`);
</script>

<template>
    <div class="end" :class="end.end">
        <Transition name="pop"><b v-if="why && !end.sealed" class="sign huge up">{{ why }}</b></Transition>
        <div v-if="end.sealed" class="verdict" role="status" :aria-label="label">
            <b class="sign huge">{{ word }}</b>
            <RaceBar v-if="end.race" :rows="end.race" final />
            <div v-else class="tally">
                <img :src="s.face('me')" alt="" :class="{ out: end.end === 'lost' }" />
                <span>{{ end.mine }}<i>比</i>{{ end.theirs }}</span>
                <img :src="s.face(end.id)" alt="" :class="{ out: end.end === 'won' }" />
            </div>
        </div>
    </div>
</template>

<style scoped>
.end { position: absolute; inset: 0; pointer-events: none; }
.up { --o: #3b2219; position: absolute; top: 60%; left: 0; width: 100%; color: #fff; font-size: min(58px, 15vw); line-height: 1.05; text-align: center; rotate: -3deg; }
.verdict { position: absolute; top: 58%; left: 50%; display: flex; flex-direction: column; align-items: center; gap: 12px; width: max-content; max-width: 100%; translate: -50% 0; }
.verdict b { font-size: min(104px, 27vw); line-height: 1; rotate: -5deg; animation: slam 0.3s cubic-bezier(0.5, 0, 0.8, 0.4) both; }
.won .verdict b { --o: #a3150f; color: #ffe95a; }
.lost .verdict b { --o: #2c3440; color: #cfd8dd; }
.draw .verdict b { --o: #3b2219; color: #fff; }
.tally { display: flex; align-items: center; gap: 14px; padding: 7px 18px 8px; background: var(--grain), var(--neon); clip-path: var(--torn); animation: pop 0.3s 0.22s cubic-bezier(0.2, 1.5, 0.4, 1) both; }
.lost .tally, .draw .tally { background: var(--grain), #f8efd6; }
.tally img { width: 58px; height: 58px; border-radius: 3px; background: #a9cfe8; box-shadow: 0 0 0 2px #fff; object-fit: cover; object-position: 50% 20%; }
.tally .out { filter: grayscale(0.9) brightness(0.8); }
.tally span { display: flex; align-items: baseline; gap: 10px; color: var(--red); font-family: 'Shrimp Sign', sans-serif; font-size: 46px; line-height: 1; }
.tally i { color: var(--ink); font-size: 22px; font-style: normal; }
@keyframes slam { from { opacity: 0; scale: 3; } 70% { opacity: 1; scale: 0.92; } }
@media (max-height: 480px) { .verdict { top: 50%; gap: 6px; } .verdict b { font-size: 64px; } .tally img { width: 40px; height: 40px; } .tally span { font-size: 34px; } }
@media (prefers-reduced-motion: reduce) { .verdict b, .tally { animation: none; } }
</style>
