<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { COLORFUL, COLORS, SIZES, SPECIES, baitOf, colorOf, nameBits, sizeFrom, sizeRank, type ColorId, type Species, type SpeciesId } from '../engine/balance.ts';
import { deedOf } from '../engine/deeds.ts';
import { gateOf, type Snap } from '../engine/game.ts';
import { BLANK } from '../world/kit.ts';
import Icon from './Icon.vue';
import Lack from './Lack.vue';
import Pages from './Pages.vue';
import Paper from './Paper.vue';
import Words from './Words.vue';
import { jin, placeOf } from './text.ts';

const s = useSession();
const { g } = s;
const open = ref<SpeciesId | null>(null);
const caught = (x: Species) => g.value.save.dex[x.id];
const gate = (x: Species) => gateOf(x, g.value.save);
/** 藏起來的成就才會來的：做到之前只給一句提示，點開才看得到 */
const secret = (x: Species) => (gate(x) === 'deed' ? deedOf(x.deed!).hidden : undefined);
/** 池子裡本來就有的、有來歷的，分兩區貼 */
const LORE = SPECIES.findIndex((x) => x.id === 'ribbon');
const AREAS = [{ name: '池子裡的', list: SPECIES.slice(0, LORE) }, { name: '有來歷的', list: SPECIES.slice(LORE) }];
/** 有來歷的，照片背景也各有各的：夜光蝦要暗的才看得到亮 */
const BACKS: Partial<Record<SpeciesId, string>> = {
    ribbon: '#ffd9e4, #f08fb0', grudge: '#f4c7b4, #c0574a', leaf: '#dbe6ee, #6f8ba3', half: '#ffe3a0, #e8873c', boxer: '#fff0a8, #e9b431', marble: '#e4f4ff, #7fb4e6',
    noodle: '#f7ead0, #c8a66c', glow: '#16233a, #05080f', rainbow: '#fffdf4, #d8c8f4', king: '#ffe9a0, #b5651f',
};
const back = ({ id }: Species) => ({ '--back': BACKS[id] ?? '#bfe3dc, #57a094' });
const count = (list: readonly Species[]) => list.filter(caught).length;
/** 哪一張照片換成哪個顏色的 */
const inked = reactive<Partial<Record<SpeciesId, ColorId>>>({});
const colorsOf = (x: Species) => (COLORFUL.includes(x.id) ? COLORS : []);
const has = (x: Species, c: ColorId) => g.value.save.dex[x.id]?.colors?.includes(c) ?? false;
const size = (x: Species) => sizeRank(x.id, g.value.save.dex[x.id]?.bestG ?? 0);
/** 每一種蝦、每個顏色、每級尺寸章都算一格 */
const done = computed(() => {
    const all = SPECIES.length * (1 + SIZES.length) + COLORFUL.length * COLORS.length;
    const have = SPECIES.reduce((n, x) => n + (g.value.save.dex[x.id] ? 1 + size(x) + (g.value.save.dex[x.id]!.colors?.length ?? 0) : 0), 0);
    return Math.floor((have / all) * 100);
});
/** 還不會出現的：要做到什麼才釣得到 */
const wayTo = (x: Species): string => {
    switch (gate(x)) {
        case 'rank': return `第 ${placeOf(x.fromRank)} 名`;
        case 'deed': return secret(x) ? '？？？' : deedOf(x.deed!).how;
        case 'champion': return '蝦王賽冠軍';
        case 'snap': return '線斷過一次';
        case 'rain': return '下雨的時候';
        default: return '';
    }
};
/** 自己釣到的照片：第一次的，後來有更重的再一張 */
const shotsOf = (x: Species) => {
    const { first, best } = caught(x) ?? {};
    return [{ name: '第一次', snap: first }, { name: '最重', snap: best }].filter((p): p is { name: string; snap: Snap } => p.snap !== undefined);
};
/** 一張要換一次衣服，翻到隔壁才洗 */
const close = (x: Species) => Math.abs(SPECIES.indexOf(x) - SPECIES.findIndex((y) => y.id === open.value)) < 2;
const dayOf = (at: number) => {
    const d = new Date(at);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('.');
};
const look = (x: Species) => {
    open.value = x.id;
    for (const { id } of SPECIES) delete inked[id];
    s.audio.play('tap');
};
const dip = (id: SpeciesId, c: ColorId) => {
    if (inked[id] === c) delete inked[id];
    else inked[id] = c;
    s.audio.play('tap');
};
</script>

<template>
    <Paper class="full" title="圖鑑" icon="dex" look="wall" :paged="open !== null">
        <template #end><span class="pen">{{ done }}%</span></template>
        <template v-if="open">
        <button class="btn small all" @click="(open = null), s.audio.play('tap')"><Icon name="back" />看全部</button>
        <Pages v-slot="{ page: x }" v-model="open" :pages="SPECIES" class="row">
        <div class="body"><div v-if="!caught(x)" class="big unseen">
            <img :src="s.photo(x.id)" alt="還沒釣到" />
            <h3>？</h3>
            <template v-if="wayTo(x)">
                <p class="lock"><Icon name="lock" /><span><Words :text="secret(x) ?? wayTo(x)" /></span></p>
                <Lack v-if="x.deed && !secret(x)" :deed="deedOf(x.deed)" />
                <p v-if="gate(x) === 'rank'" class="pen">你現在第 {{ placeOf(g.save.rank) }} 名</p>
            </template>
            <p v-else><Words :text="x.id === 'ribbon' ? ['放蝦的時候，', '有時候會混進來'] : ['已經在池子裡了']" /></p>
            <p v-if="x.loves" class="loves">愛吃<Icon :name="`bait:${x.loves}`" />{{ baitOf(x.loves).name }}</p>
        </div><div v-else class="big" :class="{ own: shotsOf(x).length }" :style="back(x)">
            <img :src="s.photo(x.id, inked[x.id])" :alt="x.name" />
            <h3><Words :text="nameBits({ species: x.id, color: inked[x.id] })" /></h3>
            <div v-if="colorsOf(x).length" class="inks">
                <button v-for="c in colorsOf(x)" :key="c.id" class="ink" :class="[`ink-${c.id}`, { on: inked[x.id] === c.id }]" :disabled="!has(x, c.id)" @click="dip(x.id, c.id)"><i />{{ c.name }}</button>
            </div>
            <div v-if="shotsOf(x).length" class="shots">
                <figure v-for="p in shotsOf(x)" :key="p.name">
                    <img :src="close(x) ? s.snap(x.id, p.snap) : BLANK" :alt="`${p.name}釣到的${x.name}`" />
                    <figcaption><b>{{ p.name }}</b>{{ p.snap.g }} 克<time>{{ dayOf(p.snap.at) }}</time></figcaption>
                </figure>
            </div>
            <p><Words :text="x.note" /></p>
            <p v-if="x.loves" class="loves">愛吃<Icon :name="`bait:${x.loves}`" />{{ baitOf(x.loves).name }}</p>
            <p class="pen">最重 {{ g.save.dex[x.id]!.bestG }} 克（{{ jin(g.save.dex[x.id]!.bestG) }}）</p>
            <p class="stamps"><span v-for="(z, i) in SIZES" :key="z.name"><i class="seal flat" :class="{ not: i >= size(x) }">{{ z.name }}</i><small v-if="i >= size(x)">{{ sizeFrom(x.id, i) }} 克</small></span></p>
            <p class="pen">釣過 {{ g.save.dex[x.id]!.count }} 隻</p>
            <p class="pen">回蝦一斤 {{ x.pricePerJin * (inked[x.id] ? colorOf(inked[x.id]!).worth : 1) }}</p>
        </div></div>
        </Pages>
        </template>
        <template v-else>
        <!-- 鎖著的寫第幾名才有：先講自己第幾名，點了看榜 -->
        <button v-if="SPECIES.some((x) => gate(x) === 'rank')" class="btn small mine" @click="s.sheet.value = 'board'"><Icon name="podium" />你現在第 {{ placeOf(g.save.rank) }} 名 ›</button>
        <template v-for="a in AREAS" :key="a.name">
        <h3 class="area">{{ a.name }}<small>{{ count(a.list) }}／{{ a.list.length }}</small></h3>
        <div class="grid">
            <button v-for="x in a.list" :key="x.id" class="one" :class="{ unseen: !caught(x) }" :style="back(x)" :aria-label="g.save.dex[x.id] ? x.name : ['還沒釣到', wayTo(x)].filter(Boolean).join('，')" @click="look(x)">
                <img :src="s.photo(x.id)" alt="" />
                <i v-if="size(x)" class="seal flat" :class="{ lit: x.id === 'glow' }">{{ SIZES[size(x) - 1]!.name }}</i>
                <span v-if="g.save.dex[x.id]">{{ x.name }}</span>
                <span v-if="g.save.dex[x.id] && colorsOf(x).length" class="dots"><i v-for="c in colorsOf(x)" :key="c.id" :class="[`ink-${c.id}`, { not: !has(x, c.id) }]" /></span>
                <span v-if="!g.save.dex[x.id]" class="dim"><template v-if="wayTo(x)"><Icon name="lock" />{{ wayTo(x) }}</template><template v-else>？<Icon v-if="x.loves" :name="`bait:${x.loves}`" /></template></span>
            </button>
        </div>
        </template>
        </template>
    </Paper>
</template>

<style scoped>
.pen { font-size: 21px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 16px 11px; padding-top: 8px; }
/* 沖洗出來的照片，膠帶貼在牆上，名字用麥克筆寫在白邊 */
.one, .big { position: relative; display: flex; flex-direction: column; align-items: center; background: #fdfcf7; box-shadow: 0 3px 6px rgb(0 0 0 / 0.42); color: var(--ink); }
.one::before, .big::before { content: ''; position: absolute; top: -9px; left: 50%; width: 44px; height: 17px; background: rgb(250 240 190 / 0.82); clip-path: var(--torn); translate: -50% 0; rotate: -3deg; }
.one { gap: 4px; padding: 7px 6px 7px; font-size: 18px; line-height: 1.15; rotate: -1.3deg; }
.one:nth-child(3n + 2) { rotate: 1deg; }
.one:nth-child(4n) { rotate: 2deg; }
.one img { width: 100%; height: 82px; background: linear-gradient(var(--back)); object-fit: contain; }
.unseen { background: #ddd9c8; }
.unseen img { background: none; filter: brightness(0) opacity(0.24); }
.one .icon { width: 22px; height: 22px; }
.one .dim { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0 4px; min-height: 22px; font-size: 16px; }
.big { gap: 2px; width: calc(100% - 12px); margin: 14px 6px; padding: 12px 12px 16px; rotate: -0.8deg; text-align: center; }
.big::before { top: -12px; width: 74px; height: 25px; }
.one .seal { right: 0; bottom: auto; top: 58px; font-size: 16px; }
/* 黑底上，紅印泥疊上去就看不見了 */
.one .lit { color: #ff6a5c; mix-blend-mode: normal; }
/* 分區的名字用粉筆寫在牆上 */
.area { display: flex; align-items: baseline; gap: 10px; padding-top: 4px; color: #fdfcf7; font-size: 25px; font-weight: 400; }
.grid + .area { padding-top: 22px; }
.area small { font-size: 19px; }
.lock, .loves { display: flex; align-items: center; justify-content: center; gap: 5px; }
.lock { font-size: 21px; }
.lock .icon { width: 26px; height: 26px; }
.loves .icon { width: 34px; height: 34px; }
.unseen .lack { width: 100%; text-align: left; }
/* 照片白邊上的四個色點：釣到哪個顏色就塗滿 */
.dots { display: flex; gap: 6px; padding-top: 1px; }
.dots i, .ink i { width: 13px; height: 13px; border: 1.6px solid var(--ink); border-radius: 50%; background: var(--c); }
.dots .not { border-color: #a9a593; border-style: dashed; background: none; }
/* 貼在照片上面的一張小紙 */
.mine { display: flex; align-items: center; gap: 6px; margin: 2px auto 12px; }
.mine .icon { width: 26px; height: 26px; }
.all { flex: none; align-self: flex-start; }
.all .icon { width: 22px; height: 22px; }
/* 貼成一排的照片，左右兩張各露一點邊：看得出來旁邊還有 */
.row { padding-inline: 18px; }
.row .body { padding-inline: 0; }
.inks { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 4px; margin-bottom: 4px; }
.ink { display: inline-flex; align-items: center; gap: 6px; min-width: 66px; min-height: 46px; justify-content: center; padding: 4px 8px; font-size: 18px; }
.ink i { width: 22px; height: 22px; }
.ink.on { background: var(--neon); clip-path: var(--torn); }
.ink:disabled { color: var(--dim); }
.ink:disabled i { border-style: dashed; background: none; }
.stamps { display: flex; justify-content: center; gap: 10px; padding: 5px 0; }
.stamps span { display: grid; justify-items: center; align-content: start; gap: 3px; }
.stamps small { color: var(--dim); font-size: 15px; }
.stamps .seal { position: static; font-size: 20px; }
.stamps .not { border-color: #b7b2a0; border-style: dashed; color: #8b8674; }
.big img { width: 100%; max-height: 38vh; aspect-ratio: 1.3; margin-bottom: 8px; background: linear-gradient(var(--back)); object-fit: contain; }
.big h3 { font-size: 31px; line-height: 1.2; }
/* 自己的照片：小張的拍立得，日期寫在白邊 */
.shots { display: flex; justify-content: center; gap: 12px; width: 100%; padding: 6px 0 8px; }
.shots figure { flex: 0 1 190px; min-width: 0; margin: 0; padding: 6px 6px 5px; background: #fffefa; box-shadow: 0 2px 5px rgb(0 0 0 / 0.36); rotate: -1.6deg; }
.shots figure + figure { rotate: 1.8deg; }
.shots img { display: block; width: 100%; max-height: none; aspect-ratio: 1; margin: 0; object-fit: cover; }
.shots time { width: 100%; color: var(--dim); font-size: 16px; }
.shots figcaption { display: flex; flex-wrap: wrap; justify-content: center; gap: 0 8px; padding-top: 4px; font-size: 18px; line-height: 1.2; }
.shots b { font-weight: 400; color: var(--red); }
/* 矮的手機照片縮一點，名字才不用捲才看得到 */
@media (max-height: 620px) { .big img { max-height: 24vh; } }
/* 有自己的照片，上面那張讓一讓，不用捲就看得到底下還有 */
.own > img { max-height: 24vh; }
@media (max-height: 620px) { .own > img { max-height: 15vh; } }
</style>
