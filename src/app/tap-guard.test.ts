import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TapGuard } from './tap-guard.ts';

let now = 0;
let frame: FrameRequestCallback = () => {};
beforeEach(() => {
    now = 1000;
    vi.stubGlobal('performance', { now: () => now });
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => ((frame = f), 1));
});
afterEach(() => vi.unstubAllGlobals());

// 手機卡住時，連點的第二下會拖到保護時間過了才處理，結果買到剛冒出來的票
it('連點的第二下，晚很久才處理到也不算', () => {
    const guard = new TapGuard();
    guard.hold(350);
    now = 1400;
    frame(now);
    now = 2000;
    expect(guard.blocks(1110)).toBe(true);
    expect(guard.blocks(1500)).toBe(true);
    expect(guard.blocks(1900)).toBe(false);
});
