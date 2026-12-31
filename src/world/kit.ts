/** 用程式堆模型的工具：同一種材質的東西合成一個網格，整間店只要十幾次繪製 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shiny } from './lamps.ts';
import { rest } from './matrices.ts';
import { divide, nextMade, prop, readyMade, record } from './shelf.ts';

export type Finish = 'matte' | 'plastic' | 'metal' | 'skin' | 'hair' | 'glow' | 'chem';

/**
 * 霧面的東西（牆、衣服、招牌、池底）。看不出倒影，就不要用會算倒影的材質：
 * 它們佔掉大半個畫面，內建顯示卡全螢幕會從六十格掉到三十幾格
 */
export const matte = (look: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(look);

/**
 * 一絲一絲的頭髮：點上帶著 `strand`（橫著數第幾絲、順著走到哪），每一絲的深淺在著色器裡算，遠到分不出來就自己不見。
 * 沒有 `strand` 的（捲子、髮圈）照原本的顏色
 */
function strands(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    mat.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 strand;\nvarying vec2 vStrand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStrand = strand;');
        s.fragmentShader = s.fragmentShader
            .replace('#include <common>', `#include <common>
varying vec2 vStrand;
float strandAt( float x ) { float i = floor( x ); float f = x - i; vec2 h = fract( sin( vec2( i, i + 1.0 ) * 12.9898 ) * 437.585 ); return mix( h.x, h.y, f * f * ( 3.0 - 2.0 * f ) ) - 0.5; }`)
            .replace('#include <color_fragment>', `#include <color_fragment>
if ( vStrand.x > 0.5 ) {
    float thin = fwidth( vStrand.x );
    float tone = strandAt( vStrand.x ) * ( 1.0 - smoothstep( 0.3, 0.9, thin ) ) * 0.42 + strandAt( vStrand.x * 0.29 + vStrand.y * 1.7 + 40.0 ) * ( 1.0 - smoothstep( 0.9, 2.6, thin ) ) * 0.3;
    diffuseColor.rgb = diffuseColor.rgb * ( 1.0 + tone ) + max( 0.0, tone ) * 0.045;
}`);
    };
    return mat;
}

const FINISH: Record<Finish, () => THREE.Material> = {
    matte: () => matte({ vertexColors: true }),
    plastic: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, envMapIntensity: 0.9 }),
    metal: () => shiny(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85, envMapIntensity: 1.1 })),
    skin: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }),
    hair: () => strands(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, envMapIntensity: 0.7 })),
    /** 插電的燈，停電就暗 */
    glow: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    /** 螢光棒：不用電，停電一樣亮 */
    chem: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
};
/**
 * 一次畫一群的（`InstancedMesh`）用自己的一份：跟單獨畫的共用一份的話，three 每一格都要來回換畫法，換一次就重查一遍
 */
let flock: THREE.Material | null = null;
export const flocking = () => (flock ??= FINISH.plastic());
const made = new Map<Finish, THREE.Material>();
export function finish(kind: Finish): THREE.Material {
    let mat = made.get(kind);
    if (!mat) made.set(kind, (mat = FINISH[kind]()));
    return mat;
}

/** 深色的東西乘再多倍還是黑的，亮的地方要另外加一點光 */
const GLINT = 0.11;
/** 一步最多算這麼多個點：大裙子有兩萬多個點，一口氣算完慢的手機會頓 */
export const POINTS_A_STEP = 1500;
type Shade = (x: number, y: number, z: number) => number;
function* coloring(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, shade?: Shade): Work<THREE.BufferAttribute> {
    const pos = geo.attributes.position!;
    const colors = new Float32Array(pos.count * 3);
    /** 每個點自己帶的深淺 */
    const own = geo.attributes.shade;
    /** 每個點自己帶的顏色（布上的花樣） */
    const dye = geo.attributes.dye;
    const tint = new THREE.Color(color);
    for (let i = 0; i < pos.count; i++) {
        if (i && i % POINTS_A_STEP === 0) yield;
        const k = own ? own.getX(i) : shade ? shade(pos.getX(i), pos.getY(i), pos.getZ(i)) : 1;
        const lift = own ? Math.max(0, k - 1) * GLINT : 0;
        if (dye) tint.setRGB(dye.getX(i), dye.getY(i), dye.getZ(i));
        colors[i * 3] = tint.r * k + lift;
        colors[i * 3 + 1] = tint.g * k + lift;
        colors[i * 3 + 2] = tint.b * k + lift;
    }
    return new THREE.BufferAttribute(colors, 3);
}
export const paint = (geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, shade?: Shade) => geo.setAttribute('color', rush(coloring(geo, color, shade)));

const indexFor = (points: number, length: number) => (points > 65535 ? new Uint32Array(length) : new Uint16Array(length));
/**
 * 一個零件：上好色、擺到 `where`，只留位置、朝向、顏色。
 * 幾片共用的點只存一次，不照三角形拆開：拆開的話捏一個人要多花好幾倍時間，顯示卡也要多算好幾倍的點
 */
export const piece = (...how: Parameters<typeof cutting>) => rush(cutting(...how));
/** 跟 `piece` 一樣，可以分好幾格做 */
function* cutting(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, where: THREE.Matrix4, shade?: Shade): Work<THREE.BufferGeometry> {
    const { count } = geo.attributes.position!;
    const [p, n] = [geo.attributes.position!.array, geo.attributes.normal!.array];
    const [pos, normal] = [new Float32Array(count * 3), new Float32Array(count * 3)];
    const m = where.elements;
    const f = new THREE.Matrix3().getNormalMatrix(where).elements;
    for (let i = 0; i < count * 3; i += 3) {
        if (i && i % (POINTS_A_STEP * 3) === 0) yield;
        const [x, y, z] = [p[i]!, p[i + 1]!, p[i + 2]!];
        pos[i] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
        pos[i + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
        pos[i + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
        const [a, b, c] = [n[i]!, n[i + 1]!, n[i + 2]!];
        const nx = f[0]! * a + f[3]! * b + f[6]! * c;
        const ny = f[1]! * a + f[4]! * b + f[7]! * c;
        const nz = f[2]! * a + f[5]! * b + f[8]! * c;
        const long = Math.hypot(nx, ny, nz) || 1;
        normal[i] = nx / long;
        normal[i + 1] = ny / long;
        normal[i + 2] = nz / long;
    }
    yield;
    const index = indexFor(count, geo.index?.count ?? count);
    if (geo.index) index.set(geo.index.array);
    else for (let i = 0; i < count; i++) index[i] = i;
    const made = new THREE.BufferGeometry();
    if (geo.attributes.strand) made.setAttribute('strand', geo.attributes.strand);
    return made
        .setAttribute('position', new THREE.BufferAttribute(pos, 3))
        .setAttribute('normal', new THREE.BufferAttribute(normal, 3))
        .setAttribute('color', yield* coloring(geo, color, shade))
        .setIndex(new THREE.BufferAttribute(index, 1));
}
/** 好幾個 `piece` 併成一個 */
export function joined(list: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
    const points = list.reduce((sum, g) => sum + g.attributes.position!.count, 0);
    const geo = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) {
        const all = new Float32Array(points * 3);
        let at = 0;
        for (const g of list) {
            const { array } = g.attributes[name]!;
            all.set(array, at);
            at += array.length;
        }
        geo.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    if (list.some((g) => g.attributes.strand)) {
        const all = new Float32Array(points * 2);
        let at = 0;
        for (const g of list) {
            if (g.attributes.strand) all.set(g.attributes.strand.array, at);
            at += g.attributes.position!.count * 2;
        }
        geo.setAttribute('strand', new THREE.BufferAttribute(all, 2));
    }
    const index = indexFor(points, list.reduce((sum, g) => sum + g.index!.count, 0));
    let at = 0;
    let first = 0;
    for (const g of list) {
        const { array } = g.index!;
        for (let i = 0; i < array.length; i++) index[at + i] = array[i]! + first;
        at += array.length;
        first += g.attributes.position!.count;
    }
    return geo.setIndex(new THREE.BufferAttribute(index, 1));
}

export interface Place {
    x?: number;
    y?: number;
    z?: number;
    rx?: number;
    ry?: number;
    rz?: number;
    s?: number | readonly [number, number, number];
}
const euler = new THREE.Euler();
const quat = new THREE.Quaternion();
const at = new THREE.Vector3();
const size = new THREE.Vector3();
export function placed(p: Place): THREE.Matrix4 {
    const s = p.s ?? 1;
    return new THREE.Matrix4().compose(
        at.set(p.x ?? 0, p.y ?? 0, p.z ?? 0),
        quat.setFromEuler(euler.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'YXZ')),
        typeof s === 'number' ? size.set(s, s, s) : size.set(s[0], s[1], s[2]),
    );
}

/** 做到一半可以先停下來的工作：每個 `yield` 都可以留到下一格再做 */
export type Work<T = void> = Generator<void, T, void>;
/** 一口氣做完 */
export function rush<T>(work: Work<T>): T {
    for (;;) {
        const { done, value } = work.next();
        if (done) return value;
    }
}
/** 一格裡做超過這麼久（毫秒），剩下的留到下一格，慢的手機才不會頓 */
const STEP_MS = 4;
/** 做這一格的份。做完了回結果，還沒回 `null` */
export function advance<T>(work: Work<T>): { value: T } | null {
    const until = performance.now() + STEP_MS;
    do {
        const { done, value } = work.next();
        if (done) return { value };
    } while (performance.now() < until);
    return null;
}

/** 一堆零件 → 每種材質一個網格 */
export class Batch {
    private parts = new Map<Finish, THREE.BufferGeometry[]>();
    private base = new THREE.Matrix4();
    /** 還沒做的 */
    private readonly due: Work[] = [];

    /** 之後加的零件都以這裡為原點 */
    origin(p: Place = {}): this {
        this.base = placed(p);
        return this;
    }

    /** `geo` 是做法的話先記著，`bake` 的時候才做：形狀複雜的都這樣寫，才分得開 */
    add(geo: THREE.BufferGeometry | (() => THREE.BufferGeometry) | Work<THREE.BufferGeometry>, color: THREE.ColorRepresentation, p: Place = {}, kind: Finish = 'matte', shade?: Shade): this {
        if (readyMade()) return this;
        const where = placed(p).premultiply(this.base);
        if (geo instanceof THREE.BufferGeometry) this.put(piece(geo, color, where, shade), kind);
        else {
            const put = (made: THREE.BufferGeometry) => this.put(made, kind);
            this.later((function* () {
                const made = typeof geo === 'function' ? geo() : yield* geo;
                yield;
                put(yield* cutting(made, color, where, shade));
            })());
        }
        return this;
    }
    private put(g: THREE.BufferGeometry, kind: Finish): void {
        const list = this.parts.get(kind);
        if (list) list.push(g);
        else this.parts.set(kind, [g]);
    }
    /** 很花時間的零件：先記著，`bake` 的時候才做 */
    later(work: Work): this {
        if (readyMade()) return this;
        this.due.push(work);
        return this;
    }
    /** 把記著的做完，可以分好幾格做。沒叫的話 `build` 會一口氣做完 */
    *bake(): Work {
        for (let work; (work = this.due.shift()); yield) yield* work;
    }

    /** 同樣的東西擺很多個：形狀只算一次，其他的整組複製過來 */
    stamp(model: Batch, p: Place): this {
        if (readyMade()) return this;
        rush(model.bake());
        for (const [kind, list] of model.parts) {
            if (list.length > 1) list.splice(0, list.length, joined(list));
            const g = list[0]!.clone().applyMatrix4(placed(p));
            const mine = this.parts.get(kind);
            if (mine) mine.push(g);
            else this.parts.set(kind, [g]);
        }
        return this;
    }

    /** 把別人做好的零件整批拿來用。零件不會再改，所以不用複製 */
    take(other: Batch): this {
        if (readyMade()) return this;
        rush(other.bake());
        for (const [kind, list] of other.parts) this.parts.set(kind, [...(this.parts.get(kind) ?? []), ...list]);
        return this;
    }

    build(shadow = true): THREE.Group {
        rush(this.bake());
        const group = new THREE.Group();
        const made = readyMade() ? nextMade() : [...this.parts].map(([kind, list]) => ({ kind, geo: joined(list) }));
        for (const { kind, geo } of made as { kind: Finish; geo: THREE.BufferGeometry }[]) {
            record(kind, geo);
            const mesh = new THREE.Mesh(geo, finish(kind));
            const lit = kind === 'glow' || kind === 'chem';
            mesh.castShadow = shadow && !lit;
            mesh.receiveShadow = !lit;
            rest(mesh);
            group.add(mesh);
        }
        divide();
        return group;
    }
}

/** 圓角不到一公分、管子不到半公分粗的，再圓也看不出來，少切幾段 */
const TINY = { corner: 0.0085, pipe: 0.0055, sides: 5 };
export const box = prop((w: number, h: number, d: number, r: number = 0.02, seg: number = r < TINY.corner ? 1 : 2) =>
    r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d));
/** 轉角的 L 形薄板（椅腳、籃子的角）：角在原點，兩片往 -x 和 +z 伸出去，從 y = 0 往上長 */
export function angle(w: number, h: number, wall: number, r = 0.014): THREE.BufferGeometry {
    const s = new THREE.Shape();
    s.moveTo(-w, 0).lineTo(-r, 0).absarc(-r, -r, r, Math.PI / 2, 0, true).lineTo(0, -w).lineTo(-wall, -w);
    s.lineTo(-wall, -r).absarc(-r, -r, r - wall, 0, Math.PI / 2, false).lineTo(-w, -wall).closePath();
    return new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 3 }).rotateX(-Math.PI / 2);
}
/** 越往下越往外張（`dx`、`dz`：每低一公尺往哪邊移多少），`top` 的高度不動 */
export function splay(geo: THREE.BufferGeometry, top: number, dx: number, dz: number): THREE.BufferGeometry {
    if (readyMade()) return geo;
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
        const down = top - pos.getY(i);
        pos.setXYZ(i, pos.getX(i) + dx * down, pos.getY(i), pos.getZ(i) + dz * down);
    }
    return toCreasedNormals(g, 0.7);
}
export const cyl = prop((top: number, bottom: number, h: number, seg: number = 20, open: boolean = false) => new THREE.CylinderGeometry(top, bottom, h, seg, 1, open));
export const ball = prop((r: number, seg: number = 20) => new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))));
export const pill = prop((r: number, len: number, seg: number = 14) => new THREE.CapsuleGeometry(r, len, 5, seg));
export const ring = prop((r: number, tube: number, seg: number = 28, arc: number = Math.PI * 2) => new THREE.TorusGeometry(r, tube, tube < TINY.pipe ? TINY.sides : 8, seg, arc));
export const lathe = prop((points: readonly (readonly [number, number])[], seg: number = 24) =>
    new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg));
export const tube = prop((points: readonly (readonly [number, number, number])[], r: number, seg: number = 20, radial: number = r < TINY.pipe ? TINY.sides : 8) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, radial));

/**
 * 要貼到 3D 上的畫布一律從這裡拿筆。手機把遊戲放到背後一陣子，會把顯示卡的記憶體收走，
 * 畫布的內容放在那裡的話就變空白，回來時招牌全黑、每個人都沒有臉。`willReadFrequently` 讓它留在一般記憶體
 */
export const penOf = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => canvas.getContext('2d', { willReadFrequently: true })!;

/** 畫布貼圖 */
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: readonly [number, number]): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(penOf(canvas));
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    if (repeat) {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(...repeat);
    }
    return tex;
}

/** 貼在牆上、印著東西的一張 */
export function texturedPlane(w: number, h: number, map: THREE.Texture, glow = false): THREE.Mesh {
    const mat = glow
        ? new THREE.MeshBasicMaterial({ map, toneMapped: false })
        : matte({ map });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

/** 從 `eye` 往 `way` 看過去，有沒有看到牆上（面向 +z）這一塊。`edge`：邊上多算多寬 */
export function onWall(r: { x: number; y: number; z: number; w: number; h: number }, eye: THREE.Vector3, way: THREE.Vector3, edge = 0): boolean {
    const far = (r.z - eye.z) / way.z;
    return far > 0 && Math.abs(eye.x + way.x * far - r.x) < r.w / 2 + edge && Math.abs(eye.y + way.y * far - r.y) < r.h / 2 + edge;
}

/** 腳底下那塊軟影子：比即時陰影便宜，也不會抖 */
let blobTex: THREE.Texture | null = null;
export function blob(rx: number, rz: number, alpha = 0.5): THREE.Mesh {
    blobTex ??= canvasTexture(64, 64, (g) => {
        const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(0.55, 'rgba(0,0,0,.45)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 64, 64);
    });
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(rx * 2, rz * 2).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: alpha, depthWrite: false }),
    );
    mesh.renderOrder = 1;
    return mesh;
}

let haloTex: THREE.Texture | null = null;
/** 中間亮、往外淡掉的一團光 */
export function haloTexture(): THREE.Texture {
    return (haloTex ??= canvasTexture(128, 128, (g) => {
        const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.35, 'rgba(255,255,255,.42)');
        grad.addColorStop(0.7, 'rgba(255,255,255,.1)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, 128, 128);
    }));
}

/** 照片還沒洗好的時候先放的空白 */
export const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const film = (size: number) => new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
/** 去背畫在 `target` 上 */
function expose(renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, target: THREE.WebGLRenderTarget): void {
    const old = { color: renderer.getClearColor(new THREE.Color()), alpha: renderer.getClearAlpha() };
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    renderer.setClearColor(old.color, old.alpha);
}

/** 拍照的畫法跟店裡的不一樣，先叫顯示卡準備。叫的當下就排進去了，場景可以馬上收；大家同時準備，比拍到才一個一個等快 */
export function brew(renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera): Promise<unknown> {
    const target = film(1);
    renderer.setRenderTarget(target);
    const ready = renderer.compileAsync(scene, cam);
    renderer.setRenderTarget(null);
    target.dispose();
    return ready;
}

/**
 * 用遊戲同一個畫布把一個小場景拍成去背的圖。
 * 叫的當下就拍好了，場景可以馬上收；讀回來跟壓檔慢慢等，不擋畫面。一次要拍很多張的用 `Roll`
 */
export async function snapshot(renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, size: number): Promise<string> {
    const target = film(size);
    expose(renderer, scene, cam, target);
    const pixels = new Uint8Array(size * size * 4);
    await renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size, pixels).finally(() => target.dispose());
    return printed(pixels, size);
}

/** 一捲幾張 */
const ROLL = 8;
/** 兩張之間至少隔多久（秒），六十格的螢幕是三格一張。一格塞一個新的人給內建顯示卡，塞十幾個它會停將近一秒；三格一個就不會 */
const SHOT_GAP_S = 0.045;
/** 兩次讀回來至少隔多久、叫顯示卡抄出來之後等多久才去拿（秒） */
const READ_GAP_S = 0.12;
const READ_WAIT_S = 0.1;
interface Frame {
    done: (url: string) => void;
    /** 顯示卡半路被收走，要重拍 */
    fail: () => void;
}
/**
 * 連拍：一張一張接在同一捲上，湊幾張才一次讀回來。
 * three 自己的讀法每次都跟顯示卡要一塊新的記憶體，連著讀的話內建顯示卡會整個堵住，畫面停將近一秒；這裡從頭到尾用同一塊
 */
export class Roll {
    private readonly gl: WebGL2RenderingContext;
    private readonly shot: THREE.WebGLRenderTarget;
    private readonly strip: THREE.WebGLRenderTarget;
    private readonly corner = new THREE.Vector2();
    private buffer: WebGLBuffer | null = null;
    private waiting: Frame[] = [];
    /** 正在抄出來的那一批 */
    private copying: { batch: Frame[]; sync: WebGLSync } | null = null;
    private since = READ_GAP_S;
    private sinceShot = SHOT_GAP_S;

    constructor(private readonly renderer: THREE.WebGLRenderer, private readonly size: number) {
        this.gl = renderer.getContext() as WebGL2RenderingContext;
        this.shot = film(size);
        this.strip = new THREE.WebGLRenderTarget(size, size * ROLL, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace });
        renderer.domElement.addEventListener('webglcontextlost', this.lost);
    }
    private readonly lost = (): void => {
        const all = [...(this.copying?.batch ?? []), ...this.waiting];
        this.waiting = [];
        this.copying = this.buffer = null;
        for (const { fail } of all) fail();
    };
    /** 現在能不能拍：底片沒滿、隔夠久了、顯示卡沒有被收走 */
    get ready(): boolean {
        return this.waiting.length < ROLL && this.sinceShot >= SHOT_GAP_S && !this.gl.isContextLost();
    }
    take(scene: THREE.Scene, cam: THREE.Camera, frame: Frame): void {
        const { renderer, shot, strip, corner, waiting, size } = this;
        expose(renderer, scene, cam, shot);
        renderer.initRenderTarget(strip);
        renderer.copyTextureToTexture(shot.texture, strip.texture, null, corner.set(0, waiting.length * size));
        waiting.push(frame);
        this.sinceShot = 0;
    }
    /** 每一格叫一次：隔夠久了就把拍好的讀回來 */
    tick(dt: number): void {
        this.since += dt;
        this.sinceShot += dt;
        if (this.gl.isContextLost()) return;
        if (this.copying) this.collect(this.copying);
        else if (this.waiting.length && this.since >= READ_GAP_S) this.copy();
    }
    private copy(): void {
        const { gl, renderer, size, waiting: batch } = this;
        this.since = 0;
        this.waiting = [];
        renderer.setRenderTarget(this.strip);
        if (this.buffer) gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
        else {
            gl.bindBuffer(gl.PIXEL_PACK_BUFFER, (this.buffer = gl.createBuffer()));
            gl.bufferData(gl.PIXEL_PACK_BUFFER, size * size * 4 * ROLL, gl.STREAM_READ);
        }
        gl.readPixels(0, 0, size, size * batch.length, gl.RGBA, gl.UNSIGNED_BYTE, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        renderer.setRenderTarget(null);
        this.copying = { batch, sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)! };
        gl.flush();
    }
    private collect({ batch, sync }: { batch: Frame[]; sync: WebGLSync }): void {
        const { gl, size } = this;
        if (this.since < READ_WAIT_S || gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return;
        gl.deleteSync(sync);
        this.copying = null;
        const each = size * size * 4;
        const pixels = new Uint8Array(each * batch.length);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffer);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        void this.print(batch, pixels, each);
    }
    private async print(batch: readonly Frame[], pixels: Uint8Array, each: number): Promise<void> {
        for (const [i, { done }] of batch.entries()) done(await printed(pixels.subarray(i * each, (i + 1) * each), this.size));
    }
    dispose(): void {
        this.renderer.domElement.removeEventListener('webglcontextlost', this.lost);
        this.gl.deleteBuffer(this.buffer);
        this.shot.dispose();
        this.strip.dispose();
    }
}

/** 讀回來的點 → 圖檔 */
async function printed(pixels: Uint8Array, size: number): Promise<string> {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = penOf(canvas);
    const image = g.createImageData(size, size);
    for (let y = 0; y < size; y++) image.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
    // 邊緣的顏色已經乘過透明度，要除回來
    const d = image.data;
    for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3]! / 255;
        if (a > 0 && a < 1) for (let k = 0; k < 3; k++) d[i + k] = d[i + k]! / a;
    }
    g.putImageData(image, 0, 0);
    const file = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.9));
    if (!file) throw new Error('toBlob failed');
    return new Promise((done, fail) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result as string);
        reader.onerror = () => fail(reader.error!);
        reader.readAsDataURL(file);
    });
}

/** 拍東西的攝影棚：蝦子、獎品 */
export function studio(env: THREE.Texture | null): THREE.Scene {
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
    return scene;
}
/** 從正面看，剛好把這一塊裝滿的鏡頭 */
export function framed(bounds: THREE.Box3): THREE.PerspectiveCamera {
    const c = bounds.getCenter(new THREE.Vector3());
    const s = bounds.getSize(new THREE.Vector3());
    const dist = (Math.max(s.x, s.y) / 2 / Math.tan((11 * Math.PI) / 180)) * 1.12 + s.z / 2;
    const cam = new THREE.PerspectiveCamera(22, 1, dist / 40, dist * 8);
    cam.position.set(c.x, c.y, c.z + dist);
    cam.lookAt(c);
    return cam;
}

/** 固定順序的假亂數：擺設每次開都一樣 */
export function scatter(seed: number): () => number {
    let s = seed;
    return () => {
        s = (s * 16807) % 2147483647;
        return s / 2147483647;
    };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth01 = (t: number) => {
    const c = Math.min(1, Math.max(0, t));
    return c * c * (3 - 2 * c);
};
/** 跟影格率無關的追趕 */
export const chase = (from: number, to: number, speed: number, dt: number) => to + (from - to) * Math.exp(-speed * dt);
