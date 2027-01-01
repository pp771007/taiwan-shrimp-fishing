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
    return { stroll, go };
}

test('往旁邊推著不放：走一直線，鏡頭不會自己轉', () => {
    const { stroll, go } = facingWall();
    const start = go(0.02);
    expect(start.yaw).toBeCloseTo(0);
    stroll.steer(1, 0);
    const end = go(2);
    expect(end.x - start.x).toBeGreaterThan(4);
    expect(Math.abs(end.z - start.z)).toBeLessThan(0.05);
    expect(end.yaw).toBeCloseTo(start.yaw);
});

test('一邊走一邊轉鏡頭，搖桿的「上」馬上就是畫面的前面', () => {
    const { stroll, go } = facingWall();
    stroll.steer(1, 0);
    go(1);
    stroll.steer(0, 1);
    stroll.turn(90, 0, 'touch');
    const mid = go(0.2);
    const end = go(0.5);
    expect(end.x - mid.x).toBeGreaterThan(0.8);
    expect(Math.abs(end.z - mid.z)).toBeLessThan(0.05);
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

test('上下跟左右轉得一樣快，頭抬高也不會變慢', () => {
    const { stroll, go } = facingWall();
    const from = go(0.02);
    stroll.turn(0, -10, 'touch');
    const mid = go(0.02);
    stroll.turn(0, -10, 'touch');
    const to = go(0.02);
    expect(mid.pitch - from.pitch).toBeCloseTo(-Math.PI / 18);
    expect(to.pitch - mid.pitch).toBeCloseTo(-Math.PI / 18);
});

test('原地轉一圈、走到牆邊，鏡頭離人永遠一樣遠', () => {
    const { stroll } = facingWall();
    const want = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 0 };
    const far: number[] = [];
    for (const at of [{ x: -6.2, z: -3.2 }, { x: 0, z: 4.8 }, { x: 6.2, z: 0 }]) {
        Object.assign(stroll, { at });
        for (let i = 0; i < 72; i++) {
            stroll.turn(5, 0, 'touch');
            stroll.lens(1 / 60, true, want);
            far.push(want.pos.distanceTo(want.look));
        }
    }
    expect(Math.max(...far) - Math.min(...far)).toBeLessThan(1e-9);
});
