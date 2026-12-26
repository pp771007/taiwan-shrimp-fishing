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
    <Paper title="設定" icon="gear">
        <template v-if="page === 'main'">
            <label class="line"><Icon name="music" /><span class="name">音樂</span><input v-model.number="settings.music" type="range" min="0" max="1" step="0.05" :style="{ '--v': settings.music }" /></label>
            <label class="line"><Icon name="sound" /><span class="name">音效</span><input v-model.number="settings.sound" type="range" min="0" max="1" step="0.05" :style="{ '--v': settings.sound }" @change="s.audio.play('nibble')" /></label>
            <label v-if="canVibrate" class="line"><Icon name="phone" /><span class="grow">震動</span><input v-model="settings.vibrate" type="checkbox" role="switch" /></label>
            <label class="line"><Icon name="leaf" /><span class="grow">省電畫面</span><input v-model="settings.saver" type="checkbox" role="switch" /></label>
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
.line { min-height: 56px; font-size: 19px; }
.line .icon { width: 34px; height: 34px; }
.name { min-width: 2.4em; white-space: nowrap; }
input[type='range'] { flex: 1; min-width: 0; height: 44px; margin: 0; appearance: none; background: none; }
input[type='range']::-webkit-slider-runnable-track { height: 14px; border: 2.5px solid #6b4327; border-radius: 8px; background: linear-gradient(90deg, #ffbf2b calc(var(--v) * 100%), #fffaf0 0); }
input[type='range']::-moz-range-track { height: 10px; border: 2.5px solid #6b4327; border-radius: 8px; background: linear-gradient(90deg, #ffbf2b calc(var(--v) * 100%), #fffaf0 0); }
input[type='range']::-webkit-slider-thumb { width: 30px; height: 30px; margin-top: -10px; appearance: none; border: 3px solid #5d0d08; border-radius: 50%; background: linear-gradient(#ff8468, #e8352a 60%); box-shadow: 0 2px 4px rgb(0 0 0 / 0.3); }
input[type='range']::-moz-range-thumb { width: 24px; height: 24px; border: 3px solid #5d0d08; border-radius: 50%; background: #e8352a; }
input[role='switch'] { position: relative; width: 66px; height: 36px; margin: 0; appearance: none; border: 2.5px solid #6b4327; border-radius: 20px; background: #d8cdb9; transition: background 0.15s; }
input[role='switch']::before { content: ''; position: absolute; top: 2px; left: 2px; width: 27px; height: 27px; border-radius: 50%; background: #fff; box-shadow: 0 2px 3px rgb(0 0 0 / 0.35); transition: transform 0.15s; }
input[role='switch']:checked { background: #24a06f; }
input[role='switch']:checked::before { transform: translateX(30px); }
.saves { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 14px; }
.saves .btn { flex: 1; white-space: nowrap; }
.ver { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 14px; font-size: 14px; }
.ver a { display: inline-block; padding: 10px 4px; color: inherit; }
.page { display: grid; gap: 12px; }
textarea, .type input { width: 100%; padding: 10px; border: 2.5px solid #b9966a; border-radius: 12px; background: #fff; font-size: 16px; line-height: 1.4; resize: none; user-select: text; -webkit-user-select: text; word-break: break-all; }
.type { display: grid; gap: 6px; }
</style>
