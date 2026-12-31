import * as THREE from 'three';
import { expect, it } from 'vitest';
import { frugal, rest } from './matrices.ts';

/** 場景 → 人（會動）→ 帽子（擺好就不動） */
function shop() {
    const scene = new THREE.Scene();
    const person = new THREE.Group();
    const hat = new THREE.Object3D();
    hat.position.y = 1;
    rest(hat);
    person.add(hat);
    scene.add(person);
    frugal(scene);
    scene.updateMatrixWorld();
    return { scene, person, hat };
}
const at = (o: THREE.Object3D) => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray();

it('不動的東西跟著會動的走', () => {
    const { scene, person, hat } = shop();
    person.position.x = 3;
    scene.updateMatrixWorld();
    expect(at(hat)).toEqual([3, 1, 0]);
});

it('藏起來的時候被搬走，再出現就在新的地方', () => {
    const { scene, person, hat } = shop();
    hat.visible = false;
    person.position.x = 5;
    scene.updateMatrixWorld();
    person.matrixAutoUpdate = false;
    hat.visible = true;
    scene.updateMatrixWorld();
    expect(at(hat)).toEqual([5, 1, 0]);
});
