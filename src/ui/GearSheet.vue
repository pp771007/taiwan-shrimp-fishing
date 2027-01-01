<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { BAITS, HOOKS, RIGS, RODS, type BaitId, type HookId, type RigId, type RodId } from '../engine/balance.ts';
import { DEEDS, FLAIR, hasFlair, type FlairSkin } from '../engine/deeds.ts';
import { isOpen, wayOf } from '../engine/ways.ts';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Lack from './Lack.vue';
import Pages from './Pages.vue';
import Paper from './Paper.vue';
import Price from './Price.vue';
import SkinPic from './SkinPic.vue';
import Words from './Words.vue';
import { money, placeOf, wayTo } from './text.ts';

const s = useSession();
const { g } = s;
type Shelf = 'bait' | 'rod' | 'hook' | 'rig';
/** 只換樣子的：做到成就才有，不用錢 */
type Dress = 'float' | 'paint' | 'charm';
type Tab = Shelf | Dress;
const TABS: { id: Tab; name: string }[] = [{ id: 'bait', name: '餌' }, { id: 'rod', name: '竿' }, { id: 'hook', name: '鉤' }, { id: 'rig', name: '釣組' }, { id: 'float', name: '浮標' }, { id: 'paint', name: '花色' }, { id: 'charm', name: '吊飾' }];

interface Row {
    id: string;
    name: string;
    note: string;
    price: number;
    fromRank: number;
    using: boolean;
    has: boolean;
    left?: number;
    pack?: number;
}
const rowsOf = (id: Shelf): Row[] => {
    const { save } = g.value;
    if (id === 'bait') {
        return BAITS.map((b) => ({ ...b, using: save.bait === b.id, has: b.id === 'dry' || (save.baits[b.id] ?? 0) > 0, ...(b.id === 'dry' ? {} : { left: save.baits[b.id] ?? 0, pack: b.uses }) }));
    }
    const [list, using, owned]: [readonly Omit<Row, 'using' | 'has'>[], string, readonly string[]] =
        id === 'rod' ? [RODS, save.rod, save.ownedRods] : id === 'hook' ? [HOOKS, save.hook, save.ownedHooks] : [RIGS, save.rig, save.ownedRigs];
    return list.map((x) => ({ ...x, using: using === x.id, has: owned.includes(x.id) }));
};
const shelves = computed(() => new Map<Tab, Row[]>((['bait', 'rod', 'hook', 'rig'] as const).map((id) => [id, rowsOf(id)])));
/** 整頁都還用不到的先不放：第一次打開只有餌跟竿，名次上去、拿到第一個獎品才多出來 */
const tabs = computed(() => TABS.filter(({ id }) => (id === 'charm' ? g.value.save.closet.some((k) => k.startsWith('charm:')) : id === 'float' || id === 'paint' ? g.value.earned.length > 0 : shelves.value.get(id)!.some((r) => r.price > 0 && !locked(r)))));
const tab = ref<Tab>('bait');
/** 還沒拿到的寫怎麼拿；藏起來的掛一個問號、給一句提示，樣子跟名字都不講 */
const looksOf = (kind: Dress) => FLAIR[kind].flatMap(({ id, name }) => {
    const skin: FlairSkin = { kind, id };
    const deed = DEEDS.find((d) => d.reward.kind === kind && d.reward.id === id);
    const has = hasFlair(g.value.earned, kind, id, g.value.save.closet);
    const way = wayOf(kind, id);
    // 那個地方還沒開放，先不提
    if (way && !has && !isOpen(g.value.save, way)) return [];
    return [{ skin, name, has, using: s.wearing(skin), secret: has ? undefined : deed?.hidden, deed: has ? undefined : deed, how: way && !has ? wayTo(way, skin, g.value.save) : undefined }];
});
const looks = computed(() => ({ float: looksOf('float'), paint: looksOf('paint'), charm: looksOf('charm') }));
const locked = (r: Row) => !r.has && r.fromRank > g.value.save.rank;
const lack = (r: Row) => r.price - g.value.save.coins;
const buy = (r: Row) => {
    if (tab.value === 'bait') s.buyBait(r.id as BaitId);
    else if (tab.value === 'rod') s.buyRod(r.id as RodId);
    else if (tab.value === 'hook') s.buyHook(r.id as HookId);
    else s.buyRig(r.id as RigId);
};
const use = (r: Row) => (tab.value === 'bait' ? s.useBait(r.id as BaitId) : buy(r));
</script>

<template>
    <Paper class="tall" title="裝備" icon="rod" look="peg" paged>
        <template #end><Coins /></template>
        <div class="tabs" role="tablist">
            <button v-for="t in tabs" :key="t.id" role="tab" :aria-selected="tab === t.id" :class="{ on: tab === t.id }" @click="(tab = t.id), s.audio.play('tap')">{{ t.name }}</button>
        </div>

        <Pages v-slot="{ page: { id } }" v-model="tab" :pages="tabs">
        <div v-if="id === 'float' || id === 'paint' || id === 'charm'" class="body">
            <div v-for="r in looks[id]" :key="r.skin.id" class="line" :class="{ using: r.using }">
                <template v-if="r.secret"><b class="pack secret">？</b><p class="grow dim"><Words :text="r.secret" /></p></template>
                <template v-else>
                    <SkinPic :skin="r.skin" />
                    <div class="grow"><h3>{{ r.name }}</h3><template v-if="r.deed"><p class="dim">{{ r.deed.how }}</p><Lack :deed="r.deed" /></template><p v-else-if="r.how" class="dim"><Words :text="r.how" /></p></div>
                    <div class="act">
                        <span v-if="r.using" class="now"><Icon name="check" />用這個</span>
                        <button v-else-if="r.has" class="btn small green" @click="s.don(r.skin, true)">換上</button>
                        <p v-else class="dim lock" role="img" aria-label="還沒拿到"><Icon name="lock" /></p>
                    </div>
                </template>
            </div>
        </div>
        <div v-else class="body">
        <template v-for="(r, i) in shelves.get(id)" :key="r.id">
        <!-- 後面這些要名次夠才買得到：先講自己第幾名，點了看榜 -->
        <button v-if="locked(r) && !locked(shelves.get(id)![i - 1]!)" class="mine" @click="s.sheet.value = 'board'"><Icon name="podium" /><span>你現在<b>第 {{ placeOf(g.save.rank) }} 名</b></span><span class="end">看高手榜 ›</span></button>
        <div class="line" :class="{ using: r.using, locked: locked(r) }">
            <span class="pack"><Icon :name="`${id}:${r.id}`" /></span>
            <div class="grow"><h3>{{ r.name }}<small v-if="r.left"> 剩 {{ r.left }}</small></h3><p class="dim"><Words :text="r.note" /></p></div>
            <div class="act">
                <p v-if="locked(r)" class="dim lock"><Icon name="podium" />第 {{ placeOf(r.fromRank) }} 名開賣</p>
                <template v-else>
                    <span v-if="r.using" class="now"><Icon name="check" />用這個</span>
                    <button v-else-if="r.has" class="btn small green" @click="use(r)">換上</button>
                    <template v-if="r.price && (id === 'bait' || !r.has)">
                        <button class="btn small" :disabled="lack(r) > 0" @click="buy(r)"><template v-if="r.pack">{{ r.pack }} 份</template><Price :n="-r.price" /></button>
                        <p v-if="lack(r) > 0" class="short">差 {{ money(lack(r)) }}</p>
                    </template>
                </template>
            </div>
        </div>
        </template>
        </div>
        </Pages>
    </Paper>
</template>

<style scoped>
/* 貨架上的分類牌：選到的那塊往前拉、換成紅的 */
.tabs { z-index: 1; display: flex; flex: none; gap: 3px; margin-bottom: -4px; filter: drop-shadow(0 3px 3px rgb(50 30 0 / 0.4)); }
.leaf > .body { padding-top: 16px; }
.tabs button { flex: 1 1 auto; min-width: 44px; min-height: 46px; background: var(--grain), #f8efd6; clip-path: polygon(0 5px, 100% 0, calc(100% - 2px) 100%, 2px calc(100% - 3px)); color: var(--dim); font-size: 21px; }
.tabs .on { background: var(--grain), var(--red); color: #fff; }
/* 吊卡：上面一截印刷、中間一個掛孔 */
.line { position: relative; margin-bottom: 14px; padding: 20px 10px 9px 8px; border-radius: 4px; background: radial-gradient(circle at 50% 8px, #6b6250 0 3.6px, transparent 4.2px), linear-gradient(#2a62b8 0 0) 0 0 / 100% 15px no-repeat, #fffdf5; box-shadow: 0 4px 6px rgb(60 35 0 / 0.42); }
.line::before { content: ''; position: absolute; top: -6px; left: calc(50% - 2px); width: 4px; height: 15px; border-radius: 2px; background: linear-gradient(90deg, #f5f7f7, #8a9194); box-shadow: 1px 2px 2px rgb(0 0 0 / 0.4); }
/* 吸塑的透明殼 */
.pack { display: grid; place-items: center; flex: none; width: 60px; height: 60px; border-radius: 9px 9px 12px 12px; background: linear-gradient(125deg, rgb(255 255 255 / 0.95) 12%, transparent 13% 30%, rgb(255 255 255 / 0.7) 31% 36%, transparent 37%), #d9e8ec; box-shadow: inset 0 0 0 1.5px rgb(120 150 160 / 0.55), inset 0 -5px 8px rgb(70 110 120 / 0.28); }
.pack .icon { width: 44px; height: 44px; }
.line :deep(.pic) { --pic: 64px; }
.secret { color: var(--dim); font-size: 32px; font-weight: 400; }
.line h3 { font-size: 21px; line-height: 1.2; }
.line small { color: var(--pen); font-size: 16px; }
.line p { font-size: 16px; line-height: 1.25; }
.act { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.now { display: inline-flex; align-items: center; gap: 4px; min-height: 32px; color: var(--good); font-size: 18px; }
.now .icon { width: 24px; height: 24px; }
.using { background: radial-gradient(circle at 50% 8px, #6b6250 0 3.6px, transparent 4.2px), linear-gradient(var(--red) 0 0) 0 0 / 100% 15px no-repeat, #fff6a8; }
/* 夾在掛鉤中間的一條紙膠帶 */
.mine { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 46px; margin-bottom: 14px; padding: 6px 14px; background: var(--grain), #f8efd6; clip-path: var(--torn); font-size: 19px; text-align: left; }
.mine .icon { flex: none; width: 28px; height: 28px; }
.mine b { color: var(--red); font-weight: 400; }
.mine .end { margin-left: auto; color: var(--dim); font-size: 16px; }
.locked .pack, .locked .grow { opacity: 0.5; filter: grayscale(1); }
.lock { display: flex; align-items: center; gap: 4px; }
.lock .icon { width: 24px; height: 24px; }
</style>
