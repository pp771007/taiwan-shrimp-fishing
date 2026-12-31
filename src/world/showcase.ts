/** 獎品的照片：直接拍模型。稱號是字，沒有照片 */
import * as THREE from 'three';
import type { RodId } from '../engine/balance.ts';
import type { FlairId } from '../engine/deeds.ts';
import { charmModel } from './charms.ts';
import { floatModel } from './floats.ts';
import { watchSample } from './hand.ts';
import { finish, framed, snapshot, studio, type Work } from './kit.ts';
import { rodSample } from './tackle.ts';

export type Shown = { kind: 'float'; id: FlairId<'float'> } | { kind: 'paint'; id: FlairId<'paint'>; rod: RodId } | { kind: 'charm'; id: Exclude<FlairId<'charm'>, 'plain'> } | { kind: 'watch'; id: FlairId<'watch'> };

/** 浮標又細又長：小圖裡拍胖一點才看得出是哪一支 */
const PLUMP = 1.5;
function model(what: Shown): THREE.Object3D {
    switch (what.kind) {
        case 'float': {
            const float = floatModel(what.id);
            // 底下那根鐵線不拍，不然浮標只剩一半大
            float.children.find((o) => o instanceof THREE.Mesh && o.material === finish('metal'))!.removeFromParent();
            float.scale.set(PLUMP, 1, PLUMP);
            float.rotation.z = -0.7;
            return float;
        }
        case 'paint': return rodSample(what.rod, what.id);
        case 'charm': {
            const charm = charmModel(what.id);
            charm.rotation.y = 0.35;
            return charm;
        }
        case 'watch': {
            const watch = watchSample(what.id);
            watch.rotation.set(1.05, 0.36, 0, 'XYZ');
            return watch;
        }
    }
}

export function* showcase(renderer: THREE.WebGLRenderer, env: THREE.Texture | null, what: Shown, size = 200): Work<Promise<string>> {
    const scene = studio(env);
    const it = model(what);
    scene.add(it);
    yield;
    it.updateWorldMatrix(true, true);
    const url = snapshot(renderer, scene, framed(new THREE.Box3().setFromObject(it, true)), size);
    it.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    return url;
}
