import { execSync } from 'node:child_process';
import vue from '@vitejs/plugin-vue';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// 設定裡顯示的版本：遊戲內容最後一次變動的時間。不用建置時間，只改文件的 commit 才不會叫玩家更新到一模一樣的東西。
// CI 要抓完整歷史（fetch-depth: 0），不然只看得到最後一個 commit。
const BUILD_INPUTS = ['index.html', 'src', 'public', 'vite.config.ts', 'package-lock.json'];
const gameVersion = execSync(`git log -1 --format=%cI -- ${BUILD_INPUTS.join(' ')}`, { encoding: 'utf8' }).trim();

/** import { BUILD_TIME } from 'virtual:build-info' */
function buildInfo(): Plugin {
    const id = 'virtual:build-info';
    const resolved = '\0' + id;
    return {
        name: 'build-info',
        resolveId: (source) => (source === id ? resolved : null),
        load: (file) => (file === resolved ? `export const BUILD_TIME = ${JSON.stringify(gameVersion)};` : null),
    };
}

export default defineConfig({
    // 相對網址：放在 GitHub Pages 的子路徑底下也找得到檔案
    base: './',
    plugins: [
        vue(),
        buildInfo(),
        VitePWA({
            // 新版先下載好等著，回到標題畫面才換（src/pwa.ts）
            registerType: 'prompt',
            injectRegister: false,
            manifest: false,
            workbox: {
                globPatterns: ['**/*'],
                globIgnores: ['og.png'],
                maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
            },
        }),
    ],
    build: {
        chunkSizeWarningLimit: 900,
        rolldownOptions: {
            output: {
                // three 自己一個檔：遊戲更新時不用重新下載引擎
                codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] },
            },
        },
    },
    test: { include: ['src/**/*.test.ts'] },
});
