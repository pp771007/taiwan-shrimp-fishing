/**
 * 招牌和烤台那兩盞燈（`PointLight`）。three 是每個畫素各問一次每盞燈在哪，佔掉一成多的時間；
 * 這裡改成模型的每個點算一次，中間用平均的。光暈的樣子、停電變暗都一樣，只少了燈在亮面上的反光；
 * 少了會看得出來的（金屬、蝦殼、濕地板）用 `shiny` 標起來，照 three 原本的算
 */
import * as THREE from 'three';

type Chunk = 'lights_pars_begin' | 'lights_fragment_begin' | 'shadowmap_pars_vertex' | 'shadowmap_vertex';
/** 換掉 three 著色器裡的一段。升級 three 之後對不上就直接壞掉，不要安靜地少兩盞燈 */
function rewrite(chunk: Chunk, from: string, to: string): void {
    const text = THREE.ShaderChunk[chunk];
    if (!text.includes(from)) throw new Error(`three 的 ${chunk} 變了，lamps.ts 要跟著改`);
    THREE.ShaderChunk[chunk] = text.replace(from, () => to);
}
export function shiny(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    mat.defines = { ...mat.defines, LAMP_SHINE: '' };
    return mat;
}
const DULL = '#if NUM_POINT_LIGHTS > 0 && ! defined( LAMP_SHINE )';
const VARYING = `${DULL}\nvarying vec3 vLamp;\n#endif\n`;
rewrite('lights_fragment_begin', '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_POINT_LIGHTS > 0 ) && defined( LAMP_SHINE )');
const AMBIENT = 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );';
rewrite('lights_fragment_begin', AMBIENT, `${AMBIENT}\n${DULL}\nirradiance += vLamp;\n#endif\n`);
THREE.ShaderChunk.lights_pars_begin = VARYING + THREE.ShaderChunk.lights_pars_begin;
// 只有會被燈照的材質才有這兩段
THREE.ShaderChunk.shadowmap_pars_vertex += `
${VARYING}
${DULL}
struct PointLight {
    vec3 position;
    vec3 color;
    float distance;
    float decay;
};
uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
#endif
`;
// 變暗的算法照抄 three 的 `getDistanceAttenuation`
THREE.ShaderChunk.shadowmap_vertex += `
${DULL}
    vLamp = vec3( 0.0 );
    vec3 lampNormal = normalize( transformedNormal );
    for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
        vec3 way = pointLights[ i ].position - mvPosition.xyz;
        float far = length( way );
        float edge = saturate( 1.0 - pow4( far / pointLights[ i ].distance ) );
        vLamp += pointLights[ i ].color * ( saturate( dot( lampNormal, way / far ) ) * edge * edge / max( pow( far, pointLights[ i ].decay ), 0.01 ) );
    }
#endif
`;

/** 邊長超過離燈多遠的幾成就對半切。大片的牆只有四個角，不切的話光暈會整團不見 */
const COARSE = 0.5;

interface Lamp {
    at: THREE.Vector3;
    reach: number;
}
/** 把燈照得到的長邊切細。每條邊自己決定要不要切，共用一條邊的兩片切得一樣，中間才不會裂開 */
export function catchLight(root: THREE.Object3D, lamps: readonly THREE.PointLight[]): void {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
        if (!(o.material instanceof THREE.MeshLambertMaterial || o.material instanceof THREE.MeshStandardMaterial)) return;
        if (o.material.defines && 'LAMP_SHINE' in o.material.defines) return;
        // 現成的已經切過了
        if (o.geometry.userData.kept) return;
        split(o.geometry as THREE.BufferGeometry, lamps.map((l) => ({ at: o.worldToLocal(l.position.clone()), reach: l.distance })));
    });
}

/** 開店時整間店幾十萬條邊都要問一遍，所以不用 three 的向量，直接算 */
function split(geo: THREE.BufferGeometry, lamps: readonly Lamp[]): void {
    /** `more` 是切出來的新點，接在原本的後面 */
    const parts = Object.entries(geo.attributes).map(([name, a]) => ({ name, size: a.itemSize, had: a.array, more: [] as number[] }));
    const spot = parts.find((p) => p.name === 'position')!;
    const before = spot.had.length / 3;
    const read = ({ had, more }: (typeof parts)[number], i: number) => (i < had.length ? had[i]! : more[i - had.length]!);
    /** 這條邊要切的話，長度的平方；不用切是 0 */
    const excess = (a: number, b: number) => {
        const [x, y, z] = [read(spot, a * 3), read(spot, a * 3 + 1), read(spot, a * 3 + 2)];
        const [dx, dy, dz] = [read(spot, b * 3) - x, read(spot, b * 3 + 1) - y, read(spot, b * 3 + 2) - z];
        const long = dx * dx + dy * dy + dz * dz;
        for (const { at, reach } of lamps) {
            const [lx, ly, lz] = [at.x - x, at.y - y, at.z - z];
            // 邊上離燈最近的那一點
            const t = long > 0 ? Math.min(1, Math.max(0, (lx * dx + ly * dy + lz * dz) / long)) : 0;
            const far = (lx - dx * t) ** 2 + (ly - dy * t) ** 2 + (lz - dz * t) ** 2;
            if (far < reach * reach && long > far * COARSE * COARSE) return long;
        }
        return 0;
    };
    const middles = new Map<number, number>();
    const middle = (a: number, b: number) => {
        // 兩個點的編號併成一個數字；點數離 2²⁶ 還很遠，不會撞在一起
        const key = Math.min(a, b) * 2 ** 26 + Math.max(a, b);
        let at = middles.get(key);
        if (at === undefined) {
            for (const p of parts) for (let k = 0; k < p.size; k++) p.more.push((read(p, a * p.size + k) + read(p, b * p.size + k)) / 2);
            middles.set(key, (at = before + middles.size));
        }
        return at;
    };
    const index = geo.index?.array;
    const done: number[] = [];
    const todo: number[] = [];
    /** 整片都在燈照不到的地方：大部分是這樣，先跳過 */
    const out = (a: number, b: number, c: number) => lamps.every(({ at, reach }) => {
        let far = 0;
        for (const [k, v] of [at.x, at.y, at.z].entries()) {
            const [p, q, r] = [spot.had[a * 3 + k]!, spot.had[b * 3 + k]!, spot.had[c * 3 + k]!];
            far += Math.max(0, Math.min(p, q, r) - v, v - Math.max(p, q, r)) ** 2;
        }
        return far >= reach * reach;
    });
    for (let i = 0; i < (index?.length ?? before); i += 3) {
        todo.push(index ? index[i]! : i, index ? index[i + 1]! : i + 1, index ? index[i + 2]! : i + 2);
        if (out(todo[0]!, todo[1]!, todo[2]!)) {
            done.push(...todo);
            todo.length = 0;
        }
        while (todo.length) {
            const c = todo.pop()!;
            const b = todo.pop()!;
            const a = todo.pop()!;
            const ab = excess(a, b);
            const bc = excess(b, c);
            const ca = excess(c, a);
            const top = Math.max(ab, bc, ca);
            // 最長的先切，才不會切出一堆細長的
            if (top === 0) done.push(a, b, c);
            else if (top === ab) {
                const m = middle(a, b);
                todo.push(a, m, c, m, b, c);
            } else if (top === bc) {
                const m = middle(b, c);
                todo.push(a, b, m, a, m, c);
            } else {
                const m = middle(c, a);
                todo.push(a, b, m, m, b, c);
            }
        }
    }
    if (!middles.size) return;
    for (const { name, size, had, more } of parts) {
        const all = new Float32Array(had.length + more.length);
        all.set(had);
        all.set(more, had.length);
        geo.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    geo.setIndex(done);
}