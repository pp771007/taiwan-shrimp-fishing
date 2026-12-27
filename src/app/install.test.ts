import { expect, it } from 'vitest';

it('每種瀏覽器都講得出自己的裝法', async () => {
    Object.assign(globalThis, { window: { addEventListener: () => undefined } });
    const { installWay } = await import('./install.ts');
    const apple = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
    const android = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
    const cases = [
        [apple, true, 'apple'],
        [mac, true, 'apple'],
        [mac, false, 'mac'],
        [mac.replace('Version/26.0', 'Chrome/140.0.0.0'), false, 'menu'],
        [android, true, 'menu'],
        ['Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0', true, 'menu'],
        [`${apple.replace(' Version/26.0', '')} Line/15.1.0`, true, 'chat'],
        [android.replace('; K)', '; K; wv)'), true, 'chat'],
        ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0', false, 'other'],
    ] as const;
    for (const [ua, touch, way] of cases) expect(installWay(ua, touch), ua).toBe(way);
});
