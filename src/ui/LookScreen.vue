<script setup lang="ts">
import { computed, h, onMounted, onUnmounted, reactive, ref, shallowRef, watch } from 'vue';
import { useSession } from '../app/session.ts';
import { RIVALS } from '../engine/balance.ts';
import { DEEDS } from '../engine/deeds.ts';
import {
    AS_MADE, BEARDS, BOTTOMS, BROWS, CLOSET, DYES, EYES, EYE_COLORS, GLASSES, GLOVES, HAIRS, HAIR_COLORS, HATS, MARKS, MOUTHS, NAME_MAX, NICKNAMES, NOSES, SHAPES, SHIRTS, SHOES, SKINS, SOCKS, TOPS, WEAR_KINDS,
    cleanName, coverOf, dyeable, put, randomLook, rolledUp, wearOf, type Look, type Wear, type WearKind,
} from '../engine/look.ts';
import { isOpen } from '../engine/ways.ts';
import type { Shot } from '../world/booth.ts';
import { BLANK } from '../world/kit.ts';
import { Album, type Crop } from '../world/people.ts';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Pages from './Pages.vue';
import Price from './Price.vue';
import Words from './Words.vue';
import { money, myTitle, wayTo } from './text.ts';

const s = useSession();
const { g, world, onFrame } = s;
/** 第一次來：先報個名才進場 */
const first = g.value.save.me.name === '';
const name = ref<string>(first ? NICKNAMES[Math.floor(Math.random() * NICKNAMES.length)]! : g.value.save.me.name);
const mine = (kind: WearKind, item: Wear) => g.value.hasWear(kind, item);
const look = reactive<Look>(first ? { ...randomLook(mine), hat: 'none' } : { ...g.value.save.me.look });

type Part = 'shape' | 'mark' | 'eyes' | 'brow' | 'nose' | 'mouth' | 'beard' | 'hair' | WearKind;
type Color = 'skin' | 'eyeColor' | 'hairColor' | 'topColor' | 'hatColor' | 'glassesColor' | 'bottomColor' | 'socksColor' | 'shoesColor' | 'glovesColor';
type Size = 'faceW' | 'faceH' | 'eyeSize' | 'eyeGap' | 'eyeY' | 'eyeTilt' | 'browY' | 'noseSize' | 'mouthSize' | 'mouthY';
/** 顏色排在選項下面：小手機上顏色會佔滿整頁，髮型、衣服要先看得到。`made`：第一格是它原本的顏色 */
interface Palette {
    key: Color;
    name: string;
    list: readonly string[];
    made?: true;
}
interface Tab {
    id: string;
    name: string;
    shot: Shot;
    /** 同一頁有兩種以上的東西才需要小標 */
    parts: { key: Part; name?: string; crop: Crop; list: readonly Wear[]; colors?: Palette }[];
    sizes?: { key: Size; name: string }[];
}
const TABS: readonly Tab[] = [
    {
        id: 'face', name: '臉', shot: 'face',
        parts: [{ key: 'shape', name: '臉型', crop: 'cheek', list: SHAPES }, { key: 'mark', name: '臉上', crop: 'cheek', list: MARKS, colors: { key: 'skin', name: '膚色', list: SKINS } }],
        sizes: [{ key: 'faceW', name: '臉寬' }, { key: 'faceH', name: '臉長' }],
    },
    {
        id: 'eyes', name: '眼睛', shot: 'eyes',
        parts: [{ key: 'eyes', name: '眼睛', crop: 'eyes', list: EYES, colors: { key: 'eyeColor', name: '眼珠顏色', list: EYE_COLORS } }, { key: 'brow', name: '眉毛', crop: 'eyes', list: BROWS }],
        sizes: [{ key: 'eyeSize', name: '大小' }, { key: 'eyeGap', name: '間距' }, { key: 'eyeY', name: '高低' }, { key: 'eyeTilt', name: '眼尾' }, { key: 'browY', name: '眉毛高低' }],
    },
    {
        id: 'mouth', name: '鼻嘴', shot: 'lips',
        parts: [{ key: 'mouth', name: '嘴巴', crop: 'lips', list: MOUTHS }, { key: 'nose', name: '鼻子', crop: 'nose', list: NOSES }, { key: 'beard', name: '鬍子', crop: 'cheek', list: BEARDS }],
        sizes: [{ key: 'mouthSize', name: '嘴巴大小' }, { key: 'mouthY', name: '嘴巴高低' }, { key: 'noseSize', name: '鼻子大小' }],
    },
    { id: 'hair', name: '頭髮', shot: 'hair', parts: [{ key: 'hair', crop: 'hair', list: HAIRS, colors: { key: 'hairColor', name: '髮色', list: HAIR_COLORS } }] },
    { id: 'hat', name: '帽子', shot: 'face', parts: [{ key: 'hat', crop: 'face', list: HATS, colors: { key: 'hatColor', name: '帽子顏色', list: DYES, made: true } }] },
    { id: 'glasses', name: '眼鏡', shot: 'face', parts: [{ key: 'glasses', crop: 'cheek', list: GLASSES, colors: { key: 'glassesColor', name: '鏡框顏色', list: DYES, made: true } }] },
    { id: 'top', name: '上衣', shot: 'body', parts: [{ key: 'top', crop: 'body', list: TOPS, colors: { key: 'topColor', name: '上衣顏色', list: SHIRTS } }] },
    { id: 'bottom', name: '褲裙', shot: 'legs', parts: [{ key: 'bottom', crop: 'legs', list: BOTTOMS, colors: { key: 'bottomColor', name: '褲裙顏色', list: DYES } }] },
    {
        id: 'feet', name: '鞋襪', shot: 'feet',
        parts: [{ key: 'shoes', name: '鞋子', crop: 'feet', list: SHOES, colors: { key: 'shoesColor', name: '鞋子顏色', list: DYES } }, { key: 'socks', name: '襪子', crop: 'feet', list: SOCKS, colors: { key: 'socksColor', name: '襪子顏色', list: DYES } }],
    },
    { id: 'gloves', name: '手套', shot: 'hands', parts: [{ key: 'gloves', crop: 'hands', list: GLOVES, colors: { key: 'glovesColor', name: '手套顏色', list: DYES } }] },
];
const tab = shallowRef<Tab>(TABS[first ? 3 : 0]!);
const at = computed({ get: () => tab.value.id, set: (id) => (tab.value = TABS.find((t) => t.id === id)!) });
const isWear = (key: Part): key is WearKind => key in CLOSET;
/** 還沒釣過的人只看得到現在就能穿的，先不要拿價錢煩他。還沒開放的地方才拿得到的，也先不擺 */
const shown = (key: Part, list: readonly Wear[]) => (isWear(key) ? list.filter((x) => mine(key, x) || (!first && (!x.way || isOpen(g.value.save, x.way)))) : list);
/** 換上一件之後的樣子。那個部位被別件佔著的話，佔著的那件換回之前的 */
const worn = (l: Look, key: Part, id: string): Look => (isWear(key) ? put(l, key, id, { ...g.value.save.before, ...before }) : { ...l, [key]: id } as Look);
/** 試穿完不買：換回進來時的那一件 */
const before = { ...look };

// ------ 每個選項放一張自己換上之後的照片，一格洗一張
const pics = reactive<Record<string, string>>({});
/** 自成一個元件：洗好一張只換那一張，不用整本六頁重算 */
const Pic = ({ at }: { at: string }) => h('img', { src: pics[at] ?? BLANK, alt: '' });
Pic.props = ['at'];
/** 每一格最後送洗的是哪個樣子 */
const sent = new Map<string, string>();
/** 拉桿還按著的時候照片先不重洗 */
const settled = ref<Look>({ ...look });
const sliding = ref(false);
watch([look, sliding], () => {
    if (!sliding.value) settled.value = { ...look };
});
/** 挑頭髮的時候先把帽子拿下來、挑眼睛的時候先拿下眼鏡、挑襪子的時候先換短褲，不然看不出差別 */
const bare = (l: Look, { id } = tab.value): Look => ({
    ...(id === 'feet' ? rolledUp(l) : l), ...(id === 'hair' && { hat: 'none' }), ...(id === 'eyes' && { hat: 'none', glasses: 'none' }),
});
const shotsOf = (t: Tab) => t.parts.flatMap(({ key, list, crop }) => shown(key, list).map((x) => {
    const wear = worn(bare(settled.value, t), key, x.id);
    return { at: `${key}:${x.id}`, wear, crop, key: JSON.stringify(wear) };
}));
/** 正在看的這一頁，選著的那張先洗 */
const here = computed(() => {
    const on = new Set(tab.value.parts.map(({ key }) => `${key}:${settled.value[key]}`));
    const all = shotsOf(tab.value);
    return [...all.filter((j) => on.has(j.at)), ...all.filter((j) => !on.has(j.at))];
});
/** 左右兩頁先洗好，滑過去就有照片。每種頭髮、衣服都要重做一個人，手停下來這麼久（秒）才洗，不然滑到一半會頓 */
const beside = computed(() => [1, -1].flatMap((d) => TABS[TABS.indexOf(tab.value) + d] ?? []).flatMap(shotsOf));
const IDLE_S = 0.4;
let idle = 0;
watch([tab, settled], () => (idle = 0));
const panel = ref<HTMLElement>();
const plate = ref<HTMLElement>();
const frame = () => {
    const box = panel.value?.getBoundingClientRect();
    const tag = plate.value?.getBoundingClientRect();
    if (box && tag) Object.assign(world.booth.stage, innerWidth > innerHeight ? { w: box.left, h: tag.top } : { w: innerWidth, h: tag.top });
};
// 第一格就要知道人站哪一塊，不然會閃一片空的布幕
onMounted(frame);
/** 剛走進來那幾格要把整頁和自己擺出來，照片等一下（秒）再開始洗 */
let hold = 0.12;
const PHOTO_PX = 144;
const photos = new Album(world.renderer, PHOTO_PX);
/** 洗下一張的其中一步。自己身上那件先換好再洗 */
const wash = () => {
    if (world.booth.changing) return;
    const due = (j: { at: string; key: string }) => sent.get(j.at) !== j.key;
    const j = here.value.find(due) ?? (idle > IDLE_S ? beside.value.find(due) : undefined);
    if (!j) return;
    const { at, key } = j;
    const shot = photos.step(j.wear, j.crop, (url) => {
        if (sent.get(at) === key) pics[at] = url;
    }, () => sent.delete(at));
    if (shot) sent.set(at, key);
};
/** 這一格要擺別頁，先不洗 */
let yielding = false;
const tick = (dt: number) => {
    frame();
    if ((hold -= dt) > 0) return;
    idle += dt;
    photos.tick(dt);
    if (!yielding) wash();
    yielding = false;
};
onFrame.add(tick);
watch(() => JSON.stringify(bare(look)), () => world.booth.wear(bare(look), sliding.value), { immediate: true });
watch(tab, (t) => (world.booth.shot = t.shot), { immediate: true });
/** 分頁牌一排放不下：選到的那塊要看得到 */
const strip = ref<HTMLElement>();
watch(tab, () => strip.value?.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }), { flush: 'post' });
onUnmounted(() => {
    onFrame.delete(tick);
    photos.dispose();
    world.booth.clear();
});

const set = <K extends keyof Look>(key: K, value: Look[K]) => {
    look[key] = value;
};
const slide = (key: Size, e: Event) => {
    sliding.value = true;
    set(key, Number((e.target as HTMLInputElement).value));
};
const wear = (key: Part, id: string) => Object.assign(look, worn(look, key, id));
/** 這個部位現在被哪一件佔著 */
const cover = (key: Part) => (isWear(key) ? coverOf(look, key)?.item ?? null : null);
const isOn = (key: Part, id: string) => look[key] === id && !cover(key);
/** 換了看不出來的顏色就不擺 */
const dyes = ({ key, colors }: Tab['parts'][number]) => (colors && (!isWear(key) || (!cover(key) && dyeable(key, look[key]))) ? colors : null);
/** 擲骰子之前的樣子，一次退回一個 */
const past = ref<Look[]>([]);
const shuffle = () => {
    past.value.push({ ...look });
    Object.assign(look, randomLook(mine));
};
const unshuffle = () => Object.assign(look, past.value.pop());

// ------ 身上還不是自己的那幾件
const trying = computed(() => WEAR_KINDS.flatMap((kind) => {
    const item = wearOf(kind, look[kind])!;
    return mine(kind, item) || coverOf(look, kind) ? [] : [{ kind, item }];
}));
const prizeFrom = (prize: string) => (prize === 'champion' ? '拿到蝦王賽冠軍' : prize === 'king' ? '釣到鎮店蝦' : DEEDS.find((d) => d.id === prize)?.how ?? `贏過${RIVALS.find((r) => r.id === prize)!.name}`);
const wayToWear = (prize: string) => (g.value.due(prize) ? '獎還沒領，到櫃台領' : `${prizeFrom(prize)}就有`);
/** 身上有花錢買不到的：寫怎麼拿 */
const locked = computed(() => {
    const t = trying.value.find(({ item }) => item.prize || item.way);
    return t && (t.item.way ? wayTo(t.item.way, { kind: t.kind, id: t.item.id }) : wayToWear(t.item.prize!));
});
const cost = computed(() => trying.value.reduce((sum, t) => sum + (t.item.price ?? 0), 0));
const short = computed(() => cost.value - g.value.save.coins);
/** 脫掉：還不是自己的都換回進來時的那一件 */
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
    // 被連身的蓋著、還不是自己的，不能跟著穿走
    for (const kind of WEAR_KINDS) if (!mine(kind, wearOf(kind, look[kind])!)) set(kind, before[kind]);
    s.audio.play('equip');
    window.setTimeout(() => s.finishLook({ name: cleanName(name.value) || NICKNAMES[0], look: { ...look } }), FLASH_MS);
};
const tidy = () => (name.value = cleanName(name.value));

// ------ 還沒按「就這樣」就要走：先問，不然剛捏的臉不見了
const asking = ref(false);
const start = JSON.stringify([name.value, before]);
const leave = () => {
    if (flash.value) return;
    if (asking.value) asking.value = false;
    else if (JSON.stringify([name.value, look]) === start) s.leaveLook();
    else asking.value = true;
};
s.leaving = leave;
onUnmounted(() => (s.leaving = null));
const keep = () => {
    asking.value = false;
    // 身上還有沒買的，不能就這樣走
    if (!trying.value.length) done();
};
</script>

<template>
    <div class="look">
        <button class="btn small green back" @click="leave"><Icon name="door" />{{ first ? '門口' : s.byMirror ? '店裡' : '櫃台' }}</button>
        <Coins v-if="!first" class="purse" />

        <div class="side">
            <div ref="plate" class="tag">
                <label class="solid"><span class="tape">名字</span><input v-model="name" type="text" :maxlength="NAME_MAX * 2" autocomplete="off" enterkeyhint="done" @change="tidy" @keydown.enter="($event.target as HTMLElement).blur()" /><b v-if="myTitle(g.save)" class="fame">{{ myTitle(g.save) }}</b></label>
                <button v-if="past.length" class="cell undo" @click="unshuffle"><Icon name="back" /><span class="tape">上一個</span></button>
                <button class="cell" @click="shuffle"><Icon name="dice" /><span class="tape">隨機</span></button>
            </div>
            <div ref="panel" class="paper album" @scroll.capture.passive="idle = 0">
                <div ref="strip" class="tabs" role="tablist">
                    <button v-for="t in TABS" :key="t.id" role="tab" :aria-selected="t.id === tab.id" :class="{ on: t.id === tab.id }" @click="tab = t">{{ t.name }}</button>
                </div>
                <Pages v-slot="{ page: { name: title, parts, sizes } }" v-model="at" :pages="TABS" @laying="yielding = true">
                <div class="body">
                    <template v-for="p in parts" :key="p.key">
                    <div class="stickers" role="radiogroup" :aria-label="p.name ?? title">
                        <span v-if="p.name" class="tape">{{ p.name }}</span>
                        <p v-if="cover(p.key)" class="under">換一件，就會脫掉{{ cover(p.key)!.name }}</p>
                        <button
                            v-for="x in shown(p.key, p.list)" :key="x.id" role="radio" :aria-checked="isOn(p.key, x.id)" :aria-label="x.name"
                            :class="{ on: isOn(p.key, x.id) }" @click="wear(p.key, x.id)"
                        >
                            <Pic :at="`${p.key}:${x.id}`" />
                            <template v-if="isWear(p.key) && !mine(p.key, x)">
                                <Icon v-if="x.prize || x.way" name="lock" />
                                <Price v-else :n="-x.price!" />
                            </template>
                        </button>
                    </div>
                    <div v-for="colors in [dyes(p)].filter((x) => x !== null)" :key="colors.key" class="colors" role="radiogroup" :aria-label="colors.name">
                        <button v-if="colors.made" class="made" role="radio" :aria-checked="look[colors.key] === AS_MADE" :class="{ on: look[colors.key] === AS_MADE }" @click="set(colors.key, AS_MADE)">原色</button>
                        <button
                            v-for="(c, i) in colors.list" :key="c" role="radio" :aria-checked="look[colors.key] === i" :aria-label="`${colors.name} ${i + 1}`"
                            :class="{ on: look[colors.key] === i }" :style="{ '--c': c }" @click="set(colors.key, i)"
                        />
                    </div>
                    </template>
                    <div v-if="sizes" class="sizes">
                        <label v-for="z in sizes" :key="z.key" class="size">
                            <span class="label">{{ z.name }}</span>
                            <input type="range" min="0" max="1" step="0.05" :value="look[z.key]" :style="{ '--v': look[z.key] }" @input="slide(z.key, $event)" @change="sliding = false" />
                        </label>
                    </div>
                </div>
                </Pages>
                <footer>
                    <template v-if="trying.length">
                        <button class="btn" @click="undress">脫掉</button>
                        <p v-if="locked" class="won"><Icon name="lock" />{{ locked }}</p>
                        <button v-else class="btn red big" :disabled="short > 0" @click="buy">買下<Price :n="-cost" /></button>
                        <p v-if="!locked && short > 0" class="short">差 {{ money(short) }}</p>
                    </template>
                    <button v-else class="btn red big wide" @click="done">{{ first ? '進場' : '就這樣' }}</button>
                </footer>
            </div>
        </div>
        <Transition name="pop"><div v-if="asking" class="veil" @click.self="asking = false">
            <div class="board pop" role="dialog" aria-modal="true">
                <h2 class="title"><Words :text="['造型', '還沒換好']" /></h2>
                <button class="btn red big wide" @click="keep">{{ trying.length ? '繼續換' : '就這樣' }}</button>
                <button class="btn wide" @click="s.leaveLook()">不換了</button>
            </div>
        </div></Transition>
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
.undo { margin-left: auto; }
.veil { z-index: 2; }
.tag label .tape { position: absolute; top: -13px; left: 10px; z-index: 1; }
.tag label .fame { position: absolute; top: -25px; right: 10px; z-index: 1; }
.tag input { width: 100%; min-height: 54px; padding: 8px 14px 4px; border: 3px solid var(--ink); border-radius: 8px; background: #fffdf4; box-shadow: 0 4px 8px rgb(0 0 0 / 0.35), inset 0 0 0 3px #fffdf4, inset 0 0 0 4.4px var(--red); font-size: 26px; line-height: 1.2; text-align: center; user-select: text; -webkit-user-select: text; }
.tag input:focus-visible { outline: 3px solid #ffd23f; }

/* 大頭貼本：粉紅格紋的底，一張一張貼紙 */
.album { min-height: 0; padding-top: 0; background: linear-gradient(90deg, rgb(255 255 255 / 0.4) 50%, transparent 0) 0 0 / 26px 26px, linear-gradient(rgb(255 255 255 / 0.4) 50%, transparent 0) 0 0 / 26px 26px, #ffc3d2; box-shadow: 0 -4px 12px rgb(0 0 0 / 0.35); }
.album > .pages { height: 236px; }
.leaf > .body { display: grid; align-content: start; gap: 12px; padding-block: 12px 10px; }
/* 部位多，窄的手機一排放不下，往旁邊拖還有 */
.tabs { display: flex; flex: none; gap: 3px; overflow: auto hidden; overscroll-behavior-x: contain; scrollbar-width: none; touch-action: pan-x; margin-inline: calc(-1 * var(--side-l)) calc(-1 * var(--side-r)); padding: 5px 6px 0; background: #e2527c; }
.tabs button { flex: 1 0 auto; min-width: 48px; min-height: 46px; padding: 4px 2px; border-radius: 9px 9px 0 0; background: #f58fab; color: #5e0f2a; font-size: 18px; line-height: 1.1; }
.tabs .on { background: #fff3f6; box-shadow: inset 0 4px var(--red); color: var(--red); }
.stickers { display: grid; grid-template-columns: repeat(auto-fill, minmax(62px, 1fr)); gap: 9px 8px; }
.stickers .tape { grid-column: 1 / -1; justify-self: start; margin-bottom: -3px; font-size: 16px; }
.stickers button { position: relative; aspect-ratio: 1; border: 4px solid #fff; border-radius: 9px; background: #8fc4ee; box-shadow: 0 2px 4px rgb(120 20 60 / 0.35); }
.stickers img { display: block; width: 100%; height: 100%; border-radius: 5px; object-fit: cover; }
.stickers .on { border-color: var(--red); box-shadow: 0 0 0 2px #ffd23f, 0 3px 6px rgb(120 20 60 / 0.45); scale: 1.05; }
.stickers .price { position: absolute; right: -5px; bottom: -6px; font-size: 14px; }
.stickers .icon { position: absolute; right: -6px; bottom: -6px; width: 27px; height: 27px; }
.stickers .price .icon { position: static; width: 1.1em; height: 1.1em; }
.colors { display: flex; flex-wrap: wrap; gap: 6px; }
.colors button { width: 46px; height: 46px; border: 4px solid #fff; border-radius: 50%; background: var(--c); box-shadow: 0 2px 4px rgb(120 20 60 / 0.4); }
/* 原本的顏色不只一種，寫字比畫一塊清楚 */
.colors .made { width: auto; padding: 0 12px; border-radius: 23px; background: #fff3f6; font-size: 17px; }
.under { grid-column: 1 / -1; font-size: 17px; line-height: 1.25; }
.colors .on { border-color: var(--red); box-shadow: 0 0 0 2px #ffd23f, 0 3px 6px rgb(120 20 60 / 0.45); }
.sizes { display: flex; flex-wrap: wrap; gap: 6px 18px; }
.size { flex: 1 1 8.5em; min-width: 0; }
.size .label { display: block; font-size: 17px; line-height: 1.2; }
.size input { width: 100%; }
footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 4px 10px; min-height: 74px; padding-top: 8px; }
footer .red { flex: 1; }
.won { flex: 1; font-size: 19px; line-height: 1.25; }
.won .icon { width: 28px; height: 28px; margin-right: 6px; vertical-align: -7px; }
.short { flex-basis: 100%; text-align: center; }
/* 快門 */
.flash { position: absolute; inset: 0; background: #fff; animation: flash 0.42s ease-out both; }
@keyframes flash { from { opacity: 0; } 25% { opacity: 1; } }
@media (max-height: 700px) { .album > .pages { height: 196px; } }
@media (min-aspect-ratio: 1/1) {
    .side { inset: 0 0 0 auto; width: min(430px, 52%); max-height: none; }
    .tag { position: absolute; right: 100%; bottom: 6px; width: max-content; max-width: calc(100vw - min(430px, 52vw)); }
    .tag label { flex: 0 1 210px; }
    .album { flex: 1; }
    .album > .pages { flex: 1; height: auto; }
}
@media (prefers-reduced-motion: reduce) { .flash { animation: none; opacity: 0; } }
</style>
