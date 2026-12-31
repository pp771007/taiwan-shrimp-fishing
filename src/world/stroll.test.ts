import * as THREE from 'three';
import { beforeAll, expect, test, vi } from 'vitest';
import { Stroll } from './stroll.ts';

/** 測試裡沒有畫面：牌子的圖畫到空氣裡 */
beforeAll(() => {
    const pen: object = new Proxy(() => pen, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : pen), set: () => true, apply: () => pen });
    vi.stubGlobal('Path2D', class {});
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
});

const camera = new THREE.PerspectiveCamera();
/** 站在後面那條走道上，看著後牆：沿著走道走就是往左右推 */
function facingWall(): { stroll: Stroll; go: (secs: number) => { x: number; z: number; yaw: number; pitch: number } } {
    const stroll = new Stroll();
    stroll.enter('counter');
    const want = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0 };
    const go = (secs: number) => {
        for (let i = 0; i < secs * 60; i++) {
            stroll.tick(1 / 60, i / 60, () => true, camera);
            stroll.lens(1 / 60, true, want);
        }
        const { x, z } = want.look;
        const back = want.pos.clone().sub(want.look);
        return { x, z, yaw: Math.atan2(back.x, back.z), pitch: Math.atan2(back.y, Math.hypot(back.x, back.z)) };
    };
    // 剛離開櫃台是沿著走道看，手指往左滑 90 點就是往左轉 90 度
    stroll.turn(-90, 0, 'touch');
    stroll.release();
    // 過了「自己轉過就不搶」那兩秒
    go(2.2);
    return { stroll, go };
}

test('往旁邊推著不放：沿著走道走一直線，鏡頭跟到背後就停', () => {
    const { stroll, go } = facingWall();
    const start = go(0.02);
    expect(start.yaw).toBeCloseTo(0, 1);
    stroll.steer(1, 0);
    const end = go(2);
    expect(end.x - start.x).toBeGreaterThan(4);
    expect(Math.abs(end.z - start.z)).toBeLessThan(0.05);
    // 差不到 asin(0.4 / 1.28) 就不轉了
    expect(Math.abs(end.yaw + Math.PI / 2)).toBeLessThan(0.33);
});

test('鏡頭轉過去以後，拇指從右邊移到上面，就是往現在的前面走', () => {
    const { stroll, go } = facingWall();
    stroll.steer(1, 0);
    const mid = go(1.6);
    for (let a = 0; a <= 1; a += 0.1) {
        stroll.steer(Math.cos((a * Math.PI) / 2), Math.sin((a * Math.PI) / 2));
        go(1 / 60);
    }
    stroll.steer(0, 1);
    const end = go(0.4);
    expect(end.x - mid.x).toBeGreaterThan(0.8);
    // 鏡頭離正後面還差一點點，照畫面的前面走就會斜一點
    expect(Math.abs(end.z - mid.z)).toBeLessThan(0.45);
});

test('自己剛轉過鏡頭，走起來不搶；往後退也不會整間店甩過來', () => {
    const { stroll, go } = facingWall();
    stroll.turn(1, 0, 'touch');
    stroll.release();
    const { yaw } = go(0.02);
    stroll.steer(1, 0);
    expect(go(1).yaw).toBeCloseTo(yaw, 1);
    const other = facingWall();
    const before = other.go(0.02);
    other.stroll.steer(0, -1);
    expect(other.go(0.5).yaw).toBeCloseTo(before.yaw, 1);
});

test('往右滑就往右看，往上滑就往上看', () => {
    const { stroll, go } = facingWall();
    const from = go(0.02);
    stroll.turn(30, -20, 'touch');
    const to = go(0.02);
    // 看向後牆時右手邊是 +x；`yaw`、`pitch` 是鏡頭在人的哪一邊，往右看鏡頭就繞到左邊
    expect(to.yaw).toBeCloseTo(from.yaw - Math.PI / 6);
    expect(to.pitch).toBeLessThan(from.pitch);
});
