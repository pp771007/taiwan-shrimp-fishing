import * as THREE from 'three';
import { expect, test } from 'vitest';
import { PLAIN, lookKey, type Look } from '../engine/look.ts';
import { Batch, ball, box } from './kit.ts';
import { fresh, pack, shelved, stockUp } from './shelf.ts';

const make = () => {
    const a = new Batch().add(box(1, 2, 3), '#ff0000', { x: 1 }).add(() => ball(0.5), '#00ff00', {}, 'plastic').build();
    const b = new Batch().stamp(new Batch().add(box(1, 1, 1), '#0000ff'), { y: 2 }).build(false);
    return [a, b];
};
const looks = (groups: THREE.Group[]) => groups.map((g) => g.children.map((m) => {
    const { geometry, material, castShadow } = m as THREE.Mesh;
    return { material, castShadow, index: [...geometry.index!.array], points: Object.entries(geometry.attributes).map(([k, a]) => [k, a.itemSize, [...a.array]]) };
}));

test('拿現成的跟重新捏的一模一樣', () => {
    const plain = looks(make());
    stockUp([]);
    expect(looks(shelved('x', make))).toEqual(plain);
    stockUp([['x', pack(fresh.get('x')!)]]);
    const again = shelved('x', make);
    expect((again[0]!.children[0] as THREE.Mesh).geometry.userData.kept).toBe(true);
    expect(looks(again)).toEqual(plain);
});

test('同一個長相，欄位順序不同也是同一個名字', () => {
    const turned = Object.fromEntries(Object.entries(PLAIN).reverse()) as unknown as Look;
    expect(lookKey(turned)).toBe(lookKey(PLAIN));
    expect(lookKey({ ...PLAIN, skin: PLAIN.skin + 1 })).not.toBe(lookKey(PLAIN));
});
