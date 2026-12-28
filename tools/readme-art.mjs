// 重做對外的圖（README 用的 docs/readme/、分享連結用的 public/og.jpg）：先開 `npm run dev`，再 `node tools/readme-art.mjs [圖名…]`。
// 人、蝦子、圖示都從遊戲裡現場拍，材質用 skin.css 那一套，改了長相重跑就跟上。
// 要有 playwright 與 ffmpeg；遊戲帶的字型只有畫面用到的字，這裡改用 `npm run font` 下載下來的完整字型。
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, '..', 'docs', 'readme');
const FONTS = join(tmpdir(), 'shrimp-fonts');
const TMP = join(tmpdir(), 'shrimp-readme');
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });
/** README 在手機上只有三百多寬，字照這個寬度排才看得清楚 */
const WIDE = 640;
const SCALE = 2;
const only = process.argv.slice(2);
const wanted = (name) => !only.length || only.includes(name);

const CSS = `
@font-face { font-family: 'Shrimp UI'; src: url('/__font/ui.ttf'); }
@font-face { font-family: 'Shrimp Hand'; src: url('/__font/hand.ttf'); }
@font-face { font-family: 'Shrimp Sign'; src: url('/__font/sign.ttf'); font-weight: 100 900; }
@font-face { font-family: 'Shrimp LED'; src: url('/__font/led.ttf'); }
html, body { overflow: visible !important; background: transparent !important; }
canvas, #app { visibility: hidden; }
.art { position: absolute; top: 0; left: 0; z-index: 999; width: ${WIDE}px; color: var(--ink); font-family: 'Shrimp UI'; line-height: 1.3; }
.art * { box-sizing: border-box; }
.art h2 { font-family: 'Shrimp Sign'; font-weight: 900; }
.art .icon { filter: drop-shadow(0 3px 3px rgb(0 0 0 / .3)); }

/* 進場燈箱 */
.door { display: grid; place-items: center; width: 420px; height: 112px; padding: 6px; }
.door .btn { width: 400px; min-height: 98px; font-size: 40px; font-weight: 900; letter-spacing: .16em; text-indent: .16em; }
.door .btn::before { border-width: 13px; }
.door .btn::after { inset: 18px; }
.bulbs { --on: radial-gradient(circle, #fff 0 1.6px, #ffc21f 2.4px 3.6px, rgb(255 170 20 / .35) 4.2px, transparent 6px); position: absolute; inset: 0; background: var(--on) 0 0 / 26px 13px repeat-x, var(--on) 13px 100% / 26px 13px repeat-x, var(--on) 0 13px / 13px 26px repeat-y, var(--on) 100% 0 / 13px 26px repeat-y; }
.bulbs.b { background-position: 13px 0, 0 100%, 0 0, 100% 13px; }

/* 黃紙板 */
.plate-y { padding: 26px 24px 28px; border: 9px solid #c9a94f; border-radius: 10px; background: var(--grain), #f8d428; box-shadow: inset 0 0 0 3px var(--red); }
.plate-y > h2, .album > h2, .wallp > h2 { margin: 0 0 18px; font-size: 40px; line-height: 1.1; text-align: center; letter-spacing: .08em; }
.plate-y > h2 { color: var(--red); }
.steps { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.step { position: relative; padding: 12px 14px 14px; background: var(--grain), #fffdf2; clip-path: polygon(0 4px, 34% 0, 70% 3px, 100% 0, calc(100% - 3px) 48%, 100% calc(100% - 4px), 60% 100%, 25% calc(100% - 3px), 3px 100%, 1px 50%); }
.step svg.pond { display: block; width: 100%; height: 168px; border-radius: 6px; background: #16614f; }
.step b { display: block; margin-top: 10px; color: var(--red); font-family: 'Shrimp Sign'; font-size: 30px; font-weight: 900; line-height: 1.15; }
.step p { margin: 4px 0 0; font-size: 22px; line-height: 1.32; text-wrap: balance; }
.step i { position: absolute; top: 20px; left: 22px; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; background: var(--red); color: #fff; font: 900 24px 'Shrimp Sign'; }

/* 高手榜 */
.honorp { position: relative; padding: 0 54px 24px; background: var(--grain), #f7cf2e; }
.honorp::before, .honorp::after { position: absolute; top: 0; bottom: 0; display: grid; place-items: center; width: 42px; padding-top: 88px; background: var(--grain), #1a3fa0; color: #ffe27a; font: 26px 'Shrimp Hand'; letter-spacing: .7em; writing-mode: vertical-rl; }
.honorp::before { content: '竿竿不落空'; right: 0; }
.honorp::after { content: '蝦蝦有緣來'; left: 0; }
.honorp h2 { position: relative; z-index: 1; margin: 0 -54px 18px; padding: 15px 0 17px; background: var(--grain), var(--red); color: #ffe27a; font: 44px 'Shrimp Hand'; letter-spacing: .24em; text-align: center; text-indent: .24em; text-shadow: 0 3px #6d0805; }
.rivals { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 16px; }
.rival { display: grid; grid-template-columns: 92px 1fr; align-items: center; gap: 0 11px; }
.pics { display: flex; justify-content: center; }
.pics img { width: 88px; height: 98px; border: 4px solid #fff; background: #a9cfe8; box-shadow: 0 2px 4px rgb(80 30 0 / .5); object-fit: cover; object-position: 50% 20%; rotate: -1.6deg; }
.pics img:not(:only-child) { width: 60px; height: 74px; }
.pics img + img { margin-left: -20px; translate: 0 16px; rotate: 3deg; }
.rival:nth-child(even) .pics img:only-child { rotate: 1.8deg; }
.rival strong { display: block; font: 31px/1.15 'Shrimp Hand'; }
.rival small { display: block; color: #7a4a1c; font-size: 19px; line-height: 1.2; text-wrap: balance; }
.rival q { position: relative; grid-column: 1 / -1; margin-top: 12px; padding: 7px 14px 8px; border: 2.6px solid var(--ink); border-radius: 18px 22px 17px 24px; background: #fff; font-size: 21px; line-height: 1.3; text-wrap: balance; quotes: none; }
.rival q::before { content: ''; position: absolute; top: -13px; left: 40px; width: 18px; height: 18px; border: solid var(--ink); border-width: 2.6px 0 0 2.6px; background: #fff; rotate: 45deg; clip-path: polygon(-20% -20%, 120% -20%, -20% 120%); }

/* 磁磚牆上的照片 */
.wallp { padding: 26px 20px 24px; background: linear-gradient(rgb(255 255 255 / .5) 2px, transparent 2px) 0 0 / 32px 32px, linear-gradient(90deg, rgb(255 255 255 / .5) 2px, transparent 2px) 0 0 / 32px 32px, linear-gradient(120deg, #49abb5, #2f8d9d); }
.wallp > h2 { color: #fff; --o: #0f4550; }
.shots { display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px 10px; }
.shot { padding: 7px 7px 6px; background: #fffdf4; box-shadow: 0 4px 8px rgb(0 30 40 / .45); text-align: center; }
.shot:nth-child(3n) { rotate: 1.6deg; }
.shot:nth-child(3n + 1) { rotate: -1.4deg; }
.shot b { display: block; overflow: hidden; background: radial-gradient(circle at 50% 40%, #d8f0ee, #8cc7cb); }
.shot img { display: block; width: 100%; aspect-ratio: 1; scale: 1.14; }
.shot.none img { filter: brightness(0) opacity(.72); }
.shot span { display: block; margin-top: 5px; font-size: 20px; line-height: 1.15; white-space: nowrap; }

/* 大頭貼本 */
.album { padding: 22px 20px 24px; background: linear-gradient(90deg, rgb(255 255 255 / .4) 50%, transparent 0) 0 0 / 26px 26px, linear-gradient(rgb(255 255 255 / .4) 50%, transparent 0) 0 0 / 26px 26px, #ffc3d2; }
.album > h2 { color: #fff; --o: #c22a5b; }
.stick { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px 10px; }
.stick img { display: block; width: 100%; aspect-ratio: 1; border: 5px solid #fff; border-radius: 11px; background: #8fc4ee; box-shadow: 0 3px 6px rgb(120 20 60 / .4); }
.stick img:nth-child(4n) { background: #ffe08a; rotate: 2deg; }
.stick img:nth-child(4n + 2) { background: #a8dfc0; rotate: -2deg; }
`;

const browser = await chromium.launch({ args: ['--use-angle=d3d11'] });
async function open(viewport, scale = SCALE, more = {}) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale, ...more });
    page.on('pageerror', (e) => console.error('ERR', e.message));
    await page.route('**/__font/*', (r) => r.fulfill({ body: readFileSync(join(FONTS, r.request().url().split('/').pop())), contentType: 'font/ttf' }));
    await page.goto('http://localhost:5210/');
    await page.waitForFunction('window.session && !document.getElementById("shutter")', null, { timeout: 40000 });
    return page;
}
const webp = (from, name, quality = 86) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', from, '-c:v', 'libwebp', '-quality', String(quality), join(OUT, `${name}.webp`)]);

// ------ 店裡全景當招牌
async function hero() {
    const page = await open({ width: 1200, height: 560 }, 1.5);
    await page.addStyleTag({ content: '#app { visibility: hidden !important; }' });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: join(TMP, 'hero.png') });
    webp(join(TMP, 'hero.png'), 'hero', 84);
    await page.setViewportSize({ width: 1200, height: 630 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(import.meta.dirname, '..', 'public', 'og.jpg'), type: 'jpeg', quality: 84, scale: 'css' });
    await page.close();
}

// ------ 真的釣一隻。哪一隻來是指定的，其他都照規則玩
async function play() {
    const size = { width: 390, height: 844 };
    const born = Date.now();
    const page = await open(size, SCALE, { recordVideo: { dir: TMP, size } });
    await page.evaluate(async () => {
        const { COLOR_CHANCE, speciesOf } = await import('/src/engine/balance.ts');
        const s = window.session;
        const { save, fishing: f } = s.game;
        save.me.name = '阿蝦';
        s.syncMe();
        Object.assign(save, { ticketMs: 9e5, coins: 2200, taught: ['cast', 'jig', 'strike', 'fight'] });
        save.stats.caught = 30;
        s.game.duelAt = s.game.blackoutAt = 1e12;
        const { chance, weighted } = f.rng;
        f.rng.chance = (p) => p === COLOR_CHANCE || chance.call(f.rng, p);
        f.rng.weighted = (list, w) => list.find((x) => x.id === 'gold') ?? weighted.call(f.rng, list, w);
        const bite = f.startBite.bind(f);
        f.startBite = () => {
            bite();
            f.hooked = [speciesOf('female')];
            f.script = [{ kind: 'nibble', ms: 1100, amp: 1, dir: 1 }, { kind: 'rest', ms: 500, amp: 1, dir: 1 }, { kind: 'take', ms: 3000, amp: 1, dir: 1 }];
        };
        const splash = f.splashDown.bind(f);
        f.splashDown = () => {
            splash();
            f.waitLeft = 1200;
        };
        s.sit([1, 2, 3].find((i) => !s.game.npcs.some((n) => n.seat.id === i)) ?? 7);
    });
    await page.waitForTimeout(2200);
    const from = (Date.now() - born) / 1000;
    const { mouse } = page;
    await mouse.move(150, 600);
    await mouse.down();
    await mouse.move(205, 565, { steps: 26 });
    await page.waitForTimeout(400);
    await mouse.up();
    let down = false;
    const hold = async (on) => {
        if (on !== down) await (on ? mouse.down() : mouse.up());
        down = on;
    };
    for (let phase = ''; phase !== 'landed'; await page.waitForTimeout(30)) {
        const now = await page.evaluate(() => {
            const { phase, beat, beatT, fight } = window.session.game.fishing;
            return { phase, ate: beat?.kind === 'take' && beatT > 750, red: fight?.red };
        });
        ({ phase } = now);
        if (phase === 'bite' && now.ate) await hold(true);
        if (phase === 'fight') await hold(!now.red);
        if (phase === 'busy') throw new Error('沒釣到，再跑一次');
    }
    await hold(false);
    await page.waitForTimeout(1900);
    const to = (Date.now() - born) / 1000;
    const film = page.video();
    await page.close();
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(from), '-to', String(to), '-i', await film.path(), '-vf', 'fps=14,scale=320:-2:flags=lanczos', '-loop', '0', '-c:v', 'libwebp_anim', '-quality', '62', '-compression_level', '6', join(OUT, 'play.webp')]);
}

/** 水面、浮標、手勢 */
const pond = (inner) => `<svg class="pond" viewBox="0 0 270 168" preserveAspectRatio="xMidYMid slice"><defs><clipPath id="up"><path d="M0 0h270v77H0z"/></clipPath><linearGradient id="w" x2="0" y2="1"><stop stop-color="#2f9d80"/><stop offset="1" stop-color="#0f4f42"/></linearGradient></defs><rect width="270" height="168" fill="url(#w)"/><rect width="270" height="44" fill="#cfe5dc"/><path d="M0 0h270v28H0z" fill="#1f7f56"/><path d="M0 44q22-7 45 0t45 0 45 0 45 0 45 0 45 0" fill="none" stroke="#fff" stroke-width="3" opacity=".7"/>${inner}</svg>`;
const float = (x, y, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt})" stroke="#2a1d18" stroke-width="2.6"><path d="M0-60v-14" stroke-width="3"/><rect x="-7" y="-62" width="14" height="17" fill="#ff4a2c"/><rect x="-7" y="-45" width="14" height="13" fill="#fff6d8"/><rect x="-7" y="-32" width="14" height="13" fill="#ff9d2e"/><rect x="-7" y="-19" width="14" height="13" fill="#fff6d8"/><path d="M-7-6h14c4 16 1 30-7 38-8-8-11-22-7-38z" fill="#1c7a35"/></g>`;
const ripple = (x, y, k = 1) => `<g fill="none" stroke="#fff" stroke-width="3"><ellipse cx="${x}" cy="${y}" rx="${22 * k}" ry="${7 * k}"/><ellipse cx="${x}" cy="${y}" rx="${38 * k}" ry="${12 * k}" opacity=".55"/></g>`;
const arrow = (d, tip) => `<path d="${d}" fill="none" stroke="#2a1d18" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${tip}" fill="none" stroke="#2a1d18" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#ffd94a" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/><path d="${tip}" fill="none" stroke="#ffd94a" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>`;
/** 手指按著的那一圈；拉的時候從竿尾到水面的線，連著浮標 */
const press = (x, y) => `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#fff" stroke-width="5"/>`;
const line = (x, color, w) => `<path d="M${x}-4v112" stroke="#2a1d18" stroke-width="${w + 5}"/><path d="M${x}-4v112" stroke="${color}" stroke-width="${w}"/><g transform="translate(${x} 72) scale(.72)">${float(0, 0)}</g>`;
const STEPS = [
    ['丟下去', '拖到想釣的地方，放開', (hand) => `${ripple(176, 86)}<circle cx="176" cy="86" r="17" fill="none" stroke="#fff04d" stroke-width="4"/>${arrow('M92 140Q112 104 146 98', 'M130 88l17 10-11 15')}${hand(66, 104)}`],
    ['盯著浮標', '抖兩下是在試，沉下去停住才是真的吃了', () => `${float(92, 62, 7)}${ripple(92, 74)}<path d="M66 40l-9-7M118 38l9-8" stroke="#2a1d18" stroke-width="4" stroke-linecap="round"/><g opacity=".3">${float(196, 122)}</g><g clip-path="url(#up)">${float(196, 122)}</g>${ripple(196, 76, 1.15)}`],
    ['沉下去就按住', '慢了牠就跑了', (hand) => `<g opacity=".3">${float(104, 122)}</g><g clip-path="url(#up)">${float(104, 122)}</g>${ripple(104, 76, 1.15)}${press(211, 90)}${hand(172, 80)}`],
    ['線紅就放', '變白了再按住拉', (hand) => `${line(104, '#fff', 5)}${ripple(104, 108)}${press(41, 100)}${hand(2, 90)}${line(182, '#ff3b22', 9)}${ripple(182, 108)}${hand(190, 90)}`],
];

async function panels() {
    const page = await open({ width: 900, height: 900 });
    await page.addStyleTag({ content: CSS });
    const art = await page.evaluate(async () => {
        const { portrait } = await import('/src/world/people.ts');
        const { photograph } = await import('/src/world/shrimp.ts');
        const { RIVALS, SPECIES } = await import('/src/engine/balance.ts');
        const { PLAIN } = await import('/src/engine/look.ts');
        const { ICONS } = await import('/src/ui/icons.ts');
        const { renderer, scene } = window.session.world;
        const FACES = [
            { hair: 'bob', hairColor: 1, eyes: 'lash', eyeColor: 1, brow: 'arch', nose: 'tiny', skin: 1, top: 'tee', topColor: 6, shape: 'oval' },
            { hair: 'spiky', hairColor: 3, eyes: 'fierce', brow: 'angry', mouth: 'fang', mark: 'plaster', skin: 3, top: 'vest', topColor: 1, shape: 'heart' },
            { hair: 'perm', eyes: 'droop', brow: 'thick', nose: 'wide', mouth: 'grin', glasses: 'round', top: 'flower', topColor: 2, shape: 'chubby' },
            { hair: 'twin', hairColor: 5, eyes: 'star', eyeColor: 5, brow: 'short', nose: 'tiny', mouth: 'cat', mark: 'rosy', skin: 0, top: 'stripe', topColor: 8 },
            { hair: 'none', eyes: 'slim', brow: 'thick', nose: 'wide', beard: 'full', skin: 4, top: 'vest', topColor: 0, shape: 'square', mark: 'wrinkle' },
            { hair: 'braid', hairColor: 6, eyes: 'big', eyeColor: 3, brow: 'soft', mouth: 'tongue', mark: 'freckle', skin: 0, top: 'waders', topColor: 9, shape: 'round' },
            { hair: 'quiff', eyes: 'almond', brow: 'flat', nose: 'high', mouth: 'smirk', beard: 'goatee', skin: 5, top: 'jacket', topColor: 3, shape: 'oval' },
            { hair: 'long', hairColor: 1, eyes: 'sleepy', brow: 'worry', mouth: 'pout', nose: 'tiny', skin: 1, top: 'tee', topColor: 7, shape: 'heart' },
            { hair: 'short', eyes: 'smile', brow: 'thick', mouth: 'grin', hat: 'bamboo', skin: 3, top: 'tee', topColor: 4, shape: 'square', nose: 'long', mouthSize: 0.7 },
            { hair: 'wolf', hairColor: 9, eyes: 'almond', eyeColor: 4, brow: 'flat', mouth: 'flat', nose: 'high', skin: 1, top: 'jacket', topColor: 1, shape: 'oval' },
            { hair: 'bun', eyes: 'dot', brow: 'soft', mouth: 'open', mark: 'shy', skin: 6, top: 'stripe', topColor: 10, shape: 'chubby' },
            { hair: 'side', hairColor: 4, eyes: 'droop', brow: 'thick', mouth: 'smile', beard: 'mustache', glasses: 'square', skin: 2, top: 'team', topColor: 5, shape: 'square', mark: 'wrinkle' },
        ];
        const HIDDEN = 3;
        /** 全部用同一台相機拍，要一張拍完再拍下一張 */
        const each = async (list, take) => {
            const out = [];
            for (const [i, x] of list.entries()) out.push(await take(x, i));
            return out;
        };
        return {
            hand: ICONS.hand,
            shrimp: await photograph(renderer, scene.environment, 'male', 420),
            rivals: await each(RIVALS, async (r) => ({ ...r, faces: await each(r.id === 'couple' ? ['him', 'her'] : [r.id], (id) => portrait(renderer, id, 260)) })),
            species: await each(SPECIES, async (x, i) => ({ name: i < SPECIES.length - HIDDEN ? x.name : '？？？', none: i >= SPECIES.length - HIDDEN, url: await photograph(renderer, scene.environment, x.id, 260) })),
            faces: await each(FACES, (f) => portrait(renderer, { ...PLAIN, ...f }, 260, 'face')),
        };
    });
    const hand = (x, y) => `<g transform="translate(${x} ${y}) scale(1.45)"><g stroke="#fff" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">${art.hand}</g>${art.hand}</g>`;
    const shots = {
        enter: `<div class="door"><span class="btn red"><i class="bulbs"></i>進場開釣</span></div>`,
        howto: `<div class="plate-y"><h2>怎麼釣</h2><div class="steps">${STEPS.map(([name, text, draw], i) => `<div class="step">${pond(draw(hand, art.shrimp))}<i>${i + 1}</i><b>${name}</b><p>${text}</p></div>`).join('')}</div></div>`,
        rivals: `<div class="honorp"><h2>高手榜</h2><div class="rivals">${art.rivals.map((r) => `<div class="rival"><span class="pics">${r.faces.map((u) => `<img src="${u}">`).join('')}</span><span><strong>${r.name}</strong><small>${r.title}</small></span><q>${r.line}</q></div>`).join('')}</div></div>`,
        shrimps: `<div class="wallp"><h2 class="sign">池底有什麼</h2><div class="shots">${art.species.map((x) => `<div class="shot${x.none ? ' none' : ''}"><b><img src="${x.url}"></b><span>${x.name}</span></div>`).join('')}</div></div>`,
        faces: `<div class="album"><h2 class="sign">先拍張大頭貼</h2><div class="stick">${art.faces.map((u) => `<img src="${u}">`).join('')}</div></div>`,
    };
    for (const [name, html] of Object.entries(shots)) {
        if (!wanted(name)) continue;
        await page.evaluate((h) => { document.querySelector('.art')?.remove(); document.body.insertAdjacentHTML('beforeend', `<div class="art">${h}</div>`); }, html);
        await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.querySelectorAll('.art img')].map((i) => i.decode())); const box = document.querySelector('.art > *'); box.style.height = `${Math.ceil(box.getBoundingClientRect().height)}px`; });
        await page.waitForTimeout(500);
        const take = (file) => page.locator('.art > *').screenshot({ path: join(TMP, file), omitBackground: true });
        await take(`${name}.png`);
        if (name !== 'enter') {
            webp(join(TMP, `${name}.png`), name);
            continue;
        }
        // 燈泡會跑：兩格輪流
        await page.evaluate(() => document.querySelector('.bulbs').classList.add('b'));
        await take('enter2.png');
        writeFileSync(join(TMP, 'bulbs.txt'), ['enter.png', 'enter2.png', 'enter.png'].map((f) => `file '${f}'\nduration 0.45`).join('\n'));
        execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(TMP, 'bulbs.txt'), '-frames:v', '2', '-loop', '0', '-c:v', 'libwebp_anim', '-quality', '88', join(OUT, 'enter.webp')]);
    }
    await page.close();
}

await Promise.all([wanted('hero') && hero(), panels()]);
// 錄影的時候不要有別的畫面搶
if (wanted('play')) await play();
await browser.close();
rmSync(TMP, { recursive: true });
