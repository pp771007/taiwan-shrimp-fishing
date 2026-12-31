/**
 * 每一格要算「每個東西現在在哪」。three 是全部重算一遍；店裡一千多個東西，會動的不到一成，慢的手機光這樣就要兩毫秒。
 * 這裡只算看得到的，加上 `rest` 標起來不會動的不重算
 */
import * as THREE from 'three';

const plain = THREE.Object3D.prototype.updateMatrixWorld;

function refresh(o: THREE.Object3D, force: boolean): void {
    if (!o.visible) {
        // 先欠著，看得到的那一格再補算
        if (force) o.matrixWorldNeedsUpdate = true;
        return;
    }
    // 相機之類有自己的算法
    if (o.updateMatrixWorld !== plain) return o.updateMatrixWorld(force);
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (o.matrixWorldNeedsUpdate || force) {
        if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
        else o.matrixWorld.copy(o.matrix);
        o.matrixWorldNeedsUpdate = false;
        force = true;
    }
    for (const child of o.children) refresh(child, force);
}

/** 這個場景改成只算看得到的 */
export function frugal(scene: THREE.Scene): void {
    rest(scene);
    scene.updateMatrixWorld = (force = false) => {
        if (scene.matrixWorldNeedsUpdate) force = true;
        scene.matrixWorldNeedsUpdate = false;
        for (const child of scene.children) refresh(child, force);
    };
}

/** 擺好就不會再動的：只算這一次。它裡面的東西照樣可以動 */
export function rest(...list: readonly THREE.Object3D[]): void {
    for (const o of list) {
        o.updateMatrix();
        o.matrixAutoUpdate = false;
        o.matrixWorldNeedsUpdate = true;
    }
}
