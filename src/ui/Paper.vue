<script setup lang="ts">
import { useSession } from '../app/session.ts';
import Icon from './Icon.vue';

defineProps<{ title: string; icon: string }>();
const { sheet } = useSession();
</script>

<template>
    <div class="sheet" role="dialog" :aria-label="title">
        <div class="paper">
            <header>
                <Icon :name="icon" />
                <h2>{{ title }}</h2>
                <span class="end"><slot name="end" /></span>
                <button class="x" aria-label="關閉" @click="sheet = null" />
            </header>
            <div class="body"><slot /></div>
            <footer v-if="$slots.footer"><slot name="footer" /></footer>
        </div>
    </div>
</template>

<style scoped>
h2 { font: inherit; }
</style>
