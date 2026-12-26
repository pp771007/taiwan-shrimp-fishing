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

async function original({ out, url }) {
    const cached = join(CACHE, `${out}.ttf`);
    if (!existsSync(cached)) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${url}: ${res.status}`);
        writeFileSync(cached, Buffer.from(await res.arrayBuffer()));
    }
    return readFileSync(cached);
}

const chars = usedChars();
for (const font of FONTS) {
    const { out, axes } = font;
    const woff2 = await subsetFont(await original(font), chars, { targetFormat: 'woff2', variationAxes: axes });
    writeFileSync(join(OUT, `${out}.woff2`), woff2);
    console.log(out, `${(woff2.length / 1024).toFixed(0)} KB`);
}
writeFileSync(join(import.meta.dirname, 'font-chars.txt'), chars, 'utf8');
console.log(`${[...chars].length} chars`);

// 玩家取的名字：介面字型補齊 Big5 常用的 5401 個字，切成小包，用到哪個字瀏覽器才抓哪一包。
// 內容跟介面用了哪些字無關，做過一次就不必重做；要重做就刪掉 public/fonts/name。
const NAMES = join(OUT, 'name');
const SLICE = 100;
if (!existsSync(NAMES)) {
    mkdirSync(NAMES);
    const big5 = new TextDecoder('big5');
    const common = [];
    for (let hi = 0xa4; hi <= 0xc6; hi++) {
        for (let lo = 0x40; lo <= 0xfe; lo++) {
            if ((lo > 0x7e && lo < 0xa1) || (hi === 0xc6 && lo > 0x7e)) continue;
            common.push(big5.decode(Uint8Array.of(hi, lo)));
        }
    }
    common.sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
    const font = await original(FONTS[0]);
    const hex = (ch) => ch.codePointAt(0).toString(16);
    const rules = ['/* 由 tools/build-fonts.mjs 產生 */'];
    let bytes = 0;
    for (let i = 0; i < common.length; i += SLICE) {
        const part = common.slice(i, i + SLICE);
        const file = `${i / SLICE}.woff2`;
        const woff2 = await subsetFont(font, part.join(''), { targetFormat: 'woff2' });
        writeFileSync(join(NAMES, file), woff2);
        bytes += woff2.length;
        rules.push(`@font-face { font-family: 'Shrimp UI'; src: url('/fonts/name/${file}') format('woff2'); font-display: swap; unicode-range: U+${hex(part[0])}-${hex(part.at(-1))}; }`);
    }
    writeFileSync(join(import.meta.dirname, '..', 'src', 'ui', 'name-font.css'), `${rules.join('\n')}\n`, 'utf8');
    console.log('name', `${rules.length - 1} 包，共 ${(bytes / 1024).toFixed(0)} KB`);
}
