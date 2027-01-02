/** 蝦子模型：頭胸甲、六節會捲的身體、尾扇、長螯。每一種外型都從同一副骨架長出來 */
import * as THREE from 'three';
import { speciesOf, type ColorId, type SpeciesId } from '../engine/balance.ts';
import { BURN, GOOD } from '../engine/grill.ts';
import { Batch, ball, box, cyl, framed, joined, lerp, piece, pill, placed, ring, snapshot, studio, tube, type Place } from './kit.ts';
import { shiny } from './lamps.ts';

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
    /** 大螯長怎樣：沒寫就是兩支細長的。`one` 斷了一支、`none` 沒有、`broad` 又寬又扁、`glove` 戴拳套 */
    arms?: 'one' | 'none' | 'broad' | 'glove';
    /** 每一節一個顏色 */
    rings?: readonly string[];
    /** 兩根又粗又長的鬚、殼上一顆一顆的刺 */
    spiny?: boolean;
    /** 身上纏的線 */
    tangle?: boolean;
    /** 自己會亮：什麼顏色、多亮 */
    glow?: string;
    /** 有一邊已經熟了 */
    half?: boolean;
    extra?: 'ribbon' | 'remote' | 'chain' | 'king' | 'hook' | 'marble' | 'line' | 'spots' | 'leaf';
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
    stub: { shell: '#7d9298', band: '#566c74', belly: '#dcae8c', claw: '#d08a4a', clawLen: 1, clawFat: 0.95, fat: 1, tail: '#d9784a', arms: 'one' },
    tiger: { shell: '#68705a', band: '#68705a', belly: '#c9b48c', claw: '#59604c', clawLen: 0.46, clawFat: 0.62, fat: 1.04, tail: '#7c4a35', stripes: '#1f241e' },
    cray: { shell: '#47563c', band: '#2a3526', belly: '#a58a62', claw: '#1f6aa0', clawLen: 1, clawFat: 1.5, fat: 1.2, tail: '#5f5a3c', arms: 'broad' },
    lobster: { shell: '#8f4526', band: '#5d2712', belly: '#d8a06a', claw: '#8f4526', clawLen: 0.5, clawFat: 0.8, fat: 1.3, tail: '#b8622e', arms: 'none', spiny: true },
    grudge: { shell: '#5d7f8a', band: '#3d5962', belly: '#d89f7c', claw: '#35609c', clawLen: 1.12, clawFat: 1.1, fat: 1.04, tail: '#c9603c', extra: 'hook' },
    leaf: { shell: '#9a8f62', band: '#6b6238', belly: '#e3c79a', claw: '#a8783c', clawLen: 0.9, clawFat: 0.9, fat: 0.98, tail: '#c9743f', extra: 'leaf' },
    half: { shell: '#7f9f96', band: '#5b7d78', belly: '#e0b795', claw: '#7a96a8', clawLen: 0.66, clawFat: 0.85, fat: 1.04, tail: '#d98a5e', half: true },
    boxer: { shell: '#8a6f5c', band: '#5f4a3c', belly: '#e0b58c', claw: '#c98a4a', clawLen: 0.95, clawFat: 1.05, fat: 1.08, tail: '#d9784a', arms: 'glove' },
    marble: { shell: '#9fc4c4', band: '#6fa0a6', belly: '#f0dcc8', claw: '#7fb0c0', clawLen: 0.8, clawFat: 0.85, fat: 1, alpha: 0.9, tail: '#6fc4cf', extra: 'marble' },
    noodle: { shell: '#7d8f86', band: '#5a6c66', belly: '#dcb08c', claw: '#5f86a8', clawLen: 1, clawFat: 0.95, fat: 1, tail: '#d9784a', tangle: true, extra: 'line' },
    glow: { shell: '#1d5a68', band: '#0f3946', belly: '#3fa79c', claw: '#2b7f96', clawLen: 0.85, clawFat: 0.85, fat: 0.98, tail: '#58e6c8', glow: '#0d5a5c', extra: 'spots' },
    rainbow: { shell: '#ff5a5f', band: '#ffffff', belly: '#fff3e4', head: '#ff5a5f', claw: '#8a5cf0', clawLen: 1.15, clawFat: 1.05, fat: 1.06, tail: '#ff6fb0', rings: ['#ff8c3a', '#ffcf33', '#58c95a', '#35b6e6', '#4b74f0', '#9a5cf0'], glow: '#331018' },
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
    /** 左半邊、右半邊各烤到哪：躺在烤網上，一邊朝下一邊朝上 */
    uCook: { value: THREE.Vector2 };
    uBurn: { value: THREE.Vector2 };
    /** 1 右半邊朝上 … -1 左半邊朝上 */
    uUp: { value: number };
}

function shellMaterial(alpha: number, cook: CookUniforms): THREE.MeshStandardMaterial {
    const mat = shiny(new THREE.MeshStandardMaterial({
        vertexColors: true, roughness: 0.27, metalness: 0.02, envMapIntensity: 1.15,
        transparent: alpha < 1, opacity: alpha, emissive: '#221108', emissiveIntensity: 0.55,
    }));
    // 烤熟：藍灰轉橘紅；烤過頭：發黑
    mat.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, cook);
        s.vertexShader = `varying float vSide;\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvSide = objectNormal.x;');
        s.fragmentShader = `uniform vec2 uCook;\nuniform vec2 uBurn;\nuniform float uUp;\nvarying float vSide;\n${s.fragmentShader}`.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
            // 朝下那面的顏色往上爬到側邊，不用翻也看得出熟了沒
            float side = smoothstep(uUp * 0.74 - 0.14, uUp * 0.74 + 0.14, vSide);
            float cookK = mix(uCook.x, uCook.y, side);
            float burnK = mix(uBurn.x, uBurn.y, side);
            float shellL = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
            vec3 cooked = mix(vec3(0.50, 0.045, 0.008), vec3(0.98, 0.30, 0.085), smoothstep(0.02, 0.6, shellL));
            diffuseColor.rgb = mix(diffuseColor.rgb, cooked, cookK);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.016, 0.013), burnK);`,
        );
    };
    return mat;
}

class Part {
    private list: THREE.BufferGeometry[] = [];
    add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, p: Place = {}, shade?: (x: number, y: number, z: number) => number): this {
        this.list.push(piece(geo, color, placed(p), shade));
        return this;
    }
    build(): THREE.BufferGeometry {
        return joined(this.list);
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
    private readonly cook: CookUniforms = { uCook: { value: new THREE.Vector2() }, uBurn: { value: new THREE.Vector2() }, uUp: { value: 0 } };
    private readonly mat: THREE.MeshStandardMaterial;
    private readonly done: number;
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
        if (look.glow) mat.emissive.set(look.glow);
        // 一邊已經熟了；再拿去烤，那一邊不會變回生的
        this.done = look.half ? 1 : 0;
        this.cook.uCook.value.x = this.done;
        // 熟的那一邊，背上還留一道生的
        if (look.half) this.cook.uUp.value = -0.55;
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

        // 殼上的刺，眼睛上面兩支大的
        if (look.spiny) {
            for (let i = 0; i < 22; i++) {
                const a = ((i * 0.618) % 1 - 0.5) * 2.3;
                const z = 0.06 + ((i * 7) % 22) * 0.0145;
                const k = z > 0.3 ? 0.86 : 1;
                front.add(new THREE.ConeGeometry(0.0085, 0.03, 6), '#e0a060', { x: Math.sin(a) * 0.112 * fat * k, y: Math.cos(a) * 0.122 * fat * k + 0.012, z, rz: -a, rx: 0.5 });
            }
            for (const s of [-1, 1]) front.add(new THREE.ConeGeometry(0.018, 0.1, 8), '#e0a060', { x: s * 0.05, y: 0.13, z: 0.49, rx: 1.1 });
        }

        // 長鬚
        const feelers = new Part();
        if (look.spiny) for (const s of [-1, 1]) {
            const at: Place = { x: s * 0.05, y: 0.01 };
            feelers.add(tube([[0, 0, 0], [s * 0.04, 0.02, 0.07], [s * 0.1, 0.07, 0.13]], 0.03, 12, 9), look.shell, at);
            feelers.add(tube([[s * 0.1, 0.07, 0.13], [s * 0.24, 0.24, 0.16], [s * 0.38, 0.4, 0.02]], 0.0165, 18, 8), look.tail, at);
            feelers.add(tube([[s * 0.38, 0.4, 0.02], [s * 0.5, 0.5, -0.2], [s * 0.6, 0.5, -0.56]], 0.009, 18, 7), look.tail, at);
        } else for (const s of [-1, 1]) feelers.add(tube([[0, 0, 0], [s * 0.1, 0.05, 0.16], [s * 0.3, 0.17, 0.1], [s * 0.48, 0.2, -0.22], [s * 0.6, 0.1, -0.62]], 0.0042, 34, 5), look.tail, { x: s * 0.036, y: 0.004 });

        // 大螯
        const claws = [-1, 1].map((s) => {
            const L = look.clawLen;
            const F = look.clawFat;
            const k = species === 'blue' && s < 0 ? 0.86 : 1;
            const arm = new Part();
            // 沒有大螯的：一支跟其他腳一樣細的；斷掉的剩一小截，斷口剛長出來的嫩肉
            if (look.arms === 'none') return arm.add(tube([[0, 0, 0], [s * 0.1, -0.02, 0.06], [s * 0.13, -0.1, 0.13], [s * 0.1, -0.17, 0.17]], 0.0125, 14, 7), look.claw).build();
            if (look.arms === 'one' && s > 0) return arm.add(tube([[0, 0, 0], [s * 0.05, -0.02, 0.035], [s * 0.085, -0.015, 0.075]], 0.0165, 10, 8), look.claw).add(ball(0.022, 10), '#ffb9a8', { x: s * 0.088, y: -0.015, z: 0.08 }).build();
            const ink = (_x: number, _y: number, z: number) => 0.72 + 0.38 * Math.min(1, z / (0.5 * L));
            const elbow: [number, number, number] = [s * 0.12, -0.02, 0.17 * L * k];
            const wrist: [number, number, number] = [s * 0.13, 0.045, 0.33 * L * k];
            arm.add(tube([[0, 0, 0], [s * 0.07, -0.035, 0.05], elbow], 0.0155 * F, 12, 8), look.claw, {}, ink);
            arm.add(ball(0.0205 * F, 10), look.claw, { x: elbow[0], y: elbow[1], z: elbow[2] }, () => 0.8);
            arm.add(tube([elbow, [s * 0.128, 0.018, 0.25 * L * k], wrist], 0.019 * F, 10, 8), look.claw, {}, ink);
            arm.add(ball(0.0235 * F, 10), belly, { x: wrist[0], y: wrist[1], z: wrist[2] });
            if (look.arms === 'glove') {
                const at = { x: wrist[0], y: wrist[1] + 0.005, z: wrist[2] };
                arm.add(cyl(0.05, 0.042, 0.05, 16), '#fff3e0', { ...at, z: at.z + 0.02, rx: Math.PI / 2 });
                arm.add(ball(0.088, 20), '#e02a22', { ...at, z: at.z + 0.11, s: [0.92, 0.95, 1.12] }, () => 1);
                arm.add(ball(0.042, 14), '#c81f1a', { x: at.x - s * 0.062, y: at.y + 0.03, z: at.z + 0.09, s: [0.8, 0.8, 1.35] }, () => 1);
                return arm.build();
            }
            if (look.arms === 'broad') {
                // 照澳洲螯蝦：掌又寬又扁，外緣一片橘紅
                const z = wrist[2];
                arm.add(ball(0.1, 20), look.claw, { x: s * 0.13, y: 0.05, z: z + 0.11, s: [0.8, 0.62, 1.3] }, () => 1);
                arm.add(ball(0.05, 14), '#f0622a', { x: s * 0.19, y: 0.05, z: z + 0.11, s: [0.6, 0.95, 2] }, () => 1);
                arm.add(tube([[s * 0.165, 0.052, z + 0.19], [s * 0.185, 0.058, z + 0.28], [s * 0.135, 0.055, z + 0.36]], 0.028, 14, 9), look.claw, { s: [1, 1, 1] }, () => 0.92);
                arm.add(tube([[s * 0.09, 0.05, z + 0.18], [s * 0.07, 0.052, z + 0.26], [s * 0.105, 0.055, z + 0.34]], 0.021, 14, 9), look.claw, {}, () => 0.92);
                for (const [x, dz] of [[0.137, 0.365], [0.107, 0.345]] as const) arm.add(ball(0.019, 9), '#f0622a', { x: s * x, y: 0.055, z: z + dz });
                return arm.build();
            }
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
            seg.add(plate(w, h, SEG * 0.86), look.rings?.[i] ?? shell, { z: -SEG / 2 }, (_x, y, z) => (0.9 + y * 1.6) * (z < -SEG * 0.42 ? 0.72 : 1));
            seg.add(ring(w * 0.955, 0.0085, 24, Math.PI), look.stripes ?? band, { z: -SEG * 0.86, y: h * 0.02, s: [1, h / w, look.stripes ? 3.4 : 1.4] });
            seg.add(plate(w * 0.84, h * 0.42, SEG * 0.7), belly, { z: -SEG / 2, y: -h * 0.42 });
            for (const s of [-1, 1]) if (i < 5) seg.add(plate(0.02, 0.052, 0.017), belly, { x: s * w * 0.48, y: -h * 0.92, z: -SEG * 0.5, rx: 0.45 });
            if (look.tangle && i < 5) for (const [n, c] of ['#f4f1e6', '#ff8fb0', '#9fe0ff'].entries()) {
                seg.add(ring(w * 1.05, 0.0048, 26), c, { z: -SEG * (0.25 + n * 0.22), s: [1, h / w, 1], rx: Math.sin(i * 2.1 + n * 1.7) * 0.5, ry: Math.cos(i * 1.3 + n * 2.3) * 0.4 });
            }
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
        } else if (kind === 'hook') {
            // 嘴角一支鉤子，後面還拖著扯斷的線
            b.add(tube([[0.06, 0.02, 0.5], [0.1, -0.05, 0.56], [0.075, -0.13, 0.56], [0.03, -0.12, 0.52], [0.035, -0.07, 0.51]], 0.0085, 24, 7), '#dfe7ea', {}, 'metal');
            b.add(ball(0.016, 9), '#dfe7ea', { x: 0.06, y: 0.025, z: 0.5 }, 'metal');
            b.add(tube([[0.06, 0.025, 0.5], [0.16, 0.14, 0.46], [0.13, 0.2, 0.28], [0.2, 0.15, 0.1], [0.17, 0.22, -0.08], [0.24, 0.17, -0.22]], 0.0055, 40, 5), '#ff4a5e', {}, 'plastic');
        } else if (kind === 'marble') {
            b.add(ball(0.088, 22), '#8fe3ee', { y: -0.02, z: 0.68 }, 'plastic');
            b.add(ball(0.02, 9), '#ffffff', { x: 0.045, y: 0.038, z: 0.735 }, 'glow');
            // 彈珠裡那一撇顏色
            for (const [c, a] of [['#ff6f91', 0], ['#ffd23f', 2.1], ['#3a6ff0', 4.2]] as const) b.add(tube([[-0.06, 0, 0.062], [0, 0.03, 0.084], [0.06, 0, 0.062]], 0.013, 14, 6), c, { y: -0.02, z: 0.68, rx: a }, 'plastic');
        } else if (kind === 'line') {
            for (const [n, c] of ['#f4f1e6', '#ff8fb0', '#9fe0ff'].entries()) {
                for (let i = 0; i < 4; i++) b.add(ring(0.118, 0.0052, 30), c, { y: 0.004, z: 0.08 + i * 0.075 + n * 0.022, s: [1, 1.08, 1], rx: Math.sin(i * 1.9 + n * 2.2) * 0.42, ry: Math.cos(i * 2.6 + n) * 0.38 }, 'plastic');
                b.add(tube([[0.05, 0.12, 0.2], [0.14 + n * 0.04, 0.22 - n * 0.03, 0.12], [0.1 + n * 0.05, 0.14, -0.02 - n * 0.05], [0.22, 0.1 + n * 0.05, -0.16]], 0.0052, 26, 5), c, {}, 'plastic');
            }
            // 隔壁的浮標也一起來了
            b.add(cyl(0.022, 0.03, 0.055, 14), '#ff4a2e', { x: 0.15, y: 0.2, z: 0.16, rz: -0.5 }, 'plastic');
            b.add(cyl(0.03, 0.02, 0.055, 14), '#fff8e7', { x: 0.124, y: 0.152, z: 0.16, rz: -0.5 }, 'plastic');
            b.add(cyl(0.006, 0.006, 0.07, 7), '#ffd23f', { x: 0.178, y: 0.252, z: 0.16, rz: -0.5 }, 'plastic');
        } else if (kind === 'leaf') {
            // 姑婆芋的葉子當傘：葉柄夾在兩支螯中間，葉子往後蓋住頭
            const rim = new THREE.Shape();
            rim.moveTo(0, -0.05);
            rim.bezierCurveTo(0.05, -0.17, 0.25, -0.16, 0.24, 0.03);
            rim.bezierCurveTo(0.23, 0.2, 0.07, 0.3, 0, 0.44);
            rim.bezierCurveTo(-0.07, 0.3, -0.23, 0.2, -0.24, 0.03);
            rim.bezierCurveTo(-0.25, -0.16, -0.05, -0.17, 0, -0.05);
            // 兩邊往下垂，像一頂傘。中間要有點才彎得下去
            const sag = (x: number, y: number) => -1.5 * x * x - 0.55 * Math.max(0, y) ** 2;
            const grid = new THREE.PlaneGeometry(0.5, 0.62, 20, 24).translate(0, 0.14, 0);
            const edge = rim.getPoints(24);
            const at = grid.attributes.position!;
            for (let i = 0; i < at.count; i++) {
                const [x, y] = [at.getX(i), at.getY(i)];
                // 超出葉緣的收到葉緣上
                const mid = 0.03;
                const a = Math.atan2(y - mid, x);
                let out = 0;
                for (let k = 1; k < edge.length; k++) {
                    const [p, q] = [edge[k - 1]!, edge[k]!];
                    const [dx, dy] = [q.x - p.x, q.y - p.y];
                    const det = Math.cos(a) * dy - Math.sin(a) * dx;
                    if (Math.abs(det) < 1e-9) continue;
                    const far = (p.x * dy - (p.y - mid) * dx) / det;
                    const along = (p.x * Math.sin(a) - (p.y - mid) * Math.cos(a)) / det;
                    if (far > 0 && along >= -1e-6 && along <= 1 + 1e-6) out = Math.max(out, far);
                }
                const far = Math.min(Math.hypot(x, y - mid), out);
                const [nx, ny] = [Math.cos(a) * far, mid + Math.sin(a) * far];
                at.setXYZ(i, nx, ny, sag(nx, ny));
            }
            grid.computeVertexNormals();
            const leafAt: Place = { y: 0.36, z: 0.42, rx: -Math.PI / 2 - 0.18, s: [1.25, 1.25, 1.25] };
            b.add(grid, '#4f9a3c', leafAt, 'plastic');
            // 背面：翻過來再貼一張
            const under = grid.clone();
            under.setIndex([...under.index!.array].reverse());
            under.computeVertexNormals();
            b.add(under, '#7fb860', { ...leafAt, y: 0.357 }, 'plastic');
            const vein = (x: number, y: number): [number, number, number] => [x, y, sag(x, y) + 0.003];
            b.add(tube([vein(0, -0.04), vein(0, 0.14), vein(0, 0.42)], 0.006, 14, 5), '#b9dc8f', leafAt, 'plastic');
            for (const s of [-1, 1]) for (const [y, tx, ty] of [[0, 0.17, -0.06], [0.05, 0.2, 0.08], [0.14, 0.14, 0.22]] as const) b.add(tube([vein(0, y), vein(s * tx * 0.5, (y + ty) / 2), vein(s * tx, ty)], 0.0035, 10, 4), '#b9dc8f', leafAt, 'plastic');
            b.add(tube([[0, 0.35, 0.44], [0.01, 0.2, 0.62], [0, 0.03, 0.66], [0.01, -0.07, 0.62]], 0.013, 18, 7), '#8fbf5a', {}, 'plastic');
            // 葉子上的雨珠
            for (const [x, y, r] of [[0.1, 0.1, 0.016], [-0.13, 0.02, 0.02], [0.05, 0.26, 0.012], [-0.06, 0.2, 0.015], [0.16, -0.04, 0.013]] as const) {
                b.add(ball(r, 10), '#dff4ff', { x: x * 1.25, y: leafAt.y! + 1.25 * (sag(x, y) - Math.sin(0.18) * y) + 0.004, z: leafAt.z! - 1.25 * Math.cos(0.18) * y, s: [1, 0.6, 1] }, 'plastic');
            }
        } else if (kind === 'spots') {
            for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.add(ball(0.0155 - i * 0.0009, 9), i % 2 ? '#7dffe0' : '#c8fff2', { x: s * (0.1 - Math.abs(i - 2) * 0.006) * fat, y: 0.045 + 0.018 * Math.sin(i * 1.4), z: 0.05 + i * 0.056 }, 'glow');
        } else {
            // 鎮店蝦：背上長的藤壺與青苔、身上掛的舊鉤子、頭上的金冠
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

    /** 兩面各 0 生 … 1 剛好 … 1.6 焦。熟之前還看得到一點灰，過頭了就開始黑。`up`：1 右半邊朝上 … -1 左半邊朝上 */
    roast([left, right]: readonly [number, number], up: number): void {
        const cook = (v: number) => Math.min(1, Math.max(0, v / GOOD[0])) ** 2.4;
        const burn = (v: number) => Math.min(0.94, Math.max(0, (v - GOOD[1] + 0.06) / (BURN - GOOD[1])));
        this.cook.uCook.value.set(Math.max(this.done, cook(left)), cook(right));
        this.cook.uBurn.value.set(burn(left), burn(right));
        this.cook.uUp.value = up;
    }

    /**
     * `wild` 0 安靜掛著 … 1 正在彈；`tuck` 1 在水裡被拉著走，兩支螯往後收 … 0 張開。
     * `kick` 提在手上甩一下，尾巴捲多少；`wave` 1 兩支螯張開來揮
     */
    tick(dt: number, t: number, wild: number, tuck = 0, kick = 0, wave = 0): void {
        this.flap += dt * lerp(2.2, 30, wild);
        const beat = Math.sin(this.flap + this.seed);
        // 抱著東西的螯不能張開，東西會浮在半空
        const open = this.species === 'remote' || this.species === 'marble' ? 0 : wave;
        const snap = wild > 0.05 ? Math.pow(0.5 + 0.5 * beat, 1.6) * wild : 0;
        this.pose(0.34 + 0.05 * Math.sin(t * 1.7) + Math.max(snap, kick) * 0.95);
        this.claws.forEach((c, i) => {
            const s = i ? 1 : -1;
            c.rotation.y = s * lerp(0.5 + 0.16 * Math.sin(t * 1.9 + i * 2.1) + wild * 0.4 * Math.sin(this.flap * 0.7 + i) + open * (0.22 * Math.sin(t * 1.5 + i * 2.4) + kick * 0.3), 2.75, tuck);
            c.rotation.x = 0.3 + 0.16 * Math.sin(t * 1.4 + i) - wild * 0.4 * Math.sin(this.flap * 0.6 + i * 2) + open * (0.34 * Math.sin(t * 1.15 + i * 1.9) - kick * 0.5);
        });
        this.feelers.rotation.set(0.12 * Math.sin(t * 1.1) + wild * 0.25 * beat + kick * 0.3, 0.1 * Math.sin(t * 0.8), 0);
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
    const add = (geo: THREE.BufferGeometry, color: string, at: Place = {}) => p.push(piece(geo, color, placed(at)));
    add(new THREE.SphereGeometry(1, 10, 6), '#8fb7a8', { z: 0.075, s: [0.026, 0.024, 0.075] });
    for (let i = 0; i < 4; i++) add(new THREE.SphereGeometry(1, 8, 5), i % 2 ? '#6f978c' : '#8fb7a8', { z: -0.012 - i * 0.033, y: -i * i * 0.0012, s: [0.023 - i * 0.003, 0.021 - i * 0.003, 0.023] });
    add(new THREE.SphereGeometry(1, 8, 4), '#d98a5e', { z: -0.155, y: -0.012, s: [0.032, 0.004, 0.022] });
    for (const s of [-1, 1]) {
        add(tube([[s * 0.02, 0, 0.1], [s * 0.05, 0, 0.15], [s * 0.036, 0, 0.23]], 0.0062, 8, 5), '#4f86d8');
        add(tube([[s * 0.01, 0.01, 0.14], [s * 0.09, 0.02, 0.17], [s * 0.15, 0.01, 0.04]], 0.0016, 10, 3), '#d98a5e');
    }
    return joined(p);
}

/** 有特色的地方要拍得到：身體捲多少、從多高往下拍、轉多少、兩支螯怎麼擺 */
const SHOTS: Partial<Record<SpeciesId, { curl?: number; down?: number; turn?: number; fists?: true }>> = {
    tiger: { curl: 0.3 }, cray: { down: 0.62, turn: 0.75, curl: 0.3, fists: true }, lobster: { curl: 0.34, turn: 0.8 }, boxer: { curl: 0.7, turn: 0.55 },
    half: { curl: 0.85, down: 0.3 }, glow: { curl: 0.95 }, rainbow: { curl: 0.2, down: 0.25 }, noodle: { curl: 0.4, down: 0.25 }, grudge: { turn: 0.62, down: 0.2 },
};
/** 圖鑑、戰利品卡用的照片：直接拍模型 */
export function photograph(renderer: THREE.WebGLRenderer, env: THREE.Texture | null, species: SpeciesId, size = 320, color?: ColorId): Promise<string> {
    const scene = studio(env);
    const [min, max] = speciesOf(species).grams;
    const shrimp = new Shrimp(species, (min + max) / 2, color);
    shrimp.root.scale.setScalar(1);
    const { curl = 0.52, down = 0.12, turn = 0.92, fists } = SHOTS[species] ?? {};
    shrimp.pose(curl);
    // 遙控器、彈珠夾在兩螯中間，手不能舉開
    if (species !== 'remote' && species !== 'marble' && !fists) shrimp.brandish();
    shrimp.root.rotation.set(down, turn, 0.16, 'YXZ');
    scene.add(shrimp.root);
    const bounds = new THREE.Box3();
    shrimp.root.updateWorldMatrix(true, true);
    shrimp.root.traverse((o) => {
        // 長鬚不算進構圖，不然蝦子會變很小；龍蝦的兩根粗鬚就是牠的樣子，要算
        if (o instanceof THREE.Mesh && (species === 'lobster' || o.parent !== shrimp.root.children[2])) bounds.expandByObject(o, true);
    });
    const url = snapshot(renderer, scene, framed(bounds), size);
    kept.get(shrimp.clear)?.dispose();
    kept.set(shrimp.clear, shrimp);
    return url;
}
/** 實心、半透明各留一隻到下一張拍完：全丟光的話顯示卡會把畫法一起丟掉，每張都要重新準備 */
const kept = new Map<boolean, Shrimp>();
