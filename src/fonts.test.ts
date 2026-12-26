/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { usedChars } from '../tools/font-chars.mjs';

// 缺字會安靜地換成系統字型；招牌是畫在貼圖上的，字型晚到也補不回來
it('畫面上用到的字，字型裡都有', () => {
    const packed = new Set(readFileSync('tools/font-chars.txt', 'utf8'));
    const missing = [...usedChars()].filter((ch) => !packed.has(ch));
    expect(missing, '跑 npm run font 重建 public/fonts').toEqual([]);
});
