/** 水面：混濁的綠、日光燈與招牌的倒影、打氣石的水花、每一下動靜的漣漪 */
import * as THREE from 'three';
import { BUBBLES, POOL } from '../engine/pool.ts';
import { CEILING_Y, LED, ROOM, SIGN, TUBES } from './layout.ts';

const RIPPLES = 10;
/** 漣漪一秒往外多遠（公尺） */
const RING_PACE = 0.62;
/** 整桶倒下去的地方：同時最多幾處、白沫多久散掉（秒） */
const CHURNS = 2;
const CHURN_S = 3.4;
/** 雜訊圖一邊幾格，要是 2 的次方才接得起來 */
const GRIT = 256;
/** 鉤到的蝦在水裡多淺看得清楚、多深就完全看不到：池水是濁的，快拉上來才看得到蝦影 */
const CLEAR_M = 0.02;
const MURK_M = 0.13;
const f = (n: number) => n.toFixed(3);

const VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform float uTime;
uniform float uLight;
uniform float uOmen;
uniform vec4 uRipples[${RIPPLES}];
uniform vec4 uChurns[${CHURNS}];
uniform vec3 uBubbles[${BUBBLES.length}];
uniform sampler2D uGrit;
uniform vec4 uHeld;
varying vec3 vWorld;

// 查圖，不要現場算：每個點要問幾十次
float noise(vec2 p) {
    vec2 i = floor(p), g = fract(p);
    g = g * g * (3.0 - 2.0 * g);
    return texture2D(uGrit, (i + g + 0.5) / ${f(GRIT)}).r;
}
// 兩層轉過角度的雜訊疊起來，才不會看出一格一格的
const mat2 TURN = mat2(0.80, 0.60, -0.60, 0.80);
const mat2 TWICE = mat2(0.28, 0.96, -0.96, 0.28);
float froth(vec2 p) { return noise(TURN * p) * 0.6 + noise(TWICE * p * 1.83 + 7.1) * 0.4; }

// 打氣石的白沫、水裡的氣，跟水面的起伏一起算
float foam = 0.0;
float air = 0.0;

vec2 slope(vec2 p) {
    vec2 s = vec2(0.0);
    s += vec2(cos(p.x * 5.1 + uTime * 0.9 + p.y * 1.7), sin(p.y * 4.7 - uTime * 0.8 + p.x * 1.3)) * 0.010;
    s += vec2(cos(p.x * 13.0 - uTime * 1.7 + p.y * 6.0), sin(p.y * 12.0 + uTime * 1.5 - p.x * 5.0)) * 0.007;
    for (int i = 0; i < ${RIPPLES}; i++) {
        vec4 r = uRipples[i];
        // 還在的都排在前面
        if (r.w <= 0.0) break;
        vec2 d = p - r.xy;
        float dist = length(d) + 1e-4;
        float ring = (dist - r.z) * 26.0;
        // 離那一圈遠的看不出來
        if (abs(ring) > 18.0) continue;
        float env = exp(-ring * ring * 0.028) * r.w / (1.0 + dist * 1.6);
        s += d / dist * cos(ring) * env;
    }
    for (int i = 0; i < ${CHURNS}; i++) {
        vec4 c = uChurns[i];
        if (c.w <= 0.0) continue;
        vec2 d = p - c.xy;
        float dist = length(d) + 1e-4;
        // 一道大浪一路推到對岸
        float swell = (dist - 0.2 - c.z * 1.5) * 8.0;
        s += d / dist * cos(swell) * exp(-swell * swell * 0.05) * exp(-c.z * 0.7) * 0.34 * c.w;
        float boil = smoothstep(1.1, 0.2, dist) * exp(-c.z * 1.3) * c.w;
        if (boil < 0.02) continue;
        vec2 q = p * 8.0 + vec2(-uTime * 1.6, uTime * 1.3);
        s += (vec2(froth(q), froth(q + 5.3)) - 0.5) * boil * 1.3;
    }
    for (int i = 0; i < ${BUBBLES.length}; i++) {
        vec3 b = uBubbles[i];
        vec2 d = p - b.xy;
        float d2 = dot(d, d);
        if (d2 > 1.5) continue;
        float white = exp(-d2 * 6.5) * b.z;
        air += white;
        if (white > 0.02) foam += smoothstep(0.60, 0.80, froth(p * 25.0 + normalize(d + 1e-4) * -uTime * 2.6)) * white;
        float near = exp(-d2 * 5.5) * b.z;
        if (near < 0.01) continue;
        vec2 q = p * 11.0 + vec2(uTime * 1.9, -uTime * 1.5);
        float n = froth(q);
        s += (vec2(froth(q + vec2(0.3, 0.0)), froth(q + vec2(0.0, 0.3))) - n) * near * 1.05;
        float dist = length(d) + 1e-4;
        s += d / dist * cos(dist * 21.0 - uTime * 8.0) * 0.045 * b.z * exp(-dist * 2.0);
    }
    return s;
}

/** 倒影：反射線打到天花板的燈、招牌、跑馬燈還是牆 */
vec3 room(vec3 p, vec3 r) {
    float up = max(r.y, 0.02);
    float tz = (${f(ROOM.z)} - p.z * sign(r.z)) / max(abs(r.z), 1e-3);
    float tx = (${f(ROOM.x)} - p.x * sign(r.x)) / max(abs(r.x), 1e-3);
    float tc = ${f(CEILING_Y)} / up;
    float t = min(tz, tx);
    vec3 hit = p + r * t;
    vec3 wall = mix(vec3(0.10, 0.20, 0.155), vec3(0.36, 0.39, 0.34), smoothstep(0.55, 0.75, hit.y)) * 0.75;
    vec3 lit = vec3(0.0);
    if (tz < tx && r.z < 0.0) {
        lit += vec3(0.5, 0.95, 1.1) * smoothstep(0.42, 0.3, abs(hit.x + 5.75)) * step(hit.y, 1.35);
    }
    if (tz < tx && r.z > 0.0) lit += vec3(0.95, 0.25, 0.75) * smoothstep(0.5, 0.3, abs(hit.x - 3.6)) * step(hit.y, 1.3) * 0.8;
    if (t < tc) return (wall * uLight + lit * mix(0.12, 1.0, uLight));
    vec3 ceil = p + r * (${f(TUBES.y)} / up);
    vec3 col = vec3(0.045, 0.075, 0.068);
    float tubes = 0.0;
    ${TUBES.z.map((z) => `tubes += smoothstep(0.17, 0.045, abs(ceil.z - ${f(z)}));`).join('\n    ')}
    float gap = 0.0;
    ${TUBES.x.map((x) => `gap += smoothstep(${f(TUBES.len / 2 + 0.05)}, ${f(TUBES.len / 2 - 0.05)}, abs(ceil.x - ${f(x)}));`).join('\n    ')}
    tubes *= min(gap, 1.0);
    return col * uLight + vec3(1.75, 2.0, 1.9) * tubes * uLight;
}

/** 招牌跟跑馬燈的紅光。紅跟水的綠混在一起會變泥巴色，所以不疊上去，是一道一道蓋上去 */
float neon(vec3 p, vec3 r) {
    if (r.z >= 0.0) return 0.0;
    vec3 hit = p + r * ((-${f(ROOM.z)} - p.z) / r.z);
    float wide = smoothstep(${f(SIGN.w / 2 + 0.6)}, ${f(SIGN.w / 2 - 1.1)}, abs(hit.x));
    float tall = smoothstep(${f(LED.y - 0.5)}, ${f(LED.y + 0.3)}, hit.y) * smoothstep(${f(SIGN.y + SIGN.h / 2 + 0.7)}, ${f(SIGN.y)}, hit.y);
    if (wide * tall <= 0.0) return 0.0;
    float dash = noise(vec2(p.x * 2.2 + uTime * 0.12, p.z * 13.0 - uTime * 0.45)) * 0.65 + noise(vec2(p.x * 5.0 - uTime * 0.2, p.z * 27.0)) * 0.35;
    return wide * tall * smoothstep(0.50, 0.68, dash);
}

void main() {
    vec2 p = vWorld.xz;
    vec2 s = slope(p);
    vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
    vec3 v = normalize(cameraPosition - vWorld);
    float facing = clamp(dot(n, v), 0.0, 1.0);
    float fresnel = 0.035 + 0.965 * pow(1.0 - facing, 5.0);
    vec3 r = reflect(-v, n);
    r.y = abs(r.y);

    float cloud = noise(p * 1.5 + vec2(uTime * 0.05, -uTime * 0.04)) * 0.6 + noise(p * 4.0 - uTime * 0.07) * 0.4;
    vec3 murk = mix(vec3(0.040, 0.150, 0.098), vec3(0.098, 0.265, 0.155), cloud);
    murk = mix(murk, vec3(0.20, 0.03, 0.02), uOmen * 0.55);
    for (int i = 0; i < ${CHURNS}; i++) {
        vec4 c = uChurns[i];
        if (c.w <= 0.0) continue;
        // 剛落水是一整片白，散開之後破成一塊一塊
        float wide = 0.42 + (1.0 - exp(-c.z * 2.4)) * 0.85;
        float patchy = smoothstep(wide, wide * 0.5, length(p - c.xy));
        if (patchy < 0.01) continue;
        float old = c.z / ${f(CHURN_S)};
        float hole = mix(0.05, 0.78, sqrt(old));
        foam += patchy * smoothstep(hole, hole + 0.22, froth(p * 13.0 + uTime * 0.35)) * (1.0 - old) * c.w;
        air += patchy * (1.0 - old) * 0.8 * c.w;
    }
    murk += vec3(0.10, 0.19, 0.14) * min(air, 1.0);
    // 池邊那一圈淺一點
    float edge = min(${f(POOL.x)} - abs(p.x), ${f(POOL.z)} - abs(p.y));
    murk *= mix(0.62, 1.0, smoothstep(0.0, 0.35, edge));

    vec3 lit = murk * uLight * 1.25;
    vec3 col = mix(lit, room(vWorld, r), fresnel);
    col = mix(col, vec3(0.95, 0.16, 0.10) * mix(0.12, 1.0, uLight), neon(vWorld, r) * smoothstep(0.03, 0.28, fresnel) * 0.8);
    vec3 h = normalize(v + normalize(vec3(0.25, 1.0, -0.35)));
    col += vec3(0.9, 1.0, 0.95) * pow(max(dot(n, h), 0.0), 420.0) * 0.55 * uLight;
    col += vec3(0.72, 0.86, 0.78) * min(foam, 1.0) * uLight;
    float alpha = clamp(mix(0.80, 1.0, fresnel * 1.9) + foam + air * 0.12, 0.0, 1.0);
    if (uHeld.w > 0.0) {
        // 從這一點往水裡看下去，經過鉤子旁邊的時候有多深
        vec2 to = uHeld.xz - p;
        float far = max(0.0, -dot(to, v.xz) / max(1e-4, dot(v.xz, v.xz)));
        float deep = far * v.y;
        alpha = mix(alpha, 1.0, smoothstep(${f(CLEAR_M)}, ${f(MURK_M)}, deep) * smoothstep(0.45, 0.25, length(to + v.xz * far)) * uHeld.w);
    }
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
}`;

function grit(): THREE.DataTexture {
    const tex = new THREE.DataTexture(Uint8Array.from({ length: GRIT * GRIT }, () => Math.random() * 256), GRIT, GRIT, THREE.RedFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
}

export class Water {
    readonly mesh: THREE.Mesh;
    private readonly ripples = Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 99, 0));
    /** 給著色器的：那一圈多大、剩多強先算好，還在的排前面 */
    private readonly rings = Array.from({ length: RIPPLES }, () => new THREE.Vector4());
    private readonly churns = Array.from({ length: CHURNS }, () => new THREE.Vector4());
    private readonly uniforms = {
        uTime: { value: 0 },
        uLight: { value: 1 },
        uOmen: { value: 0 },
        uRipples: { value: this.rings },
        uChurns: { value: this.churns },
        uBubbles: { value: BUBBLES.map((b) => new THREE.Vector3(b.x, b.z, 1)) },
        uGrit: { value: grit() },
        uHeld: { value: new THREE.Vector4() },
    };
    private next = 0;

    constructor() {
        this.mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(POOL.x * 2, POOL.z * 2).rotateX(-Math.PI / 2),
            new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }),
        );
        this.mesh.renderOrder = 2;
    }

    ripple(x: number, z: number, strength = 0.2): void {
        this.ripples[this.next]!.set(x, z, 0, strength);
        this.next = (this.next + 1) % RIPPLES;
    }

    /** 一整桶倒在這裡：炸開一片白沫，浪往外推 */
    churn(x: number, z: number): void {
        const spare = this.churns.reduce((a, b) => (b.w < a.w || (b.w === a.w && b.z > a.z) ? b : a));
        spare.set(x, z, 0, 1);
    }

    /** 鉤子在水裡的這附近是濁的，深的地方看不到蝦；`null` 沒在釣 */
    murk(hook: THREE.Vector3 | null): void {
        const { value } = this.uniforms.uHeld;
        if (hook) value.set(hook.x, hook.y, hook.z, 1);
        else value.w = 0;
    }

    set light(v: number) {
        this.uniforms.uLight.value = v;
    }
    set omen(v: number) {
        this.uniforms.uOmen.value = v;
    }

    tick(dt: number): void {
        this.uniforms.uTime.value += dt;
        for (const r of this.ripples) {
            r.z += dt;
            if (r.z > 4) r.w = 0;
        }
        let n = 0;
        for (const r of this.ripples) if (r.w > 0) this.rings[n++]!.set(r.x, r.y, r.z * RING_PACE, r.w * Math.exp(-r.z * 1.5));
        if (n < RIPPLES) this.rings[n]!.w = 0;
        for (const c of this.churns) {
            c.z += dt;
            if (c.z > CHURN_S) c.w = 0;
        }
    }
}
