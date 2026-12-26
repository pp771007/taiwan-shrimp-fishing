<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { speciesOf } from '../engine/balance.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';

const s = useSession();
const { g } = s;
const ROOM = 4;
/** 便宜的排前面，貴的留著賣 */
const list = computed(() => g.value.save.net.map((c, i) => ({ ...c, i })).sort((a, b) => a.g * speciesOf(a.species).pricePerJin - b.g * speciesOf(b.species).pricePerJin));
const pick = ref<number[]>(list.value.slice(0, Math.min(3, ROOM)).map((c) => c.i));
const toggle = (i: number) => {
    s.audio.play('tap');
    if (pick.value.includes(i)) pick.value = pick.value.filter((x) => x !== i);
    else if (pick.value.length < ROOM) pick.value = [...pick.value, i];
};
</script>

<template>
    <Paper title="鹽烤蝦" icon="grill">
        <template #end><span class="pen">{{ pick.length }} / {{ ROOM }}</span></template>
        <p class="why">吃飽手會穩，這張單的線比較不容易斷。</p>
        <div class="grid">
            <button v-for="c in list" :key="c.i" class="one" :class="{ on: pick.includes(c.i) }" :aria-pressed="pick.includes(c.i)" :disabled="!pick.includes(c.i) && pick.length >= ROOM" @click="toggle(c.i)">
                <img :src="s.photo(c.species)" alt="" /><span>{{ speciesOf(c.species).name }}</span><span class="pen">{{ c.g }} 克</span>
                <Icon v-if="pick.includes(c.i)" name="check" />
            </button>
        </div>
        <template #footer><button class="btn red big wide" :disabled="!pick.length" @click="s.lightGrill(pick)"><Icon name="fire" />上烤架</button></template>
    </Paper>
</template>

<style scoped>
.pen { font-size: 19px; }
.why { margin-bottom: 10px; font-size: 16px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 9px; }
.one { position: relative; display: flex; flex-direction: column; align-items: center; min-height: 112px; padding: 6px 4px 8px; border: 2.5px solid #c9a674; border-radius: 14px; background: #fffaf0; font-size: 16px; line-height: 1.2; }
.one img { width: 100%; height: 58px; object-fit: contain; }
.one.on { border-color: #c8372c; background: #ffeeb0; box-shadow: 0 0 0 2px #c8372c; }
.one:disabled { opacity: 0.45; }
.one .icon { position: absolute; top: -7px; right: -6px; width: 30px; height: 30px; }
</style>
