// 重做 public/fonts/：`npm run font`。新增的文字用到新的字就要跑（src/fonts.test.ts 會擋）。
// 授權（SIL OFL 1.1）與出處在 public/fonts/LICENSE.txt。子集算修改版，保留字名不能沿用，所以檔名與 CSS 名稱都另取。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import subsetFont from 'subset-font';
import { usedChars } from './font-chars.mjs';

const GF = 'https://raw.githubusercontent.com/google/fonts/main/ofl';
const FONTS = [
    { out: 'ui', url: `${GF}/lxgwmarkergothic/LXGWMarkerGothic-Regular.ttf` },
    { out: 'hand', url: `${GF}/lxgwwenkaitc/LXGWWenKaiTC-Bold.ttf` },
    { out: 'sign', url: `${GF}/notosanstc/NotoSansTC%5Bwght%5D.ttf`, axes: { wght: 900 } },
    { out: 'led', url: 'https://raw.githubusercontent.com/ACh-K/Cubic-11/main/fonts/ttf/Cubic_11.ttf' },
];
const OUT = join(import.meta.dirname, '..', 'public', 'fonts');
const CACHE = join(tmpdir(), 'shrimp-fonts');
mkdirSync(OUT, { recursive: true });
mkdirSync(CACHE, { recursive: true });

const chars = usedChars();
for (const { out, url, axes } of FONTS) {
    const cached = join(CACHE, `${out}.ttf`);
    if (!existsSync(cached)) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${url}: ${res.status}`);
        writeFileSync(cached, Buffer.from(await res.arrayBuffer()));
    }
    const woff2 = await subsetFont(readFileSync(cached), chars, { targetFormat: 'woff2', variationAxes: axes });
    writeFileSync(join(OUT, `${out}.woff2`), woff2);
    console.log(out, `${(woff2.length / 1024).toFixed(0)} KB`);
}
writeFileSync(join(import.meta.dirname, 'font-chars.txt'), chars, 'utf8');
console.log(`${[...chars].length} chars`);
