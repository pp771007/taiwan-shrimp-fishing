<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { nameBits } from '../engine/balance.ts';
import { worthOf } from '../engine/game.ts';
import { GRILL_ROOM } from '../engine/grill.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import Words from './Words.vue';
import { FED_FOR } from './text.ts';

const s = useSession();
const { g } = s;
/** 便宜的排前面，貴的留著賣 */
const list = computed(() => g.value.save.net.map((c, i) => ({ ...c, i })).sort((a, b) => worthOf(a) - worthOf(b)));
const pick = ref<number[]>(list.value.slice(0, GRILL_ROOM).map((c) => c.i));
const toggle = (i: number) => {
    s.audio.play('tap');
    if (pick.value.includes(i)) pick.value = pick.value.filter((x) => x !== i);
    else if (pick.value.length < GRILL_ROOM) pick.value = [...pick.value, i];
};
</script>

<template>
    <Paper title="鹽烤蝦" icon="grill" look="steel">
        <template #end><span class="pen">{{ pick.length }} / {{ GRILL_ROOM }}</span></template>
        <p class="why"><Words text="吃飽有力氣，拉蝦快一半。烤得漂亮的，一隻一顆星。" /></p>
        <ul class="last"><li v-for="n in GRILL_ROOM" :key="n"><span><Icon v-for="k in n" :key="k" name="star" /></span>{{ FED_FOR[n] }}</li></ul>
        <div class="grid">
            <button v-for="c in list" :key="c.i" class="one" :class="{ on: pick.includes(c.i) }" :aria-pressed="pick.includes(c.i)" :disabled="!pick.includes(c.i) && pick.length >= GRILL_ROOM" @click="toggle(c.i)">
                <img :src="s.photo(c.species, c.color)" alt="" /><span><Words :text="nameBits(c)" /></span><span class="pen">{{ c.g }} 克</span>
                <Icon v-if="pick.includes(c.i)" name="check" />
            </button>
        </div>
        <template #footer><button class="btn red big wide" :disabled="!pick.length" @click="s.lightGrill(pick)"><Icon name="fire" />上烤架</button></template>
    </Paper>
</template>

<style scoped>
.pen { font-size: 20px; }
.why { margin-bottom: 8px; font-size: 18px; }
.last { display: flex; justify-content: space-between; gap: 6px; margin: 0 0 12px; padding: 0; font-size: 17px; line-height: 1.3; list-style: none; text-align: center; }
.last span { display: block; }
.last .icon { width: 22px; height: 22px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 12px 9px; }
.one { position: relative; display: flex; flex-direction: column; align-items: center; font-size: 18px; line-height: 1.2; }
/* 小吃攤的美耐皿盤，選到的換紅盤 */
.one img { width: 94px; height: 94px; margin-bottom: 3px; padding: 11px; border-radius: 50%; background: radial-gradient(circle, #f3fbf1 0 56%, #b9dfc3 57% 59%, #5fb98a 60% 66%, #3f9a6d 67%); box-shadow: 0 4px 6px rgb(0 0 0 / 0.38), inset 0 2px 3px rgb(255 255 255 / 0.55); object-fit: contain; }
.one.on img { background: radial-gradient(circle, #fff4ec 0 56%, #f6b7a2 57% 59%, #e8483c 60% 66%, #c5281e 67%); }
.one:disabled { opacity: 0.5; }
.one .icon { position: absolute; top: -4px; right: 0; width: 36px; height: 36px; }
</style>
