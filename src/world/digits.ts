/** 秤和收銀機上會跳的數字。寫在著色器裡，跳的時候不用重畫貼圖 */
import * as THREE from 'three';

const BLANK = -1;

const FRAG = /* glsl */ `
uniform int uDigit[COUNT];
uniform vec3 uInk;
uniform float uPower;
varying vec2 vUv;
const int LIT[10] = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111);
float bar(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    return length(p - a - ab * clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0));
}
void main() {
    float across = vUv.x * float(COUNT);
    int mask = 0;
    int d = uDigit[min(int(across), COUNT - 1)];
    if (d >= 0) mask = LIT[d];
    vec2 p = vec2((fract(across) - 0.5) * 0.72, vUv.y - 0.5);
    p.x -= p.y * 0.1;
    float on = 9.0, off = 9.0;
    vec2 s = vec2(0.19, 0.3);
    vec2 g = vec2(0.0, 0.035);
    float seg[7] = float[7](
        bar(p, vec2(-s.x, s.y) + g.yx, vec2(s.x, s.y) - g.yx), bar(p, vec2(s.x, s.y) - g, vec2(s.x, 0.0) + g),
        bar(p, vec2(s.x, 0.0) - g, vec2(s.x, -s.y) + g), bar(p, vec2(-s.x, -s.y) + g.yx, vec2(s.x, -s.y) - g.yx),
        bar(p, vec2(-s.x, 0.0) - g, vec2(-s.x, -s.y) + g), bar(p, vec2(-s.x, s.y) - g, vec2(-s.x, 0.0) + g),
        bar(p, vec2(-s.x, 0.0) + g.yx, vec2(s.x, 0.0) - g.yx));
    for (int i = 0; i < 7; i++) {
        if ((mask >> i & 1) == 1) on = min(on, seg[i]);
        else off = min(off, seg[i]);
    }
    float soft = fwidth(p.y) + 0.004;
    vec3 col = uInk * 0.055;
    col += uInk * 0.07 * smoothstep(0.05 + soft, 0.05 - soft, off) * uPower;
    col += uInk * (smoothstep(0.052 + soft, 0.052 - soft, on) + 0.22 * exp(-on * on * 160.0)) * uPower;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
}`;
const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export class Digits {
    readonly mesh: THREE.Mesh;
    private readonly places: Int32Array;
    private readonly uniforms: { uDigit: { value: Int32Array }; uInk: { value: THREE.Color }; uPower: { value: number } };

    constructor(w: number, h: number, count: number, ink: string) {
        this.places = new Int32Array(count).fill(BLANK);
        this.uniforms = { uDigit: { value: this.places }, uInk: { value: new THREE.Color(ink) }, uPower: { value: 1 } };
        this.mesh = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.ShaderMaterial({ defines: { COUNT: count }, uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, toneMapped: false }),
        );
        this.show(0);
    }

    /** 靠右，前面不補零 */
    show(n: number): void {
        const text = String(Math.max(0, Math.round(n)));
        const { places } = this;
        for (let i = 0; i < places.length; i++) {
            const at = i - (places.length - text.length);
            places[i] = at < 0 ? BLANK : Number(text[at]);
        }
    }

    set power(k: number) {
        this.uniforms.uPower.value = k;
    }
}
