// 每套字型只收用得到的字。介面字從 src 與 index.html 掃出來，招牌類的字型各自列在 tools/build-fonts.mjs。
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');

function* files(dir) {
    for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) yield* files(path);
        else if (/\.(ts|vue|css|html)$/.test(name) && !name.endsWith('.test.ts')) yield path;
    }
}

/** 註解裡的字不會出現在畫面上 */
const stripComments = (text) =>
    text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

export function usedChars() {
    const found = new Set(ASCII);
    for (const path of [...files(join(ROOT, 'src')), join(ROOT, 'index.html')]) {
        for (const ch of stripComments(readFileSync(path, 'utf8'))) if (ch.codePointAt(0) > 127) found.add(ch);
    }
    return [...found].sort().join('');
}
