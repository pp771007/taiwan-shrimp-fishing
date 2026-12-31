/**
 * 底片。鏡頭停住的時候（等蝦、櫃台、夾娃娃機），牆、地板、架子每一格都長一模一樣，重畫只是讓手機發燙。
 * 所以停穩以後把不會動的先拍一張，連每一點離鏡頭多遠也記下來；之後每一格貼上這張，再畫會動的。
 * 鏡頭、燈光、影子、任何一樣東西變了就照平常整間畫，停穩了再重拍
 */
import * as THREE from 'three';

/** 不會動的東西在這一層 */
export const STILL = 2;
/** 停穩幾格才拍：還在變的時候拍了也是白拍 */
const STEADY = 4;

/** 拿來比的：跟拍的時候一不一樣 */
interface Subject {
    mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    /** 拍的時候在哪 */
    at: Float32Array;
    seen: boolean;
    /** 出現幾格了：剛出現的還在擺位置，不算會動 */
    shown: number;
    /** 顏色、貼圖、形狀 */
    looks: number;
}
type Surface = THREE.Material & { color?: THREE.Color; map?: THREE.Texture | null };

const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));
/** 樣子併成一個數字：顏色調過、貼圖換了或重畫了、點改了，數字就不一樣 */
function looksOf({ geometry, material }: Subject['mesh']): number {
    const { color, map, opacity } = material as Surface;
    const points = geometry.attributes.position as THREE.BufferAttribute;
    return (color ? color.r + color.g * 7 + color.b * 49 : 0) + opacity * 343 + (map ? map.id * 1e3 + map.version * 1e6 : 0) + points.version * 1e9;
}

export class Plate {
    /** 現在這一格是貼的 */
    live = false;
    private subjects: Subject[] = [];
    private readonly film = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    private readonly far = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false });
    private readonly print: THREE.Mesh;
    /** 上一格的鏡頭和燈 */
    private readonly was = new Float64Array(34);
    private steady = 0;
    /** 鏡頭和燈停了幾格 */
    private held = 0;
    private taken = false;

    constructor(scene: THREE.Scene, root: THREE.Object3D, lights: readonly THREE.Light[]) {
        root.traverse((o) => {
            if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
            const mat = o.material as Surface;
            // 半透明的（光暈、玻璃）要疊在後面會動的東西上；自己寫的著色器會動
            if (mat.transparent || mat instanceof THREE.ShaderMaterial) return;
            o.layers.set(STILL);
            this.subjects.push({ mesh: o, at: new Float32Array(16), seen: false, shown: 0, looks: 0 });
        });
        for (const l of lights) l.layers.enable(STILL);
        this.print = new THREE.Mesh(
            new THREE.PlaneGeometry(2, 2),
            new THREE.RawShaderMaterial({
                glslVersion: THREE.GLSL3,
                uniforms: { film: { value: this.film.texture }, far: { value: this.film.depthTexture } },
                vertexShader: 'in vec3 position;\nvoid main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
                fragmentShader: `precision highp float;
precision highp sampler2D;
uniform sampler2D film;
uniform sampler2D far;
out vec4 color;
void main() {
    ivec2 at = ivec2( gl_FragCoord.xy );
    color = vec4( texelFetch( film, at, 0 ).rgb, 1.0 );
    gl_FragDepth = texelFetch( far, at, 0 ).r;
}`,
                depthFunc: THREE.AlwaysDepth,
            }),
        );
        this.print.frustumCulled = false;
        this.print.renderOrder = -100;
        this.print.visible = false;
        scene.add(this.print);
    }

    /** 畫這一格。`mood` 是燈有多亮：變了就要重拍 */
    draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, mood: number): void {
        const view = renderer.getCurrentViewport(new THREE.Vector4());
        const calm = this.calm(camera, view, mood) && !renderer.shadowMap.needsUpdate;
        this.steady = calm ? this.steady + 1 : 0;
        if (!calm) this.taken = false;
        // 分兩格拍，一格多畫兩遍慢的手機會頓
        if (this.steady === STEADY) this.gauge(renderer, scene, camera, view);
        if (this.steady === STEADY + 1) this.shoot(renderer, scene, camera);
        this.live = this.print.visible = this.taken;
        if (this.taken) camera.layers.disable(STILL);
        renderer.render(scene, camera);
        camera.layers.enable(STILL);
        this.print.visible = false;
    }

    /** 開店前先拍一次：拍照用的著色器先編好，底片先跟顯示卡要好 */
    rehearse(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
        this.gauge(renderer, scene, camera, renderer.getCurrentViewport(new THREE.Vector4()));
        this.shoot(renderer, scene, camera);
        this.skip();
    }

    /** 這一格沒經過 `draw`，之後要重新等停穩 */
    skip(): void {
        this.live = this.taken = false;
        this.steady = 0;
    }

    /** 跟上一格比，有沒有哪裡變了 */
    private calm(camera: THREE.PerspectiveCamera, view: THREE.Vector4, mood: number): boolean {
        const { was } = this;
        let same = true;
        const check = (i: number, v: number) => {
            if (was[i] === v) return;
            was[i] = v;
            same = false;
        };
        for (let i = 0; i < 16; i++) {
            check(i, camera.matrixWorld.elements[i]!);
            check(i + 16, camera.projectionMatrix.elements[i]!);
        }
        check(32, view.z * 1e5 + view.w);
        check(33, mood);
        this.held = same ? this.held + 1 : 0;
        const lively: Subject[] = [];
        for (const s of this.subjects) {
            const seen = shown(s.mesh);
            const popped = seen !== s.seen;
            s.seen = seen;
            s.shown = popped ? 0 : s.shown + 1;
            if (popped) same = false;
            if (!seen) continue;
            const { elements } = s.mesh.matrixWorld;
            const looks = looksOf(s.mesh);
            if (s.looks === looks && s.at.every((v, i) => v === Math.fround(elements[i]!))) continue;
            s.looks = looks;
            s.at.set(elements);
            lively.push(s);
        }
        // 鏡頭和燈都沒動，只有它自己在動：電風扇、秒針、爪子。以後就當會動的，每一格都畫
        if (lively.length && this.held >= STEADY) {
            const out = new Set(lively.filter((s) => s.shown >= STEADY));
            for (const s of out) s.mesh.layers.set(0);
            this.subjects = this.subjects.filter((s) => !out.has(s));
        }
        if (lively.length) same = false;
        return same;
    }

    /** 只畫不會動的 */
    private still(camera: THREE.PerspectiveCamera, draw: () => void): void {
        const { mask } = camera.layers;
        camera.layers.set(STILL);
        draw();
        camera.layers.mask = mask;
    }
    /** 記下每一點離鏡頭多遠 */
    private gauge(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, view: THREE.Vector4): void {
        const { film } = this;
        if (film.width !== view.z || film.height !== view.w) film.setSize(view.z, view.w);
        this.still(camera, () => {
            scene.overrideMaterial = this.far;
            renderer.setRenderTarget(film);
            renderer.render(scene, camera);
            renderer.setRenderTarget(null);
            scene.overrideMaterial = null;
        });
    }
    /** 拍一張：照平常的樣子畫在畫布上抄下來，邊緣才一樣滑順 */
    private shoot(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
        this.still(camera, () => renderer.render(scene, camera));
        renderer.copyFramebufferToTexture(this.film.texture);
        this.taken = true;
    }
}
