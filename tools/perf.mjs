// 順不順：電腦全螢幕、慢的手機，各走一遍首頁 → 走路 → 照鏡子 → 看門外下雨 → 走到夾娃娃機 → 坐下 → 客人換位子 → 放蝦 → 下竿 → 上岸。有一段不夠順就以 1 結束。
// 用法：npm run perf。playwright 不在這個專案裡，裝在上一層資料夾；沒有的話 npm i --no-save playwright
import { chromium } from 'playwright';
import { createServer } from 'vite';

/** 一秒六十格是滿的，掉到這以下會動的字就看得出一頓一頓 */
const LEAST_FPS = 56;
/** 連掉三格以上，人就看得出頓一下 */
const STALL_MS = 50;
/** 太吃力的話遊戲會自己降解析度（一次開店頂多一兩回），量到一半調了就從頭量 */
const WATCH_MS = 4300;
const SCREENS = [
    { name: '電腦全螢幕', slow: 1, look: { viewport: { width: 1920, height: 1080 } } },
    { name: '慢的手機', slow: 4, look: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.6, hasTouch: true, isMobile: true } },
];
const STEPS = [
    ['首頁', () => {}],
    ['走路', () => {
        window.session.toSeats();
        window.session.world.stroll.go({ x: 2.9, z: -4 });
    }],
    ['照鏡子', () => {
        window.session.world.stroll.yaw = 0.1;
    }],
    // 站在門口看外面下最大的雨
    ['看雨', () => {
        window.session.rain = () => 1;
        window.session.world.stroll.go({ x: 0, z: 2.6 });
        window.session.world.stroll.yaw = Math.PI;
    }],
    // 盒子上的照片這時候才一張一張洗
    ['娃娃機', () => window.session.toClaw()],
    ['坐下', () => {
        window.session.toSeats();
        const { game } = window.session;
        window.session.sit([1, 2, 3, 7, 10].find((i) => !game.npcs.some((n) => n.seat.id === i)));
    }],
    // 你的線跨過去兩次，他站起來唸你、走去坐別的位子
    ['換位子', () => {
        const { game } = window.session;
        game.knocks.set(game.npcs.find((n) => !['uncle', 'him', 'her'].includes(n.id)).id, 2);
    }],
    // 跳過走過來那段，直接站定開始倒
    ['放蝦', () => {
        window.session.skipScold();
        const { world } = window.session;
        const { pour } = world;
        pour.stop();
        world.handle({ type: 'stock', ribbons: 0 });
        const { x, z } = pour.way.at(-1);
        Object.assign(pour.boss.root.position, { x, y: 0, z });
        pour.way = [];
    }],
    ['下竿', () => {
        const { game, world } = window.session;
        game.cast(world.aim.x, world.aim.z);
        for (const n of game.npcs) n.nextMs = 1000;
    }],
    ['上岸', () => {
        const { fishing } = window.session.game;
        fishing.catches = [{ species: 'male', g: 112 }];
        fishing.enter('landed', 0);
        window.session.land(fishing.catches);
    }],
];

const server = await createServer({ server: { port: 5231 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: process.platform === 'win32' ? ['--use-angle=d3d11'] : [] });
let bad = 0;
for (const { name, slow, look } of SCREENS) {
    const page = await (await browser.newContext(look)).newPage();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    const opened = () => page.waitForFunction('window.session && !document.getElementById("shutter")', null, { timeout: 60_000 });
    // 埠被別的程式借走的時候會自己換一個
    await page.goto(server.resolvedUrls.local[0]);
    await opened();
    // 有名字、有買時間的老客人，下次再來
    await page.evaluate(() => {
        const { game } = window.session;
        Object.assign(game.save, { ticketMs: 9e5, taught: ['cast', 'strike', 'fight'], ways: ['claw'] });
        game.save.me.name = '阿蝦';
        window.session.persist();
    });
    await page.reload();
    await opened();
    for (const [step, act] of STEPS) {
        const watching = page.evaluate(async (ms) => {
            const sharpness = () => window.session.world.ratio;
            let gaps = [];
            let worst = 0;
            let tuning = 0;
            let sharp = sharpness();
            let last = performance.now();
            let from = last;
            await new Promise((done) => {
                const f = () => {
                    const now = performance.now();
                    const gap = now - last;
                    last = now;
                    if (sharpness() !== sharp) {
                        sharp = sharpness();
                        tuning = Math.max(tuning, gap);
                        gaps = [];
                        from = now;
                    } else if (tuning && now - from < 200) tuning = Math.max(tuning, gap);
                    else {
                        gaps.push(gap);
                        worst = Math.max(worst, gap);
                    }
                    if (now - from < ms) requestAnimationFrame(f);
                    else done();
                };
                requestAnimationFrame(f);
            });
            return { fps: (gaps.length * 1000) / gaps.reduce((a, b) => a + b, 0), worst, sharp, tuning };
        }, WATCH_MS);
        await page.evaluate(act);
        const { fps, worst, sharp, tuning } = await watching;
        const ok = fps >= LEAST_FPS && worst < STALL_MS;
        if (!ok) bad++;
        if (step === '照鏡子' && !(await page.evaluate(() => window.session.world.mirror.live))) console.log('  這台太吃力，鏡子自己換成不會動的玻璃了');
        console.log(ok ? '✓' : '✗', `${name}・${step}`.padEnd(12), `每秒 ${fps.toFixed(1)} 格，最久一格 ${worst.toFixed(0)} 毫秒，解析度 ${sharp.toFixed(2)} 倍${tuning ? `（調整時頓了 ${tuning.toFixed(0)} 毫秒）` : ''}`);
    }
    await page.close();
}
await browser.close();
await server.close();
process.exit(bad ? 1 : 0);
