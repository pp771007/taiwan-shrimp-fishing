<script setup lang="ts">
import { useSession } from '../app/session.ts';
import Icon from './Icon.vue';

/** `look` 是店裡的哪一樣東西，長相在 looks.css。`paged`：裡面是 Pages，每一頁自己捲 */
withDefaults(defineProps<{ title: string; icon: string; look?: 'slip' | 'peg' | 'wall' | 'honor' | 'poster' | 'fridge' | 'steel' | 'switchbox'; paged?: boolean }>(), { look: 'slip' });
const { sheet } = useSession();
</script>

<template>
    <div class="sheet" role="dialog" :aria-label="title">
        <div class="paper" :class="look">
            <header>
                <Icon :name="icon" />
                <h2>{{ title }}</h2>
                <span class="end"><slot name="end" /></span>
                <button class="x" aria-label="關閉" @click="sheet = null" />
            </header>
            <slot v-if="paged" />
            <div v-else class="body"><slot /></div>
            <footer v-if="$slots.footer"><slot name="footer" /></footer>
        </div>
    </div>
</template>
