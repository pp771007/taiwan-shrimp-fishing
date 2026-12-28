<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { BAITS, DEPTHS, HOOKS, RIGS, RODS, type BaitId, type HookId, type RigId, type RodId } from '../engine/balance.ts';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import Price from './Price.vue';
import Words from './Words.vue';
import { money, placeOf } from './text.ts';

const s = useSession();
const { g } = s;
type Tab = 'bait' | 'rod' | 'hook' | 'rig';
const TABS: { id: Tab; name: string }[] = [{ id: 'bait', name: '餌' }, { id: 'rod', name: '竿' }, { id: 'hook', name: '鉤' }, { id: 'rig', name: '釣組' }];
const tab = ref<Tab>('bait');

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
const rows = computed<Row[]>(() => {
    const { save } = g.value;
    if (tab.value === 'bait') {
        return BAITS.map((b) => ({ ...b, using: save.bait === b.id, has: b.id === 'dry' || (save.baits[b.id] ?? 0) > 0, ...(b.id === 'dry' ? {} : { left: save.baits[b.id] ?? 0, pack: b.uses }) }));
    }
    const [list, using, owned]: [readonly Omit<Row, 'using' | 'has'>[], string, readonly string[]] =
        tab.value === 'rod' ? [RODS, save.rod, save.ownedRods] : tab.value === 'hook' ? [HOOKS, save.hook, save.ownedHooks] : [RIGS, save.rig, save.ownedRigs];
    return list.map((x) => ({ ...x, using: using === x.id, has: owned.includes(x.id) }));
});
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
    <Paper class="tall" title="裝備" icon="rod" look="peg">
        <template #end><Coins /></template>
        <div class="tabs" role="tablist">
            <button v-for="t in TABS" :key="t.id" role="tab" :aria-selected="tab === t.id" :class="{ on: tab === t.id }" @click="(tab = t.id), s.audio.play('tap')">{{ t.name }}</button>
        </div>

        <div v-if="tab === 'bait'" class="depth">
            <span>放多深</span>
            <div role="radiogroup" aria-label="餌放多深">
                <button v-for="d in DEPTHS" :key="d.id" role="radio" :aria-checked="g.save.depth === d.id" :class="{ on: g.save.depth === d.id }" @click="s.setDepth(d.id)">{{ d.name }}</button>
            </div>
            <p class="dim"><Words :text="DEPTHS.find((d) => d.id === g.save.depth)!.note" /></p>
        </div>

        <template v-for="(r, i) in rows" :key="`${tab}${r.id}`">
        <!-- 後面這些要名次夠才買得到：先講自己第幾名，點了看榜 -->
        <button v-if="locked(r) && !locked(rows[i - 1]!)" class="mine" @click="s.sheet.value = 'board'"><Icon name="podium" /><span>你現在<b>第 {{ placeOf(g.save.rank) }} 名</b></span><span class="end">看高手榜 ›</span></button>
        <div class="line" :class="{ using: r.using, locked: locked(r) }">
            <span class="pack"><Icon :name="`${tab}:${r.id}`" /></span>
            <div class="grow"><h3>{{ r.name }}<small v-if="r.left"> 剩 {{ r.left }}</small></h3><p class="dim"><Words :text="r.note" /></p></div>
            <div class="act">
                <p v-if="locked(r)" class="dim lock"><Icon name="podium" />第 {{ placeOf(r.fromRank) }} 名開賣</p>
                <template v-else>
                    <span v-if="r.using" class="now"><Icon name="check" />用這個</span>
                    <button v-else-if="r.has" class="btn small green" @click="use(r)">換上</button>
                    <template v-if="r.price && (tab === 'bait' || !r.has)">
                        <button class="btn small" :disabled="lack(r) > 0" @click="buy(r)"><template v-if="r.pack">{{ r.pack }} 份</template><Price :n="-r.price" /></button>
                        <p v-if="lack(r) > 0" class="short">差 {{ money(lack(r)) }}</p>
                    </template>
                </template>
            </div>
        </div>
        </template>
    </Paper>
</template>

<style scoped>
/* 貨架上的分類牌：選到的那塊往前拉、換成紅的 */
.tabs { position: sticky; top: -4px; z-index: 1; display: flex; gap: 5px; margin-bottom: 12px; padding: 4px 0 0; filter: drop-shadow(0 3px 3px rgb(50 30 0 / 0.4)); }
.tabs button { flex: 1; min-height: 46px; background: var(--grain), #f8efd6; clip-path: polygon(0 5px, 100% 0, calc(100% - 2px) 100%, 2px calc(100% - 3px)); color: var(--dim); font-size: 21px; }
.tabs .on { background: var(--grain), var(--red); color: #fff; }
.depth { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 4px 12px; margin-bottom: 14px; padding: 10px 12px; background: var(--grain), #f8efd6; clip-path: var(--cut); }
.depth div { display: flex; }
.depth button { flex: 1; min-height: 44px; border-bottom: 3px solid #b9a888; font-size: 19px; }
.depth .on { border-color: var(--red); background: linear-gradient(transparent 56%, var(--neon) 56% 88%, transparent 88%); color: var(--red); }
.depth p { grid-column: 2; font-size: 16px; }
/* 吊卡：上面一截印刷、中間一個掛孔 */
.line { position: relative; margin-bottom: 14px; padding: 20px 10px 9px 8px; border-radius: 4px; background: radial-gradient(circle at 50% 8px, #6b6250 0 3.6px, transparent 4.2px), linear-gradient(#2a62b8 0 0) 0 0 / 100% 15px no-repeat, #fffdf5; box-shadow: 0 4px 6px rgb(60 35 0 / 0.42); }
.line::before { content: ''; position: absolute; top: -6px; left: calc(50% - 2px); width: 4px; height: 15px; border-radius: 2px; background: linear-gradient(90deg, #f5f7f7, #8a9194); box-shadow: 1px 2px 2px rgb(0 0 0 / 0.4); }
/* 吸塑的透明殼 */
.pack { display: grid; place-items: center; flex: none; width: 60px; height: 60px; border-radius: 9px 9px 12px 12px; background: linear-gradient(125deg, rgb(255 255 255 / 0.95) 12%, transparent 13% 30%, rgb(255 255 255 / 0.7) 31% 36%, transparent 37%), #d9e8ec; box-shadow: inset 0 0 0 1.5px rgb(120 150 160 / 0.55), inset 0 -5px 8px rgb(70 110 120 / 0.28); }
.pack .icon { width: 44px; height: 44px; }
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
