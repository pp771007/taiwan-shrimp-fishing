import js from '@eslint/js';
import vue from 'eslint-plugin-vue';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const noRandom = {
    selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']",
    message: '規則裡的亂數一律走 engine/rng.ts，收支模擬與測試才重現得出來。',
};
const noClock = {
    selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message: '規則裡的時間由外面傳進來。',
};

export default defineConfig(
    globalIgnores(['dist', '.scratch', 'public']),
    js.configs.recommended,
    tseslint.configs.recommended,
    vue.configs['flat/essential'],
    {
        files: ['**/*.vue'],
        languageOptions: { parserOptions: { parser: tseslint.parser }, globals: globals.browser },
        // 全是自己的元件，用大寫開頭跟原生標籤分得開
        rules: { 'vue/multi-word-component-names': 'off' },
    },
    {
        files: ['src/**/*.ts'],
        languageOptions: { globals: globals.browser },
    },
    {
        files: ['tools/**', '*.js', '*.ts'],
        languageOptions: { globals: { ...globals.node, ...globals.browser } },
    },
    {
        files: ['src/engine/**/*.ts'],
        rules: {
            'no-restricted-syntax': ['error', noRandom, noClock],
            'no-restricted-imports': ['error', { patterns: ['three', 'vue', '../ui/*', '../world/*', '../audio/*'] }],
        },
    },
);
