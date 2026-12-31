/** 門邊的夾娃娃機，照台灣店裡最常見的那種：亮黃色的方鐵櫃、彩色燈箱、直條跑馬燈、雷射反光的背板、右邊凸一個投幣箱 */
import * as THREE from 'three';
import { BAITS, DRINKS } from '../engine/balance.ts';
import { BED_Y, HOLE, PRONG, RAIL_Y, SIZES, type Box, type Claw } from '../engine/claw.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Batch, ball, blob, box, canvasTexture, chase, cyl, haloTexture, matte, smooth01, texturedPlane, tube } from './kit.ts';
import { CLAW_AT, FLOOR_Y, ROOM } from './layout.ts';
import { FONT } from './signs.ts';

export interface ClawMachine {
    root: THREE.Group;
    glow: THREE.Mesh;
    power: (k: number) => void;
    tick: (dt: number) => void;
    /** 裡面的盒子跟爪子照 `claw` 走。`picture`：盒子上印的照片 */
    attach: (claw: Claw<string>, picture: (item: string) => Promise<string> | null) => void;
    /** 走到機台前面了，盒子上的照片一張一張印上去 */
    develop: (renderer: THREE.WebGLRenderer) => void;
    /** 有人在玩：爪子照他按的走，不自己跑 */
    playing: (on: boolean) => void;
    /** 投了多少、保夾多少，紅字那一塊 */
    count: (paid: number, sure: number) => void;
}

const YELLOW = '#ffcf12';
const DEEP = '#e0a800';
const W = 0.86;
type G = CanvasRenderingContext2D;

/** 氣球、星星、小熊、蝦子：台灣機台下面那種熱鬧的貼紙 */
function balloon(g: G, x: number, y: number, r: number, color: string): void {
    const shade = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    shade.addColorStop(0, '#fff');
    shade.addColorStop(0.25, color);
    shade.addColorStop(1, color);
    g.strokeStyle = 'rgba(120,70,0,.5)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x, y + r);
    g.quadraticCurveTo(x + r * 0.4, y + r * 1.6, x - r * 0.1, y + r * 2.2);
    g.stroke();
    g.fillStyle = shade;
    g.beginPath();
    g.ellipse(x, y, r * 0.88, r, 0, 0, Math.PI * 2);
    g.fill();
}
function bear(g: G, x: number, y: number, r: number, color: string): void {
    g.strokeStyle = '#5a3210';
    g.lineWidth = 4;
    g.fillStyle = color;
    const round = (dx: number, dy: number, rx: number, ry = rx) => {
        g.beginPath();
        g.ellipse(x + dx * r, y + dy * r, rx * r, ry * r, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
    };
    for (const s of [-1, 1]) round(s * 0.72, -0.72, 0.34);
    round(0, 1.45, 0.85, 0.95);
    for (const s of [-1, 1]) round(s * 0.95, 1.15, 0.3, 0.45);
    round(0, 0, 1, 0.9);
    g.fillStyle = '#ffe9c6';
    round(0, 0.3, 0.42, 0.32);
    round(0, 1.55, 0.5, 0.58);
    g.fillStyle = '#2a1608';
    g.strokeStyle = 'transparent';
    for (const s of [-1, 1]) round(s * 0.38, -0.12, 0.1, 0.14);
    round(0, 0.18, 0.13, 0.09);
}
const star = (g: G, x: number, y: number, r: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
        const [a, k] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? 0.45 : 1];
        g.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
    }
    g.fill();
};
/** 黃底上一條一條彩帶 */
function party(g: G, w: number, h: number): void {
    const back = g.createLinearGradient(0, 0, w, h);
    for (const [k, c] of [[0, '#ffe23a'], [0.5, '#ffc400'], [1, '#ff9d1c']] as const) back.addColorStop(k, c);
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    for (const [color, y, up] of [['rgba(255,95,140,.75)', 0.9, 0.55], ['rgba(255,255,255,.6)', 1.0, 0.7], ['rgba(80,200,120,.65)', 1.12, 0.8]] as const) {
        g.strokeStyle = color;
        g.lineWidth = h * 0.07;
        g.beginPath();
        g.moveTo(-10, h * y);
        g.bezierCurveTo(w * 0.3, h * up, w * 0.6, h * (y + 0.1), w + 10, h * (up - 0.25));
        g.stroke();
    }
}

const frontArt = () => canvasTexture(640, 520, (g) => {
    party(g, 640, 520);
    for (const [x, y, r, c] of [[70, 90, 44, '#ff5f8f'], [190, 60, 30, '#7ed957'], [585, 440, 40, '#ff7a2e'], [520, 480, 28, '#8a62e8'], [335, 80, 38, '#37b7ff'], [35, 230, 24, '#8a62e8']] as const) balloon(g, x, y, r, c);
    bear(g, 385, 300, 52, '#c78a4c');
    for (const [x, y, r, c] of [[270, 150, 18, '#fff'], [450, 170, 14, '#ff5f8f'], [140, 180, 14, '#fff'], [300, 450, 16, '#fff']] as const) star(g, x, y, r, c);
});
const headArt = () => canvasTexture(768, 224, (g) => {
    party(g, 768, 224);
    for (const [x, y, r, c] of [[48, 60, 34, '#ff5f8f'], [720, 66, 36, '#7ed957'], [668, 178, 24, '#37b7ff'], [104, 180, 24, '#8a62e8']] as const) balloon(g, x, y, r, c);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `900 112px ${FONT.sign}`;
    for (const [color, width] of [['#7c0f2c', 30], ['#fff', 18]] as const) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.strokeText('選物販賣機', 384, 104);
    }
    const ink = g.createLinearGradient(0, 50, 0, 160);
    ink.addColorStop(0, '#ff4f6d');
    ink.addColorStop(1, '#d3123f');
    g.fillStyle = ink;
    g.fillText('選物販賣機', 384, 104);
    g.font = `900 34px ${FONT.sign}`;
    g.strokeStyle = '#7c0f2c';
    g.lineWidth = 9;
    g.strokeText('蝦趣多', 384, 192);
    g.fillStyle = '#fff';
    g.fillText('蝦趣多', 384, 192);
});
/** 銀色雷射紙：一格一格斜斜的，粉、藍、紫輪著閃 */
const foil = () => canvasTexture(256, 256, (g) => {
    const tones = ['#a9b4c9', '#b7a6cf', '#93b4d6', '#cfa9be', '#9ecabf', '#c3c8d2'];
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
        const [x, y] = [i * 16, j * 16];
        g.fillStyle = tones[(i * 5 + j * 3 + ((i * j) % 4)) % tones.length]!;
        g.fillRect(x, y, 16, 16);
        g.fillStyle = 'rgba(255,255,255,.22)';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 16, y);
        g.lineTo(x, y + 16);
        g.fill();
    }
}, [2, 2]);

function cabinet(b: Batch): void {
    // 下半身、上面的燈箱、四根柱子、玻璃門的框
    b.add(box(W, 0.74, 0.8, 0.012), YELLOW, { y: 0.41 }, 'plastic');
    b.add(box(W - 0.05, 0.05, 0.74, 0), '#2a2a2e', { y: 0.025 });
    b.add(box(W, 0.3, 0.8, 0.012), YELLOW, { y: 1.75 }, 'plastic');
    b.add(box(W, 0.3, 0.05, 0.01), DEEP, { y: 1.75, z: 0.395 }, 'plastic');
    for (const x of [-1, 1]) {
        for (const z of [-0.375, 0.375]) b.add(box(0.05, 0.84, 0.05, 0.006), YELLOW, { x: x * 0.405, y: 1.19, z }, 'plastic');
        b.add(box(0.036, 0.8, 0.026, 0.004), YELLOW, { x: x * 0.352, y: 1.19, z: 0.392 }, 'plastic');
    }
    for (const y of [0.798, 1.582]) b.add(box(0.7, 0.036, 0.026, 0.004), YELLOW, { y, z: 0.392 }, 'plastic');
    b.add(cyl(0.013, 0.013, 0.014, 14), '#8d9498', { x: -0.352, y: 1.12, z: 0.408, rx: Math.PI / 2 }, 'metal');
    // 粉紅色的檯面，洞口挖掉一塊
    const [hx, hz] = [HOLE.x + HOLE.half, HOLE.z - HOLE.half];
    const slab = (x0: number, x1: number, z0: number, z1: number) => b.add(box(x1 - x0, 0.05, z1 - z0, 0), '#ff9cc4', { x: (x0 + x1) / 2, y: BED_Y - 0.025, z: (z0 + z1) / 2 });
    slab(hx, 0.38, -0.36, 0.36);
    slab(-0.38, hx, -0.36, hz);
    b.add(box(0.24, 0.02, 0.24, 0), '#1c1216', { x: HOLE.x, y: BED_Y - 0.066, z: HOLE.z });
    b.add(box(0.006, 0.1, 0.24, 0), '#b9527e', { x: hx - 0.003, y: BED_Y - 0.07, z: HOLE.z });
    b.add(box(0.24, 0.1, 0.006, 0), '#b9527e', { x: HOLE.x, y: BED_Y - 0.07, z: hz + 0.003 });
    // 檯面前的操作台：黃色斜板、搖桿的座、大紅鈕
    b.add(box(W - 0.02, 0.05, 0.19, 0.014), YELLOW, { y: 0.735, z: 0.475, rx: 0.2 }, 'plastic');
    b.add(box(W - 0.02, 0.1, 0.12, 0.012), DEEP, { y: 0.68, z: 0.44 }, 'plastic');
    b.add(cyl(0.044, 0.046, 0.008, 24), '#1d1d22', { x: -0.16, y: 0.762, z: 0.475, rx: 0.2 }, 'plastic');
    b.add(cyl(0.042, 0.044, 0.014, 24), '#f7f7f2', { x: 0.02, y: 0.764, z: 0.475, rx: 0.2 }, 'plastic');
    b.add(cyl(0.031, 0.033, 0.026, 24), '#ff2f28', { x: 0.02, y: 0.774, z: 0.477, rx: 0.2 }, 'glow');
    // 紅字的框
    b.add(box(0.19, 0.085, 0.03, 0.008), '#17171b', { x: 0.26, y: 0.785, z: 0.46, rx: -0.5 }, 'plastic');
    // 右邊凸出來的投幣箱，兩個投幣口
    b.add(box(0.31, 0.36, 0.13, 0.012), YELLOW, { x: 0.245, y: 0.46, z: 0.46 }, 'plastic');
    b.add(box(0.315, 0.012, 0.135, 0.004), DEEP, { x: 0.245, y: 0.275, z: 0.46 }, 'plastic');
    for (const x of [0.185, 0.305]) {
        b.add(box(0.08, 0.17, 0.012, 0.006), '#b9c1c5', { x, y: 0.5, z: 0.529 }, 'metal');
        b.add(box(0.034, 0.05, 0.012, 0.005), '#eef2f3', { x, y: 0.55, z: 0.535 }, 'metal');
        b.add(box(0.006, 0.032, 0.006, 0), '#17181d', { x, y: 0.55, z: 0.541 });
        b.add(box(0.046, 0.045, 0.012, 0.004), '#23252b', { x, y: 0.455, z: 0.535 }, 'plastic');
    }
    // 左下的取物口，透明的活動門
    b.add(box(0.36, 0.27, 0.02, 0.012), '#e8ecee', { x: -0.2, y: 0.23, z: 0.404 }, 'metal');
    b.add(box(0.31, 0.22, 0.016, 0.008), '#17171b', { x: -0.2, y: 0.23, z: 0.41 }, 'plastic');
    b.add(box(0.29, 0.17, 0.01, 0.006), '#8e979d', { x: -0.2, y: 0.24, z: 0.42, rx: 0.08 }, 'plastic');
    // 爪子走的軌道、天花板的燈管
    for (const z of [-0.3, 0.3]) b.add(cyl(0.009, 0.009, 0.76, 8), '#c3ccce', { y: 1.59, z, rz: Math.PI / 2 }, 'metal');
    b.add(box(0.6, 0.012, 0.03, 0.004), '#fbfdff', { y: 1.594, z: -0.34 }, 'glow');
}

/** 爪子：黑色馬達頭，三支銀色的爪、白色爪套；上面一條捲捲的電線 */
function gripper(): { root: THREE.Group; prongs: THREE.Group[]; cable: THREE.Object3D } {
    const root = new THREE.Group();
    root.add(new Batch()
        .add(cyl(0.024, 0.03, 0.05, 20), '#1f2026', { y: 0.032 }, 'plastic')
        .add(cyl(0.03, 0.03, 0.02, 20), '#7a45c8', { y: 0.002 }, 'plastic')
        .add(cyl(0.012, 0.012, 0.05, 12), '#d7dde0', { y: -0.028 }, 'metal')
        .add(cyl(0.02, 0.016, 0.014, 14), '#1f2026', { y: -0.055 }, 'plastic')
        .build(false));
    const turns = 9;
    const coil = Array.from({ length: turns * 8 + 1 }, (_, i) => {
        const [k, a] = [i / (turns * 8), (i / 8) * Math.PI * 2];
        const r = 0.011 * Math.min(1, k * 8, (1 - k) * 8);
        return [Math.cos(a) * r, k, Math.sin(a) * r] as const;
    });
    const cable = new Batch().add(tube(coil, 0.0028, turns * 12, 5), '#24252b', {}, 'plastic').add(cyl(0.0018, 0.0018, 1, 5), '#9aa3a8', { y: 0.5 }, 'metal').build(false);
    cable.position.y = 0.05;
    root.add(cable);
    const prongs = [0, 1, 2].map((i) => {
        const turn = new THREE.Group();
        turn.rotation.y = (i * Math.PI * 2) / 3;
        const { foot, drop, elbow, knee, tip } = PRONG;
        const prong = new Batch()
            .add(tube([[0, 0.004, 0.02], [0, -0.02, elbow * 0.78], [0, -knee * 0.62, elbow], [0, -knee, elbow * 0.94], [0, -drop, foot]], 0.0062, 18, 8), '#dfe5e8', {}, 'metal')
            .add(ball(tip * 0.92, 12), '#f7f7f4', { y: -drop, z: foot, s: [1.15, 1, 1] }, 'plastic')
            .build(false);
        turn.add(prong);
        root.add(turn);
        return prong;
    });
    return { root, prongs, cable };
}

const FACE_PX = 192;
/** 盒子的圖全部印在同一張紙上，一次就畫完：幾欄幾列。獎品 24 樣，加上餌料、飲料 */
const SHEET = 6;
const MOST = SHEET * SHEET;
/** 餌料和飲料的盒子上印品名 */
const SNACKS: Record<string, string> = Object.fromEntries([...BAITS.map((b) => [`bait:${b.id}`, b.name]), ...DRINKS.map((d) => [`drink:${d.id}`, d.name])]);
const PAPERS = [['#ff5f8f', '#ffd9e6'], ['#2f8fe8', '#d6ecff'], ['#8a62e8', '#e9defc'], ['#17a678', '#d6f5e8'], ['#ff7a2e', '#ffe6d2'], ['#23242c', '#f0e2b4']] as const;
/** 一個公仔盒的正面：上面一條色帶，底下一個窗印著裡面是什麼 */
function label(g: G, nth: number, item: string, photo?: HTMLImageElement): void {
    const [ink, pale] = PAPERS[(nth * 5 + Math.floor(nth / SHEET)) % PAPERS.length]!;
    g.save();
    g.translate((nth % SHEET) * FACE_PX, Math.floor(nth / SHEET) * FACE_PX);
    g.fillStyle = ink;
    g.fillRect(0, 0, FACE_PX, FACE_PX);
    g.fillStyle = pale;
    g.beginPath();
    g.roundRect(12, 30, FACE_PX - 24, FACE_PX - 42, 14);
    g.fill();
    for (let i = 0; i < 5; i++) star(g, 24 + i * 36, 15, 8, i % 2 ? '#fff' : pale);
    const word = SNACKS[item];
    if (photo) g.drawImage(photo, 24, 36, FACE_PX - 48, FACE_PX - 48);
    else if (!word) star(g, FACE_PX / 2, 110, 46, ink);
    if (word) {
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = ink;
        const [a, b] = [word.slice(0, 2), word.slice(2)];
        g.font = `900 ${b ? 58 : 72}px ${FONT.sign}`;
        g.fillText(a, FACE_PX / 2, b ? 82 : 108);
        g.fillText(b, FACE_PX / 2, 144);
    }
    g.restore();
}
/** 全部的盒子一次畫：每一盒記著自己印的是那張紙上的哪一格 */
function crates() {
    let pen: G;
    const map = canvasTexture(FACE_PX * SHEET, FACE_PX * SHEET, (g) => (pen = g));
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    // 左右跟底下是素的：都取紙邊的顏色
    const uv = geo.attributes.uv!;
    for (let i = 0; i < uv.count; i++) {
        const face = Math.floor(i / 4);
        if (face === 0 || face === 1 || face === 3) uv.setXY(i, 0.02, 0.5);
        else uv.setXY(i, 0.01 + uv.getX(i) * 0.98, 0.01 + uv.getY(i) * 0.98);
    }
    const cell = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
    geo.setAttribute('cell', cell);
    const mat = matte({ map });
    mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = ( vMapUv + cell ) / ${SHEET.toFixed(1)};`);
    };
    const mesh = new THREE.InstancedMesh(geo, mat, MOST);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    const cells = new Map<string, number>();
    const [at, where, turn, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
    return {
        mesh,
        /** 照片洗好了，印上去。整張紙重傳一次會頓，只傳那一格 */
        develop(renderer: THREE.WebGLRenderer, picture: (item: string) => Promise<string> | null) {
            for (const [item, nth] of cells) void picture(item)?.then(async (url) => {
                const photo = new Image();
                photo.src = url;
                await photo.decode();
                label(pen, nth, item, photo);
                const [x, y] = [nth % SHEET, Math.floor(nth / SHEET)];
                const patch = canvasTexture(FACE_PX, FACE_PX, (g) => g.drawImage(pen.canvas, -x * FACE_PX, -y * FACE_PX));
                renderer.copyTextureToTexture(patch, map, null, new THREE.Vector2(x * FACE_PX, (SHEET - 1 - y) * FACE_PX));
                patch.dispose();
            }).catch(() => {});
        },
        settle(boxes: readonly Box<string>[]) {
            mesh.count = Math.min(MOST, boxes.length);
            boxes.slice(0, MOST).forEach((it, i) => {
                let nth = cells.get(it.item);
                if (nth === undefined) {
                    cells.set(it.item, (nth = cells.size));
                    label(pen, nth, it.item);
                    map.needsUpdate = true;
                }
                cell.setXY(i, nth % SHEET, SHEET - 1 - Math.floor(nth / SHEET));
                const { half } = SIZES[it.size];
                mesh.setMatrixAt(i, at.compose(where.copy(it.body.position), turn.copy(it.body.quaternion), size.set(half.x * 2, half.y * 2, half.z * 2)));
            });
            cell.needsUpdate = mesh.instanceMatrix.needsUpdate = true;
        },
    };
}

const LED_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;
/** 一顆一顆的燈珠，顏色往上跑 */
const LED_FRAG = /* glsl */ `
varying vec2 vUv; uniform float uTime; uniform float uPower;
void main() {
    float n = vUv.y * 34.0; vec2 p = vec2( vUv.x - 0.5, ( fract( n ) - 0.5 ) * 0.8 );
    float bead = 1.0 - smoothstep( 0.16, 0.46, length( p ) );
    vec3 hue = 0.5 + 0.5 * cos( 6.2832 * ( floor( n ) / 14.0 - uTime * 0.35 + vec3( 0.0, 0.33, 0.67 ) ) );
    gl_FragColor = vec4( mix( vec3( 0.05 ), hue * 1.5 + 0.12, bead ) * mix( 0.12, 1.0, uPower ), 1.0 );
}`;

/** 沒人玩的時候，自己多久下去抓一次、一趟幾秒 */
const DEMO = { every: 11, secs: 4.4, up: 1.4, down: 1.2 };

export function clawMachine(): ClawMachine {
    const root = new THREE.Group();
    root.position.set(CLAW_AT.x, FLOOR_Y, CLAW_AT.z);
    root.rotation.y = Math.PI;
    const b = new Batch();
    cabinet(b);
    root.add(b.build());

    const uniforms = { uTime: { value: 0 }, uPower: { value: 1 } };
    const led = new THREE.ShaderMaterial({ uniforms, vertexShader: LED_VERT, fragmentShader: LED_FRAG, toneMapped: false });
    for (const x of [-0.405, 0.405]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.84), led);
        strip.position.set(x, 1.19, 0.4015);
        root.add(strip);
    }
    const add = (w: number, h: number, map: THREE.Texture, glow: boolean, x: number, y: number, z: number, rx = 0) => {
        const mesh = texturedPlane(w, h, map, glow);
        mesh.position.set(x, y, z);
        mesh.rotation.x = rx;
        root.add(mesh);
        return mesh;
    };
    add(0.8, 0.235, headArt(), true, 0, 1.75, 0.4215);
    const front = add(0.84, 0.56, frontArt(), false, 0, 0.36, 0.4015);
    // 兩邊也貼一樣的：下面一大片，上面一條
    const sides = [-1, 1].flatMap((s) => ([[0.7, 0.42, 1], [0.3, 1.75, 0.4]] as const).map(([h, y, k]) => {
        const g = new THREE.PlaneGeometry(0.76, h);
        const uv = g.attributes.uv!;
        for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * k);
        return g.rotateY((s * Math.PI) / 2).translate(s * (W / 2 + 0.002), y - front.position.y, -front.position.z);
    }));
    front.geometry = mergeGeometries([front.geometry, ...sides]);
    add(0.76, 0.74, foil(), true, 0, 1.21, -0.355);

    // 紅字：投了多少、保夾多少
    let digits: G;
    const face = (paid: number, sure: number) => {
        digits.fillStyle = '#1a0508';
        digits.fillRect(0, 0, 256, 112);
        digits.textBaseline = 'middle';
        digits.textAlign = 'right';
        digits.fillStyle = '#ff3324';
        digits.font = `60px ${FONT.led}`;
        digits.fillText(String(paid), 244, 38);
        digits.font = `34px ${FONT.led}`;
        digits.fillText(String(sure), 244, 88);
        digits.textAlign = 'left';
        digits.fillStyle = '#ffb3a8';
        digits.font = `26px ${FONT.sign}`;
        digits.fillText('已投', 12, 40);
        digits.fillText('保夾', 12, 90);
    };
    const screen = canvasTexture(256, 112, (g) => {
        digits = g;
        face(0, 0);
    });
    add(0.17, 0.0744, screen, true, 0.26, 0.793, 0.4745, -0.5);

    const stick = new THREE.Group();
    stick.add(new Batch().add(cyl(0.007, 0.007, 0.07, 10), '#dfe5e7', { y: 0.035 }, 'metal').add(ball(0.024, 18), '#ffd21f', { y: 0.082 }, 'plastic').build(false));
    stick.position.set(-0.16, 0.764, 0.475);
    root.add(stick);

    // 洞口的透明擋板
    const clear = matte({ color: '#dff4ff', transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
    const [hx, hz] = [HOLE.x + HOLE.half, HOLE.z - HOLE.half];
    for (const [w, x, z, turn] of [[HOLE.half * 2 + 0.01, hx + 0.004, HOLE.z, Math.PI / 2], [HOLE.half * 2 + 0.01, HOLE.x, hz - 0.004, 0]] as const) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, HOLE.lip), clear);
        pane.position.set(x, BED_Y + HOLE.lip / 2, z);
        pane.rotation.y = turn;
        root.add(pane);
    }
    const rim = new Batch();
    rim.add(box(0.008, 0.005, HOLE.half * 2 + 0.01, 0), '#ffffff', { x: hx + 0.004, y: BED_Y + HOLE.lip, z: HOLE.z }, 'plastic');
    rim.add(box(HOLE.half * 2 + 0.01, 0.005, 0.008, 0), '#ffffff', { x: HOLE.x, y: BED_Y + HOLE.lip, z: hz - 0.004 }, 'plastic');
    root.add(rim.build(false));

    // 玻璃上斜斜的反光：正面、左右兩側
    const shine = matte({
        transparent: true, depthWrite: false, map: canvasTexture(128, 128, (g) => {
            g.fillStyle = 'rgba(255,255,255,.04)';
            g.fillRect(0, 0, 128, 128);
            g.fillStyle = 'rgba(255,255,255,.2)';
            for (const [x, w] of [[18, 12], [40, 4], [88, 6]] as const) {
                g.beginPath();
                g.moveTo(x + 30, 0);
                g.lineTo(x + 30 + w, 0);
                g.lineTo(x + w, 128);
                g.lineTo(x, 128);
                g.fill();
            }
        }),
    });
    for (const [x, z, turn, w] of [[0, 0.385, 0, 0.7], [0.405, 0, Math.PI / 2, 0.7], [-0.405, 0, -Math.PI / 2, 0.7]] as const) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.8), shine);
        pane.position.set(x, 1.19, z);
        pane.rotation.y = turn;
        root.add(pane);
    }

    const { root: grip, prongs, cable } = gripper();
    const bridge = new Batch().add(box(0.028, 0.016, 0.6, 0.004), '#aab4b7', { y: 1.59 }, 'metal').build(false);
    const motor = new Batch().add(box(0.075, 0.034, 0.075, 0.006), '#2a2b32', { y: 1.578 }, 'plastic').build(false);
    root.add(grip, bridge, motor);

    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.9), new THREE.MeshBasicMaterial({ map: haloTexture(), color: '#ffe08a', transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    glow.renderOrder = 5;
    glow.position.set(CLAW_AT.x, FLOOR_Y + 1.15, ROOM.z - 1.12);
    glow.rotation.y = Math.PI;

    // 爪子正下方的影子：看它落在哪裡，就知道對準了沒
    const shade = blob(0.06, 0.06, 0.7);
    shade.visible = false;
    root.add(shade);

    let claw: Claw<string> | null = null;
    let print: (item: string) => Promise<string> | null;
    let played = false;
    const pile = crates();
    root.add(pile.mesh);
    const hang = (x: number, y: number, z: number, carX: number, carZ: number) => {
        grip.position.set(x, y, z);
        bridge.position.x = motor.position.x = carX;
        motor.position.z = carZ;
        cable.scale.y = Math.max(0.05, Math.hypot(carX - x, RAIL_Y - y, carZ - z) - 0.05);
    };
    const drive = (c: Claw<string>, dt: number) => {
        const { position: p, quaternion: q } = c.hub;
        hang(p.x, p.y, p.z, c.car.x, c.car.z);
        grip.quaternion.copy(q);
        prongs.forEach((prong, i) => (prong.rotation.x = -PRONG.open * c.open[i]!));
        stick.rotation.z = chase(stick.rotation.z, -c.stick.x * 0.42, 18, dt);
        stick.rotation.x = chase(stick.rotation.x, c.stick.z * 0.42, 18, dt);
        shade.visible = c.phase === 'steer' || c.phase === 'down';
        let y = BED_Y;
        for (const { size, body } of c.boxes) {
            const { half } = SIZES[size];
            if (Math.abs(body.position.x - p.x) < half.x && Math.abs(body.position.z - p.z) < half.z) y = Math.max(y, body.position.y + half.y);
        }
        shade.position.set(p.x, y + 0.004, p.z);
    };

    let time = 0;
    /** 沒人玩的時候自己動給人看 */
    const roam = () => {
        shade.visible = false;
        const turn = time % DEMO.every;
        const k = turn / DEMO.secs;
        const reach = k < 1 ? smooth01(k * 3) * smooth01((1 - k) * 3) : 0;
        const close = k < 1 ? smooth01((k - 0.36) * 9) * smooth01((0.96 - k) * 12) : 0;
        const walk = Math.floor(time / DEMO.every) * (DEMO.every - DEMO.secs) + Math.max(0, turn - DEMO.secs);
        const [x, z] = [0.04 + Math.sin(walk * 0.8) * 0.2, Math.sin(walk * 0.53 + 1) * 0.04];
        hang(x, DEMO.up + (DEMO.down - DEMO.up) * reach, z, x, z);
        grip.quaternion.identity();
        grip.rotation.z = Math.cos(walk * 0.8) * 0.07 * (1 - reach);
        for (const p of prongs) p.rotation.x = -PRONG.open * (1 - close);
    };
    const tick = (dt: number) => {
        time += dt * uniforms.uPower.value;
        uniforms.uTime.value = time;
        if (played && claw) {
            pile.settle(claw.boxes);
            drive(claw, dt);
        } else roam();
    };
    tick(0);
    return {
        root, glow, tick,
        power: (k) => (uniforms.uPower.value = k),
        attach(next, picture) {
            claw = next;
            print = picture;
            pile.settle(claw.boxes);
        },
        develop: (renderer) => pile.develop(renderer, print),
        playing: (on) => (played = on),
        count(paid, sure) {
            face(paid, sure);
            screen.needsUpdate = true;
        },
    };
}
