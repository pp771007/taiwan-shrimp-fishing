<script setup lang="ts">
import { computed } from 'vue';
import { useSession } from '../app/session.ts';
import type { Deed } from '../engine/deeds.ts';
import Icon from './Icon.vue';
import Words from './Words.vue';

/** 一項還沒做到的成就：做到哪、還差哪幾樣 */
const props = defineProps<{ deed: Deed }>();
const s = useSession();
const now = computed(() => Math.min(props.deed.goal, props.deed.have(s.g.value.save)));
const parts = computed(() => props.deed.parts?.(s.g.value.save) ?? []);
const tip = computed(() => props.deed.tip?.(s.g.value.save));
</script>

<template>
    <div v-if="deed.goal > 1 || tip" class="lack">
        <p v-if="deed.goal > 1" class="far"><i class="bar"><i :style="{ width: `${(now / deed.goal) * 100}%` }" /></i>{{ now }} / {{ deed.goal }}</p>
        <ul v-if="parts.length" class="parts">
            <li v-for="p in parts" :key="p.name" :class="{ got: p.got }" :aria-label="`${p.name}，${p.got ? '有了' : '還沒'}`">
                <Icon v-if="p.icon" :name="p.icon" /><i v-else-if="p.color" class="dot" :class="`ink-${p.color}`" />{{ p.name }}<Icon v-if="p.got" name="check" />
            </li>
        </ul>
        <p v-if="tip" class="tip"><Words :text="tip" /></p>
    </div>
</template>

<style scoped>
.lack { display: grid; gap: 4px; }
.far { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.bar { flex: 1; height: 12px; border: 2px solid #8d150e; border-radius: 6px; background: #fff3c0; overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--red); }
/* 還沒有的是虛線空格，有了的塗滿、打勾 */
.parts { display: flex; flex-wrap: wrap; gap: 5px; margin: 0; padding: 0; border: 0; list-style: none; }
.parts li { display: inline-flex; align-items: center; justify-content: center; gap: 3px; min-width: 32px; padding: 2px 7px; border: 2px dashed #8d150e; border-radius: 6px; background: #fffdf4; color: var(--ink); font-size: 16px; line-height: 1.3; white-space: nowrap; }
.parts .got { border: 2px solid transparent; background: rgb(60 130 70 / 0.2); color: var(--dim); }
.parts .icon { width: 20px; height: 20px; }
.dot { width: 14px; height: 14px; border: 1.6px solid var(--ink); border-radius: 50%; background: var(--c); }
.tip { color: var(--dim); font-size: 16px; line-height: 1.3; }
</style>
