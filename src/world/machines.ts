/** 門邊那一排：兩台會自己跑畫面的電動、一台爪子會動的夾娃娃機 */
import * as THREE from 'three';
import { Batch, ball, blob, box, canvasTexture, chase, cyl, haloTexture, matte, scatter, smooth01, texturedPlane, tube } from './kit.ts';
import { BOX, HOLE, type Box, type Claw } from '../engine/claw.ts';
import { skinKey } from '../engine/ways.ts';
import type { Skin } from '../engine/deeds.ts';
import { CLAW_AT, FLOOR_Y, ROOM } from './layout.ts';
import { FONT } from './signs.ts';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
/** 畫面用大顆的點，像以前的映像管 */
const screenOf = (paint: string) => /* glsl */ `
uniform float uTime, uPower;
varying vec2 vUv;
float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
float box(vec2 p, vec2 at, vec2 size) { vec2 d = abs(p - at) - size * 0.5; return step(max(d.x, d.y), 0.0); }
${paint}
void main() {
    vec2 bent = vUv - 0.5;
    bent *= 1.0 + dot(bent, bent) * 0.09;
    vec3 col = paint(floor((bent + 0.5) * vec2(128.0, 100.0)));
    col *= 0.9 + 0.1 * step(0.5, fract((bent.y + 0.5) * 50.0));
    col *= smoothstep(0.52, 0.47, max(abs(bent.x), abs(bent.y)));
    gl_FragColor = vec4(col * (0.03 + 0.97 * uPower), 1.0);
    #include <colorspace_fragment>
}`;
const RACE = screenOf(/* glsl */ `
vec3 paint(vec2 p) {
    float bend = sin(uTime * 0.37) * 26.0;
    if (p.y > 54.0) {
        vec3 sky = mix(vec3(1.0, 0.62, 0.32), vec3(0.16, 0.36, 0.78), (p.y - 54.0) / 46.0);
        sky = mix(sky, vec3(1.0, 0.92, 0.55), step(length((p - vec2(90.0 + bend * 0.5, 66.0))), 9.0));
        float ridge = 60.0 + 7.0 * sin((p.x + bend) * 0.09) + 4.0 * sin((p.x + bend) * 0.23);
        return p.y < ridge ? vec3(0.22, 0.2, 0.42) : sky;
    }
    float down = 55.0 - p.y;
    float deep = 60.0 / down;
    float beat = step(0.5, fract(deep * 1.6 + uTime * 3.4));
    float mid = 64.0 + bend * pow(1.0 - down / 55.0, 2.0);
    float off = abs(p.x - mid);
    float wide = 3.0 + down * 0.92;
    vec3 col = mix(vec3(0.16, 0.55, 0.22), vec3(0.22, 0.66, 0.28), beat);
    if (off < wide * 1.14) col = mix(vec3(0.95), vec3(0.85, 0.12, 0.12), beat);
    if (off < wide) col = mix(vec3(0.27, 0.28, 0.33), vec3(0.31, 0.32, 0.37), beat);
    if (off < wide * 0.035 + 0.4) col = mix(col, vec3(0.96), beat);
    vec2 foe = vec2(mid + sin(uTime * 0.9) * 9.0, 44.0 - fract(uTime * 0.21) * 34.0);
    float size = (55.0 - foe.y) / 34.0;
    if (box(p, foe, vec2(17.0, 8.0) * size) > 0.0) col = vec3(0.16, 0.5, 0.95);
    if (box(p, foe + vec2(0.0, 5.0) * size, vec2(11.0, 5.0) * size) > 0.0) col = vec3(0.75, 0.9, 1.0);
    vec2 car = vec2(64.0 - bend * 0.55, 13.0);
    if (box(p, car + vec2(0.0, -5.0), vec2(31.0, 5.0)) > 0.0) col = vec3(0.06);
    if (box(p, car, vec2(27.0, 9.0)) > 0.0) col = vec3(0.95, 0.2, 0.16);
    if (box(p, car + vec2(0.0, 7.0), vec2(17.0, 7.0)) > 0.0) col = vec3(0.6, 0.86, 1.0);
    if (box(vec2(abs(p.x - car.x), p.y), vec2(10.0, car.y + 1.0), vec2(5.0, 3.0)) > 0.0) col = vec3(1.0, 0.85, 0.3);
    return col;
}`);
const SPACE = screenOf(/* glsl */ `
const int BUG[8] = int[8](65, 34, 127, 219, 511, 381, 325, 40);
vec3 paint(vec2 p) {
    vec3 col = vec3(0.02, 0.02, 0.1);
    vec2 s = vec2(p.x, mod(p.y + floor(uTime * 9.0), 200.0));
    float star = hash(s);
    col += step(0.993, star) * mix(vec3(0.5, 0.8, 1.0), vec3(1.0, 0.8, 0.4), fract(star * 77.0));
    float march = floor(uTime * 2.0);
    vec2 q = p - vec2(13.0 + abs(mod(march, 16.0) - 8.0) * 1.6, 50.0);
    vec2 cell = floor(q / vec2(16.0, 13.0));
    vec2 f = floor(mod(q, vec2(16.0, 13.0)));
    float shot = fract(uTime * 0.8);
    float ship = 64.0 + sin(uTime * 0.7) * 42.0;
    if (cell.x >= 0.0 && cell.x < 6.0 && cell.y >= 0.0 && cell.y < 3.0 && f.x < 9.0 && f.y < 8.0 && hash(cell + floor(uTime / 11.0)) > fract(uTime / 11.0) * 0.8) {
        int row = BUG[int(f.y)];
        if ((row >> int(f.x) & 1) == 1) col = cell.y > 1.5 ? vec3(1.0, 0.45, 0.8) : cell.y > 0.5 ? vec3(1.0, 0.75, 0.25) : vec3(0.4, 0.9, 1.0);
    }
    if (box(p, vec2(floor(ship - sin(uTime * 0.7) * 2.0), 14.0 + shot * 80.0), vec2(1.6, 7.0)) > 0.0) col = vec3(1.0, 1.0, 0.6);
    if (box(p, vec2(floor(ship), 9.0), vec2(15.0, 4.0)) + box(p, vec2(floor(ship), 12.0), vec2(5.0, 6.0)) > 0.0) col = vec3(0.45, 1.0, 0.55);
    return col;
}`);

export interface Machines {
    root: THREE.Group;
    /** 旁邊那圈光暈，停電要跟著暗 */
    glow: THREE.Mesh[];
    power: (k: number) => void;
    tick: (dt: number) => void;
    /** 夾娃娃機裡的盒子。`picture`：盒子上印的照片 */
    stock: (claw: Claw, picture: (item: Skin) => Promise<string>) => void;
    /** 有人在玩：爪子照他按的走，不自己跑 */
    playing: (on: boolean) => void;
}

const signOf = (w: number, h: number, text: string, back: string, ink: string) => texturedPlane(w, h, canvasTexture(320, Math.round((320 * h) / w), (g) => {
    const high = Math.round((320 * h) / w);
    g.fillStyle = back;
    g.fillRect(0, 0, 320, high);
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(0, 0, 320, high * 0.4);
    g.font = `900 ${high * 0.66}px ${FONT.sign}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 10;
    g.strokeStyle = '#1a1230';
    g.strokeText(text, 160, high / 2 + 3);
    g.fillStyle = ink;
    g.fillText(text, 160, high / 2 + 3);
}), true);

function arcade(b: Batch, body: string, trim: string, dark: string): void {
    // 機身：下面一個櫃子、上面往後縮，兩片側板包住
    b.add(box(0.66, 0.96, 0.62, 0.012), body, { y: 0.54, z: -0.02 }, 'plastic');
    b.add(box(0.66, 0.86, 0.32, 0.012), body, { y: 1.4, z: -0.17 }, 'plastic');
    b.add(box(0.7, 0.07, 0.64, 0.01), '#17181d', { y: 0.035, z: -0.02 });
    for (const s of [-1, 1]) {
        b.add(box(0.036, 1.03, 0.72, 0.014), body, { x: s * 0.345, y: 0.555, z: 0 }, 'plastic');
        b.add(box(0.036, 0.86, 0.44, 0.014), body, { x: s * 0.345, y: 1.4, z: -0.13 }, 'plastic');
        // 側板的亮邊、側面的彩色斜條
        b.add(box(0.04, 1.0, 0.014, 0.006), trim, { x: s * 0.345, y: 0.56, z: 0.361 }, 'plastic');
        b.add(box(0.04, 0.8, 0.014, 0.006), trim, { x: s * 0.345, y: 1.41, z: 0.091 }, 'plastic');
        for (let i = 0; i < 3; i++) b.add(box(0.006, 0.07, 0.62, 0), i % 2 ? '#fff6dc' : trim, { x: s * 0.3625, y: 0.44 + i * 0.1, z: 0, rx: -0.42, s: [1, 1, 0.92] });
    }
    // 螢幕的黑框
    b.add(box(0.655, 0.6, 0.03, 0.01), '#101116', { y: 1.35, z: -0.012 }, 'plastic');
    b.add(box(0.655, 0.05, 0.1, 0.012), '#101116', { y: 1.63, z: 0.02 }, 'plastic');
    // 招牌燈箱
    b.add(box(0.66, 0.19, 0.17, 0.014), dark, { y: 1.745, z: -0.0 }, 'plastic');
    // 喇叭孔
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.add(box(0.1, 0.007, 0.008, 0), '#33363f', { x: s * 0.2, y: 1.616 + i * 0.012, z: 0.071 });
    // 檯面：搖桿、六顆鈕、開始鈕
    b.add(box(0.69, 0.05, 0.34, 0.016), dark, { y: 1.02, z: 0.2, rx: 0.16 }, 'plastic');
    b.add(box(0.69, 0.05, 0.03, 0.012), trim, { y: 0.988, z: 0.371, rx: 0.16 }, 'plastic');
    const on = (x: number, z: number, up: number) => ({ x, y: 1.047 - (z - 0.2) * 0.16 + up, z, rx: 0.16 });
    for (const s of [-1, 1]) {
        const mid = s * 0.165;
        b.add(cyl(0.032, 0.036, 0.008, 20), '#0f1013', on(mid - 0.085, 0.215, 0.002), 'plastic');
        b.add(cyl(0.007, 0.007, 0.07, 10), '#dfe5e7', on(mid - 0.085, 0.217, 0.036), 'metal');
        b.add(ball(0.023, 16), s < 0 ? '#e8332b' : '#2f86e8', on(mid - 0.085, 0.222, 0.076), 'plastic');
        for (let i = 0; i < 6; i++) {
            const at = [mid - 0.012 + (i % 3) * 0.046, 0.185 + Math.floor(i / 3) * 0.05 + (i % 3) * -0.008] as const;
            b.add(cyl(0.0205, 0.0205, 0.008, 18), '#0f1013', on(at[0], at[1], 0.001), 'plastic');
            b.add(cyl(0.016, 0.017, 0.016, 18), ['#ffd23f', '#37c5ff', '#ff6bb0', '#7be36a', '#ff8a3a', '#fff6dc'][i]!, on(at[0], at[1], 0.007), 'glow');
        }
        b.add(cyl(0.011, 0.011, 0.012, 14), '#fff6dc', on(s * 0.05, 0.095, 0.004), 'glow');
    }
    // 投幣門
    b.add(box(0.34, 0.34, 0.016, 0.012), '#2b2d35', { y: 0.55, z: 0.294 }, 'plastic');
    b.add(box(0.3, 0.3, 0.012, 0.008), '#a7b0b3', { y: 0.55, z: 0.302 }, 'metal');
    for (const s of [-1, 1]) {
        b.add(box(0.075, 0.1, 0.014, 0.006), '#17181d', { x: s * 0.07, y: 0.61, z: 0.308 }, 'plastic');
        b.add(box(0.03, 0.044, 0.01, 0.003), '#ff5a3a', { x: s * 0.07, y: 0.625, z: 0.315 }, 'glow');
        b.add(box(0.005, 0.03, 0.004, 0), '#17181d', { x: s * 0.07, y: 0.627, z: 0.3205 });
        b.add(box(0.07, 0.055, 0.016, 0.006), '#17181d', { x: s * 0.07, y: 0.475, z: 0.308 }, 'plastic');
    }
    b.add(cyl(0.013, 0.013, 0.012, 14), '#e8c25a', { y: 0.55, z: 0.31, rx: Math.PI / 2 }, 'metal');
}

function claw(b: Batch): void {
    const [pink, deep, pale] = ['#ff6fae', '#c93a7e', '#ffd9ea'];
    b.add(box(0.86, 0.7, 0.8, 0.04, 3), pink, { y: 0.4 }, 'plastic');
    b.add(box(0.88, 0.07, 0.82, 0.02), deep, { y: 0.045 }, 'plastic');
    b.add(box(0.88, 0.035, 0.82, 0.014), '#fff6fa', { y: 0.75 }, 'plastic');
    b.add(box(0.86, 0.24, 0.8, 0.04, 3), pink, { y: 1.72 }, 'plastic');
    b.add(box(0.88, 0.03, 0.82, 0.012), '#fff6fa', { y: 1.605 }, 'plastic');
    for (const x of [-0.4, 0.4]) for (const z of [-0.37, 0.37]) b.add(box(0.045, 0.86, 0.045, 0.012), pale, { x, y: 1.18, z }, 'plastic');
    b.add(box(0.76, 0.85, 0.02, 0), '#fff3fa', { y: 1.17, z: -0.36 }, 'glow');
    // 招牌四周的燈泡
    for (let i = 0; i < 11; i++) for (const y of [1.625, 1.815]) b.add(ball(0.0115, 10), i % 2 ? '#fff2a8' : '#ffffff', { x: -0.375 + i * 0.075, y, z: 0.405 }, 'glow');
    // 檯面：搖桿、大紅鈕、投幣口
    b.add(box(0.8, 0.045, 0.15, 0.016), '#fff6fa', { y: 0.705, z: 0.455, rx: 0.14 }, 'plastic');
    b.add(cyl(0.034, 0.038, 0.012, 20), '#22232a', { x: 0.17, y: 0.733, z: 0.45, rx: 0.14 }, 'plastic');
    b.add(cyl(0.008, 0.008, 0.075, 10), '#dfe5e7', { x: 0.17, y: 0.77, z: 0.453 }, 'metal');
    b.add(ball(0.027, 16), '#e8332b', { x: 0.17, y: 0.815, z: 0.455 }, 'plastic');
    b.add(cyl(0.042, 0.042, 0.012, 24), '#ffd23f', { x: -0.0, y: 0.732, z: 0.45, rx: 0.14 }, 'plastic');
    b.add(cyl(0.032, 0.034, 0.022, 24), '#ff3b30', { x: -0.0, y: 0.742, z: 0.451, rx: 0.14 }, 'glow');
    b.add(box(0.13, 0.16, 0.016, 0.008), '#a7b0b3', { x: 0.24, y: 0.5, z: 0.402 }, 'metal');
    b.add(box(0.008, 0.045, 0.006, 0), '#17181d', { x: 0.24, y: 0.535, z: 0.411 });
    b.add(box(0.055, 0.035, 0.01, 0.004), '#17181d', { x: 0.24, y: 0.46, z: 0.409 }, 'plastic');
    // 掉娃娃的洞和活動門
    b.add(box(0.36, 0.25, 0.03, 0.014), '#fff6fa', { x: -0.18, y: 0.3, z: 0.4 }, 'plastic');
    b.add(box(0.31, 0.2, 0.014, 0.01), '#5b1638', { x: -0.18, y: 0.3, z: 0.411 }, 'plastic');
    b.add(box(0.29, 0.15, 0.012, 0.008), '#b03a72', { x: -0.18, y: 0.315, z: 0.42, rx: 0.1 }, 'plastic');
    // 爪子走的軌道
    for (const z of [-0.2, 0.2]) b.add(cyl(0.01, 0.01, 0.74, 8), '#c3ccce', { y: 1.575, z, rz: Math.PI / 2 }, 'metal');
    const rnd = scatter(41);
    // 底下一層四乘四，上面三乘三坐在縫裡：隨便丟的會互相穿過去，走近看臉都黏在一起
    const dolls = [4, 3].flatMap((n, layer) => Array.from({ length: n * n }, (_, i) => ({ x: ((i % n) - (n - 1) / 2) * 0.168, y: 0.842 + layer * 0.112, z: (Math.floor(i / n) - (n - 1) / 2) * 0.158 })));
    // 洞口：白框圍起來，底下黑黑的
    const [w, top] = [0.1, 1.02];
    b.add(box(w * 2, 0.02, w * 2, 0), '#241019', { x: HOLE.x, y: 0.79, z: HOLE.z });
    for (const s of [-1, 1]) {
        b.add(box(0.012, 0.24, w * 2, 0.004), '#fff6fa', { x: HOLE.x + s * w, y: top - 0.12, z: HOLE.z }, 'plastic', (_x, y) => 0.8 + y);
        b.add(box(w * 2, 0.24, 0.012, 0.004), '#fff6fa', { x: HOLE.x, y: top - 0.12, z: HOLE.z + s * w }, 'plastic', (_x, y) => 0.8 + y);
        b.add(box(0.02, 0.014, w * 2 + 0.02, 0.006), '#ff5fa0', { x: HOLE.x + s * w, y: top, z: HOLE.z }, 'plastic');
        b.add(box(w * 2 + 0.02, 0.014, 0.02, 0.006), '#ff5fa0', { x: HOLE.x, y: top, z: HOLE.z + s * w }, 'plastic');
    }
    dolls.forEach((at, i) => {
        if (Math.abs(at.x - HOLE.x) < 0.14 && Math.abs(at.z - HOLE.z) < 0.14) return;
        const c = ['#ffcf4d', '#7ed0ff', '#ff8f6b', '#9be37a', '#fff', '#c49bff'][(i * 5 + Math.floor(rnd() * 3)) % 6]!;
        const turn = (rnd() - 0.5) * 1.1;
        const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
        const [px, pz] = [at.x + (rnd() - 0.5) * 0.014, at.z];
        const part = (x: number, y: number, z: number) => ({ x: px + x * cos + z * sin, y: at.y + y, z: pz - x * sin + z * cos, ry: turn });
        b.add(ball(0.075, 14), c, part(0, 0, 0));
        // 圓耳朵、長耳朵、尖耳朵輪著來
        const ears = i % 3;
        for (const s of [-1, 1]) {
            if (ears === 0) b.add(ball(0.026, 8), c, part(s * 0.05, 0.058, 0));
            else if (ears === 1) b.add(ball(0.02, 8), c, { ...part(s * 0.03, 0.088, -0.004), s: [0.8, 2, 0.6] });
            else b.add(new THREE.ConeGeometry(0.024, 0.05, 10), c, { ...part(s * 0.046, 0.072, 0), rz: s * -0.4 });
            b.add(dot(0.009), '#222', part(s * 0.026, 0.012, 0.069));
            b.add(dot(0.0028), '#fff', part(s * 0.026 + 0.003, 0.016, 0.077));
            b.add(dot(0.011), '#ff9db0', { ...part(s * 0.045, -0.008, 0.058), s: [1, 0.6, 0.4] });
        }
        b.add(ball(0.026, 8), '#fff6ea', { ...part(0, -0.012, 0.058), s: [1.1, 0.8, 0.6] });
        b.add(dot(0.007), '#5a3328', { ...part(0, -0.004, 0.0745), s: [1.4, 0.9, 0.6] });
    });
}

/** 娃娃的眼睛、鼻子這種一公分的小點 */
const dot = (r: number) => new THREE.SphereGeometry(r, 7, 5);

/** 爪子：一個馬達吊著三支彎爪 */
function gripper(): { root: THREE.Group; prongs: THREE.Group[]; cable: THREE.Mesh } {
    const root = new THREE.Group();
    root.add(new Batch()
        .add(cyl(0.03, 0.036, 0.05, 18), '#e6ecee', { y: 0.025 }, 'metal')
        .add(cyl(0.02, 0.014, 0.03, 14), '#ff5fa0', { y: -0.012 }, 'plastic')
        .build(false));
    const cable = new Batch().add(cyl(0.004, 0.004, 1, 6), '#6d757a', { y: 0.5 }).build(false).children[0] as THREE.Mesh;
    cable.position.y = 0.05;
    root.add(cable);
    const prongs = [0, 1, 2].map((i) => {
        const turn = new THREE.Group();
        turn.rotation.y = (i * Math.PI * 2) / 3;
        const prong = new Batch()
            .add(tube([[0, 0, 0.016], [0, -0.02, 0.062], [0, -0.07, 0.07], [0, -0.115, 0.03]], 0.0072, 14, 8), '#e6ecee', {}, 'metal')
            .add(ball(0.0105, 10), '#ff5fa0', { y: -0.116, z: 0.029 }, 'plastic')
            .build(false);
        turn.add(prong);
        root.add(turn);
        return prong;
    });
    return { root, prongs, cable };
}

/** 多久下去抓一次、一趟幾秒 */
const GRAB = { every: 11, secs: 4.4, up: 1.4, down: 1.19, rail: 1.57 };

/** 盒子躺在娃娃上面多高（盒子中心）、掉下去的加速度 */
const LIE_Y = 1.075;
const FALL = 5.5;
const BOX_H = 0.1;
/** 盒子的紙色 */
const PAPERS = ['#ffd23f', '#5fc3ff', '#ff8fb8'];
const FACE_PX = 160;

/** 一個禮盒：正面和上面印著裡面是什麼 */
function crate(item: Skin, nth: number, picture: (item: Skin) => Promise<string>): THREE.Mesh {
    const paper = PAPERS[nth % PAPERS.length]!;
    let pen: CanvasRenderingContext2D;
    const draw = (photo?: HTMLImageElement) => {
        pen.fillStyle = paper;
        pen.fillRect(0, 0, FACE_PX, FACE_PX);
        pen.fillStyle = '#fffdf4';
        pen.fillRect(10, 10, FACE_PX - 20, FACE_PX - 20);
        if (photo) pen.drawImage(photo, 14, 14, FACE_PX - 28, FACE_PX - 28);
    };
    const map = canvasTexture(FACE_PX, FACE_PX, (g) => {
        pen = g;
        draw();
    });
    void picture(item).then((url) => {
        const photo = new Image();
        photo.onload = () => {
            draw(photo);
            map.needsUpdate = true;
        };
        photo.src = url;
    }).catch(() => {});
    const [side, face] = [matte({ color: paper }), matte({ map })];
    return new THREE.Mesh(new THREE.BoxGeometry(BOX.x * 2, BOX_H, BOX.z * 2), [side, side, face, side, face, side]);
}

export function machines(): Machines {
    const root = new THREE.Group();
    const glow: THREE.Mesh[] = [];
    const uniforms = { uTime: { value: 0 }, uPower: { value: 1 } };
    const halo = (color: string, w: number, h: number, alpha: number, x: number, y: number, z: number) => {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: haloTexture(), color, transparent: true, opacity: alpha, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
        mesh.renderOrder = 5;
        mesh.position.set(x, y, z);
        mesh.rotation.y = Math.PI;
        glow.push(mesh);
        root.add(mesh);
    };
    const still = new Batch();
    for (const [x, body, trim, dark, frag, name, back, light] of [
        [-4.9, '#2a3a86', '#ff5fb0', '#1a2050', SPACE, '外星蝦', '#6a3fd0', '#ff7ad9'],
        [-3.95, '#a32832', '#ffd23f', '#5a141c', RACE, '蝦衝直撞', '#e8402f', '#6fc4ff'],
    ] as const) {
        const at = { x, y: FLOOR_Y, z: ROOM.z - 0.5, ry: Math.PI };
        arcade(still.origin(at), body, trim, dark);
        const face = new THREE.Group();
        face.position.set(x, FLOOR_Y, at.z);
        face.rotation.y = Math.PI;
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.44), new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, toneMapped: false }));
        screen.position.set(0, 1.35, 0.0045);
        const marquee = signOf(0.62, 0.155, name, back, '#fff6c8');
        marquee.position.set(0, 1.745, 0.087);
        face.add(screen, marquee);
        root.add(face);
        halo(light, 1.3, 1.4, 0.2, x, FLOOR_Y + 1.35, ROOM.z - 0.62);
    }
    const home = { ...CLAW_AT, y: FLOOR_Y, ry: Math.PI };
    claw(still.origin(home));
    root.add(still.build());
    const cabin = new THREE.Group();
    cabin.position.set(home.x, home.y, home.z);
    cabin.rotation.y = Math.PI;
    const marquee = signOf(0.7, 0.15, '夾夾樂', '#ff3f8e', '#fff6c8');
    marquee.position.set(0, 1.72, 0.4015);
    const { root: grip, prongs, cable } = gripper();
    // 玻璃上斜斜的反光：正面、左右兩側
    const shine = matte({
        transparent: true, depthWrite: false, map: canvasTexture(128, 128, (g) => {
            g.fillStyle = 'rgba(255,255,255,.07)';
            g.fillRect(0, 0, 128, 128);
            g.fillStyle = 'rgba(255,255,255,.3)';
            for (const [x, w] of [[18, 16], [42, 5], [84, 9]] as const) {
                g.beginPath();
                g.moveTo(x + 30, 0);
                g.lineTo(x + 30 + w, 0);
                g.lineTo(x + w, 128);
                g.lineTo(x, 128);
                g.fill();
            }
        }),
    });
    for (const [x, z, turn, w] of [[0, 0.375, 0, 0.76], [0.405, 0, Math.PI / 2, 0.7], [-0.405, 0, -Math.PI / 2, 0.7]] as const) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.83), shine);
        pane.position.set(x, 1.18, z);
        pane.rotation.y = turn;
        cabin.add(pane);
    }
    // 兩支軌道中間一根橫桿左右走，馬達在橫桿上前後走，爪子吊在馬達底下
    const bridge = new Batch().add(box(0.03, 0.016, 0.44, 0.004), '#aab4b7', { y: GRAB.rail }, 'metal').build(false);
    const motor = new Batch().add(box(0.07, 0.034, 0.07, 0.008), '#ff5fa0', { y: GRAB.rail - 0.012 }, 'plastic').build(false);
    cabin.add(marquee, grip, bridge, motor);
    root.add(cabin);
    halo('#ff8fcb', 1.7, 1.9, 0.26, home.x, FLOOR_Y + 1.15, ROOM.z - 0.98);

    // 爪子正下方的影子：看它落在盒子的哪裡，就知道對準了沒
    const shade = blob(0.055, 0.055, 0.62);
    shade.visible = false;
    cabin.add(shade);
    let claw_: Claw | null = null;
    let played = false;
    const crates = new Map<Box, { mesh: THREE.Mesh; fall: number }>();
    let swing = 0;
    let lastX = 0;
    /** 盒子跟著爪子；放開就往下掉，掉到娃娃上，或是掉進洞裡 */
    const settle = (dt: number) => {
        if (!claw_) return;
        for (const [b, it] of crates) {
            const { mesh } = it;
            const inside = claw_.boxes.includes(b);
            const held = claw_.held === b && claw_.phase !== 'open';
            const floor = inside && claw_.held !== b ? LIE_Y : 0.86;
            mesh.position.x = b.x;
            mesh.position.z = b.z;
            mesh.rotation.y = b.turn;
            if (held) {
                it.fall = 0;
                mesh.position.y = grip.position.y - 0.115;
                mesh.rotation.z = grip.rotation.z;
                continue;
            }
            it.fall += FALL * dt;
            mesh.position.y = Math.max(floor, mesh.position.y - it.fall * dt);
            if (mesh.position.y <= floor) it.fall = 0;
            mesh.rotation.z = 0;
            mesh.visible = inside;
        }
    };
    const drive = (c: Claw, dt: number) => {
        const speed = dt > 0 ? (c.x - lastX) / dt : 0;
        lastX = c.x;
        swing = chase(swing, -speed * 0.55, 7, dt);
        grip.position.set(c.x, GRAB.up + (GRAB.down - GRAB.up) * smooth01(c.low), c.z);
        grip.rotation.z = swing;
        for (const p of prongs) p.rotation.x = -0.42 * (1 - c.grip * (c.held ? 0.62 : 1));
        const over = c.boxes.some((b) => b !== c.held && Math.abs(b.x - c.x) < BOX.x && Math.abs(b.z - c.z) < BOX.z);
        shade.visible = c.waiting;
        shade.position.set(c.x, over ? LIE_Y + BOX_H / 2 + 0.004 : LIE_Y - BOX_H / 2 + 0.012, c.z);
    };

    let time = 0;
    const tick = (dt: number) => {
        time += dt * uniforms.uPower.value;
        uniforms.uTime.value = time;
        settle(dt);
        if (played && claw_) drive(claw_, dt);
        else roam();
        bridge.position.x = motor.position.x = grip.position.x;
        motor.position.z = grip.position.z;
        cable.scale.y = GRAB.rail - grip.position.y - 0.05;
    };
    /** 沒人玩的時候自己動給人看 */
    const roam = () => {
        shade.visible = false;
        const turn = time % GRAB.every;
        const k = turn / GRAB.secs;
        const reach = k < 1 ? smooth01(k * 3) * smooth01((1 - k) * 3) : 0;
        const close = k < 1 ? smooth01((k - 0.36) * 9) * smooth01((1 - k) * 12) : 0;
        // 下去抓的時候停在那裡，抓完再走
        const walk = Math.floor(time / GRAB.every) * (GRAB.every - GRAB.secs) + Math.max(0, turn - GRAB.secs);
        grip.position.set(Math.sin(walk * 0.8) * 0.22, GRAB.up + (GRAB.down - GRAB.up) * reach, Math.sin(walk * 0.53 + 1) * 0.13);
        grip.rotation.z = Math.cos(walk * 0.8) * 0.09 * (1 - reach);
        for (const p of prongs) p.rotation.x = -0.42 * (1 - close);
    };
    tick(0);
    return {
        root, glow, tick,
        power: (k) => (uniforms.uPower.value = k),
        stock(claw, picture) {
            claw_ = claw;
            for (const [b, { mesh }] of crates) {
                if (claw.boxes.includes(b)) continue;
                mesh.removeFromParent();
                mesh.geometry.dispose();
                for (const m of new Set(mesh.material as THREE.MeshLambertMaterial[])) {
                    m.map?.dispose();
                    m.dispose();
                }
                crates.delete(b);
            }
            for (const b of claw.boxes) {
                if (crates.has(b)) continue;
                const mesh = crate(b.item, skinKey(b.item).length, picture);
                mesh.position.set(b.x, LIE_Y, b.z);
                mesh.rotation.y = b.turn;
                crates.set(b, { mesh, fall: 0 });
                cabin.add(mesh);
            }
        },
        playing(on) {
            played = on;
            if (claw_) lastX = claw_.x;
        },
    };
}
