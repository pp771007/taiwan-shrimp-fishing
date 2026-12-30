/** 湊近烤的時候才出現的：炭火哪裡旺、竄起來的火、盛蝦的紙盤 */
import * as THREE from 'three';
import { FIRE, FLAME_MS, SPARK_MS, type Grill } from '../engine/grill.ts';
import { canvasTexture, haloTexture } from './kit.ts';
import { GRILL } from './layout.ts';

const BED = { x: 0.94, z: 0.52 };
/** 盤子在烤網前面，離烤網正中間多遠 */
export const DISH_Z = 0.38;
const TONGUES = 9;
const SPARKS = 14;

function dish(): THREE.Mesh {
    const at = [[0, 0], [0.15, 0], [0.19, 0.022], [0.196, 0.022], [0.16, 0.004]].map(([x, y]) => new THREE.Vector2(x, y));
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(at, 40), new THREE.MeshStandardMaterial({ color: '#d9cba8', roughness: 0.9, side: THREE.DoubleSide }));
    mesh.scale.z = 0.42;
    mesh.position.set(GRILL.x, GRILL.top - 0.062, GRILL.z + DISH_Z);
    mesh.receiveShadow = true;
    return mesh;
}

export class Coals {
    readonly root = new THREE.Group();
    /** 給它就點起來，`null` 就收掉 */
    grill: Grill | null = null;
    private readonly bed: THREE.ShaderMaterial;
    private readonly tongues: THREE.Sprite[] = [];
    private readonly sparks: THREE.Sprite[] = [];

    constructor() {
        this.bed = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            uniforms: { uFire: { value: new THREE.Vector2() }, uPower: { value: 1 }, uFlare: { value: 0 }, uT: { value: 0 } },
            vertexShader: `varying vec2 vAt;
void main() {
    vAt = vec2(position.x, -position.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
            fragmentShader: `varying vec2 vAt;
uniform vec2 uFire;
uniform float uPower, uFlare, uT;
vec2 hash(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
}
void main() {
    // 一塊一塊的炭：離最近的那一塊多遠、離邊縫多遠
    vec2 g = vAt * 24.0, cell = floor(g), id = cell;
    float a = 9.0, b = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 c = cell + vec2(float(x), float(y));
        float d = length(c + 0.2 + 0.6 * hash(c) - g);
        if (d < a) { b = a; a = d; id = c; } else if (d < b) b = d;
    }
    float seam = 1.0 - smoothstep(0.03, 0.3, b - a);
    float lump = hash(id).x;
    float hot = 1.0 - smoothstep(${FIRE.core.toFixed(3)}, ${FIRE.edge.toFixed(3)}, length(vAt - uFire));
    float breath = 0.88 + 0.12 * sin(uT * 3.0 + lump * 30.0);
    float glow = (hot * (0.62 + 0.38 * lump) + 0.16 * seam) * uPower * breath + uFlare * hot * 0.5;
    vec3 ash = mix(vec3(0.045, 0.036, 0.034), vec3(0.15, 0.13, 0.12), lump) * (1.0 - seam * 0.7);
    vec3 fire = mix(vec3(0.75, 0.05, 0.0), vec3(1.0, 0.42, 0.05), smoothstep(0.15, 0.75, glow));
    fire = mix(fire, vec3(1.0, 0.86, 0.42), smoothstep(0.75, 1.25, glow + seam * 0.25 * hot));
    gl_FragColor = vec4(mix(ash, fire * (0.65 + 0.6 * glow), smoothstep(0.06, 0.4, glow)), 1.0);
    #include <colorspace_fragment>
}`,
        });
        const bed = new THREE.Mesh(new THREE.PlaneGeometry(BED.x, BED.z), this.bed);
        bed.rotation.x = -Math.PI / 2;
        bed.position.set(GRILL.x, GRILL.top + 0.031, GRILL.z);
        const flame = canvasTexture(64, 96, (g) => {
            g.translate(32, 92);
            for (const [k, color] of [[1, 'rgba(255,74,16,.75)'], [0.68, 'rgba(255,160,40,.9)'], [0.36, 'rgba(255,240,170,1)']] as const) {
                g.beginPath();
                g.moveTo(0, -88 * k);
                g.bezierCurveTo(6 * k, -56 * k, 28 * k, -40 * k, 24 * k, -16 * k);
                g.bezierCurveTo(20 * k, 3, -20 * k, 3, -24 * k, -16 * k);
                g.bezierCurveTo(-27 * k, -40 * k, -8 * k, -50 * k, 0, -88 * k);
                g.fillStyle = color;
                g.fill();
            }
        });
        const sprite = (map: THREE.Texture, color: string, order: number) => {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
            s.renderOrder = order;
            s.visible = false;
            this.root.add(s);
            return s;
        };
        for (let i = 0; i < TONGUES; i++) {
            const s = sprite(flame, '#ffffff', 8);
            s.center.set(0.5, 0.05);
            this.tongues.push(s);
        }
        for (let i = 0; i < SPARKS; i++) this.sparks.push(sprite(haloTexture(), '#ffb84a', 9));
        this.root.add(bed, dish());
        this.root.visible = false;
    }

    tick(t: number): void {
        const { grill } = this;
        this.root.visible = grill !== null;
        if (!grill) return;
        const { fire, sparkMs, flameMs } = grill;
        const flare = flameMs > 0 ? Math.min(1, (FLAME_MS - flameMs) / 140, flameMs / 260) : 0;
        const spark = sparkMs > 0 ? Math.min(1, (SPARK_MS - sparkMs) / 200) : flare;
        const u = this.bed.uniforms;
        (u.uFire!.value as THREE.Vector2).set(fire.x, fire.z);
        u.uPower!.value = grill.power;
        u.uFlare!.value = Math.max(flare, spark * 0.4 * (0.5 + 0.5 * Math.sin(t * 34)));
        u.uT!.value = t;
        this.tongues.forEach((s, i) => {
            s.visible = flare > 0;
            if (!s.visible) return;
            const a = i * 2.4;
            const r = FIRE.edge * 0.78 * Math.sqrt((i + 0.4) / TONGUES);
            const lick = 0.72 + 0.28 * Math.sin(t * (13 + (i % 4) * 3) + i * 2);
            s.position.set(GRILL.x + fire.x + Math.cos(a) * r, GRILL.top + 0.05, GRILL.z + fire.z + Math.sin(a) * r);
            s.scale.set(0.085, 0.17 * lick, 1).multiplyScalar(flare);
            s.material.opacity = 0.8 * flare;
        });
        this.sparks.forEach((s, i) => {
            s.visible = spark > 0;
            if (!s.visible) return;
            const k = (t * (1.3 + (i % 5) * 0.22) + i * 0.37) % 1;
            const a = i * 2.4 + Math.floor(t * 1.3 + i * 0.37);
            const r = FIRE.edge * (0.25 + 0.55 * k);
            s.position.set(GRILL.x + fire.x + Math.cos(a) * r, GRILL.top + 0.06 + k * 0.24, GRILL.z + fire.z + Math.sin(a) * r);
            s.scale.setScalar(0.022 * (1 - k * 0.6));
            s.material.opacity = spark * (1 - k);
        });
    }
}
