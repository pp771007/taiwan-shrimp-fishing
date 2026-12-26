<script setup lang="ts">
import Icon from './Icon.vue';
import { money } from './text.ts';

/** 負的是會被扣掉的，正的是會拿到的 */
defineProps<{ n: number }>();
</script>

<template>
    <span class="price" :class="{ plus: n > 0 }"><Icon name="coin" />{{ n > 0 ? '+' : '−' }}{{ money(Math.abs(n)) }}</span>
</template>
