<script setup lang="ts">
import { computed, type Component } from 'vue';
import { useSession, type Sheet } from '../app/session.ts';
import BoardSheet from './BoardSheet.vue';
import CardSheet from './CardSheet.vue';
import ChoreScreen from './ChoreScreen.vue';
import ClawScreen from './ClawScreen.vue';
import CookSheet from './CookSheet.vue';
import CounterScreen from './CounterScreen.vue';
import DexSheet from './DexSheet.vue';
import DuelBar from './DuelBar.vue';
import DuelEnd from './DuelEnd.vue';
import DrinksSheet from './DrinksSheet.vue';
import FishScreen from './FishScreen.vue';
import GearSheet from './GearSheet.vue';
import GrillScreen from './GrillScreen.vue';
import LookScreen from './LookScreen.vue';
import MatchSheet from './MatchSheet.vue';
import Modals from './Modals.vue';
import NetSheet from './NetSheet.vue';
import Overlays from './Overlays.vue';
import RaceBar from './RaceBar.vue';
import PrizeCard from './PrizeCard.vue';
import SeatsScreen from './SeatsScreen.vue';
import SettingsSheet from './SettingsSheet.vue';
import TimeSheet from './TimeSheet.vue';
import TradeSheet from './TradeSheet.vue';
import TitleScreen from './TitleScreen.vue';

const s = useSession();
const { screen, sheet, modal, ready } = s;
const SCREENS: Record<typeof screen.value, Component> = { title: TitleScreen, look: LookScreen, counter: CounterScreen, seats: SeatsScreen, fish: FishScreen, grill: GrillScreen, claw: ClawScreen, chore: ChoreScreen };
const SHEETS: Record<Sheet, Component> = { gear: GearSheet, dex: DexSheet, board: BoardSheet, records: BoardSheet, deeds: BoardSheet, settings: SettingsSheet, net: NetSheet, drinks: DrinksSheet, time: TimeSheet, cook: CookSheet, match: MatchSheet, card: CardSheet, trade: TradeSheet };
const paper = computed(() => (sheet.value ? SHEETS[sheet.value] : null));
/** 每顆鈕都要有聲音；自己另外出聲的動作會蓋過去 */
const click = (e: Event) => {
    if (s.taps.blocks(e.timeStamp)) {
        e.stopPropagation();
        e.preventDefault();
        return;
    }
    if ((e.target as Element).closest('button')) s.audio.play('tap');
};
</script>

<template>
    <div class="app" @click.capture="click">
        <!-- 鐵門還關著：紙做的畫面先在後面攤開一次，瀏覽器第一次畫紙紋和紙邊要準備一兩百毫秒 -->
        <template v-if="!ready"><CounterScreen inert /><SeatsScreen inert /><GearSheet inert /><FishScreen inert /><PrizeCard :prize="{ kind: 'match', first: false }" inert /><DuelEnd :end="{ id: 'uncle', end: 'won', mine: 3, theirs: 2, timeUp: false, extra: false, sealed: true }" inert /><DuelBar id="uncle" :mine="3" :theirs="2" :left-ms="9000" inert /><RaceBar :rows="[{ id: 'me', name: '', count: 2, g: 90 }, { id: 'uncle', name: '', count: 1, g: 60 }]" late inert /></template>
        <Transition name="fade" mode="out-in"><component :is="SCREENS[screen]" :key="screen" :inert="s.covered" /></Transition>
        <Overlays />
        <Transition name="fade"><div v-if="paper" class="veil low" @click.self="sheet = null" /></Transition>
        <Transition name="rise"><component :is="paper" v-if="paper" :inert="modal !== null" /></Transition>
        <Transition name="pop"><Modals v-if="modal" /></Transition>
    </div>
</template>

<style>
.app { position: absolute; inset: 0; }
/* 每個畫面、每張紙自成一層：裡面的東西疊得再高，也不會浮到後來打開的紙上面 */
.app > * { isolation: isolate; }
</style>
