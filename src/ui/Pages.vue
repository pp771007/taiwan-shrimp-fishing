<script setup lang="ts" generic="Page extends { id: string }">
import { onMounted, onUnmounted, reactive, useTemplateRef, watch } from 'vue';
import { useSession } from '../app/session.ts';

/**
 * 並排的好幾頁，左右滑就換頁。捲動整個交給瀏覽器：跟著手指走、放開停在整頁上、跟上下捲分得開，都不用自己算。
 * 每一頁自己捲自己的，裡面放 `.body`，要釘在底下的放 `footer`。外面的高度要自己定，不能靠內容撐：別頁是晚一點才擺的。
 */
const props = defineProps<{ pages: readonly Page[] }>();
const at = defineModel<Page['id']>({ required: true });
/** 下一格要擺一整頁新的，很花時間，別的事先讓一讓 */
const emit = defineEmits<{ laying: [] }>();
defineSlots<{ default(props: { page: Page }): unknown }>();
const { audio, onFrame } = useSession();
const strip = useTemplateRef<HTMLElement>('strip');
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** 一頁佔多寬 */
const step = (el: HTMLElement) => (el.scrollWidth - el.clientWidth) / Math.max(1, props.pages.length - 1);
/** 現在停在（或最靠近）哪一頁 */
const nearest = (el: HTMLElement) => props.pages[Math.round(el.scrollLeft / (step(el) || 1))]?.id;
/** 點了分頁牌，正在捲過去：路過的那幾頁不算 */
let going = false;
const go = (behavior: 'smooth' | 'instant') => {
    const el = strip.value!;
    const left = props.pages.findIndex((p) => p.id === at.value) * step(el);
    going = behavior === 'smooth' && Math.abs(left - el.scrollLeft) > 1;
    el.scrollTo({ left, behavior });
};
const scrolled = () => {
    // 滑到一半把紙關掉：紙還在往下收，剩下的捲動不算
    if (!strip.value) return;
    const id = nearest(strip.value);
    if (id === at.value) going = false;
    else if (id !== undefined && !going) {
        at.value = id;
        audio.play('tap');
    }
};
/** 滑過去的時候已經在那一頁了，不用再捲 */
watch(at, (id) => {
    if (nearest(strip.value!) !== id) go(still.matches ? 'instant' : 'smooth');
}, { flush: 'post' });
onMounted(() => go('instant'));

/** 打開的時候先只擺看得到的那一頁，等紙滑上來（秒）再一格擺一頁。一次全擺，慢的手機會頓一下 */
let wait = 0.35;
const laid = reactive(new Set<string>([at.value]));
let told = false;
const lay = (dt: number) => {
    if ((wait -= dt) > 0) return;
    const now = props.pages.findIndex((p) => p.id === at.value);
    const [next] = props.pages.map((p, i) => ({ id: p.id, far: Math.abs(i - now) })).filter((p) => !laid.has(p.id)).sort((a, b) => a.far - b.far);
    if (!next) onFrame.delete(lay);
    else if (told) laid.add(next.id);
    else emit('laying');
    told = !told;
};
onFrame.add(lay);
onUnmounted(() => onFrame.delete(lay));
</script>

<template>
    <div ref="strip" class="pages" @scroll.passive="scrolled" @touchstart.passive="going = false">
        <section v-for="p in pages" :key="p.id" class="leaf" :inert="p.id !== at"><slot v-if="p.id === at || laid.has(p.id)" :page="p" /></section>
    </div>
</template>
