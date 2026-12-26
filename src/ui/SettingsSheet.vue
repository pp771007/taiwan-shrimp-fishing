<script setup lang="ts">
import { computed, ref } from 'vue';
import { BUILD_TIME } from 'virtual:build-info';
import { fromCode, toCode } from '../app/save.ts';
import { useSession } from '../app/session.ts';
import { canVibrate, settings } from '../app/settings.ts';
import { newSave } from '../engine/game.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';

const s = useSession();
const page = ref<'main' | 'out' | 'in' | 'wipe'>('main');
const copied = ref(false);
const code = ref('');
const bad = ref(false);
const typed = ref('');
const WIPE_WORD = '重來';
const mine = computed(() => toCode(s.game.snapshot()));
const version = new Date(BUILD_TIME).toLocaleString('zh-TW', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

const copy = async (e: Event) => {
    const box = (e.currentTarget as HTMLElement).parentElement!.querySelector('textarea')!;
    try {
        await navigator.clipboard.writeText(mine.value);
    } catch {
        // 不給剪貼簿的瀏覽器走舊的辦法
        box.select();
        document.execCommand('copy');
    }
    copied.value = true;
};
const load = () => {
    const save = fromCode(code.value);
    bad.value = !save;
    if (save) s.replace(save);
};
const wipe = () => s.replace(newSave());
const inMatch = computed(() => s.game.match !== null);
</script>

<template>
    <Paper title="設定" icon="gear" look="switchbox">
        <template v-if="page === 'main'">
            <label class="line"><Icon name="music" /><span class="label">音樂</span><input v-model.number="settings.music" type="range" min="0" max="1" step="0.05" :style="{ '--v': settings.music }" /></label>
            <label class="line"><Icon name="sound" /><span class="label">音效</span><input v-model.number="settings.sound" type="range" min="0" max="1" step="0.05" :style="{ '--v': settings.sound }" @change="s.audio.play('nibble')" /></label>
            <label v-if="canVibrate" class="line"><Icon name="phone" /><span class="grow"><span class="label">震動</span></span><input v-model="settings.vibrate" type="checkbox" role="switch" /></label>
            <label class="line"><Icon name="leaf" /><span class="grow"><span class="label">省電畫面</span></span><input v-model="settings.saver" type="checkbox" role="switch" /></label>
            <div v-if="!inMatch" class="saves">
                <button class="btn small" @click="page = 'out'">帶走存檔</button>
                <button class="btn small" @click="page = 'in'">放入存檔</button>
                <button class="btn small" @click="page = 'wipe'">從頭開始</button>
            </div>
            <p class="dim ver"><span>版本 {{ version }}</span><a href="fonts/LICENSE.txt" target="_blank" rel="noopener">字型授權</a></p>
        </template>

        <div v-else class="page">
            <template v-if="page === 'out'">
                <p>這一段就是你的進度，貼到另一台就能接著玩。</p>
                <textarea readonly rows="4" :value="mine" aria-label="存檔" />
                <button class="btn red big wide" @click="copy"><Icon v-if="copied" name="check" />{{ copied ? '複製好了' : '複製' }}</button>
            </template>
            <template v-else-if="page === 'in'">
                <p>貼上從另一台帶來的那一段。這台現在的進度會被蓋掉。</p>
                <textarea v-model="code" rows="4" aria-label="貼上存檔" autocomplete="off" spellcheck="false" @input="bad = false" />
                <p v-if="bad" class="short">這不是完整的存檔，回去那台再複製一次。</p>
                <button class="btn red big wide" :disabled="!code.trim()" @click="load">換成這份</button>
            </template>
            <template v-else>
                <p>金幣、裝備、圖鑑全部歸零，救不回來。</p>
                <label class="type">打「{{ WIPE_WORD }}」兩個字<input v-model="typed" type="text" autocomplete="off" /></label>
                <button class="btn red big wide" :disabled="typed.trim() !== WIPE_WORD" @click="wipe">從頭開始</button>
            </template>
            <button class="btn wide" @click="page = 'main'">回設定</button>
        </div>
    </Paper>
</template>

<style scoped>
.line { min-height: 60px; border-bottom: 1px solid rgb(0 0 0 / 0.16); box-shadow: 0 1px rgb(255 255 255 / 0.45); }
.line .icon { width: 36px; height: 36px; }
/* 擴大機的推桿：旁邊印著刻度 */
input[type='range'] { flex: 1; min-width: 0; height: 48px; margin: 0; appearance: none; background: repeating-linear-gradient(90deg, #5d5644 0 1.5px, transparent 1.5px calc((100% - 1.5px) / 10)) 50% 50% / calc(100% - 24px) 34px no-repeat; }
input[type='range']::-webkit-slider-runnable-track { height: 12px; border: 2px solid #6f6955; border-radius: 6px; background: linear-gradient(90deg, #ff5a2c calc(var(--v) * 100%), #1c1a18 0); box-shadow: 0 1px rgb(255 255 255 / 0.6); }
input[type='range']::-moz-range-track { height: 9px; border: 2px solid #6f6955; border-radius: 6px; background: linear-gradient(90deg, #ff5a2c calc(var(--v) * 100%), #1c1a18 0); }
input[type='range']::-webkit-slider-thumb { width: 24px; height: 40px; margin-top: -16px; appearance: none; border: 1.5px solid #26231f; border-radius: 4px; background: linear-gradient(90deg, #4c4740, #2d2a26 30% 44%, #fff 44% 56%, #2d2a26 56% 70%, #4c4740); box-shadow: 0 4px 5px rgb(0 0 0 / 0.45); }
input[type='range']::-moz-range-thumb { width: 22px; height: 38px; border: 1.5px solid #26231f; border-radius: 4px; background: linear-gradient(90deg, #4c4740, #2d2a26 30% 44%, #fff 44% 56%, #2d2a26 56% 70%, #4c4740); }
/* 翹板開關：開的時候按下去的那邊亮紅燈 */
input[role='switch'] { position: relative; width: 72px; height: 44px; margin: 0; appearance: none; border: 3px solid #f3efe0; border-radius: 5px; background: linear-gradient(90deg, #2a2724 50%, #57524a 50%); box-shadow: 0 0 0 1.5px #8b8671, 0 2px 4px rgb(0 0 0 / 0.35); transition: background 0.15s; }
input[role='switch']::before, input[role='switch']::after { content: ''; position: absolute; top: 50%; translate: -50% -50%; }
input[role='switch']::before { left: 25%; width: 3px; height: 15px; border-radius: 2px; background: #8d867a; }
input[role='switch']::after { left: 75%; width: 14px; height: 14px; border: 3px solid #d8d2c4; border-radius: 50%; }
input[role='switch']:checked { background: linear-gradient(90deg, #ff4a26 50%, #a11408 50%); }
input[role='switch']:checked::before { background: #fff; box-shadow: 0 0 8px #fff; }
input[role='switch']:checked::after { border-color: #d9705f; }
.saves { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 14px; }
.saves .btn { flex: 1; white-space: nowrap; }
.ver { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 14px; font-size: 14px; }
.ver a { display: inline-block; padding: 10px 4px; color: inherit; }
.page { display: grid; gap: 12px; }
textarea, .type input { width: 100%; padding: 10px; border: 2px solid #8b8671; border-radius: 3px; background: #fffef6; box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.18); font-size: 16px; line-height: 1.4; resize: none; user-select: text; -webkit-user-select: text; word-break: break-all; }
.type { display: grid; gap: 6px; }
</style>
