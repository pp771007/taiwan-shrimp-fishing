/** 蝦子模型：頭胸甲、六節會捲的身體、尾扇、長螯。十種外型都從同一副骨架長出來 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { speciesOf, type ColorId, type SpeciesId } from '../engine/balance.ts';
import { Batch, ball, box, cyl, lerp, paint, pill, placed, ring, snapshot, tube, type Place } from './kit.ts';

interface Look {
    shell: string;
    band: string;
    belly: string;
    head?: string;
    claw: string;
    /** 螯多長、多粗 */
    clawLen: number;
    clawFat: number;
    fat: number;
    alpha?: number;
    tail: string;
    eggs?: boolean;
    stripes?: string;
    extra?: 'ribbon' | 'remote' | 'chain' | 'king';
}
const LOOKS: Record<SpeciesId, Look> = {
    female: { shell: '#7f9f96', band: '#5b7d78', belly: '#e0b795', claw: '#7a96a8', clawLen: 0.62, clawFat: 0.8, fat: 1, tail: '#d98a5e' },
    male: { shell: '#6890a0', band: '#456878', belly: '#dfa983', claw: '#3f74c4', clawLen: 1.08, clawFat: 1, fat: 1, tail: '#d9784a' },
    roe: { shell: '#89a18f', band: '#64806f', belly: '#eab58b', head: '#e8622f', claw: '#8c9aa0', clawLen: 0.6, clawFat: 0.8, fat: 1.12, tail: '#e57a45', eggs: true },
    soft: { shell: '#e8b8a6', band: '#d08f80', belly: '#f7d9c8', claw: '#c9a9c4', clawLen: 0.75, clawFat: 0.85, fat: 1.04, alpha: 0.86, tail: '#f08f78' },
    kuruma: { shell: '#e8cf9f', band: '#e8cf9f', belly: '#f2dfb6', claw: '#d9a45e', clawLen: 0.42, clawFat: 0.6, fat: 0.94, tail: '#3f88c9', stripes: '#8d3b24' },
    blue: { shell: '#4d7da3', band: '#2f5578', belly: '#d99a74', claw: '#1c5fe0', clawLen: 1.62, clawFat: 1.4, fat: 1.1, tail: '#e06a3a' },
    ribbon: { shell: '#6890a0', band: '#456878', belly: '#dfa983', claw: '#3f74c4', clawLen: 1.05, clawFat: 1, fat: 1, tail: '#d9784a', extra: 'ribbon' },
    remote: { shell: '#6d8f7a', band: '#48695a', belly: '#dba883', claw: '#3b6ea8', clawLen: 1.18, clawFat: 1.2, fat: 1.06, tail: '#d9784a', extra: 'remote' },
    bigbro: { shell: '#3e4b5e', band: '#262f3e', belly: '#c98a68', claw: '#26304a', clawLen: 1.42, clawFat: 1.55, fat: 1.2, tail: '#b33a2a', extra: 'chain' },
    king: { shell: '#8a3a26', band: '#5c2114', belly: '#e0a25a', head: '#a5452a', claw: '#d59a2a', clawLen: 1.5, clawFat: 1.7, fat: 1.26, tail: '#e0a83a', extra: 'king' },
};

/** 變色的蝦：外型一樣，整身換一套顏色 */
const TINTS: Record<ColorId, Partial<Look> & { metal?: number; glow: string }> = {
    white: { shell: '#f3f1ea', band: '#d5dbe0', belly: '#fff6ee', head: '#faf6ee', claw: '#e3e9f2', tail: '#ffc4b8', glow: '#4a4a55' },
    pink: { shell: '#ff9db8', band: '#e8648f', belly: '#ffdbe2', head: '#ff86a8', claw: '#ff6f9d', tail: '#ff4f86', glow: '#4d1024' },
    black: { shell: '#2a2733', band: '#0f0d15', belly: '#5d5468', head: '#221f2b', claw: '#17141f', tail: '#7a2ad0', glow: '#1c0836' },
    gold: { shell: '#ffc52e', band: '#d98a06', belly: '#ffe9a0', head: '#ffd04d', claw: '#ffb300', tail: '#ff9a1f', metal: 0.4, glow: '#7a4300' },
};

/** 各節往下捲的比例，尾巴捲得比較多 */
const CURL = [0.7, 0.85, 1, 1.1, 1.15, 1.05, 0.9];
const SEG = 0.098;
/** 公克 → 模型大小。真的照體積換算小隻會看不清楚，壓縮過 */
export const sizeOf = (g: number) => 0.2 * Math.cbrt(g / 60);

interface CookUniforms {
    uCook: { value: number };
    uBurn: { value: number };
}

function shellMaterial(alpha: number, cook: CookUniforms): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.27, metalness: 0.02, envMapIntensity: 1.15,
        transparent: alpha < 1, opacity: alpha, emissive: '#221108', emissiveIntensity: 0.55,
    });
    // 烤熟：藍灰轉橘紅；烤過頭：發黑
    mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, cook);
        s.fragmentShader = `uniform float uCook;\nuniform float uBurn;\n${s.fragmentShader}`.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            float shellL = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
            vec3 cooked = mix(vec3(0.50, 0.045, 0.008), vec3(0.98, 0.30, 0.085), smoothstep(0.02, 0.6, shellL));
            diffuseColor.rgb = mix(diffuseColor.rgb, cooked, uCook);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.016, 0.013), uBurn);`,
        );
    };
    return mat;
}

class Part {
    private list: THREE.BufferGeometry[] = [];
    add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: Place = {}, shade?: (x: number, y: number, z: number) => number): this {
        const g = geo.index ? geo.toNonIndexed() : geo.clone();
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
        paint(g, color, shade);
        this.list.push(g.applyMatrix4(placed(p)));
        return this;
    }
    build(): THREE.BufferGeometry {
        return mergeGeometries(this.list);
    }
}

/** 捏好的零件 */
interface Model {
    front: THREE.BufferGeometry;
    eyes: THREE.Group;
    feelers: THREE.BufferGeometry;
    claws: THREE.BufferGeometry[];
    joints: THREE.BufferGeometry[];
    tail: THREE.BufferGeometry;
    extra: THREE.Group | null;
}
/** 捏一隻要十幾毫秒，慢的手機五十幾，而且都在上鉤那一刻：同一種只捏一次 */
const models = new Map<string, Model>();

/** 一片殼：上面拱起來、兩側垂下去蓋住腳 */
function plate(w: number, h: number, len: number): THREE.BufferGeometry {
    const geo = new THREE.SphereGeometry(1, 20, 12);
    const pos = geo.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        // 兩側往下拉、底部收平
        const drop = y < 0 ? y * 0.62 - Math.abs(x) * 0.32 : y;
        pos.setXYZ(i, x * w * (y < 0 ? 0.94 : 1), drop * h, pos.getZ(i) * len);
    }
    geo.computeVertexNormals();
    return geo;
}

export class Shrimp {
    readonly root = new THREE.Group();
    readonly species: SpeciesId;
    readonly color: ColorId | undefined;
    private readonly joints: THREE.Group[] = [];
    private readonly claws: THREE.Group[] = [];
    private readonly feelers: THREE.Group;
    private readonly cook: CookUniforms = { uCook: { value: 0 }, uBurn: { value: 0 } };
    private readonly mat: THREE.MeshStandardMaterial;
    private flap = 0;
    private seed = 0;

    constructor(species: SpeciesId, g: number, color?: ColorId) {
        this.species = species;
        this.color = color;
        const tint = color && TINTS[color];
        const look: Look = { ...LOOKS[species], ...tint };
        const mat = (this.mat = shellMaterial(look.alpha ?? 1, this.cook));
        if (tint) {
            mat.metalness = tint.metal ?? 0.05;
            mat.emissive.set(tint.glow);
        }
        const key = `${species}:${color ?? ''}`;
        let model = models.get(key);
        if (!model) models.set(key, (model = Shrimp.sculpt(species, look)));
        const solid = (geo: THREE.BufferGeometry) => {
            const m = new THREE.Mesh(geo, mat);
            m.castShadow = true;
            return m;
        };
        this.root.add(solid(model.front), model.eyes.clone());
        this.feelers = new THREE.Group();
        this.feelers.add(solid(model.feelers));
        this.feelers.position.set(0, 0, 0.5);
        this.root.add(this.feelers);
        for (const [i, s] of [-1, 1].entries()) {
            const pivot = new THREE.Group();
            pivot.add(solid(model.claws[i]!));
            pivot.position.set(s * 0.05, -0.05, 0.29);
            pivot.rotation.y = s * 0.22;
            this.claws.push(pivot);
            this.root.add(pivot);
        }
        // 身體六節，一節掛一節
        let parent: THREE.Object3D = this.root;
        for (const [i, geo] of model.joints.entries()) {
            const joint = new THREE.Group();
            joint.position.set(0, i === 0 ? 0.004 : 0, i === 0 ? 0.02 : -SEG * (i === 5 ? 1.12 : 1));
            joint.add(solid(geo));
            parent.add(joint);
            this.joints.push(joint);
            parent = joint;
        }
        const fan = new THREE.Group();
        fan.position.z = -SEG * 1.05;
        fan.add(solid(model.tail));
        parent.add(fan);
        this.joints.push(fan);
        if (model.extra) this.root.add(model.extra.clone());
        this.root.scale.setScalar(sizeOf(g));
        this.pose(0.3);
    }

    private static sculpt(species: SpeciesId, look: Look): Model {
        const { shell, band, belly, fat } = look;
        const head = look.head ?? shell;

        // 頭胸甲
        const front = new Part();
        const speckle = (x: number, y: number, z: number) => 0.86 + 0.2 * Math.max(0, y) * 5 + 0.05 * Math.sin(x * 90) * Math.sin(z * 70);
        front.add(plate(0.112 * fat, 0.122 * fat, 0.245), head, { z: 0.2, y: 0.008 }, speckle);
        front.add(plate(0.094 * fat, 0.1 * fat, 0.15), head, { z: 0.36, y: 0.016, rx: -0.08 }, (x, y, z) => speckle(x, y, z) * 1.05);
        front.add(plate(0.098 * fat, 0.05, 0.22), belly, { z: 0.19, y: -0.055 });
        // 頭胸甲後緣那條線
        front.add(ring(0.094 * fat, 0.009, 26, Math.PI), band, { z: 0.045, y: 0.012, s: [1.03, 1.1, 1] });
        // 額劍：往上翹、上緣一排鋸齒
        const horn = new THREE.Shape();
        horn.moveTo(0, 0);
        horn.lineTo(0.05, 0.026);
        for (let i = 0; i < 6; i++) {
            horn.lineTo(0.075 + i * 0.03, 0.05 + i * 0.004);
            horn.lineTo(0.078 + i * 0.03, 0.033 + i * 0.007);
        }
        horn.quadraticCurveTo(0.25, 0.062, 0.29, 0.1);
        horn.quadraticCurveTo(0.2, 0.014, 0.09, -0.004);
        horn.closePath();
        const rostrum = new THREE.ExtrudeGeometry(horn, { depth: 0.012, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 });
        front.add(rostrum, look.head ? '#ff8f4d' : band, { z: 0.31, y: 0.082 * fat, x: 0.006, ry: -Math.PI / 2, s: [1.1, 0.8, 1] });
        for (const s of [-1, 1]) {
            front.add(cyl(0.012, 0.015, 0.055, 8), belly, { x: s * 0.052, y: 0.055, z: 0.485, rz: s * -0.9, rx: 0.4 });
            // 觸角鱗片與短鬚
            front.add(plate(0.03, 0.01, 0.075), look.tail, { x: s * 0.042, y: -0.005, z: 0.53, ry: s * 0.24 });
            front.add(tube([[s * 0.018, 0.022, 0.48], [s * 0.03, 0.06, 0.6], [s * 0.07, 0.13, 0.7], [s * 0.12, 0.17, 0.75]], 0.0042, 14, 5), look.tail);
            front.add(tube([[s * 0.014, 0.015, 0.48], [s * 0.02, 0.02, 0.62], [s * 0.05, 0.03, 0.74]], 0.0038, 12, 5), look.tail);
            // 步足三對
            for (let i = 0; i < 3; i++) {
                const z = 0.2 - i * 0.062;
                front.add(tube([[s * 0.05, -0.07, z], [s * 0.13, -0.075, z + 0.015], [s * 0.175, -0.155, z - 0.01], [s * 0.19, -0.235, z - 0.035]], 0.0095 - i * 0.0008, 14, 6), belly, {}, (_x, y) => 1.02 + y * 1.4);
            }
            // 口邊的小腳
            front.add(tube([[s * 0.03, -0.06, 0.35], [s * 0.05, -0.11, 0.42], [s * 0.035, -0.1, 0.5]], 0.008, 10, 6), belly);
        }

        const eyes = new Batch();
        for (const s of [-1, 1]) {
            eyes.add(ball(0.0265, 16), '#120c10', { x: s * 0.078, y: 0.076, z: 0.5 }, 'plastic');
            eyes.add(ball(0.0075, 8), '#ffffff', { x: s * 0.084, y: 0.088, z: 0.522 }, 'glow');
        }

        // 長鬚
        const feelers = new Part();
        for (const s of [-1, 1]) feelers.add(tube([[0, 0, 0], [s * 0.1, 0.05, 0.16], [s * 0.3, 0.17, 0.1], [s * 0.48, 0.2, -0.22], [s * 0.6, 0.1, -0.62]], 0.0042, 34, 5), look.tail, { x: s * 0.036, y: 0.004 });

        // 大螯
        const claws = [-1, 1].map((s) => {
            const L = look.clawLen;
            const F = look.clawFat;
            const k = species === 'blue' && s < 0 ? 0.86 : 1;
            const arm = new Part();
            const ink = (_x: number, _y: number, z: number) => 0.72 + 0.38 * Math.min(1, z / (0.5 * L));
            const elbow: [number, number, number] = [s * 0.12, -0.02, 0.17 * L * k];
            const wrist: [number, number, number] = [s * 0.13, 0.045, 0.33 * L * k];
            arm.add(tube([[0, 0, 0], [s * 0.07, -0.035, 0.05], elbow], 0.0155 * F, 12, 8), look.claw, {}, ink);
            arm.add(ball(0.0205 * F, 10), look.claw, { x: elbow[0], y: elbow[1], z: elbow[2] }, () => 0.8);
            arm.add(tube([elbow, [s * 0.128, 0.018, 0.25 * L * k], wrist], 0.019 * F, 10, 8), look.claw, {}, ink);
            arm.add(ball(0.0235 * F, 10), belly, { x: wrist[0], y: wrist[1], z: wrist[2] });
            const palm = 0.17 * L * k;
            const pz = wrist[2] + palm * 0.55;
            arm.add(pill(0.026 * F, palm, 12), look.claw, { x: s * 0.122, y: 0.052, z: pz, rx: Math.PI / 2, s: [1, 1, 1.18] }, () => 1.02);
            const tip = pz + palm * 0.5;
            const reach = 0.15 * L * k;
            arm.add(tube([[s * 0.134, 0.056, tip], [s * 0.15, 0.064, tip + reach * 0.5], [s * 0.118, 0.06, tip + reach]], 0.0125 * F, 12, 7), look.claw, {}, () => 0.86);
            arm.add(tube([[s * 0.108, 0.05, tip], [s * 0.086, 0.052, tip + reach * 0.45], [s * 0.104, 0.056, tip + reach * 0.92]], 0.0105 * F, 12, 7), look.claw, {}, () => 0.86);
            for (let i = 0; i < 4; i++) arm.add(new THREE.ConeGeometry(0.0055 * F, 0.016 * F, 5), belly, { x: s * (0.15 + 0.004 * (i % 2)), y: 0.05, z: wrist[2] + palm * (0.2 + i * 0.22), rz: s * -Math.PI / 2 });
            return arm.build();
        });

        // 身體六節
        const joints = [0, 1, 2, 3, 4, 5].map((i) => {
            const w = (0.108 - i * 0.0095) * fat;
            const h = (0.112 - i * 0.0085) * fat;
            const seg = new Part();
            seg.add(plate(w, h, SEG * 0.86), shell, { z: -SEG / 2 }, (_x, y, z) => (0.9 + y * 1.6) * (z < -SEG * 0.42 ? 0.72 : 1));
            seg.add(ring(w * 0.955, 0.0085, 24, Math.PI), look.stripes ?? band, { z: -SEG * 0.86, y: h * 0.02, s: [1, h / w, look.stripes ? 3.4 : 1.4] });
            seg.add(plate(w * 0.84, h * 0.42, SEG * 0.7), belly, { z: -SEG / 2, y: -h * 0.42 });
            for (const s of [-1, 1]) if (i < 5) seg.add(plate(0.02, 0.052, 0.017), belly, { x: s * w * 0.48, y: -h * 0.92, z: -SEG * 0.5, rx: 0.45 });
            if (look.eggs && i < 4) {
                const n = 16 - i * 3;
                for (let e = 0; e < n; e++) {
                    const a = (e / n) * Math.PI * 2 + i;
                    const r = 0.4 + 0.6 * ((e * 7) % 5) / 5;
                    seg.add(ball(0.0165, 7), e % 3 ? '#ff7f2e' : '#ff9d45', { x: Math.cos(a) * w * 0.62 * r, y: -h * 0.86 - 0.012 * (e % 3), z: -SEG / 2 + Math.sin(a) * SEG * 0.62 * r });
                }
            }
            return seg.build();
        });
        // 尾扇
        const tail = new Part();
        tail.add(plate(0.029, 0.015, 0.105), look.stripes ? look.claw : band, { z: -0.085, y: 0.012 });
        const sheen = (_x: number, _y: number, z: number) => 0.72 + 0.7 * Math.min(1, Math.abs(z) / 0.12);
        for (const s of [-1, 1]) {
            tail.add(plate(0.036, 0.0085, 0.09), look.tail, { x: s * 0.045, z: -0.08, ry: s * 0.36, y: 0.004 }, sheen);
            tail.add(plate(0.038, 0.0085, 0.088), look.tail, { x: s * 0.088, z: -0.062, ry: s * 0.8, y: -0.002 }, sheen);
        }

        return {
            front: front.build(), eyes: eyes.build(), feelers: feelers.build(), claws, joints, tail: tail.build(),
            extra: look.extra ? Shrimp.dress(look.extra, fat) : null,
        };
    }

    private static dress(kind: NonNullable<Look['extra']>, fat: number): THREE.Group {
        const b = new Batch();
        if (kind === 'ribbon') {
            const colors = ['#ff3b6b', '#ffd23f', '#35c26b', '#3fa7ff'];
            b.add(ring(0.118, 0.016, 28), colors[0]!, { z: 0.1, y: 0.005, s: [1, 1.05, 1.6] }, 'plastic');
            for (const s of [-1, 1]) {
                b.add(ball(0.05, 12), colors[0]!, { x: s * 0.052, y: 0.15, z: 0.1, s: [1.1, 0.62, 0.45], rz: s * 0.35 }, 'plastic');
                b.add(tube([[s * 0.02, 0.145, 0.1], [s * 0.1, 0.2, 0.02], [s * 0.13, 0.13, -0.1], [s * 0.2, 0.17, -0.22]], 0.0085, 18, 5), colors[s > 0 ? 1 : 2]!, {}, 'plastic');
                b.add(tube([[s * 0.01, 0.145, 0.1], [s * 0.04, 0.22, -0.04], [s * 0.02, 0.16, -0.18], [s * 0.07, 0.21, -0.32]], 0.0085, 18, 5), colors[s > 0 ? 3 : 0]!, {}, 'plastic');
            }
            b.add(ball(0.022, 10), colors[1]!, { y: 0.146, z: 0.1 }, 'plastic');
        } else if (kind === 'remote') {
            b.add(box(0.1, 0.038, 0.34, 0.014, 3), '#26262b', { y: 0.03, z: 0.86 }, 'plastic');
            b.add(cyl(0.013, 0.013, 0.01, 12), '#ff3b3b', { x: -0.026, y: 0.05, z: 0.98 }, 'glow');
            for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) b.add(box(0.018, 0.01, 0.02, 0.004), r === 3 ? '#4fb0ff' : '#e8e8ea', { x: (c - 1) * 0.027, y: 0.05, z: 0.93 - r * 0.042 }, 'plastic');
            b.add(box(0.05, 0.01, 0.03, 0.004), '#ffd23f', { y: 0.05, z: 0.755 }, 'plastic');
        } else if (kind === 'chain') {
            b.add(ring(0.113 * fat, 0.0125, 34), '#ffc93c', { y: -0.004, z: 0.3, s: [1, 1.06, 1] }, 'metal');
            for (let i = 0; i < 24; i++) {
                const a = (i / 24) * Math.PI * 2;
                b.add(ball(0.0195, 9), '#ffc93c', { x: Math.cos(a) * 0.113 * fat, y: Math.sin(a) * 0.12 * fat - 0.004, z: 0.3 }, 'metal');
            }
            b.add(box(0.062, 0.062, 0.016, 0.01, 2), '#ffc93c', { y: -0.175 * fat, z: 0.33, rz: Math.PI / 4 }, 'metal');
            // 墨鏡
            for (const s of [-1, 1]) b.add(box(0.074, 0.05, 0.016, 0.014, 3), '#0d0d12', { x: s * 0.056, y: 0.082, z: 0.532, ry: s * 0.22 }, 'plastic');
            b.add(cyl(0.005, 0.005, 0.05, 6), '#ffc93c', { y: 0.094, z: 0.54, rz: Math.PI / 2 }, 'metal');
            for (const s of [-1, 1]) b.add(cyl(0.004, 0.004, 0.16, 6), '#ffc93c', { x: s * 0.098, y: 0.09, z: 0.45, rx: Math.PI / 2 }, 'metal');
        } else {
            // 蝦王：背上長的藤壺與青苔、身上掛的舊鉤子、頭上的金冠
            const spots: [number, number, number][] = [[0.07, 0.1, 0.16], [-0.06, 0.115, 0.22], [0.03, 0.135, 0.1], [-0.085, 0.07, 0.09], [0.095, 0.05, 0.25]];
            for (const [x, y, z] of spots) b.add(cyl(0.009, 0.02, 0.022, 9), '#d8cfb4', { x: x * fat, y: y * fat, z, rz: -x * 8, rx: 0.2 });
            for (let i = 0; i < 9; i++) b.add(ball(0.02, 7), i % 2 ? '#4c7a3a' : '#6a9a45', { x: Math.sin(i * 2.4) * 0.07, y: 0.128 * fat - Math.abs(Math.sin(i * 2.4)) * 0.03, z: 0.06 + (i % 5) * 0.045, s: [1.4, 0.5, 1.2] });
            for (const [x, y, z, r] of [[0.12, -0.03, 0.2, 0.4], [-0.125, 0.01, 0.12, -0.5], [0.05, 0.13, 0.3, 1.2]] as const) {
                b.add(ring(0.026, 0.0042, 14, Math.PI * 1.35), '#c9d2d6', { x: x * fat, y: y * fat - 0.02, z, rz: r }, 'metal');
                b.add(cyl(0.004, 0.004, 0.05, 6), '#c9d2d6', { x: x * fat + 0.026, y: y * fat + 0.005, z }, 'metal');
                b.add(tube([[x * fat + 0.026, y * fat + 0.03, z], [x * fat * 1.8, y * fat + 0.02, z - 0.1], [x * fat * 1.7, y * fat - 0.09, z - 0.22]], 0.0018, 12, 4), '#dff5ff', {}, 'plastic');
            }
            b.add(cyl(0.084, 0.076, 0.05, 24), '#ffc93c', { y: 0.128 * fat, z: 0.27 }, 'metal');
            for (let i = 0; i < 7; i++) {
                const a = (i / 7) * Math.PI * 2;
                b.add(new THREE.ConeGeometry(0.024, 0.085, 10), '#ffc93c', { x: Math.cos(a) * 0.074, y: 0.128 * fat + 0.062, z: 0.27 + Math.sin(a) * 0.074 }, 'metal');
                b.add(ball(0.0125, 10), i % 2 ? '#ff3b4e' : '#43d0ff', { x: Math.cos(a) * 0.076, y: 0.128 * fat + 0.108, z: 0.27 + Math.sin(a) * 0.076 }, 'glow');
                b.add(ball(0.0105, 8), '#ff3b4e', { x: Math.cos(a + 0.45) * 0.083, y: 0.128 * fat, z: 0.27 + Math.sin(a + 0.45) * 0.083 }, 'glow');
            }
        }
        return b.build();
    }

    /** `curl` 0 伸直 … 1 整隻捲起來 */
    pose(curl: number): void {
        this.joints.forEach((j, i) => (j.rotation.x = -CURL[i]! * curl * 0.62));
    }

    /** 拍照用：兩支螯舉起來 */
    brandish(): void {
        this.claws.forEach((c, i) => c.rotation.set(i ? -0.7 : 0.16, i ? 0.3 : -0.42, 0));
    }

    /** `heat` 0 生 … 1 剛好 … 1.5 焦 */
    set heat(v: number) {
        this.cook.uCook.value = Math.min(1, Math.max(0, v * 1.12));
        this.cook.uBurn.value = Math.min(0.92, Math.max(0, (v - 1.12) * 2.3));
    }

    /** `wild` 0 安靜掛著 … 1 正在彈；`tuck` 1 在水裡被拉著走，兩支螯往後收 … 0 張開 */
    tick(dt: number, t: number, wild: number, tuck = 0): void {
        this.flap += dt * lerp(2.2, 30, wild);
        const wave = Math.sin(this.flap + this.seed);
        const snap = wild > 0.05 ? Math.pow(0.5 + 0.5 * wave, 1.6) * wild : 0;
        this.pose(0.34 + 0.05 * Math.sin(t * 1.7) + snap * 0.95);
        this.claws.forEach((c, i) => {
            const s = i ? 1 : -1;
            c.rotation.y = s * lerp(0.5 + 0.16 * Math.sin(t * 1.9 + i * 2.1) + wild * 0.4 * Math.sin(this.flap * 0.7 + i), 2.75, tuck);
            c.rotation.x = 0.3 + 0.16 * Math.sin(t * 1.4 + i) - wild * 0.4 * Math.sin(this.flap * 0.6 + i * 2);
        });
        this.feelers.rotation.set(0.12 * Math.sin(t * 1.1) + wild * 0.25 * wave, 0.1 * Math.sin(t * 0.8), 0);
    }

    get clear(): boolean {
        return this.mat.transparent;
    }

    dispose(): void {
        // 零件是同一種蝦共用的，不丟
        this.mat.dispose();
        this.root.removeFromParent();
    }
}

/** 水底下成群的蝦：一次畫完 */
export function shoalGeometry(): THREE.BufferGeometry {
    const p: THREE.BufferGeometry[] = [];
    const add = (geo: THREE.BufferGeometry, color: string, at: Place = {}) => {
        const g = geo.index ? geo.toNonIndexed() : geo.clone();
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
        p.push(paint(g, color).applyMatrix4(placed(at)));
    };
    add(new THREE.SphereGeometry(1, 10, 6), '#8fb7a8', { z: 0.075, s: [0.026, 0.024, 0.075] });
    for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(1, 8, 5), i % 2 ? '#6f978c' : '#8fb7a8', { z: -0.012 - i * 0.033, y: -i * i * 0.0012, s: [0.023 - i * 0.003, 0.021 - i * 0.003, 0.023] });
    add(new THREE.SphereGeometry(1, 8, 4), '#d98a5e', { z: -0.155, y: -0.012, s: [0.032, 0.004, 0.022] });
    for (const s of [-1, 1]) {
        add(tube([[s * 0.02, 0, 0.1], [s * 0.05, 0, 0.15], [s * 0.036, 0, 0.23]], 0.0062, 8, 5), '#4f86d8');
        add(tube([[s * 0.01, 0.01, 0.14], [s * 0.09, 0.02, 0.17], [s * 0.15, 0.01, 0.04]], 0.0016, 10, 3), '#d98a5e');
    }
    return mergeGeometries(p);
}

/** 圖鑑、戰利品卡用的照片：直接拍模型 */
export function photograph(renderer: THREE.WebGLRenderer, env: THREE.Texture | null, species: SpeciesId, size = 320, color?: ColorId): Promise<string> {
    const scene = new THREE.Scene();
    scene.environment = env;
    scene.environmentIntensity = 0.75;
    scene.add(new THREE.HemisphereLight('#ffffff', '#c8b8a0', 1.6));
    const key = new THREE.DirectionalLight('#fff6e6', 2.6);
    key.position.set(1.5, 3, 2);
    scene.add(key);
    const rimLight = new THREE.DirectionalLight('#bfe8ff', 1.4);
    rimLight.position.set(-2, 1, -2);
    scene.add(rimLight);

    const [min, max] = speciesOf(species).grams;
    const shrimp = new Shrimp(species, (min + max) / 2, color);
    shrimp.root.scale.setScalar(1);
    shrimp.pose(0.52);
    // 遙控器夾在兩螯中間，手不能舉開
    if (species !== 'remote') shrimp.brandish();
    shrimp.root.rotation.set(0.12, 0.92, 0.16, 'YXZ');
    scene.add(shrimp.root);
    const bounds = new THREE.Box3();
    shrimp.root.updateWorldMatrix(true, true);
    shrimp.root.traverse((o) => {
        // 長鬚不算進構圖，不然蝦子會變很小
        if (o instanceof THREE.Mesh && o.parent !== shrimp.root.children[2]) bounds.expandByObject(o, true);
    });
    const c = bounds.getCenter(new THREE.Vector3());
    const s = bounds.getSize(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 20);
    const dist = (Math.max(s.x, s.y) / 2 / Math.tan((11 * Math.PI) / 180)) * 1.12 + s.z / 2;
    cam.position.set(c.x, c.y, c.z + dist);
    cam.lookAt(c);

    const url = snapshot(renderer, scene, cam, size);
    kept.get(shrimp.clear)?.dispose();
    kept.set(shrimp.clear, shrimp);
    return url;
}
/** 實心、半透明各留一隻到下一張拍完：全丟光的話顯示卡會把畫法一起丟掉，每張都要重新準備 */
const kept = new Map<boolean, Shrimp>();
