/** 門邊那一排：兩台會自己跑畫面的電動、一台夾娃娃機 */
import * as THREE from 'three';
import { Batch, ball, box, canvasTexture, cyl, haloTexture, texturedPlane } from './kit.ts';
import { FLOOR_Y, ROOM } from './layout.ts';
import { clawMachine, type ClawMachine } from './claw-machine.ts';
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
    claw: ClawMachine;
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
    root.add(still.build());
    const claw = clawMachine();
    root.add(claw.root, claw.glow);
    glow.push(claw.glow);

    let time = 0;
    return {
        root, glow, claw,
        tick(dt) {
            time += dt * uniforms.uPower.value;
            uniforms.uTime.value = time;
            claw.tick(dt);
        },
        power(k) {
            uniforms.uPower.value = k;
            claw.power(k);
        },
    };
}
