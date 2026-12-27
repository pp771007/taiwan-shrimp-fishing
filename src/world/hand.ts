/**
 * 第一人稱看得到的右手。照蝦場實際的握法：拇指與食指一左一右夾著竿子、往竿尾指，
 * 其他三指從底下托住，竿子的尾巴從手腕底下穿過去。
 *
 * 手是一張連續的皮：先用「離骨頭多遠」描述形狀，再把表面切成網格。用球和管子接的話，每個關節都看得到接縫。
 */
import * as THREE from 'three';
import { Batch, ball, box, canvasTexture, cyl, finish, penOf, ring } from './kit.ts';
import { FONT } from './signs.ts';

type P = readonly [number, number, number];
/** 一節骨頭：兩端的位置與粗細 */
interface Bone { a: P; b: P; ra: number; rb: number }

const SKIN = '#eab58c';
/** 網格一格多大。手指最細的地方半徑約 9 mm，一圈要有二十個點才圓 */
const CELL = 0.0029;
/** 骨頭的位置是照半徑 13.5 mm 的竿子量的，整隻手縮到剛好握住遊戲裡的握把 */
const SCALE = 0.84;
export const GRIP_R = 0.0135 * SCALE;
/** 手繞著竿子往左轉一點，從上面蓋住竿子，不是掛在右邊 */
const ROLL = 0.2;
/** 先看大塊離表面多遠，太遠的整塊跳過 */
const BLOCK = 4;
const LOW: P = [-0.046, -0.054, -0.106];
const HIGH: P = [0.08, 0.076, 0.108];

/** 竿子沿著 z 軸，竿尾在 -z；+y 是手背那一側 */
const WRIST: P = [0.031, 0.036, 0.088];
const WRIST_R = 0.0235;

const bones = (points: readonly P[], radii: readonly number[]): Bone[] =>
    points.slice(1).map((b, i) => ({ a: points[i]!, b, ra: radii[i]!, rb: radii[i + 1]! }));

const KNUCKLES: readonly P[] = [[0.03, 0.04, 0.002], [0.044, 0.031, 0.01], [0.049, 0.019, 0.026], [0.047, 0.008, 0.044]];
const PALM: Bone[] = [
    ...KNUCKLES.map((k, i): Bone => ({ a: WRIST, b: k, ra: 0.021, rb: [0.0125, 0.0135, 0.013, 0.0115][i]! })),
    // 拇指根部那塊肉
    { a: [0.022, 0.036, 0.07], b: [0.001, 0.031, 0.034], ra: 0.018, rb: 0.0155 },
];
const FINGERS = [
    // 拇指：貼著竿子左上側
    bones([[0.004, 0.033, 0.04], [-0.0125, 0.0255, 0.008], [-0.0165, 0.0215, -0.022], [-0.0145, 0.0195, -0.041]], [0.015, 0.0132, 0.0128, 0.0108]),
    // 食指：伸直，指腹搭在竿子上面
    bones([KNUCKLES[0]!, [0.0235, 0.0385, -0.036], [0.0155, 0.0285, -0.064], [0.0105, 0.0215, -0.084]], [0.0125, 0.0112, 0.0105, 0.0088]),
    // 中指、無名指、小指：從右邊繞到底下，指腹在左下方露出來
    bones([KNUCKLES[1]!, [0.0505, 0.0, -0.015], [0.027, -0.0245, -0.019], [-0.0005, -0.0265, -0.0165], [-0.0165, -0.0195, -0.014]], [0.0132, 0.012, 0.0115, 0.011, 0.0098]),
    bones([KNUCKLES[2]!, [0.0525, -0.0085, 0.0065], [0.0285, -0.0285, 0.0045], [0.0015, -0.0275, 0.007], [-0.0145, -0.021, 0.0095]], [0.0128, 0.0117, 0.0112, 0.0107, 0.0095]),
    bones([KNUCKLES[3]!, [0.0475, -0.0135, 0.029], [0.027, -0.0275, 0.027], [0.005, -0.0255, 0.029], [-0.0085, -0.021, 0.031]], [0.0115, 0.0102, 0.0097, 0.0094, 0.0085]),
].map((list) => {
    const ends = list.flatMap(({ a, b }) => [a, b]);
    const mid = ([0, 1, 2] as const).map((i) => ends.reduce((sum, p) => sum + p[i], 0) / ends.length) as [number, number, number];
    const r = Math.max(...ends.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]))) + Math.max(...list.map((b) => b.ra));
    return { bones: list, mid, r };
});

/** 兩個形狀接在一起，交界磨圓 `k` 公尺 */
const melt = (a: number, b: number, k: number): number => {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - h * h * k * 0.25;
};

function toBone(x: number, y: number, z: number, { a, b, ra, rb }: Bone): number {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const t = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
    const ex = px - dx * t;
    const ey = py - dy * t;
    const ez = pz - dz * t;
    // 要算上百萬次，`Math.hypot` 慢好幾倍
    return Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * t);
}

/** 離手的表面多遠，裡面是負的 */
function distance(x: number, y: number, z: number): number {
    let palm = 1;
    for (const b of PALM) palm = melt(palm, toBone(x, y, z, b), 0.014);
    let all = palm;
    for (const { bones: finger, mid, r } of FINGERS) {
        const mx = x - mid[0];
        const my = y - mid[1];
        const mz = z - mid[2];
        // 整根手指都比目前最近的還遠，就不用一節一節算
        if (Math.sqrt(mx * mx + my * my + mz * mz) - r > all + 0.012) continue;
        let d = 1;
        for (const b of finger) d = melt(d, toBone(x, y, z, b), 0.003);
        // 每根手指各自長在手掌上；手指跟手指之間只磨一點點，不然會黏成一片
        all = melt(all, melt(palm, d, 0.01), 0.0016);
    }
    return all;
}

/** 把表面切成網格：每個有表面穿過的格子放一個點，相鄰四格的點連成一片 */
function skinMesh(): THREE.Mesh {
    const n = LOW.map((lo, i) => Math.ceil((HIGH[i]! - lo) / CELL / BLOCK) * BLOCK + 1) as [number, number, number];
    const [nx, ny, nz] = n;
    const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
    const field = new Float32Array(nx * ny * nz).fill(1);
    const reach = (BLOCK / 2 + 1) * CELL * Math.sqrt(3);
    for (let k = 0; k < nz; k += BLOCK) for (let j = 0; j < ny; j += BLOCK) for (let i = 0; i < nx; i += BLOCK) {
        const mid = distance(LOW[0] + (i + BLOCK / 2) * CELL, LOW[1] + (j + BLOCK / 2) * CELL, LOW[2] + (k + BLOCK / 2) * CELL);
        const far = Math.abs(mid) > reach;
        for (let c = k; c < Math.min(nz, k + BLOCK); c++) for (let b = j; b < Math.min(ny, j + BLOCK); b++) for (let a = i; a < Math.min(nx, i + BLOCK); a++) {
            field[at(a, b, c)] = far ? mid : distance(LOW[0] + a * CELL, LOW[1] + b * CELL, LOW[2] + c * CELL);
        }
    }

    const points: number[] = [];
    const vertex = new Int32Array(field.length).fill(-1);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        // 離表面超過一格的對角線，這格不可能有表面穿過
        if (Math.abs(field[at(i, j, k)]!) > CELL * 1.75) continue;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let hits = 0;
        for (let e = 0; e < 12; e++) {
            // 十二條邊：前兩個位元選起點，剩下的選方向
            const axis = e >> 2;
            const u = e & 1;
            const v = (e >> 1) & 1;
            const o: [number, number, number] = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0];
            const d0 = field[at(i + o[0], j + o[1], k + o[2])]!;
            const d1 = field[at(i + o[0] + (axis === 0 ? 1 : 0), j + o[1] + (axis === 1 ? 1 : 0), k + o[2] + (axis === 2 ? 1 : 0))]!;
            if (d0 < 0 === d1 < 0) continue;
            o[axis] = d0 / (d0 - d1);
            sx += o[0];
            sy += o[1];
            sz += o[2];
            hits++;
        }
        if (!hits) continue;
        vertex[at(i, j, k)] = points.length / 3;
        points.push(LOW[0] + (i + sx / hits) * CELL, LOW[1] + (j + sy / hits) * CELL, LOW[2] + (k + sz / hits) * CELL);
    }

    const index: number[] = [];
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
        if (flip) index.push(a, c, b, a, d, c);
        else index.push(a, b, c, a, c, d);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const inside = field[at(i, j, k)]! < 0;
        const v = (a: number, b: number, c: number) => vertex[at(i - a, j - b, k - c)]!;
        if (inside !== field[at(i + 1, j, k)]! < 0) quad(v(0, 1, 1), v(0, 0, 1), v(0, 0, 0), v(0, 1, 0), !inside);
        if (inside !== field[at(i, j + 1, k)]! < 0) quad(v(1, 0, 1), v(1, 0, 0), v(0, 0, 0), v(0, 0, 1), !inside);
        if (inside !== field[at(i, j, k + 1)]! < 0) quad(v(1, 1, 0), v(0, 1, 0), v(0, 0, 0), v(1, 0, 0), !inside);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const count = points.length / 3;
    const colors = new Float32Array(count * 3);
    const base = new THREE.Color(SKIN);
    const crease = new THREE.Color('#c97a55');
    const mix = new THREE.Color();
    const normal = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
        const x = points[i * 3]!;
        const y = points[i * 3 + 1]!;
        const z = points[i * 3 + 2]!;
        normal.fromBufferAttribute(geo.attributes.normal!, i);
        // 往外走一小段還是離皮膚很近，就是凹進去的地方：顏色深一點，指縫才分得出來
        const open = distance(x + normal.x * 0.009, y + normal.y * 0.009, z + normal.z * 0.009) / 0.009;
        mix.copy(base).lerp(crease, Math.min(0.85, Math.max(0, 1 - open) * 1.25)).toArray(colors, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return new THREE.Mesh(geo, finish('skin'));
}

/** 錶戴在手背那一側，離手腕這麼遠 */
const WATCH_Z = 0.012;
const WATCH_Y = WRIST_R + 0.0045;

/** 錶面：玩家往下看，字的上緣朝手指。走的是真的時間 */
const watchFace = (time: string) => (g: CanvasRenderingContext2D): void => {
    g.fillStyle = '#14181a';
    g.fillRect(0, 0, 168, 152);
    g.fillStyle = '#b9c7a2';
    g.beginPath();
    g.roundRect(8, 34, 152, 84, 8);
    g.fill();
    g.fillStyle = '#1d261b';
    g.font = `58px ${FONT.led}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(time, 84, 78, 140);
    g.fillStyle = '#e9c46a';
    g.fillRect(8, 18, 152, 4);
    g.fillRect(8, 130, 152, 4);
};

/** 前臂沿著 +z 往手肘長，原點在手腕 */
function forearm(watch: THREE.Texture): THREE.Group {
    const b = new Batch();
    b.add(ball(WRIST_R, 24), SKIN, {}, 'skin');
    b.add(cyl(0.041, WRIST_R, 0.24, 28, true), SKIN, { z: 0.12, rx: Math.PI / 2, s: [1.06, 1, 0.94] }, 'skin');
    // 老派的電子錶：錶帶剛好蓋住手掌和前臂的交界
    const strap = '#23282b';
    b.add(cyl(WRIST_R + 0.003, WRIST_R + 0.0022, 0.0165, 36, true), strap, { z: WATCH_Z, rx: Math.PI / 2 }, 'plastic');
    for (const side of [-1, 1]) b.add(ring(WRIST_R + 0.0024, 0.0013, 36), strap, { z: WATCH_Z + side * 0.0082 }, 'plastic');
    b.add(box(0.0285, 0.0085, 0.0265, 0.0035), strap, { y: WATCH_Y, z: WATCH_Z }, 'plastic');
    b.add(box(0.0245, 0.002, 0.0225, 0.0009), '#c9a24a', { y: WATCH_Y + 0.0042, z: WATCH_Z }, 'metal');
    for (const side of [-1, 1]) for (const end of [-1, 1]) b.add(box(0.003, 0.003, 0.0045, 0.001), '#b9c2c6', { x: side * 0.0148, y: WATCH_Y, z: WATCH_Z + end * 0.0065 }, 'metal');
    const g = b.build(false);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.021, 0.019), new THREE.MeshBasicMaterial({ map: watch }));
    face.position.set(0, WATCH_Y + 0.00535, WATCH_Z);
    face.rotation.x = -Math.PI / 2;
    g.add(face);
    return g;
}

export class Hand {
    readonly root = new THREE.Group();
    /** 膚色只換這隻手的，店裡的人不能跟著變 */
    private readonly skin = finish('skin').clone() as THREE.MeshStandardMaterial;
    private readonly palm = new THREE.Group();
    private readonly watch = canvasTexture(168, 152, () => {});
    private time = '';
    private readonly arm = forearm(this.watch);
    private readonly roll = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ROLL);
    private readonly frame = new THREE.Matrix4();
    private readonly right = new THREE.Vector3();
    private readonly back = new THREE.Vector3();
    private readonly top = new THREE.Vector3();

    constructor() {
        const nails = new Batch();
        nails.add(ball(0.0085, 16), '#f7cbb2', { x: -0.0205, y: 0.0285, z: -0.0375, rx: 0.12, rz: 0.72, s: [0.82, 0.3, 1.05] }, 'skin');
        nails.add(ball(0.0074, 16), '#f7cbb2', { x: 0.0145, y: 0.0292, z: -0.0815, rx: -0.36, rz: -0.36, s: [0.82, 0.3, 1.05] }, 'skin');
        this.palm.add(skinMesh(), nails.build(false));
        this.palm.scale.setScalar(SCALE);
        this.arm.scale.setScalar(SCALE);
        this.root.add(this.palm, this.arm);
        this.root.traverse((o) => {
            if (o instanceof THREE.Mesh && o.material === finish('skin')) o.material = this.skin;
        });
    }

    /** 錶上的時間 */
    tell(now: Date): void {
        const time = `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
        if (time === this.time) return;
        this.time = time;
        watchFace(time)(penOf(this.watch.image as HTMLCanvasElement));
        this.watch.needsUpdate = true;
    }

    /** 模型的顏色是照 SKIN 上的，換膚色就整個乘上差距 */
    tint(color: string): void {
        const want = new THREE.Color(color), made = new THREE.Color(SKIN);
        this.skin.color.setRGB(want.r / made.r, want.g / made.g, want.b / made.b);
    }

    /** `at` 握在竿子的哪一點、`out` 竿子往哪伸、`elbow` 手肘在哪：手跟著竿子轉，前臂朝著手肘，手腕自己折 */
    hold(at: THREE.Vector3, out: THREE.Vector3, elbow: THREE.Vector3): void {
        const { right, back, top, frame } = this;
        back.copy(out).negate();
        right.set(0, 1, 0).cross(back).normalize();
        top.copy(back).cross(right);
        this.palm.position.copy(at);
        this.palm.quaternion.setFromRotationMatrix(frame.makeBasis(right, top, back)).multiply(this.roll);
        this.arm.position.set(...WRIST).multiplyScalar(SCALE).applyQuaternion(this.palm.quaternion).add(at);
        back.copy(elbow).sub(this.arm.position).normalize();
        right.copy(top).cross(back).normalize();
        this.arm.quaternion.setFromRotationMatrix(frame.makeBasis(right, back.clone().cross(right), back));
    }
}
