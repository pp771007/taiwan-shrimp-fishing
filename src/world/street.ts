/** 門外的街和窗外：天空照時間變色，晚上招牌和窗戶亮起來，偶爾有機車騎過去 */
import * as THREE from 'three';
import { Batch, ball, box, canvasTexture, cyl, pill, ring, scatter, texturedPlane, tube, type Place } from './kit.ts';
import { DOOR, FLOOR_Y, ROOM, WINDOWS } from './layout.ts';
import { GarbageTruck } from './garbage-truck.ts';
import { FONT } from './signs.ts';
import { skyAt } from './sky.ts';
import { overcast } from './weather.ts';

type G = CanvasRenderingContext2D;

/** 街景圍著門口彎半圈，走到門邊往兩旁看也不會看到盡頭。兩端停在牆外面，再彎就伸進店裡了 */
const BACKDROP = { r: 5.2, back: 1.15, turn: 1.31, y: -0.75, h: 7 };
/** 房子畫在下面這一半，再上去只有天 */
const TOWN = { w: 2048, h: 512, share: 0.5 };
/** 房子站的那條線、遠山的山腳（貼圖的高度） */
const CURB = 433;
const PASS = { every: [9, 22], mps: 5.2, x: 9.5, z: ROOM.z + 2.75 } as const;
/** 垃圾車走外面那條，靠店這側的車身剛好讓開停著的機車。店在它的右手邊，所以往 -x 開 */
const TRUCK = { z: ROOM.z + 3.7, way: -1 } as const;
/** 街景是彎的，車子也跟著路彎過來：離門口 `from` 公尺外開始轉，轉到牆後面才收，從哪裡看都不會憑空冒出來 */
const BEND = { from: 2, k: 0.05, till: 9 };
function onRoad(car: THREE.Object3D, x: number, z: number, way: number): void {
    const past = Math.max(0, Math.min(Math.abs(x), BEND.till) - BEND.from);
    const slope = -2 * BEND.k * past * Math.sign(x);
    const beyond = Math.max(0, Math.abs(x) - BEND.till);
    car.position.set(x, FLOOR_Y - 0.03, z - BEND.k * past * past - Math.abs(slope) * beyond);
    car.rotation.y = Math.atan2(way, way * slope);
}

/** 門外那一片雨：離門口多遠、多大片（公尺）；眼睛在浮標上的時候淡到幾成 */
const CURTAIN = { z: ROOM.z + 0.45, w: 4.6, h: 3.1, calm: 0.5 };

const HASH = /* glsl */ `
uniform vec3 uLight;
uniform float uRain, uTime, uLit, uPower;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
// 一條一條往下掉的雨。每一直排自己錯開、快慢不同，才不會看出格子。many：幾成的格子有雨，thin：多細
float streaks(vec2 p, float speed, float many, float thin) {
    float lane = floor(p.x);
    float y = p.y + uTime * speed * (0.85 + 0.3 * hash(vec2(lane, 7.0))) + hash(vec2(lane, 3.0)) * 40.0;
    float luck = hash(vec2(lane, floor(y)));
    float side = abs(fract(p.x) - 0.3 - 0.4 * fract(luck * 57.0));
    float along = fract(y);
    return step(1.0 - many, luck) * smoothstep(thin, 0.0, side) * smoothstep(0.0, 0.15, along) * smoothstep(1.0, 0.45, along);
}`;

/** 天、房子、燈一次算好。`share`：貼圖佔下面幾成，0 是沒有天（馬路） */
const FRAG = /* glsl */ `${HASH}
uniform sampler2D uBase;
uniform sampler2D uLamps;
uniform vec3 uTop, uLow, uCloud;
uniform float uGlow, uStars, uMoon, uShare, uWide, uHorizon;
varying vec2 vUv;
varying vec3 vAt;
float noise(vec2 p) {
    vec2 i = floor(p), g = fract(p);
    g = g * g * (3.0 - 2.0 * g);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), g.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), g.x), g.y);
}
vec3 sky(vec2 uv) {
    float up = clamp((uv.y - uHorizon) / (1.0 - uHorizon), 0.0, 1.0);
    vec3 col = mix(uLow, uTop, pow(up, 0.5));
    vec2 p = vec2(uv.x * uWide, uv.y * 5.0);
    float sun = length((p - vec2(uWide * 0.53, uHorizon * 5.0 + 0.12)) * vec2(0.7, 1.3));
    col += vec3(1.0, 0.52, 0.2) * uGlow * exp(-sun * sun * 1.7) * 0.75;
    vec2 star = floor(p * 26.0);
    float s = hash(star);
    float twinkle = 0.6 + 0.4 * sin(uTime * (1.0 + s * 2.0) + s * 60.0);
    col += vec3(0.8, 0.86, 1.0) * step(0.982, s) * smoothstep(0.32, 0.05, length(fract(p * 26.0) - 0.5)) * twinkle * uStars * smoothstep(0.02, 0.3, up) * 0.8;
    // 月亮：亮的那一邊照農曆，新月到滿月是右邊先亮
    vec2 m = (p - vec2(uWide * 0.548, 1.86)) / 0.105;
    float disc = smoothstep(1.0, 0.92, length(m));
    float edge = cos(uMoon * 6.2832) * sqrt(max(0.0, 1.0 - m.y * m.y));
    float side = uMoon < 0.5 ? smoothstep(-0.06, 0.06, m.x - edge) : smoothstep(-0.06, 0.06, -edge - m.x);
    vec3 face = vec3(1.0, 0.96, 0.82) * (0.9 + 0.1 * noise(m * 2.6 + 3.0));
    col = mix(col, face, disc * side * uStars);
    col += vec3(0.9, 0.85, 0.65) * exp(-dot(m, m) * 0.22) * 0.12 * uStars * (0.5 - 0.5 * cos(uMoon * 6.2832));
    vec2 q = p * vec2(1.1, 2.3) + vec2(uTime * 0.012, 0.0);
    float c = noise(q) * 0.55 + noise(q * 2.3 + 4.0) * 0.3 + noise(q * 5.1) * 0.15;
    return mix(col, uCloud, smoothstep(0.5, 0.78, c) * smoothstep(0.0, 0.22, up) * 0.82);
}
#ifdef ROAD
uniform sampler2D uTown, uTownLamps;
// 濕的柏油路：顏色變深，像鏡子一樣映著對面的房子和招牌，雨滴下去一圈一圈
vec3 wet(vec3 col) {
    vec2 cell = vAt.xz * 7.0;
    vec2 spot = fract(cell) - 0.3 - 0.4 * vec2(hash(floor(cell)), hash(floor(cell) + 9.0));
    float age = fract(uTime * 1.7 + hash(floor(cell) + 4.0));
    float far = length(spot);
    float ring = smoothstep(0.07, 0.0, abs(far - age * 0.42)) * (1.0 - age) * step(hash(floor(cell) + floor(uTime * 1.7 + hash(floor(cell) + 4.0))), 0.25 + 0.6 * uRain);
    float puddle = smoothstep(0.35, 0.65, noise(vAt.xz * vec2(1.3, 2.1)));
    vec3 up = normalize(vec3((noise(vAt.xz * 9.0 + uTime) - 0.5) * 0.05, 1.0, (noise(vAt.xz * 9.0 - uTime) - 0.5) * 0.05) + vec3(spot.x, 0.0, spot.y) * ring * 0.5);
    vec3 eye = normalize(vAt - cameraPosition);
    vec3 way = reflect(eye, up);
    // 反射出去會打在那圈街景的哪裡
    vec2 from = vAt.xz - vec2(0.0, ROUND_Z);
    float a = dot(way.xz, way.xz), b = dot(from, way.xz), c = dot(from, from) - ROUND_R * ROUND_R;
    float go = (sqrt(max(0.0, b * b - a * c)) - b) / a;
    vec2 hit = from + way.xz * go;
    vec2 uv = vec2(atan(-hit.x, hit.y) / (2.0 * ROUND_TURN) + 0.5, (vAt.y + way.y * go - ROUND_Y) / ROUND_H / TOWN_SHARE);
    vec3 seen = mix(uLow, uTop, 0.35);
    if (uv.y < 1.0) {
        vec4 town = texture2D(uTown, uv, mix(3.5, 1.5, puddle));
        seen = mix(seen, town.rgb * uLight, town.a) + texture2D(uTownLamps, uv, mix(3.5, 1.5, puddle)).rgb * uLit * uPower * 1.5;
    }
    float shine = 0.06 + 0.94 * pow(1.0 - abs(eye.y), 4.0);
    vec3 damp = mix(col * mix(0.62, 0.42, puddle), seen, shine * mix(0.55, 1.0, puddle)) + ring * (uLight * 0.1 + 0.03);
    return mix(col, damp, min(1.0, uRain * 3.0));
}
#endif
void main() {
    vec2 uv = vUv;
#ifdef GLASS
    // 玻璃上的水：一道一道往下流，後面的景被它折歪
    if (uRain > 0.0) {
        float lane = floor(uv.x * 26.0);
        float y = uv.y * 1.6 + uTime * (0.12 + 0.25 * hash(vec2(lane, 1.0))) + hash(vec2(lane, 2.0)) * 9.0;
        float bend = fract(uv.x * 26.0) - 0.5 + 0.18 * sin(uv.y * 30.0 + lane);
        uv.x += bend * smoothstep(0.35, 0.1, abs(bend)) * smoothstep(0.0, 0.05, fract(y)) * smoothstep(0.7, 0.1, fract(y)) * 0.09 * min(1.0, uRain * 2.0);
    }
#endif
    float v = uShare > 0.0 ? uv.y / uShare : uv.y;
    vec4 base = v < 1.0 ? texture2D(uBase, vec2(uv.x, v)) : vec4(0.0);
    vec3 col = base.rgb * uLight;
    if (uShare > 0.0 && base.a < 0.995) col = mix(sky(uv), col, base.a);
    if (v < 1.0) col += texture2D(uLamps, vec2(uv.x, v)).rgb * uLit * uPower;
    if (uRain > 0.0) {
#ifdef ROAD
        col = wet(col);
#else
        // 遠的地方被雨遮得灰灰的
        col = mix(col, uLow * 0.8, 0.3 * uRain);
        vec2 p = vec2(vUv.x * uWide * 9.0 + vUv.y * 2.0, vUv.y * 9.0);
        col += (streaks(p, 9.0, 0.25 + 0.45 * uRain, 0.16) + 0.7 * streaks(p * 1.9 + 5.0, 13.0, 0.25 + 0.45 * uRain, 0.2)) * (uLight * 0.16 + 0.03);
#endif
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
}`;
/** `uBack`：街景離門口才四公尺，車子比它長。遠近壓到最後面，車子才不會有一截穿進畫裡 */
const VERT = /* glsl */ `
uniform float uBack;
varying vec2 vUv;
varying vec3 vAt;
void main() {
    vUv = uv;
    vAt = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position.z = mix(gl_Position.z, gl_Position.w, uBack);
}`;

/** 靠近門口的雨：近的粗、遠的細，屋簷再滴一排大的 */
const SHEET = /* glsl */ `${HASH}
uniform float uThick;
varying vec2 vUv;
void main() {
    vec2 p = vUv * vec2(${CURTAIN.w.toFixed(1)}, ${CURTAIN.h.toFixed(1)});
    p.x += p.y * 0.06;
    float fine = streaks(p * vec2(26.0, 2.2), 13.0, 0.2 + 0.5 * uRain, 0.16);
    float near = streaks(p * vec2(13.0, 1.3) + 3.0, 8.5, 0.1 + 0.4 * uRain, 0.09);
    float eaves = streaks(vec2(vUv.x * ${CURTAIN.w.toFixed(1)} * 7.0, vUv.y * 9.0), 24.0, 0.12 + 0.2 * uRain, 0.1);
    float a = (fine * 0.3 + near * 0.4 + eaves * 0.55) * min(1.0, uRain * 2.5) * uThick;
    gl_FragColor = vec4(uLight * 0.8 + vec3(0.22, 0.21, 0.2) * uLit * uPower, a);
    #include <colorspace_fragment>
}`;

/** 天色是大家共用的，換一次全部跟著變 */
const air = {
    uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uLight: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() },
    uGlow: { value: 0 }, uLit: { value: 0 }, uPower: { value: 1 }, uStars: { value: 0 }, uMoon: { value: 0 }, uTime: { value: 0 }, uRain: { value: 0 },
};

/** 同一個景畫兩張：白天看到的樣子、天黑以後會亮的東西 */
function outside(w: number, h: number, draw: (day: G, lamp: G) => void, look: { share: number; wide: number; horizon: number; back?: number; kind?: 'GLASS' }): THREE.ShaderMaterial {
    let day!: G;
    const base = canvasTexture(w, h, (g) => (day = g));
    const lamps = canvasTexture(w, h, (g) => {
        g.fillStyle = '#000';
        g.fillRect(0, 0, w, h);
        draw(day, g);
    });
    return new THREE.ShaderMaterial({
        uniforms: { ...air, uBase: { value: base }, uLamps: { value: lamps }, uShare: { value: look.share }, uWide: { value: look.wide }, uHorizon: { value: look.horizon }, uBack: { value: look.back ?? 0 } },
        vertexShader: VERT, fragmentShader: FRAG, toneMapped: false, fog: false,
        ...(look.kind && { defines: { [look.kind]: '' } }),
    });
}

const rect = (g: G, x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
};
/** 一團往外淡掉的光 */
const puff = (g: G, x: number, y: number, r: number, color: string, alpha: number) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, '#000');
    g.save();
    g.globalAlpha = alpha;
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
};

/** 店家招牌：白天是壓克力板，晚上是一圈燈管 */
function sign(day: G, lamp: G, x: number, y: number, text: string, color: string, upright: boolean, size = 34): void {
    const step = size * 1.14;
    const [w, h] = upright ? [size * 1.5, text.length * step + size * 0.5] : [text.length * step + size * 0.6, size * 1.55];
    rect(day, x - 3, y - 3, w + 6, h + 6, '#3a3a40');
    rect(day, x, y, w, h, color);
    rect(day, x, y, w, h * 0.32, 'rgba(255,255,255,.14)');
    puff(lamp, x + w / 2, y + h / 2, Math.max(w, h) * 0.95, color, 0.5);
    rect(lamp, x, y, w, h, '#0c0a12');
    lamp.save();
    lamp.shadowColor = color;
    lamp.shadowBlur = 14;
    lamp.strokeStyle = color;
    lamp.lineWidth = 4;
    lamp.strokeRect(x + 2, y + 2, w - 4, h - 4);
    lamp.restore();
    for (const g of [day, lamp]) {
        g.fillStyle = '#fff';
        g.font = `900 ${size}px ${FONT.sign}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        [...text].forEach((ch, i) => g.fillText(ch, upright ? x + w / 2 : x + size * 0.3 + step * (i + 0.5), upright ? y + size * 0.25 + step * (i + 0.5) : y + h / 2 + 1));
    }
}

/** 一扇窗：白天映著天，晚上有人在家就亮。`grille`：鐵窗 */
function pane(day: G, lamp: G, x: number, y: number, w: number, h: number, lit: string | null, grille: boolean): void {
    rect(day, x - 2, y - 2, w + 4, h + 4, '#d9d6cb');
    const glass = day.createLinearGradient(x, y, x + w, y + h);
    glass.addColorStop(0, '#8fb4c6');
    glass.addColorStop(0.5, '#5b7c8d');
    glass.addColorStop(1, '#45606e');
    day.fillStyle = glass;
    day.fillRect(x, y, w, h);
    rect(day, x + w / 2 - 1, y, 2, h, '#d9d6cb');
    if (lit) {
        const warm = lamp.createLinearGradient(0, y, 0, y + h);
        warm.addColorStop(0, lit);
        warm.addColorStop(1, '#5a3a1c');
        lamp.fillStyle = warm;
        lamp.fillRect(x, y, w, h);
        rect(lamp, x + w / 2 - 1, y, 2, h, '#2a1c10');
    }
    if (!grille) return;
    for (let i = 0; i <= 4; i++) {
        rect(day, x - 3 + (i * (w + 5)) / 4, y - 3, 1.5, h + 9, '#8d938f');
        if (lit) rect(lamp, x - 3 + (i * (w + 5)) / 4, y - 3, 1.5, h + 9, '#000');
    }
    rect(day, x - 4, y + h + 4, w + 8, 3, '#8d938f');
}

interface House {
    x: number;
    w: number;
    floors: number;
    wall: string;
    /** 頂樓加蓋的鐵皮 */
    shed?: string;
    tank?: boolean;
    /** 一樓：遮雨棚的顏色、鐵門拉下來了 */
    awning: string;
    closed?: boolean;
}
const FLOOR_PX = 82;
const SHOP_PX = 96;
const HOUSES: readonly House[] = [
    { x: -20, w: 210, floors: 3, wall: '#c9b9a6', shed: '#5f8f86', awning: '#3f7fae', closed: true },
    { x: 196, w: 170, floors: 2, wall: '#b9c4bd', tank: true, awning: '#c9563f' },
    { x: 372, w: 190, floors: 4, wall: '#d8cdb8', awning: '#4c9a63', tank: true },
    { x: 568, w: 176, floors: 2, wall: '#cfa79a', shed: '#8f9aa0', awning: '#d9902f' },
    { x: 748, w: 184, floors: 2, wall: '#dcd6c6', tank: true, awning: '#c8372c' },
    { x: 1196, w: 186, floors: 2, wall: '#b8c9cb', shed: '#4f7f98', awning: '#3a8f6a' },
    { x: 1386, w: 180, floors: 3, wall: '#e0cdb4', tank: true, awning: '#b04a8c' },
    { x: 1570, w: 200, floors: 2, wall: '#c2b8a8', shed: '#b0604a', awning: '#3f7fae' },
    { x: 1774, w: 150, floors: 4, wall: '#cfd3cc', awning: '#d9902f', closed: true },
    { x: 1928, w: 150, floors: 2, wall: '#d2bfa8', tank: true, awning: '#4c9a63' },
];

/** 對面那排透天厝：中間留一個缺口，看得到遠山和天 */
function town(day: G, lamp: G): void {
    const rnd = scatter(17);
    for (const [far, color, tall] of [[0.8, 'rgba(120,150,168,.72)', 74], [2.1, 'rgba(92,128,128,.88)', 46]] as const) {
        day.fillStyle = color;
        day.beginPath();
        day.moveTo(0, CURB);
        for (let x = 0; x <= TOWN.w; x += 16) day.lineTo(x, CURB - 88 - tall * (0.6 + 0.4 * Math.sin(x * 0.0043 * far + far * 3)) - 9 * Math.sin(x * 0.021 * far));
        day.lineTo(TOWN.w, CURB);
        day.fill();
    }
    // 山腳下的小燈
    for (let i = 0; i < 34; i++) rect(lamp, 930 + rnd() * 270, CURB - 34 - rnd() * 60, 2.5, 2.5, rnd() > 0.4 ? '#ffd68a' : '#bfe3ff');
    // 缺口底下是矮牆和樹
    for (let i = 0; i < 15; i++) {
        const [x, y, r] = [936 + i * 19, CURB - 44 - rnd() * 22, 17 + rnd() * 11];
        day.fillStyle = ['#4f7f4a', '#5f8f52', '#426f44'][i % 3]!;
        day.beginPath();
        day.arc(x, y, r, 0, Math.PI * 2);
        day.fill();
    }
    rect(day, 928, CURB - 36, 272, 36, '#b9b3a4');
    for (let x = 936; x < 1200; x += 22) rect(day, x, CURB - 36, 1.5, 36, '#9d978a');
    rect(day, 928, CURB - 40, 272, 6, '#d3cdbf');

    for (const { x, w, floors, wall, shed, tank, awning, closed } of HOUSES) {
        const up = (floors - 1) * FLOOR_PX;
        const top = CURB - SHOP_PX - up;
        rect(day, x, top, w, up + SHOP_PX, wall);
        // 二丁掛磁磚
        day.globalAlpha = 0.1;
        for (let y = top; y < CURB; y += 7) rect(day, x, y, w, 1, '#5a4a3a');
        day.globalAlpha = 1;
        rect(day, x + w - 9, top, 9, up + SHOP_PX, 'rgba(60,50,60,.22)');
        rect(day, x - 3, top - 7, w + 6, 9, '#e6e1d4');
        for (let f = 0; f < floors - 1; f++) {
            const y = top + 16 + f * FLOOR_PX;
            for (const side of [0.12, 0.56]) pane(day, lamp, x + w * side, y, w * 0.3, 40, rnd() > 0.42 ? (rnd() > 0.35 ? '#ffd488' : '#cfe9ff') : null, rnd() > 0.45);
            rect(day, x, y + 58, w, 4, 'rgba(255,255,255,.35)');
            if (rnd() > 0.4) {
                // 冷氣
                rect(day, x + w * 0.45, y + 42, 22, 15, '#e9e9e2');
                rect(day, x + w * 0.45 + 3, y + 45, 16, 9, '#b8bcb8');
            }
        }
        if (shed) {
            rect(day, x + 14, top - 40, w - 40, 34, shed);
            for (let i = x + 14; i < x + w - 26; i += 7) rect(day, i, top - 40, 2, 34, 'rgba(255,255,255,.18)');
            rect(day, x + 6, top - 46, w - 24, 7, '#7d8a88');
        }
        if (tank) {
            const at = x + w * 0.62;
            for (const dx of [2, 24]) rect(day, at + dx, top - 22, 3, 18, '#7f8a8c');
            const steel = day.createLinearGradient(at, 0, at + 30, 0);
            steel.addColorStop(0, '#9fb0b6');
            steel.addColorStop(0.35, '#eef4f5');
            steel.addColorStop(1, '#8a9aa0');
            day.fillStyle = steel;
            day.beginPath();
            day.roundRect(at, top - 54, 30, 34, 6);
            day.fill();
        }
        // 一樓的店：門口、遮雨棚
        const shop = CURB - SHOP_PX + 26;
        if (closed) {
            rect(day, x + 8, shop, w - 16, CURB - shop, '#a9b2b0');
            for (let y = shop; y < CURB; y += 6) rect(day, x + 8, y, w - 16, 1.5, '#8b9593');
        } else {
            rect(day, x + 8, shop, w - 16, CURB - shop, '#5b4c44');
            for (let i = 0; i < 5; i++) rect(day, x + 16 + rnd() * (w - 44), CURB - 14 - rnd() * 26, 10 + rnd() * 14, 14, ['#c9563f', '#d9b03f', '#6d8f9a', '#e8e0cf'][i % 4]!);
            const inside = lamp.createLinearGradient(0, shop, 0, CURB);
            inside.addColorStop(0, '#ffe7b0');
            inside.addColorStop(1, '#6b4522');
            lamp.fillStyle = inside;
            lamp.fillRect(x + 8, shop, w - 16, CURB - shop);
            for (let i = 0; i < 4; i++) rect(lamp, x + 20 + rnd() * (w - 56), CURB - 40 * rnd() - 10, 16, 40, '#2c1a10');
            puff(lamp, x + w / 2, CURB - 20, w * 0.7, '#ffb65c', 0.3);
        }
        day.fillStyle = awning;
        day.beginPath();
        day.moveTo(x + 2, shop - 12);
        day.lineTo(x + w - 2, shop - 12);
        day.lineTo(x + w + 6, shop + 8);
        day.lineTo(x - 6, shop + 8);
        day.fill();
        for (let i = 0; i < 6; i++) rect(day, x + 4 + (i * (w - 8)) / 6, shop - 12, (w - 8) / 12, 20, 'rgba(255,255,255,.3)');
    }
    sign(day, lamp, 804, 168, '熱炒', '#e8344f', true);
    sign(day, lamp, 770, 296, '鹽酥雞', '#f08a1e', false, 30);
    sign(day, lamp, 1212, 190, '檳榔', '#22b568', true);
    sign(day, lamp, 1290, 292, '冰', '#2f9fe0', false, 32);
    sign(day, lamp, 1416, 206, '旅社', '#d84bb0', true);
    sign(day, lamp, 598, 290, '機車行', '#2f7fd0', false, 28);
    sign(day, lamp, 398, 200, '麵', '#d6231c', true, 38);
    sign(day, lamp, 1612, 288, '滷味', '#e0701f', false, 30);
    sign(day, lamp, 226, 292, '早餐', '#d9a51f', false, 28);

    // 電線桿和橫過去的電線
    for (const x of [664, 1168, 1752]) {
        rect(day, x, 118, 9, CURB - 118, '#8d8a82');
        rect(day, x - 26, 132, 60, 5, '#6f6c66');
        rect(day, x - 20, 150, 48, 5, '#6f6c66');
        rect(day, x + 9, 170, 16, 30, '#7f8a86');
        // 路燈
        rect(day, x - 34, 196, 36, 4, '#7f8a86');
        rect(day, x - 44, 194, 20, 8, '#dfe4e0');
        rect(lamp, x - 44, 198, 20, 6, '#fff3d0');
        puff(lamp, x - 34, 204, 66, '#ffd890', 0.55);
        puff(lamp, x - 34, CURB - 4, 96, '#c98f45', 0.4);
    }
    day.strokeStyle = '#3f4145';
    day.lineWidth = 1.6;
    for (const [from, to] of [[-400, 664], [664, 1168], [1168, 1752], [1752, 2400]] as const) {
        for (const y of [134, 142, 153]) {
            day.beginPath();
            day.moveTo(from + 4, y);
            day.quadraticCurveTo((from + to) / 2, y + 46, to + 4, y);
            day.stroke();
        }
    }
    // 對面的人行道
    rect(day, 0, CURB, TOWN.w, 14, '#c3beb1');
    rect(day, 0, CURB + 14, TOWN.w, 4, '#e5c53f');
    rect(day, 0, CURB + 18, TOWN.w, TOWN.h, '#6f7276');
}

/** 門口的柏油路：機車格、水溝蓋；晚上映著對面的燈 */
function road(day: G, lamp: G): void {
    rect(day, 0, 0, 1024, 512, '#6f7276');
    const rnd = scatter(5);
    for (let i = 0; i < 2600; i++) rect(day, rnd() * 1024, rnd() * 512, 2, 2, rnd() > 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.13)');
    // 靠店這邊（圖的上面）是紅磚和水溝蓋
    rect(day, 0, 0, 1024, 66, '#a8695a');
    day.strokeStyle = 'rgba(70,35,28,.35)';
    for (let y = 0; y < 66; y += 11) for (let x = (y % 22) * 1.2 - 24; x < 1024; x += 26) day.strokeRect(x, y, 26, 11);
    rect(day, 0, 66, 1024, 12, '#c9c4b8');
    for (let x = 60; x < 1024; x += 220) {
        rect(day, x, 80, 84, 22, '#54575a');
        for (let i = 0; i < 9; i++) rect(day, x + 5 + i * 9, 83, 4, 16, '#2f3133');
    }
    day.strokeStyle = 'rgba(245,245,238,.85)';
    day.lineWidth = 5;
    for (let i = 0; i < 7; i++) day.strokeRect(246 + i * 76, 112, 76, 168);
    const pool = (x: number, y: number, r: number, color: string, alpha: number) => puff(lamp, x, y, r, color, alpha);
    pool(512, 40, 260, '#8fa89a', 0.5);
    pool(330, 470, 190, '#ff7a3a', 0.45);
    pool(720, 470, 180, '#38d98a', 0.35);
    pool(880, 440, 150, '#d84bb0', 0.35);
    pool(150, 440, 150, '#ff9a4a', 0.35);
}

/** 側牆窗戶外面：隔壁的屋頂、水塔、椰子樹 */
function rooftops(day: G, lamp: G): void {
    const rnd = scatter(29);
    day.fillStyle = 'rgba(112,142,156,.75)';
    day.beginPath();
    day.moveTo(0, 256);
    for (let x = 0; x <= 420; x += 12) day.lineTo(x, 150 - 26 * Math.sin(x * 0.012 + 0.6) - 5 * Math.sin(x * 0.07));
    day.lineTo(420, 256);
    day.fill();
    for (const [x, w, h, wall, roof] of [[-10, 120, 92, '#c9b9a6', '#5f8f86'], [118, 96, 70, '#b9c4bd', '#b0604a'], [220, 90, 104, '#d8cdb8', '#6f8790'], [318, 120, 78, '#cfa79a', '#8f9aa0']] as const) {
        rect(day, x, 256 - h, w, h, wall);
        rect(day, x - 5, 250 - h, w + 10, 10, roof);
        for (let i = 0; i < 2; i++) pane(day, lamp, x + 16 + i * (w * 0.46), 256 - h + 22, w * 0.26, 26, rnd() > 0.35 ? '#ffd488' : null, i === 0);
    }
    rect(day, 164, 146, 3, 38, '#7f8a8c');
    rect(day, 184, 146, 3, 38, '#7f8a8c');
    day.fillStyle = '#dfe8ea';
    day.beginPath();
    day.roundRect(160, 112, 32, 38, 7);
    day.fill();
    day.strokeStyle = '#8a7a5c';
    day.lineWidth = 7;
    day.beginPath();
    day.moveTo(306, 256);
    day.quadraticCurveTo(312, 160, 300, 84);
    day.stroke();
    day.strokeStyle = '#4c7d46';
    day.lineWidth = 6;
    for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI * 1.25 - Math.PI * 1.12;
        day.beginPath();
        day.moveTo(300, 84);
        day.quadraticCurveTo(300 + Math.cos(a) * 34, 84 + Math.sin(a) * 34 - 8, 300 + Math.cos(a) * 58, 84 + Math.sin(a) * 40 + 20);
        day.stroke();
    }
    puff(lamp, 214, 232, 60, '#ffcf80', 0.5);
}

/** 一台速克達，車頭朝 +z。`rider`：有人騎、大燈開著 */
function scooter(b: Batch, at: Place, color: string, more: { rider?: string; helmet?: string; box?: string } = {}): void {
    b.origin(at);
    const dark = '#1f2024';
    for (const z of [-0.5, 0.52]) {
        b.add(ring(0.15, 0.048, 22), '#17171a', { y: 0.2, z, ry: Math.PI / 2 });
        b.add(ring(0.108, 0.012, 18), '#dfe5e6', { y: 0.2, z, ry: Math.PI / 2 }, 'metal');
        b.add(cyl(0.034, 0.034, 0.09, 14), '#8d979a', { y: 0.2, z, rz: Math.PI / 2 }, 'metal');
        for (let i = 0; i < 3; i++) b.add(box(0.02, 0.2, 0.024, 0.006), '#c3ccce', { y: 0.2, z, rx: (i * Math.PI) / 3 }, 'metal');
    }
    // 前叉、土除、前面板、腳踏板
    for (const s of [-1, 1]) b.add(cyl(0.014, 0.014, 0.42, 8), '#a7b0b2', { x: s * 0.06, y: 0.38, z: 0.47, rx: -0.24 }, 'metal');
    b.add(ring(0.205, 0.04, 16, Math.PI * 0.62), color, { y: 0.2, z: 0.52, ry: Math.PI / 2, rx: -0.5, s: [1, 1, 1.4] }, 'plastic');
    b.add(ball(0.2, 20), color, { y: 0.6, z: 0.4, rx: -0.2, s: [0.92, 1.42, 0.34] }, 'plastic');
    b.add(box(0.27, 0.4, 0.035, 0.016, 3), dark, { y: 0.56, z: 0.335, rx: -0.2 }, 'plastic');
    b.add(box(0.12, 0.05, 0.02, 0.008), '#f0f0ea', { y: 0.63, z: 0.468, rx: -0.2 }, 'plastic');
    b.add(box(0.28, 0.05, 0.44, 0.02, 3), dark, { y: 0.29, z: 0.14 }, 'plastic');
    b.add(box(0.3, 0.035, 0.4, 0.014), color, { y: 0.255, z: 0.14 }, 'plastic');
    // 車身：胖胖的兩片側蓋，中間一條飾條
    b.add(ball(0.25, 20), color, { y: 0.5, z: -0.33, s: [0.66, 0.76, 1.5] }, 'plastic');
    b.add(box(0.2, 0.26, 0.22, 0.05, 3), color, { y: 0.45, z: -0.06 }, 'plastic');
    for (const s of [-1, 1]) {
        b.add(box(0.012, 0.035, 0.4, 0.006), '#f4f1e6', { x: s * 0.163, y: 0.52, z: -0.33, rx: 0.1 }, 'plastic');
        b.add(ball(0.03, 12), '#ff9a2a', { x: s * 0.115, y: 0.55, z: -0.67, s: [1, 0.7, 0.5] }, 'plastic');
        b.add(ball(0.026, 12), '#ff9a2a', { x: s * 0.15, y: 0.72, z: 0.42, s: [1, 0.7, 0.6] }, 'plastic');
        // 把手、煞車、後照鏡
        b.add(cyl(0.02, 0.02, 0.12, 10), dark, { x: s * 0.27, y: 0.97, z: 0.26, rz: Math.PI / 2, ry: s * 0.24 }, 'plastic');
        b.add(tube([[s * 0.08, 0.94, 0.3], [s * 0.2, 0.96, 0.29], [s * 0.3, 0.97, 0.25]], 0.012, 8, 8), '#8d979a', {}, 'metal');
        b.add(tube([[s * 0.16, 0.97, 0.3], [s * 0.2, 1.08, 0.3], [s * 0.23, 1.15, 0.29]], 0.006, 8, 6), '#3a3b40', {}, 'metal');
        b.add(ball(0.055, 14), '#26272b', { x: s * 0.245, y: 1.18, z: 0.29, s: [1, 0.72, 0.34] }, 'plastic');
        b.add(ball(0.045, 14), '#c9d9de', { x: s * 0.245, y: 1.18, z: 0.28, s: [1, 0.72, 0.3] }, 'metal');
    }
    b.add(ball(0.12, 20), color, { y: 0.92, z: 0.33, s: [1.05, 0.82, 0.85] }, 'plastic');
    b.add(ball(0.066, 16), '#e9eef0', { y: 0.915, z: 0.405, s: [1.15, 0.9, 0.55] }, 'metal');
    b.add(ball(0.056, 16), '#fff6cf', { y: 0.915, z: 0.415, s: [1.15, 0.9, 0.55] }, more.rider ? 'glow' : 'plastic');
    b.add(cyl(0.045, 0.045, 0.012, 18), '#e6eef0', { y: 1.005, z: 0.29, rx: 0.5 }, 'plastic');
    // 椅墊、後扶手、尾燈、車牌、排氣管、腳架
    b.add(pill(0.115, 0.36, 18), '#222327', { y: 0.7, z: -0.32, rx: Math.PI / 2, s: [1.12, 1, 0.52] });
    b.add(tube([[-0.1, 0.68, -0.58], [-0.11, 0.74, -0.76], [0.11, 0.74, -0.76], [0.1, 0.68, -0.58]], 0.012, 18, 8), '#c3ccce', {}, 'metal');
    b.add(ball(0.05, 14), '#ff2a2a', { y: 0.6, z: -0.7, s: [1.5, 0.75, 0.4] }, more.rider ? 'glow' : 'plastic');
    b.add(box(0.15, 0.085, 0.008, 0.004), '#fbfbf6', { y: 0.45, z: -0.71, rx: -0.12 }, 'plastic');
    b.add(cyl(0.034, 0.042, 0.4, 14), '#5c6468', { x: 0.16, y: 0.24, z: -0.46, rx: Math.PI / 2 - 0.14 }, 'metal');
    b.add(cyl(0.022, 0.022, 0.03, 12), '#17171a', { x: 0.16, y: 0.268, z: -0.665, rx: Math.PI / 2 - 0.14 });
    if (!more.rider) b.add(tube([[-0.09, 0.27, -0.05], [-0.15, 0.12, -0.02], [-0.19, 0.02, 0.0]], 0.012, 8, 8), '#8d979a', {}, 'metal');
    if (more.helmet) {
        // 安全帽放在椅墊上，扣帶垂下來
        b.add(new THREE.SphereGeometry(0.115, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), more.helmet, { y: 0.765, z: -0.3 }, 'plastic');
        b.add(box(0.13, 0.012, 0.07, 0.005), more.helmet, { y: 0.77, z: -0.17, rx: 0.2 }, 'plastic');
        b.add(tube([[-0.09, 0.76, -0.3], [-0.16, 0.66, -0.3], [-0.17, 0.6, -0.28]], 0.006, 8, 6), '#17171a');
    }
    if (more.box) {
        b.add(box(0.36, 0.34, 0.34, 0.03, 3), more.box, { y: 0.94, z: -0.62 }, 'plastic');
        b.add(box(0.365, 0.03, 0.345, 0.01), '#f4f1e6', { y: 1.0, z: -0.62 }, 'plastic');
    }
    if (!more.rider) return;
    b.add(pill(0.13, 0.26, 16), more.rider, { y: 1.0, z: -0.24, rx: 0.14, s: [1.12, 1, 0.86] });
    b.add(ball(0.13, 18), '#e2ab80', { y: 1.33, z: -0.19 }, 'skin');
    b.add(new THREE.SphereGeometry(0.158, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), '#e9ecec', { y: 1.35, z: -0.2 }, 'plastic');
    b.add(box(0.2, 0.014, 0.1, 0.006), '#e9ecec', { y: 1.36, z: -0.04, rx: 0.2 }, 'plastic');
    for (const s of [-1, 1]) {
        b.add(tube([[s * 0.13, 1.14, -0.2], [s * 0.25, 1.0, 0.0], [s * 0.27, 0.99, 0.24]], 0.042, 14, 10), more.rider);
        b.add(tube([[s * 0.08, 0.8, -0.2], [s * 0.12, 0.74, 0.12], [s * 0.1, 0.36, 0.16]], 0.058, 14, 10), '#3b4a63');
        b.add(box(0.08, 0.05, 0.17, 0.02), '#f0f0ea', { x: s * 0.1, y: 0.34, z: 0.2 }, 'plastic');
    }
}

export class Street {
    readonly root = new THREE.Group();
    /** 路過的車：一次一台，兩台輪流 */
    private readonly riders: THREE.Group[];
    private readonly beam: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    /** 門口照進來的天光 */
    private readonly spill: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    private now = 0;
    /** 還有幾秒下一台來；正在經過的那台走到哪 */
    private wait = 4;
    private x: number | null = null;
    private way = 1;
    private turn = 0;
    private bright = 0;
    private rainy = 0;
    private calm = false;
    private readonly curtain: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    private readonly garbage = new GarbageTruck();

    constructor() {
        const { root } = this;
        const { r, back, turn, y, h } = BACKDROP;
        const wide = 2 * turn * r;
        const wall = new THREE.Mesh(
            new THREE.CylinderGeometry(r, r, h, 48, 1, true, -turn, turn * 2),
            outside(TOWN.w, TOWN.h, town, { share: TOWN.share, wide: (wide / h) * 5, horizon: ((TOWN.h - CURB + 60) / TOWN.h) * TOWN.share, back: 0.99 }),
        );
        // 從圓筒裡面往外看：左右會反過來，翻一次
        wall.geometry.scale(-1, 1, 1);
        wall.position.set(0, y + h / 2, ROOM.z - back);
        root.add(wall);

        const ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.6).rotateX(-Math.PI / 2).rotateY(Math.PI), outside(1024, 512, road, { share: 0, wide: 1, horizon: 0, back: 0.99 }));
        // 下雨的時候映著街景，要知道那圈街景在哪、畫了什麼
        const glsl = (n: number) => n.toFixed(4);
        ground.material.defines = { ROAD: '', ROUND_Z: glsl(ROOM.z - back), ROUND_R: glsl(r), ROUND_TURN: glsl(turn), ROUND_Y: glsl(y), ROUND_H: glsl(h), TOWN_SHARE: glsl(TOWN.share) };
        Object.assign(ground.material.uniforms, { uTown: wall.material.uniforms.uBase, uTownLamps: wall.material.uniforms.uLamps });
        ground.position.set(0, FLOOR_Y - 0.03, ROOM.z + 2.3);
        root.add(ground);

        const view = outside(420, 256, rooftops, { share: 0.7, wide: 4, horizon: 0.3, kind: 'GLASS' });
        for (const s of [-1, 1]) {
            const pane = new THREE.Mesh(new THREE.PlaneGeometry(WINDOWS.w, WINDOWS.h), view);
            pane.position.set(s * (ROOM.x - 0.021), WINDOWS.y, WINDOWS.z(s));
            pane.rotation.y = (-s * Math.PI) / 2;
            root.add(pane);
        }

        // 只有面向店裡的那一面：鏡頭退到門外的時候不會隔著雨看
        this.curtain = new THREE.Mesh(
            new THREE.PlaneGeometry(CURTAIN.w, CURTAIN.h).rotateY(Math.PI),
            new THREE.ShaderMaterial({ uniforms: { ...air, uThick: { value: 1 } }, vertexShader: 'varying vec2 vUv;\nvoid main() {\n    vUv = uv;\n    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}', fragmentShader: SHEET, transparent: true, depthWrite: false, toneMapped: false, fog: false }),
        );
        this.curtain.position.set(0, FLOOR_Y + CURTAIN.h / 2, CURTAIN.z);
        this.curtain.visible = false;
        root.add(this.curtain);

        const b = new Batch();
        const line = (x: number, ry: number): Place => ({ x, y: FLOOR_Y - 0.03, z: ROOM.z + 1.72, ry });
        scooter(b, line(-1.35, 2.98), '#4fb0a5', { helmet: '#f0b52b' });
        scooter(b, line(-0.6, 3.08), '#ece7da');
        scooter(b, line(1.05, -3.02), '#d43f34', { box: '#f08a1e' });
        root.add(b.build(false));

        this.riders = ([['#5a6fd0', '#d9d2c0'], ['#2f3338', '#c9563f']] as const).map(([body, shirt], i) => {
            const one = new Batch();
            scooter(one, {}, body, { rider: shirt, ...(i ? { box: '#2f7fd0' } : {}) });
            const g = one.build(false);
            g.visible = false;
            root.add(g);
            return g;
        });
        this.garbage.root.visible = false;
        root.add(this.garbage.root);
        this.beam = texturedPlane(2.6, 1.1, canvasTexture(128, 64, (g) => {
            const grad = g.createRadialGradient(0, 32, 2, 0, 32, 124);
            grad.addColorStop(0, '#fff');
            grad.addColorStop(1, '#000');
            g.fillStyle = grad;
            g.beginPath();
            g.moveTo(0, 26);
            g.lineTo(128, 0);
            g.lineTo(128, 64);
            g.lineTo(0, 38);
            g.fill();
        }), true) as typeof this.beam;
        Object.assign(this.beam.material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        this.beam.geometry.translate(1.3, 0, 0).rotateX(-Math.PI / 2);
        this.beam.position.y = FLOOR_Y - 0.02;
        this.beam.visible = false;

        this.spill = texturedPlane(DOOR.w * 1.25, 1.9, canvasTexture(128, 96, (g) => {
            const grad = g.createLinearGradient(0, 0, 0, 96);
            grad.addColorStop(0, '#fff');
            grad.addColorStop(1, '#000');
            g.fillStyle = grad;
            g.filter = 'blur(5px)';
            g.beginPath();
            g.moveTo(18, -8);
            g.lineTo(110, -8);
            g.lineTo(122, 90);
            g.lineTo(6, 90);
            g.fill();
        }), true) as typeof this.spill;
        Object.assign(this.spill.material, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        this.spill.geometry.rotateX(-Math.PI / 2).rotateY(Math.PI);
        this.spill.position.set(0, FLOOR_Y + 0.006, ROOM.z - 0.95);
        root.add(this.beam, this.spill);
        this.tell(new Date());
    }

    tell(now: Date): void {
        const s = overcast(skyAt(now), this.rainy);
        const put = (c: THREE.Color, [r, g, b]: readonly [number, number, number]) => c.setRGB(r, g, b, THREE.SRGBColorSpace);
        put(air.uTop.value, s.top);
        put(air.uLow.value, s.low);
        put(air.uLight.value, s.light);
        put(air.uCloud.value, s.cloud);
        air.uGlow.value = s.glow;
        air.uLit.value = s.lamps;
        air.uStars.value = s.stars;
        air.uMoon.value = s.moon;
        this.bright = s.lamps;
        this.garbage.dress(air.uLight.value);
        put(this.spill.material.color, s.light).multiplyScalar(0.13 * s.spill);
        this.spill.visible = s.spill > 0.02;
    }

    set power(k: number) {
        air.uPower.value = k;
    }

    /** 雨多大。天色等 `tell` 每秒換一次的時候跟著變 */
    rain(amount: number, calm: boolean): void {
        this.rainy = air.uRain.value = amount;
        this.calm = calm;
        this.curtain.visible = amount > 0;
    }

    /** 垃圾車開到哪、警示燈要不要收斂，見 `Hall.truck` */
    truck(x: number | null, calm: boolean): void {
        const { root } = this.garbage;
        root.visible = x !== null;
        this.garbage.calm = calm;
        if (x !== null) onRoad(root, TRUCK.way * x, TRUCK.z, TRUCK.way);
    }

    tick(dt: number): void {
        this.now += dt;
        air.uTime.value = this.now;
        const thick = this.curtain.material.uniforms.uThick!;
        thick.value += ((this.calm ? CURTAIN.calm : 1) - thick.value) * Math.min(1, dt * 2);
        if (this.garbage.root.visible) this.garbage.tick(dt, this.now, this.bright);
        const car = this.riders[this.turn]!;
        if (this.x === null) {
            this.wait -= dt;
            // 垃圾車在的時候路被擋住了，機車等它走
            if (this.wait > 0 || this.garbage.root.visible) return;
            this.way = this.turn ? -1 : 1;
            this.x = -this.way * PASS.x;
            car.visible = true;
        }
        this.x += this.way * PASS.mps * dt;
        onRoad(car, this.x, PASS.z, this.way);
        car.position.y += Math.sin(this.now * 19) * 0.004;
        this.beam.visible = this.bright > 0.05;
        this.beam.material.color.setScalar(0.5 * this.bright);
        const { y } = car.rotation;
        this.beam.position.set(car.position.x + Math.sin(y) * 0.5, this.beam.position.y, car.position.z + Math.cos(y) * 0.5);
        this.beam.rotation.y = y - Math.PI / 2;
        if (Math.abs(this.x) <= PASS.x) return;
        this.x = null;
        car.visible = this.beam.visible = false;
        this.turn = 1 - this.turn;
        this.wait = PASS.every[0] + Math.random() * (PASS.every[1] - PASS.every[0]);
    }
}
