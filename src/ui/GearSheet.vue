<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from '../app/session.ts';
import { BAITS, DEPTHS, HOOKS, RIGS, RODS, type BaitId, type HookId, type RigId, type RodId } from '../engine/balance.ts';
import Coins from './Coins.vue';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import Price from './Price.vue';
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
    <Paper title="裝備" icon="rod">
        <template #end><Coins /></template>
        <div class="tabs" role="tablist">
            <button v-for="t in TABS" :key="t.id" role="tab" :aria-selected="tab === t.id" :class="{ on: tab === t.id }" @click="(tab = t.id), s.audio.play('tap')">{{ t.name }}</button>
        </div>

        <div v-if="tab === 'bait'" class="depth">
            <span>放多深</span>
            <div role="radiogroup" aria-label="餌放多深">
                <button v-for="d in DEPTHS" :key="d.id" role="radio" :aria-checked="g.save.depth === d.id" :class="{ on: g.save.depth === d.id }" @click="s.setDepth(d.id)">{{ d.name }}</button>
            </div>
            <p class="dim">{{ DEPTHS.find((d) => d.id === g.save.depth)!.note }}</p>
        </div>

        <div v-for="r in rows" :key="`${tab}${r.id}`" class="line" :class="{ using: r.using, locked: locked(r) }">
            <Icon :name="`${tab}:${r.id}`" />
            <div class="grow"><h3>{{ r.name }}<small v-if="r.left"> 剩 {{ r.left }}</small></h3><p class="dim">{{ r.note }}</p></div>
            <div class="act">
                <p v-if="locked(r)" class="dim lock"><Icon name="lock" />第 {{ placeOf(r.fromRank) }} 名開賣</p>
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
    </Paper>
</template>

<style scoped>
.tabs { position: sticky; top: -4px; z-index: 1; display: flex; gap: 6px; margin: -4px -6px 6px; padding: 4px 6px 8px; background: var(--paper); }
.tabs button { flex: 1; min-height: 44px; border: 2.5px solid #b9966a; border-radius: 12px; background: #f3e3bd; color: #6b4e33; font-size: 18px; }
.tabs .on { border-color: #0c412c; background: linear-gradient(#38b382, #1f8f62); color: #fff; }
.depth { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 4px 12px; padding: 4px 2px 10px; border-bottom: 1.5px dashed var(--paper-line); }
.depth div { display: flex; overflow: hidden; border: 2.5px solid #b9966a; border-radius: 12px; }
.depth button { flex: 1; min-height: 42px; background: #fffaf0; }
.depth button + button { border-left: 2px solid #e2cda4; }
.depth .on { background: #ffd65c; }
.depth p { grid-column: 2; font-size: 15px; }
.line > .icon { width: 46px; height: 46px; }
.line h3 { font-size: 19px; line-height: 1.25; }
.line small { color: var(--pen); font-size: 15px; }
.line p { font-size: 15px; line-height: 1.3; }
.act { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.now { display: inline-flex; align-items: center; gap: 4px; min-height: 32px; color: var(--good); font-size: 16px; }
.now .icon { width: 22px; height: 22px; }
.using { margin-inline: -6px; padding-inline: 8px; border-radius: 12px; background: #ffeeb0; }
.locked > .icon, .locked .grow { opacity: 0.5; filter: grayscale(1); }
.lock { display: flex; align-items: center; gap: 4px; }
.lock .icon { width: 20px; height: 20px; }
</style>
