import * as THREE from 'three';
import { expect, test } from 'vitest';
import { ROOM } from './layout.ts';
import { Walls } from './walls.ts';

const thing = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
    m.updateMatrixWorld();
    return m;
};
const points = (root: THREE.Object3D) => {
    let sum = 0;
    root.traverseVisible((o) => void (o instanceof THREE.Mesh && (sum += o.geometry.index!.count)));
    return sum;
};

test('鏡頭退到牆外面，那面牆收起來，靠牆放的東西整個留著；畫完掛回去', () => {
    const room = new THREE.Group();
    const back = thing(ROOM.x * 2, 3, 0.05, 0, 1, -ROOM.z);
    const front = thing(ROOM.x * 2, 3, 0.05, 0, 1, ROOM.z);
    const fridge = thing(0.8, 1.9, 0.7, -3, 0.5, -ROOM.z + 0.4);
    const machine = new THREE.Group().add(thing(0.8, 1.9, 0.7, 3, 0.5, ROOM.z - 0.5));
    room.add(back, front, fridge, machine);
    const walls = new Walls(machine, room);
    walls.open(new THREE.Vector3(0, 1, 0));
    expect(points(room)).toBe(36 * 4);
    walls.open(new THREE.Vector3(0, 1, -ROOM.z - 2));
    expect([back.visible, front.visible, fridge.visible, points(fridge)]).toEqual([false, true, true, 36]);
    walls.close();
    walls.open(new THREE.Vector3(0, 1, ROOM.z + 2));
    expect([back.visible, front.visible, machine.visible]).toEqual([true, false, false]);
    walls.close();
    expect(points(room)).toBe(36 * 4);
});

test('併在同一個網格裡的牆和櫃子也分得開', () => {
    const wall = new THREE.BoxGeometry(4, 3, 0.05).translate(0, 1, -ROOM.z);
    const chest = new THREE.BoxGeometry(1, 1, 0.8).translate(0, 0, -ROOM.z + 0.45);
    const [a, b] = [wall.toNonIndexed(), chest.toNonIndexed()];
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a.attributes.position!.array, ...b.attributes.position!.array], 3));
    const both = new THREE.Mesh(geo);
    const room = new THREE.Group().add(both);
    const walls = new Walls(new THREE.Group(), room);
    expect(points(room)).toBe(72);
    walls.open(new THREE.Vector3(0, 1, -ROOM.z - 2));
    expect(points(room)).toBe(36);
});
