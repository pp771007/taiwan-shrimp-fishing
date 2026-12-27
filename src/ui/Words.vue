<script setup lang="ts">
import { computed } from 'vue';

/** 放不下就整句換行，不要把一個詞拆成兩半。給陣列就照陣列分段 */
const props = defineProps<{ text: string | readonly string[] }>();
/** 不用往回看的比對：iOS 16.3 以前整包程式會讀不進來 */
const bits = computed(() => (typeof props.text === 'string' ? (props.text.match(/[^，。！？、：…]+[，。！？、：…]*/g) ?? []) : props.text));
</script>

<template>
    <span v-for="(bit, i) in bits" :key="i" class="bit">{{ bit }}</span>
</template>

<style scoped>
.bit { display: inline-block; }
</style>
