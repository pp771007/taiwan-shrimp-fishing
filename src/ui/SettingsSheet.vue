<script setup lang="ts">
import { computed, ref } from 'vue';
import { BUILD_TIME } from 'virtual:build-info';
import { apart, askInstall, inApp, installed, way } from '../app/install.ts';
import { fromCode, toCode } from '../app/save.ts';
import { useSession } from '../app/session.ts';
import { buzz, canVibrate, settings } from '../app/settings.ts';
import { newSave } from '../engine/game.ts';
import { checkForUpdate, edition, swapEdition } from '../pwa.ts';
import Icon from './Icon.vue';
import Paper from './Paper.vue';
import Words from './Words.vue';

const s = useSession();
/** 剛打開震動：震一下給他試。網頁問不到手機有沒有真的震，所以沒感覺要去哪裡開，也在這時候講 */
const tried = ref(false);
const TRY_MS = 300;
const tryBuzz = () => {
    tried.value = settings.vibrate;
    buzz(TRY_MS);
};
const page = ref<'main' | 'out' | 'in' | 'wipe' | 'install'>('main');
const copied = ref(false);
const code = ref('');
const bad = ref(false);
const typed = ref('');
const WIPE_WORD = '重來';
const mine = computed(() => toCode(s.game.snapshot()));
const version = new Date(BUILD_TIME).toLocaleString('zh-TW', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

const EDITION_SAY = { unknown: '檢查更新', asking: '檢查中', latest: '已是最新', offline: '連不上', ready: '更新', swapping: '更新中' } as const;

const copy = async (e: Event) => {
    const box = (e.currentTarget as HTMLElement).closest('.page')!.querySelector('textarea')!;
    try {
        await navigator.clipboard.writeText(mine.value);
    } catch {
        // 不給剪貼簿的瀏覽器走舊的辦法
        box.select();
        document.execCommand('copy');
    }
    copied.value = true;
};
const install = () => {
    if (!askInstall()) page.value = 'install';
};
/** 有進度才需要帶 */
const carry = computed(() => apart && s.game.save.me.name !== '');
const load = () => {
    const save = fromCode(code.value);
    bad.value = !save;
    if (save) s.replace(save);
};
const wipe = () => s.replace(newSave());
const inMatch = computed(() => s.game.match !== null);
/** 坐下之後就不能換了 */
const canDress = computed(() => (s.screen.value === 'title' || s.screen.value === 'counter') && s.game.save.me.name !== '');
</script>

<template>
    <Paper title="設定" icon="gear" look="switchbox">
        <template v-if="page === 'main'">
            <button v-if="canDress" class="line me" @click="s.toLook()"><img :src="s.face('me')" alt="" /><span class="label who">{{ s.game.save.me.name }}</span><span class="tape">換造型</span></button>
            <label class="line"><Icon name="music" /><span class="label">音樂</span><input v-model.number="settings.music" type="range" min="0" max="1" step="0.05" :style="{ '--v': settings.music }" /></label>
            <label class="line"><Icon name="sound" /><span class="label">音效</span><input v-model.number="settings.sound" type="range" min="0" max="1" step="0.05" :style="{ '--v': settings.sound }" @change="s.audio.play('nibble')" /></label>
            <label v-if="canVibrate" class="line"><Icon name="phone" /><span class="grow"><span class="label">震動</span></span><input v-model="settings.vibrate" type="checkbox" role="switch" @change="tryBuzz" /></label>
            <p v-if="tried && settings.vibrate" class="dim feel" role="status"><Words text="沒震？到手機的設定打開觸控震動，關掉靜音和省電。" /></p>
            <label class="line"><Icon name="leaf" /><span class="grow"><span class="label">省電畫面</span></span><input v-model="settings.saver" type="checkbox" role="switch" /></label>
            <button v-if="!inApp()" class="line go" :disabled="installed" @click="install">
                <Icon name="install" /><span class="grow"><span class="label">裝成 App</span></span><span class="tape">{{ installed ? '裝好了' : '安裝' }}</span>
            </button>
            <button v-if="!inMatch" class="line go" :disabled="edition === 'asking' || edition === 'swapping'" @click="edition === 'ready' ? swapEdition() : checkForUpdate()">
                <span :class="{ news: edition === 'ready' }"><Icon name="renew" /></span><span class="grow"><span class="label">版本</span><span class="dim when">{{ version }}</span></span><span class="tape" :class="{ hot: edition === 'ready' }" aria-live="polite">{{ EDITION_SAY[edition] }}</span>
            </button>
            <div v-if="!inMatch" class="saves">
                <button class="btn small" @click="page = 'out'">帶走存檔</button>
                <button class="btn small" @click="page = 'in'">放入存檔</button>
                <button class="btn small" @click="page = 'wipe'">從頭開始</button>
            </div>
            <p class="dim ver"><a href="fonts/LICENSE.txt" target="_blank" rel="noopener">字型授權</a></p>
        </template>

        <div v-else class="page">
            <template v-if="page === 'out'">
                <p><Words text="這一段就是你的進度，貼到另一台就能接著玩。" /></p>
                <textarea readonly rows="4" :value="mine" aria-label="存檔" />
                <button class="btn red big wide" @click="copy"><Icon v-if="copied" name="check" />{{ copied ? '複製好了' : '複製' }}</button>
            </template>
            <template v-else-if="page === 'in'">
                <p><Words text="貼上從另一台帶來的那一段。這台現在的進度會被蓋掉。" /></p>
                <textarea v-model="code" rows="4" aria-label="貼上存檔" autocomplete="off" spellcheck="false" @input="bad = false" />
                <p v-if="bad" class="short"><Words text="這不是完整的存檔，回去那台再複製一次。" /></p>
                <button class="btn red big wide" :disabled="!code.trim()" @click="load">換成這份</button>
            </template>
            <ol v-else-if="page === 'install'" class="steps">
                <li v-if="carry">
                    <span><Words :text="way === 'apple' || way === 'mac' ? 'App 裡的進度是分開的，先帶走。' : '換瀏覽器進度不會跟過去，先帶走。'" /></span>
                    <button class="btn small" @click="copy"><Icon v-if="copied" name="check" />{{ copied ? '複製好了' : '複製存檔' }}</button>
                    <textarea class="away" readonly tabindex="-1" aria-hidden="true" :value="mine" />
                </li>
                <template v-if="way === 'apple'">
                    <li><span>按瀏覽器的</span><b><Icon name="share" />分享</b><span class="dim">沒看到就先按 <Icon name="more" /></span></li>
                    <li><span>往下找</span><b><Icon name="toHome" />加入主畫面</b></li>
                </template>
                <li v-else-if="way === 'mac'"><span>螢幕最上面</span><b>檔案</b><b>加入 Dock 中</b></li>
                <li v-else-if="way === 'menu'"><span>從瀏覽器選單按</span><b>安裝</b><span>或</span><b>加到主畫面</b></li>
                <li v-else-if="way === 'chat'"><span>這裡裝不了，從選單</span><b><Icon name="more" />用瀏覽器開啟</b></li>
                <li v-else><span>這個瀏覽器裝不了，改用</span><b>Chrome</b><span>或</span><b>Edge</b></li>
                <li v-if="carry"><span>打開之後</span><b><Icon name="gear" />設定</b><b>放入存檔</b></li>
            </ol>
            <template v-else>
                <p><Words text="金幣、裝備、圖鑑、獎品全部歸零，救不回來。" /></p>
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
/* 翹板開關：開的時候按下去的那邊亮紅燈 */
input[role='switch'] { position: relative; width: 72px; height: 44px; margin: 0; appearance: none; border: 3px solid #f3efe0; border-radius: 5px; background: linear-gradient(90deg, #2a2724 50%, #57524a 50%); box-shadow: 0 0 0 1.5px #8b8671, 0 2px 4px rgb(0 0 0 / 0.35); transition: background 0.15s; }
input[role='switch']::before, input[role='switch']::after { content: ''; position: absolute; top: 50%; translate: -50% -50%; }
input[role='switch']::before { left: 25%; width: 3px; height: 15px; border-radius: 2px; background: #8d867a; }
input[role='switch']::after { left: 75%; width: 14px; height: 14px; border: 3px solid #d8d2c4; border-radius: 50%; }
input[role='switch']:checked { background: linear-gradient(90deg, #ff4a26 50%, #a11408 50%); }
input[role='switch']:checked::before { background: #fff; box-shadow: 0 0 8px #fff; }
input[role='switch']:checked::after { border-color: #d9705f; }
.feel { padding: 6px 0 8px; font-size: 16px; }
.line:is(.me, .go) { width: 100%; text-align: left; }
.go .tape { font-size: 18px; }
.go .hot { background: var(--grain), #ffd23f; }
.go .grow { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; }
.when { font-size: 14px; white-space: nowrap; }
/* 一步一格，要去找的那顆畫成鈕的樣子 */
.steps { display: grid; gap: 4px; margin: 0; padding: 0; list-style: none; counter-reset: step; }
.steps li { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 58px; padding: 9px 2px 9px 44px; border-bottom: 1px solid rgb(0 0 0 / 0.16); box-shadow: 0 1px rgb(255 255 255 / 0.45); counter-increment: step; }
.steps li::before { content: counter(step); position: absolute; top: 14px; left: 0; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; background: var(--red); color: #fff; font-size: 18px; }
.steps li:only-child { padding-left: 2px; }
.steps li:only-child::before { content: none; }
.steps b { display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px 6px; border-radius: 9px; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / 0.35); font-weight: 400; white-space: nowrap; }
.steps .icon { width: 26px; height: 26px; }
.steps .halo { display: none; }
.steps .dim { display: inline-flex; align-items: center; gap: 6px; font-size: 16px; }
.away { position: absolute; width: 1px; height: 1px; padding: 0; border: 0; opacity: 0; pointer-events: none; }
.me img { width: 46px; height: 46px; border: 3px solid #fff; background: #8fc4ee; box-shadow: 0 1px 3px rgb(0 0 0 / 0.4); object-fit: cover; }
.me .who { flex: 1; min-width: 0; font-size: 22px; }
.me .tape { font-size: 18px; }
.saves { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 14px; }
.saves .btn { flex: 1; white-space: nowrap; }
.ver { display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 14px; font-size: 14px; }
.ver a { display: inline-block; padding: 13px 4px; color: inherit; }
.page { display: grid; gap: 12px; }
textarea, .type input { width: 100%; padding: 10px; border: 2px solid #8b8671; border-radius: 3px; background: #fffef6; box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.18); font-size: 16px; line-height: 1.4; resize: none; user-select: text; -webkit-user-select: text; word-break: break-all; }
.type { display: grid; gap: 6px; }
</style>
