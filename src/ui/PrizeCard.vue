<script setup lang="ts">
import { onMounted, ref, useTemplateRef } from 'vue';
import { useSession } from '../app/session.ts';
import { PAYS, THANKS } from '../app/lines.ts';
import { CLAW, RIVALS, SPECIES, baitOf, drinkOf } from '../engine/balance.ts';
import { deedOf, type Skin } from '../engine/deeds.ts';
import { lootOf, type Prize } from '../engine/game.ts';
import { prizeOf } from '../engine/look.ts';
import { FEASTS, STAKES, TRADES, goodOf, skinKey, type WayId } from '../engine/ways.ts';
import Icon from './Icon.vue';
import Price from './Price.vue';
import Trophy from './Trophy.vue';
import Words from './Words.vue';
import { placeOf, rivalFaces } from './text.ts';

/** 領獎。小的老闆撕張螢光紙直接給；大的蓋著紅布，按了才掀開 */
const props = defineProps<{ prize: Prize }>();
const s = useSession();
const p = props.prize;
const { coins, drinks } = lootOf(p);
const SMALL: Partial<Record<Prize['kind'], string>> = { double: '老闆請你', ribbon: '彩帶上綁著', duel: '贏來的', color: '第一隻變色的', snack: '夾到了' };
const why = SMALL[p.kind];
const snack = p.kind === 'snack' ? goodOf(p.good).snack! : undefined;
const rival = p.kind === 'rank' ? RIVALS[p.rank - 1]! : null;
const deeds = p.kind === 'deeds' ? p.ids.map(deedOf) : [];
/** 做到這幾項之後才會來的蝦：先看得到影子 */
const comers = SPECIES.filter((x) => deeds.some((d) => d.id === x.deed));
/** 新開放的地方：去哪裡、做什麼 */
const NEW: Record<WayId, { icon: string; name: string; text: string[] }> = {
    claw: { icon: 'claw', name: '夾娃娃機開放', text: ['就在店裡，', `一次 ${CLAW.price}，保夾 ${CLAW.sure}`] },
    trade: { icon: 'swap', name: '有人想跟你換蝦', text: ['頭上有蝦的人，', '走過去跟他換'] },
};
const ways = p.kind === 'open' ? p.ways.map((w) => NEW[w]) : [];
/** 夾到、換到、比贏的：剛剛就看到是哪一件了，不用再蓋布 */
const direct = p.kind === 'thing' && !(p.from in FEASTS) && p.from !== 'card';
const deal = p.kind === 'thing' && p.from === 'trade' ? TRADES.find((t) => skinKey(t.get) === skinKey(p.things[0]!)) : undefined;
const paid = p.kind === 'thing' && p.from === 'duel' ? STAKES.find((t) => skinKey(t.get) === skinKey(p.things[0]!)) : undefined;
const giver = deal?.who ?? paid?.who;
const FROM = { ...FEASTS, card: '集點卡換的', claw: '夾到了', trade: '換到了', duel: '贏來的' } satisfies Record<Extract<Prize, { kind: 'thing' }>['from'], string>;
const quote = rival ? rival.line : deal ? THANKS[deal.who] : paid && PAYS[paid.who];
const title = p.kind === 'open' ? (ways.length === 1 ? ways[0]!.name : '開放新東西')
    : p.kind === 'thing' ? FROM[p.from]
    : rival ? `第 ${placeOf((p as { rank: number }).rank)} 名`
    : p.kind === 'match' ? '蝦王'
    : p.kind === 'king' ? '鎮店蝦'
    : p.kind === 'grill' ? '烤蝦台開放'
    : deeds.length === 1 ? deeds[0]!.how : `${deeds.length} 項成就`;
/** 贏了這一項，衣櫃裡多哪一件 */
const worn = (from: string): Skin[] => {
    const won = prizeOf(from);
    return won ? [{ kind: won.kind, id: won.item.id }] : [];
};
const skins: { skin: Skin; how?: string }[] = deeds.length ? deeds.map((d) => ({ skin: d.reward, ...(deeds.length > 1 && { how: d.how }) }))
    : p.kind === 'thing' ? p.things.map((skin) => ({ skin }))
    : (rival ? worn(rival.id) : p.kind === 'king' ? worn('king') : p.kind === 'match' && p.first ? [...worn('champion'), deedOf('champion').reward] : []).map((skin) => ({ skin }));

/** 鐵門還關著的那一次是先畫過的（見 App.vue）：布、光芒、紙花都要畫到 */
const open = ref(!s.ready.value || direct);
onMounted(() => {
    if (direct && s.ready.value) s.claim(true);
});
const box = useTemplateRef<HTMLElement>('box');
const claim = () => {
    if (!why && !open.value) {
        open.value = true;
        // 同一張紙換了一顆鈕：連點的第二下不可以把還沒看到的收掉
        s.settle();
        s.claim(true);
        return;
    }
    const spots = [...box.value!.querySelectorAll<HTMLElement>('[data-fly]')].map((el) => {
        const r = el.getBoundingClientRect();
        return { icon: el.dataset.fly!, x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    s.closeModal();
    // 存檔的時候發現別的分頁也在玩，會跳一張出來：要在收掉這張之後
    if (why) s.claim(false);
    s.pocket(spots);
};
const BITS = 22;
const HUES = ['#ffd23f', '#e0372c', '#fff8e7', '#3fb8a0', '#ff86ad'];
/** 紙花從布的位置往外噴；每一片的方向固定，不用亂數，才不會剛好全擠在一邊 */
const bits = Array.from({ length: BITS }, (_, i) => {
    const a = (i / BITS) * Math.PI * 2;
    const far = 150 + ((i * 53) % 90);
    return { '--x': `${Math.cos(a) * far}px`, '--y': `${Math.sin(a) * far * 0.8 - 90}px`, '--r': `${((i * 137) % 720) - 360}deg`, '--hue': HUES[i % HUES.length]!, '--late': `${(i % 4) * 0.03}s` };
});
</script>

<template>
    <div class="veil">
        <i v-if="open && !why" class="rays" />
        <div v-if="why" ref="box" class="board pop small" role="dialog" aria-modal="true">
            <h2 class="title">{{ why }}</h2>
            <div class="goods">
                <p v-if="coins" class="coins"><Icon name="coin" data-fly="coin" /><Price :n="coins" /></p>
                <div v-for="d in drinks" :key="d" class="can"><Icon :name="`drink:${d}`" :data-fly="`drink:${d}`" /><b>{{ drinkOf(d).name }}</b><p><Words :text="drinkOf(d).effect" /></p></div>
                <div v-if="snack" class="can"><template v-if="'bait' in snack"><Icon :name="`bait:${snack.bait}`" /><b>{{ baitOf(snack.bait).name }}</b><p>{{ snack.n }} 份</p></template><template v-else><Icon :name="`drink:${snack.drink}`" :data-fly="`drink:${snack.drink}`" /><b>{{ drinkOf(snack.drink).name }}</b><p>{{ snack.n }} 罐</p></template></div>
            </div>
            <button class="btn red big wide" @click="claim">領取</button>
        </div>

        <div v-else ref="box" class="board award" :class="{ open, many: skins.length + comers.length > 2, trio: coins && skins.length === 2 }" role="dialog" aria-modal="true">
            <h2 class="title">{{ title }}</h2>
            <div v-if="rival" class="who faces"><img v-for="f in rivalFaces(rival.id)" :key="f" :src="s.face(f)" alt="" /><i class="seal" aria-hidden="true">蝦場<br />之印</i></div>
            <div v-else-if="giver" class="who faces"><img :src="s.face(giver)" alt="" /></div>
            <div v-else-if="p.kind === 'match' || deeds.length === 1" class="who cup"><img :src="s.face('me')" alt="" /><Icon :name="deeds.length ? 'star' : 'trophy'" /><i class="seal" aria-hidden="true">蝦場<br />之印</i></div>
            <p v-if="quote" class="quote"><Words :text="quote" /></p>
            <div class="stand">
                <div class="goods">
                    <span v-if="coins" class="thing"><Icon name="coin" data-fly="coin" /><Price :n="coins" /></span>
                    <span v-for="d in drinks" :key="d" class="thing"><Icon :name="`drink:${d}`" :data-fly="`drink:${d}`" />{{ drinkOf(d).name }}</span>
                    <div v-if="p.kind === 'grill'" class="thing stove"><span><Icon name="grill" /><Icon v-for="n in 3" :key="n" name="fire" class="flame" /></span><Words :text="['烤得漂亮，', '拉蝦就快一半']" /></div>
                    <div v-for="w in ways" :key="w.icon" class="thing way"><Icon :name="w.icon" /><b v-if="ways.length > 1">{{ w.name }}</b><span><Words :text="w.text" /></span></div>
                    <Trophy v-for="{ skin, how } in skins" :key="`${skin.kind}:${skin.id}`" class="thing" :skin="skin" :how="how" :off="!open" />
                    <div v-for="x in comers" :key="x.id" class="thing comer"><img :src="s.photo(x.id)" alt="" /><span><Words :text="['池子裡', '多了一種蝦']" /></span></div>
                </div>
                <svg v-if="!direct" class="cloth" viewBox="0 0 300 150" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M14 20Q80 4 150 7t136 13l12 112q-13 15-26 1-14 15-28 1-14 15-28 1-14 15-28 1-14 15-28 1-14 15-28 1-14 15-28 1-14 15-28 1-14 15-28 1-13 14-24-1z" fill="#c01f1a" />
                    <path d="M62 14l-14 120M112 9l-8 126M160 8l2 127M208 10l10 125M252 14l20 118" fill="none" stroke="#7f0d0b" stroke-width="7" opacity=".5" />
                    <path d="M80 12l-12 118M130 8l-5 124M184 9l6 124M230 12l14 118" fill="none" stroke="#f0604f" stroke-width="5" opacity=".55" />
                    <path d="M2 129q13 15 24 1 14 15 28 1 14 15 28 1 14 15 28 1 14 15 28 1 14 15 28 1 14 15 28 1 14 15 28 1 14 15 28 1 13 14 26-3" fill="none" stroke="#ffd23f" stroke-width="5" />
                </svg>
            </div>
            <button class="btn red big wide" @click="claim">{{ p.kind === 'grill' || p.kind === 'open' ? (open ? '知道了' : '掀開') : open ? '收下' : '領取' }}</button>
        </div>
        <span v-if="open && !why" class="bits" aria-hidden="true"><i v-for="(b, i) in bits" :key="i" :style="b" /></span>
    </div>
</template>

<style scoped>
.board { z-index: 1; }
.small { gap: 10px; width: min(100%, 320px); }
.goods { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px 16px; }
.can { display: grid; justify-items: center; font-size: 18px; line-height: 1.3; }
.can .icon { width: 96px; height: 96px; margin-bottom: 4px; }
.can b { color: var(--red); font-size: 27px; font-weight: 400; }
.small .icon { animation: wobble 0.7s 0.25s ease-in-out 2; }
@keyframes wobble { 25% { rotate: -9deg; } 75% { rotate: 9deg; } }
.coins { display: flex; align-items: center; gap: 6px; }
.coins .icon { width: 62px; height: 62px; }
.coins .price { font-size: 30px; rotate: none; }
.price::before { display: none; }
.price :deep(.icon) { display: none; }

.who { position: relative; display: flex; justify-content: center; }
.who img { width: 96px; height: 104px; border: 5px solid #fff; background: #a9cfe8; box-shadow: 0 2px 6px rgb(60 30 0 / 0.45); object-fit: cover; rotate: -2.5deg; }
.faces img + img { margin-left: -14px; rotate: 3deg; }
.who .seal { right: -52px; }
.cup .icon { position: absolute; left: -48px; bottom: -8px; width: 74px; height: 74px; }
.quote { position: relative; padding: 7px 15px 8px; border: 3px solid var(--ink); border-radius: 26px 18px 30px 20px / 20px 28px 18px 26px; background: #fff; font-size: 20px; line-height: 1.3; }
.quote::before { content: ''; position: absolute; bottom: 100%; left: 50%; border: 10px solid transparent; border-top: 0; border-bottom: 12px solid var(--ink); translate: -50% 0; }

/* 布往上抽走：超出台子的部分藏起來 */
.stand { position: relative; flex: none; display: grid; place-items: center; width: 100%; min-height: 156px; padding: 10px 2px; overflow: hidden; }
.cloth { position: absolute; inset: 0; width: 100%; height: 100%; filter: drop-shadow(0 4px 4px rgb(60 0 0 / 0.4)); transform-origin: 50% 0; animation: breathe 1.5s ease-in-out infinite; will-change: transform; }
@keyframes breathe { 50% { transform: scale(1.015, 0.965) skewX(0.8deg); } }
.open .cloth { animation: lift 0.55s cubic-bezier(0.6, -0.25, 0.7, 0.6) both; pointer-events: none; }
@keyframes lift { 30% { transform: scale(0.96, 1.06); } to { transform: translate(12%, -165%) rotate(9deg) scale(0.8, 1.1); } }
.thing { display: grid; justify-items: center; gap: 3px; min-width: 76px; font-size: 19px; line-height: 1.2; opacity: 1; }
.thing .icon { width: 74px; height: 74px; }
.thing .price { font-size: 24px; rotate: none; }
/* 掀開之前布角露出來的地方看不到裡面是什麼 */
.award:not(.open) .goods { visibility: hidden; }
/* 還沒釣到，只看得到影子 */
.comer img { width: 104px; height: 84px; object-fit: contain; filter: brightness(0) opacity(0.5); }
.many .comer img { width: 76px; height: 62px; }
/* 烤網上的蝦，底下三把火 */
.stove { gap: 6px; font-size: 21px; }
.stove span:first-child { position: relative; display: block; width: 150px; height: 138px; }
.stove .icon { position: absolute; top: -16px; left: 15px; width: 120px; height: 120px; }
.stove .flame { top: auto; bottom: 0; left: 6px; width: 50px; height: 50px; transform-origin: 50% 100%; animation: lick 0.42s ease-in-out infinite alternate; }
.stove .flame:nth-child(3) { left: 50px; animation-duration: 0.33s; }
.stove .flame:nth-child(4) { left: 94px; animation-duration: 0.5s; }
@keyframes lick { from { transform: scale(0.92, 0.82); } to { transform: scale(1.04, 1.16); } }
/* 新開放的地方，一個一行 */
.way { font-size: 20px; }
.way:only-child .icon { width: 104px; height: 104px; }
.way:not(:only-child) { grid-template-columns: 58px 1fr; justify-items: start; gap: 0 10px; width: 100%; text-align: left; }
.way:not(:only-child) .icon { grid-row: 1 / 3; width: 54px; height: 54px; }
.way b { color: var(--red); font-size: 21px; font-weight: 400; }
.way:not(:only-child) span { font-size: 17px; }
/* 獎金、皇冠、竿子排成一排 */
.trio .goods { --pic: 72px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; width: 100%; }
.trio .thing { min-width: 0; font-size: 17px; }
.trio .thing .icon { width: 60px; height: 60px; }
.trio .thing .price { font-size: 19px; }
/* 以前就做到的一次補上：一格一格排，太多就在台子上捲，鈕一直看得到 */
.many .stand { flex: 0 1 auto; min-height: 0; padding: 0; }
.many .goods { --pic: 70px; display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); align-items: stretch; gap: 14px 6px; width: 100%; max-height: min(56vh, 430px); padding: 8px 4px 26px; overflow-y: auto; -webkit-mask: linear-gradient(#000 calc(100% - 26px), transparent); mask: linear-gradient(#000 calc(100% - 26px), transparent); }
.many .thing { min-width: 0; font-size: 17px; }
.open .thing { animation: burst 0.5s 0.32s cubic-bezier(0.3, 1.7, 0.5, 1) both; }
.open .thing:nth-child(2) { animation-delay: 0.42s; }
.open .thing:nth-child(n + 3) { animation-delay: 0.52s; }
@keyframes burst { from { transform: scale(0.3); } }

/* 紙後面的光芒：畫到剛好露出紙邊就好，再大慢的手機轉不動 */
.rays { --size: min(190vmin, 1000px); position: absolute; top: 50%; left: 50%; width: var(--size); aspect-ratio: 1; margin: calc(var(--size) / -2); background: repeating-conic-gradient(#ffdc5e 0 10deg, transparent 10deg 20deg), radial-gradient(circle, #ffd23f, transparent 70%); -webkit-mask: radial-gradient(circle, rgb(0 0 0 / 0.85) 38%, transparent 68%); mask: radial-gradient(circle, rgb(0 0 0 / 0.85) 38%, transparent 68%); animation: spin 14s linear infinite, shine 0.4s 0.25s both; pointer-events: none; will-change: transform; }
@keyframes spin { to { transform: rotate(1turn); } }
@keyframes shine { from { opacity: 0; } }
.bits { position: absolute; top: 58%; left: 50%; z-index: 2; pointer-events: none; }
.bits i { position: absolute; width: 11px; height: 17px; background: var(--hue); opacity: 0; animation: scatter 1.25s calc(0.3s + var(--late)) cubic-bezier(0.15, 0.7, 0.4, 1) both; will-change: transform; }
@keyframes scatter { from { opacity: 1; transform: none; } 55% { opacity: 1; transform: translate(var(--x), var(--y)) rotate(var(--r)); } to { opacity: 0; transform: translate(calc(var(--x) * 1.08), calc(var(--y) + 150px)) rotate(calc(var(--r) * 1.8)); } }

@media (max-width: 350px) { .who .seal { right: -38px; } }
@media (max-height: 660px) {
    .award { gap: 7px; }
    .award .title { font-size: 34px; }
    .who img { width: 74px; height: 80px; }
    .who .seal { font-size: 19px; }
    .cup .icon { left: -50px; width: 58px; height: 58px; }
    .quote { font-size: 18px; }
    .stand { min-height: 142px; }
}
/* 橫著拿：人一欄、獎品一欄，鈕才不會蓋住 */
@media (max-height: 440px) and (min-aspect-ratio: 1/1) {
    .award { display: grid; grid-template-columns: auto minmax(0, 1fr); place-items: center; gap: 5px 14px; width: min(100%, 560px); padding-block: 0 4px; }
    .award > * { grid-column: 2; }
    .award > .title, .award > .btn { grid-column: 1 / -1; }
    .award > .who { grid-column: 1; margin: 0 56px 8px 52px; }
    .award > .quote { display: none; }
    .award > .stand:nth-child(2) { grid-column: 1 / -1; }
    .award > .stand { min-height: 128px; padding-block: 4px; }
    .thing:not(.stove) .icon { width: 62px; height: 62px; }
    .stove { display: flex; align-items: center; gap: 14px; }
    .stove span:first-child { zoom: 0.78; }
    .stand { --pic: 62px; }
    .many .goods { --pic: 54px; max-height: 41vh; padding-bottom: 14px; }
    .many .goods :deep(.how) { display: none; }
    .small { display: grid; grid-template-columns: 1fr; gap: 6px; width: min(100%, 420px); padding-block: 18px 16px; }
    .small .title { font-size: 28px; }
    .can .icon { width: 64px; height: 64px; }
}
@media (prefers-reduced-motion: reduce) {
    .cloth, .rays, .thing, .small .icon, .flame { animation: none !important; }
    .open .cloth, .bits { display: none; }
}
</style>
