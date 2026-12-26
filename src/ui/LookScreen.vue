<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue';
import { useSession } from '../app/session.ts';
import { RIVALS } from '../engine/balance.ts';
import {
    BEARDS, BROWS, CLOSET, EYES, GLASSES, HAIRS, HAIR_COLORS, HATS, MOUTHS, NAME_MAX, NICKNAMES, SHIRTS, SKINS, TOPS,
    cleanName, randomLook, type Look, type Wear, type WearKind,
} from '../engine/look.ts';
import { portrait } from '../world/people.ts';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Price from './Price.vue';
import { money } from './text.ts';

const s = useSession();
const { g, world, onFrame } = s;
/** 第一次來：先報個名才進場 */
const first = g.value.save.me.name === '';
const name = ref<string>(first ? NICKNAMES[Math.floor(Math.random() * NICKNAMES.length)]! : g.value.save.me.name);
const mine = (kind: WearKind, item: Wear) => g.value.hasWear(kind, item);
const look = reactive<Look>(first ? { ...randomLook(mine), hat: 'none' } : { ...g.value.save.me.look });

type Part = 'eyes' | 'brow' | 'mouth' | 'beard' | 'hair' | WearKind;
type Color = 'skin' | 'hairColor' | 'topColor';
type Size = 'faceW' | 'faceH' | 'eyeSize' | 'eyeGap';
interface Tab {
    id: string;
    name: string;
    parts: { key: Part; list: readonly Wear[] }[];
    colors?: { key: Color; name: string; list: readonly string[] };
    sizes?: { key: Size; name: string }[];
}
const TABS: readonly Tab[] = [
    { id: 'face', name: '臉', parts: [], colors: { key: 'skin', name: '膚色', list: SKINS }, sizes: [{ key: 'faceW', name: '寬' }, { key: 'faceH', name: '長' }] },
    { id: 'eyes', name: '眼睛', parts: [{ key: 'eyes', list: EYES }, { key: 'brow', list: BROWS }], sizes: [{ key: 'eyeSize', name: '大小' }, { key: 'eyeGap', name: '間距' }] },
    { id: 'mouth', name: '嘴巴', parts: [{ key: 'mouth', list: MOUTHS }, { key: 'beard', list: BEARDS }] },
    { id: 'hair', name: '頭髮', parts: [{ key: 'hair', list: HAIRS }], colors: { key: 'hairColor', name: '髮色', list: HAIR_COLORS } },
    { id: 'extra', name: '配件', parts: [{ key: 'hat', list: HATS }, { key: 'glasses', list: GLASSES }] },
    { id: 'top', name: '衣服', parts: [{ key: 'top', list: TOPS }], colors: { key: 'topColor', name: '衣服顏色', list: SHIRTS } },
];
const tab = ref<Tab>(TABS[first ? 3 : 0]!);
const isWear = (key: Part): key is WearKind => key in CLOSET;
/** 還沒釣過的人只看得到現在就能穿的，先不要拿價錢煩他 */
const shown = (key: Part, list: readonly Wear[]) => (first && isWear(key) ? list.filter((x) => mine(key, x)) : list);

// ------ 每個選項放一張自己換上之後的照片，一格洗一張
const pics = reactive<Record<string, { key: string; url: string }>>({});
/** 拉桿還按著的時候照片先不重洗 */
const settled = ref<Look>({ ...look });
const sliding = ref(false);
watch([look, sliding], () => {
    if (!sliding.value) settled.value = { ...look };
});
/** 挑頭髮的時候先把帽子拿下來，不然看不出差別 */
const bare = (l: Look): Look => (tab.value.id === 'hair' ? { ...l, hat: 'none' } : { ...l });
const jobs = computed(() => tab.value.parts.flatMap(({ key, list }) =>
    shown(key, list).map((x) => ({ at: `${key}:${x.id}`, wear: { ...bare(settled.value), [key]: x.id } as Look, body: key === 'top' }))));
const panel = ref<HTMLElement>();
const plate = ref<HTMLElement>();
const tick = () => {
    const box = panel.value?.getBoundingClientRect();
    const tag = plate.value?.getBoundingClientRect();
    if (box && tag) Object.assign(world.booth.stage, innerWidth > innerHeight ? { w: box.left, h: tag.top } : { w: innerWidth, h: tag.top });
    for (const j of jobs.value) {
        const key = JSON.stringify(j.wear);
        if (pics[j.at]?.key === key) continue;
        pics[j.at] = { key, url: portrait(world.renderer, j.wear, 144, j.body ? 'body' : 'face') };
        return;
    }
};
onFrame.add(tick);
watch(() => JSON.stringify(bare(look)), () => world.booth.wear(bare(look)), { immediate: true });
watch(tab, (t) => (world.booth.shot = t.id === 'top' ? 'body' : 'face'), { immediate: true });
onUnmounted(() => {
    onFrame.delete(tick);
    world.booth.clear();
});

const set = <K extends keyof Look>(key: K, value: Look[K]) => {
    look[key] = value;
};
const slide = (key: Size, e: Event) => {
    sliding.value = true;
    set(key, Number((e.target as HTMLInputElement).value));
};
const shuffle = () => Object.assign(look, randomLook(mine));

// ------ 身上還不是自己的那幾件
const trying = computed(() => (Object.keys(CLOSET) as WearKind[]).flatMap((kind) => {
    const item = (CLOSET[kind] as readonly Wear[]).find((x) => x.id === look[kind])!;
    return mine(kind, item) ? [] : [{ kind, item }];
}));
const prizeFrom = (prize: string) => (prize === 'champion' ? '拿到蝦王賽冠軍' : prize === 'king' ? '釣到蝦王' : `贏過${RIVALS.find((r) => r.id === prize)!.name}`);
const locked = computed(() => trying.value.find((t) => t.item.prize)?.item);
const cost = computed(() => trying.value.reduce((sum, t) => sum + (t.item.price ?? 0), 0));
const short = computed(() => cost.value - g.value.save.coins);
/** 試穿完不買：換回進來時的那一件 */
const before = { ...look };
const undress = () => {
    for (const { kind } of trying.value) set(kind, before[kind]);
};
const buy = () => {
    for (const t of trying.value) s.buyWear(t.kind, t.item);
};

const FLASH_MS = 240;
const flash = ref(false);
const done = () => {
    if (flash.value) return;
    flash.value = true;
    s.audio.play('equip');
    window.setTimeout(() => s.finishLook({ name: cleanName(name.value) || NICKNAMES[0], look: { ...look } }), FLASH_MS);
};
const tidy = () => (name.value = cleanName(name.value));
</script>

<template>
    <div class="look">
        <button class="btn small green back" @click="s.leaveLook()"><Icon name="door" />{{ first ? '門口' : '櫃台' }}</button>
        <Coins v-if="!first" class="purse" />

        <div class="side">
            <div ref="plate" class="tag">
                <label class="solid"><span class="tape">名字</span><input v-model="name" type="text" :maxlength="NAME_MAX * 2" autocomplete="off" enterkeyhint="done" @change="tidy" @keydown.enter="($event.target as HTMLElement).blur()" /></label>
                <button class="cell" @click="shuffle"><Icon name="dice" /><span class="tape">隨機</span></button>
            </div>
            <div ref="panel" class="paper album">
                <div class="tabs" role="tablist">
                    <button v-for="t in TABS" :key="t.id" role="tab" :aria-selected="t.id === tab.id" :class="{ on: t.id === tab.id }" @click="tab = t">{{ t.name }}</button>
                </div>
                <div :key="tab.id" class="body">
                    <div v-if="tab.colors" class="colors" role="radiogroup" :aria-label="tab.colors.name">
                        <button
                            v-for="(c, i) in tab.colors.list" :key="c" role="radio" :aria-checked="look[tab.colors.key] === i" :aria-label="`${tab.colors.name} ${i + 1}`"
                            :class="{ on: look[tab.colors.key] === i }" :style="{ '--c': c }" @click="set(tab.colors.key, i)"
                        />
                    </div>
                    <div v-for="p in tab.parts" :key="p.key" class="stickers" role="radiogroup">
                        <button
                            v-for="x in shown(p.key, p.list)" :key="x.id" role="radio" :aria-checked="look[p.key] === x.id" :aria-label="x.name"
                            :class="{ on: look[p.key] === x.id }" @click="set(p.key, x.id as never)"
                        >
                            <img v-if="pics[`${p.key}:${x.id}`]" :src="pics[`${p.key}:${x.id}`]!.url" alt="" />
                            <template v-if="isWear(p.key) && !mine(p.key, x)">
                                <Icon v-if="x.prize" name="lock" />
                                <Price v-else :n="-x.price!" />
                            </template>
                        </button>
                    </div>
                    <label v-for="z in tab.sizes" :key="z.key" class="size">
                        <span class="label">{{ z.name }}</span>
                        <input type="range" min="0" max="1" step="0.05" :value="look[z.key]" :style="{ '--v': look[z.key] }" @input="slide(z.key, $event)" @change="sliding = false" />
                    </label>
                </div>
                <footer>
                    <template v-if="trying.length">
                        <button class="btn" @click="undress">脫掉</button>
                        <p v-if="locked" class="won"><Icon name="lock" />{{ prizeFrom(locked.prize!) }}就有</p>
                        <button v-else class="btn red big" :disabled="short > 0" @click="buy">買下<Price :n="-cost" /></button>
                        <p v-if="!locked && short > 0" class="short">差 {{ money(short) }}</p>
                    </template>
                    <button v-else class="btn red big wide" @click="done">{{ first ? '進場' : '就這樣' }}</button>
                </footer>
            </div>
        </div>
        <i v-if="flash" class="flash" />
    </div>
</template>

<style scoped>
.look { position: absolute; inset: 0; }
.back { position: absolute; top: var(--edge-t); left: var(--edge-l); }
.purse { position: absolute; top: var(--edge-t); right: var(--edge-r); }
.side { position: absolute; inset: auto 0 0; display: flex; flex-direction: column; max-height: 66%; }
/* 名牌：別在照片下緣 */
.tag { display: flex; flex: none; align-items: flex-end; justify-content: space-between; gap: 10px; padding: 0 var(--edge-r) 9px var(--edge-l); }
.tag label { position: relative; flex: 0 1 236px; min-width: 0; }
.tag .tape { font-size: 15px; }
.tag label .tape { position: absolute; top: -13px; left: 10px; z-index: 1; }
.tag input { width: 100%; min-height: 54px; padding: 8px 14px 4px; border: 3px solid var(--ink); border-radius: 8px; background: #fffdf4; box-shadow: 0 4px 8px rgb(0 0 0 / 0.35), inset 0 0 0 3px #fffdf4, inset 0 0 0 4.4px var(--red); font-size: 26px; line-height: 1.2; text-align: center; user-select: text; -webkit-user-select: text; }
.tag input:focus-visible { outline: 3px solid #ffd23f; }

/* 大頭貼本：粉紅格紋的底，一張一張貼紙 */
.album { min-height: 0; padding-top: 0; background: linear-gradient(90deg, rgb(255 255 255 / 0.4) 50%, transparent 0) 0 0 / 26px 26px, linear-gradient(rgb(255 255 255 / 0.4) 50%, transparent 0) 0 0 / 26px 26px, #ffc3d2; box-shadow: 0 -4px 12px rgb(0 0 0 / 0.35); }
.album > .body { display: grid; align-content: start; gap: 12px; height: 236px; padding-block: 12px 10px; }
.tabs { display: flex; flex: none; gap: 3px; margin-inline: calc(-1 * max(16px, var(--edge-l))) calc(-1 * max(16px, var(--edge-r))); padding: 5px 6px 0; background: #e2527c; }
.tabs button { flex: 1 1 auto; min-width: 0; min-height: 46px; padding: 4px 2px; border-radius: 9px 9px 0 0; background: #f58fab; color: #5e0f2a; font-size: 18px; line-height: 1.1; }
.tabs .on { background: #fff3f6; box-shadow: inset 0 4px var(--red); color: var(--red); }
.stickers { display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap: 9px 8px; }
.stickers button { position: relative; aspect-ratio: 1; border: 4px solid #fff; border-radius: 9px; background: #8fc4ee; box-shadow: 0 2px 4px rgb(120 20 60 / 0.35); }
.stickers img { display: block; width: 100%; height: 100%; border-radius: 5px; object-fit: cover; }
.stickers .on { border-color: var(--red); box-shadow: 0 0 0 2px #ffd23f, 0 3px 6px rgb(120 20 60 / 0.45); scale: 1.05; }
.stickers .price { position: absolute; right: -5px; bottom: -6px; font-size: 14px; }
.stickers .icon { position: absolute; right: -6px; bottom: -6px; width: 27px; height: 27px; }
.stickers .price .icon { position: static; width: 1.1em; height: 1.1em; }
.colors { display: flex; flex-wrap: wrap; gap: 8px; }
.colors button { width: 46px; height: 46px; border: 4px solid #fff; border-radius: 50%; background: var(--c); box-shadow: 0 2px 4px rgb(120 20 60 / 0.4); }
.colors .on { border-color: var(--red); box-shadow: 0 0 0 2px #ffd23f, 0 3px 6px rgb(120 20 60 / 0.45); }
.size { display: flex; align-items: center; gap: 12px; }
.size .label { min-width: 2.2em; font-size: 19px; }
footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 10px; min-height: 74px; padding-top: 8px; }
footer .red { flex: 1; }
.won { flex: 1; font-size: 19px; line-height: 1.25; }
.won .icon { width: 28px; height: 28px; margin-right: 6px; vertical-align: -7px; }
.short { flex-basis: 100%; text-align: center; }
/* 快門 */
.flash { position: absolute; inset: 0; background: #fff; animation: flash 0.42s ease-out both; }
@keyframes flash { from { opacity: 0; } 25% { opacity: 1; } }
@media (max-height: 700px) { .album > .body { height: 196px; } }
@media (min-aspect-ratio: 1/1) {
    .side { inset: 0 0 0 auto; width: min(430px, 52%); max-height: none; }
    .tag { position: absolute; right: 100%; bottom: 6px; }
    .tag label { flex: none; width: 210px; }
    .album { flex: 1; }
    .album > .body { flex: 1; height: auto; }
}
@media (prefers-reduced-motion: reduce) { .flash { animation: none; opacity: 0; } }
</style>
