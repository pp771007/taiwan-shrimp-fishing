/** 垃圾車。照台中、台北街上的壓縮式垃圾車縮成四分之三：黃色平頭車、車廂兩側噴畫、車尾斜斜的進料斗 */
import * as THREE from 'three';
import { Batch, blob, box, canvasTexture, chase, cyl, haloTexture, matte, ring, texturedPlane, tube } from './kit.ts';
import { shiny } from './lamps.ts';
import { FONT } from './signs.ts';

const YELLOW = '#f0a312';
const DEEP = '#cf8208';
const DARK = '#1d1e21';
const STEEL = '#9aa3a5';
const RED = '#cf2a22';
const WHITE = '#f3f1ea';
const W = 2;
/** 車廂前後、上下 */
const BODY = { front: 1.42, back: -1.72, low: 0.86, top: 2.42 };
const WHEEL = { r: 0.4, front: 1.92, back: -1.08 };
/** 警示燈一秒閃幾下 */
const BLINK_HZ = 1.7;

/** 從側面看的輪廓 `[前後, 高]`，往左右拉成 `w` 寬 */
function slab(points: readonly (readonly [number, number])[], w: number, soft = 0.03): THREE.BufferGeometry {
    const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
    const depth = Math.max(0.001, w - soft * 2);
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: soft > 0, bevelSize: soft, bevelThickness: soft, bevelOffset: -soft, bevelSegments: 2 })
        .translate(0, 0, -depth / 2).rotateY(-Math.PI / 2);
}

/** 一段一段輪流換色的反光條，沿著車身或橫過車頭 */
function stripes(b: Batch, from: number, to: number, n: number, colors: readonly [string, string], lie: (at: number) => { x: number; y: number; z: number }, h: number, across: boolean): void {
    const step = (to - from) / n;
    for (let i = 0; i < n; i++) {
        b.add(across ? box(step, h, 0.012, 0) : box(0.012, h, step, 0), colors[i % 2]!, lie(from + step * (i + 0.5)));
    }
}

function wheel(b: Batch, x: number, z: number): void {
    const s = Math.sign(x);
    b.add(cyl(WHEEL.r, WHEEL.r, 0.27, 28), '#17171a', { x, y: WHEEL.r, z, rz: Math.PI / 2 });
    b.add(ring(WHEEL.r - 0.05, 0.05, 28), '#202024', { x: x + s * 0.11, y: WHEEL.r, z, ry: Math.PI / 2 });
    b.add(cyl(0.23, 0.23, 0.02, 24), '#6d7577', { x: x + s * 0.136, y: WHEEL.r, z, rz: Math.PI / 2 }, 'metal');
    b.add(ring(0.225, 0.022, 24), '#c9cfd0', { x: x + s * 0.142, y: WHEEL.r, z, ry: Math.PI / 2 }, 'metal');
    b.add(cyl(0.075, 0.09, 0.07, 14), '#c9cfd0', { x: x + s * 0.165, y: WHEEL.r, z, rz: (-s * Math.PI) / 2 }, 'metal');
    for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        b.add(cyl(0.016, 0.016, 0.03, 6), '#e2e6e6', { x: x + s * 0.155, y: WHEEL.r + Math.sin(a) * 0.145, z: z + Math.cos(a) * 0.145, rz: Math.PI / 2 }, 'metal');
    }
}

function cab(b: Batch): void {
    b.add(slab([[1.6, 0.66], [2.84, 0.66], [2.88, 1.24], [2.68, 2.12], [2.5, 2.27], [1.66, 2.27], [1.6, 2.2]], W - 0.06, 0.04), YELLOW, {}, 'plastic');
    // 擋風玻璃跟車頂的遮陽板都是黑的，連成一片
    const rake = -0.224;
    b.add(box(1.8, 0.86, 0.03, 0.012), DARK, { y: 1.69, z: 2.79, rx: rake }, 'plastic');
    b.add(box(1.66, 0.7, 0.02, 0.009), '#3d5560', { y: 1.68, z: 2.805, rx: rake }, 'plastic');
    b.add(box(1.9, 0.1, 0.3, 0.03), DARK, { y: 2.2, z: 2.77, rx: 0.32 }, 'plastic');
    for (const x of [-0.42, 0.3]) b.add(box(0.5, 0.014, 0.014, 0), '#0f0f11', { x, y: 1.4, z: 2.895, rz: 0.2, rx: rake });
    // 水箱罩、保險桿、頭燈
    b.add(box(1.5, 0.33, 0.03, 0.012), DARK, { y: 1.05, z: 2.885 }, 'plastic');
    for (let i = 0; i < 4; i++) b.add(box(1.42, 0.022, 0.024, 0), '#4a4d51', { y: 0.93 + i * 0.075, z: 2.9 }, 'plastic');
    b.add(box(W - 0.04, 0.42, 0.2, 0.05), YELLOW, { y: 0.63, z: 2.83 }, 'plastic');
    b.add(box(1.14, 0.17, 0.03, 0.012), DARK, { y: 0.66, z: 2.925 }, 'plastic');
    b.add(box(0.36, 0.17, 0.012, 0.004), WHITE, { y: 0.66, z: 2.946 });
    stripes(b, -0.94, 0.94, 12, [RED, WHITE], (x) => ({ x, y: 0.475, z: 2.936 }), 0.07, true);
    for (const s of [-1, 1]) {
        b.add(box(0.27, 0.24, 0.05, 0.02), DARK, { x: s * 0.78, y: 0.7, z: 2.915 }, 'plastic');
        b.add(cyl(0.078, 0.078, 0.03, 18), '#fff8dc', { x: s * 0.75, y: 0.71, z: 2.94, rx: Math.PI / 2 }, 'chem');
        // 側窗、門縫、把手、踏板
        const x = s * (W / 2 - 0.028);
        b.add(slab([[1.86, 1.42], [2.7, 1.36], [2.56, 2.04], [1.86, 2.06]], 0.02, 0), DARK, { x }, 'plastic');
        b.add(slab([[1.92, 1.47], [2.6, 1.42], [2.5, 1.99], [1.92, 2.01]], 0.026, 0), '#3d5560', { x }, 'plastic');
        for (const z of [1.8, 2.76]) b.add(box(0.008, z < 2 ? 1.3 : 0.55, 0.012, 0), DEEP, { x: x + s * 0.004, y: z < 2 ? 1.42 : 1.06, z });
        b.add(box(0.03, 0.04, 0.16, 0.01), DARK, { x: x + s * 0.01, y: 1.24, z: 1.94 }, 'plastic');
        // 前輪上面那圈黑的
        b.add(new THREE.TorusGeometry(WHEEL.r + 0.08, 0.05, 8, 20, Math.PI), DARK, { x: s * (W / 2 - 0.06), y: WHEEL.r + 0.04, z: WHEEL.front, ry: Math.PI / 2, s: [1, 1, 1.7] }, 'plastic');
        // 後照鏡：兩根桿子吊著一大一小
        b.add(tube([[s * 0.95, 2.1, 2.62], [s * 1.14, 2.12, 2.74], [s * 1.17, 1.6, 2.74], [s * 0.97, 1.5, 2.7]], 0.014, 16, 6), DARK);
        b.add(box(0.17, 0.36, 0.07, 0.03), DARK, { x: s * 1.17, y: 1.88, z: 2.73 }, 'plastic');
        b.add(box(0.15, 0.15, 0.07, 0.03), DARK, { x: s * 1.17, y: 1.6, z: 2.73 }, 'plastic');
        b.add(box(0.14, 0.31, 0.01, 0), '#b9cdd4', { x: s * 1.17, y: 1.88, z: 2.692 }, 'metal');
    }
    // 車頂的喇叭：〈少女的祈禱〉從這裡出來
    for (const s of [-1, 1]) {
        b.add(cyl(0.12, 0.035, 0.2, 18, true), '#c4c9c6', { x: s * 0.2, y: 2.42, z: 2.35, rx: Math.PI / 2 }, 'metal');
        b.add(cyl(0.045, 0.045, 0.14, 12), '#8b9294', { x: s * 0.2, y: 2.42, z: 2.2, rx: Math.PI / 2 }, 'metal');
        b.add(cyl(0.012, 0.012, 0.14, 6), DARK, { x: s * 0.2, y: 2.33, z: 2.2 });
    }
}

function chassis(b: Batch): void {
    for (const s of [-1, 1]) {
        b.add(box(0.09, 0.2, 4.7, 0), DARK, { x: s * 0.36, y: 0.7, z: 0.1 });
        wheel(b, s * 0.84, WHEEL.front);
        wheel(b, s * 0.84, WHEEL.back);
        b.add(box(0.24, 0.8, 0.8, 0), '#17171a', { x: s * 0.52, y: 0.42, z: WHEEL.back, s: [1, 0.9, 0.9] });
        // 後輪上面的黃色擋泥板
        b.add(slab([[-1.68, 0.62], [-1.5, 0.86], [-0.66, 0.86], [-0.48, 0.62], [-0.54, 0.6], [-0.7, 0.8], [-1.46, 0.8], [-1.62, 0.6]], 0.3, 0), YELLOW, { x: s * 0.85 }, 'plastic');
        // 前後輪中間三根黃黑相間的護欄
        for (const y of [0.34, 0.52, 0.7]) {
            stripes(b, -0.42, 1.24, 14, ['#f2b81c', DARK], (z) => ({ x: s * (W / 2 - 0.02), y, z }), 0.07, false);
        }
        for (const z of [-0.3, 0.42, 1.12]) b.add(box(0.04, 0.5, 0.05, 0), DARK, { x: s * (W / 2 - 0.05), y: 0.58, z });
        b.add(box(0.03, 0.3, 0.42, 0.01), '#222327', { x: s * 0.84, y: 0.27, z: -1.66 });
    }
    // 油箱、工具箱
    b.add(cyl(0.2, 0.2, 0.7, 20), STEEL, { x: 0.68, y: 0.55, z: 0.66, rx: Math.PI / 2 }, 'metal');
    b.add(box(0.36, 0.36, 0.7, 0.03), '#3a3d42', { x: -0.68, y: 0.55, z: 0.66 }, 'plastic');
    // 車頭跟車廂中間：進氣管、油管
    b.add(box(1.5, 0.9, 0.16, 0.02), '#2a2c30', { y: 1.25, z: 1.52 });
    for (const s of [-1, 1]) b.add(cyl(0.07, 0.07, 1.4, 14), '#33363b', { x: s * 0.84, y: 1.6, z: 1.52 }, 'plastic');
    for (const x of [-0.3, -0.1, 0.12]) b.add(tube([[x, 1.9, 1.52], [x, 2.44, 1.5], [x * 1.3, 2.5, 1.2], [x * 1.3, 2.46, 0.9]], 0.02, 14, 6), DARK);
}

function bin(b: Batch): void {
    const { front, back, low, top } = BODY;
    const [mid, long] = [(front + back) / 2, front - back];
    b.add(box(W - 0.08, top - low, long, 0.05), YELLOW, { y: (top + low) / 2, z: mid }, 'plastic');
    // 噴畫外面一圈框、車頂的橫樑
    for (const s of [-1, 1]) {
        const x = s * (W / 2 - 0.025);
        for (const y of [low + 0.05, top - 0.05]) b.add(box(0.06, 0.1, long, 0.02), YELLOW, { x, y, z: mid }, 'plastic');
        for (const z of [front - 0.06, back + 0.06]) b.add(box(0.06, top - low, 0.12, 0.02), YELLOW, { x, y: (top + low) / 2, z }, 'plastic');
        stripes(b, back + 0.1, front - 0.1, 18, [RED, WHITE], (z) => ({ x: s * (W / 2 + 0.008), y: low + 0.05, z }), 0.06, false);
    }
    for (let i = 0; i < 5; i++) b.add(box(W - 0.2, 0.05, 0.09, 0.015), DEEP, { y: top + 0.015, z: back + 0.3 + i * 0.62 }, 'plastic');
}

/** 車尾：兩片側板夾著進料斗，壓板用兩支油壓缸推 */
function tail(b: Batch): void {
    const side = [[-1.7, 2.46], [-1.98, 2.46], [-2.62, 1.72], [-2.72, 1.2], [-2.88, 1.08], [-2.88, 0.66], [-2.6, 0.48], [-1.7, 0.66]] as const;
    for (const s of [-1, 1]) {
        b.add(slab(side, 0.09, 0.02), YELLOW, { x: s * 0.93 }, 'plastic');
        // 側板上斜斜的加強肋
        b.add(box(0.05, 1.02, 0.09, 0.015), DEEP, { x: s * 0.985, y: 2.04, z: -2.2, rx: 0.71 }, 'plastic');
        b.add(box(0.05, 0.09, 1.0, 0.015), DEEP, { x: s * 0.985, y: 1.24, z: -2.22 }, 'plastic');
        b.add(cyl(0.055, 0.055, 0.7, 14), '#3a3d42', { x: s * 0.8, y: 2.1, z: -2.42, rx: 0.71 }, 'plastic');
        b.add(cyl(0.028, 0.028, 0.55, 12), '#dfe4e5', { x: s * 0.8, y: 1.66, z: -2.78, rx: 0.71 }, 'metal');
        // 清潔隊員站的踏板、抓的把手
        b.add(box(0.3, 0.035, 0.26, 0.01), DARK, { x: s * 0.78, y: 0.4, z: -2.8 }, 'plastic');
        for (const dx of [-0.1, 0.1]) b.add(box(0.03, 0.2, 0.05, 0), DARK, { x: s * 0.78 + dx, y: 0.49, z: -2.72 });
        b.add(tube([[s * 1.0, 1.0, -2.78], [s * 1.07, 1.06, -2.8], [s * 1.07, 1.5, -2.7], [s * 0.99, 1.56, -2.62]], 0.017, 12, 6), '#f2c51c');
        b.add(box(0.15, 0.1, 0.03, 0.01), '#2a2c30', { x: s * 0.78, y: 0.6, z: -2.885 }, 'plastic');
        b.add(box(0.1, 0.07, 0.02, 0.006), '#ff2d20', { x: s * 0.82, y: 0.6, z: -2.905 }, 'chem');
    }
    // 斗口裡面是黑的，刮得很舊的鋼板在最底下
    b.add(slab([[-1.72, 2.4], [-1.96, 2.4], [-2.52, 1.74], [-2.3, 1.3], [-2.4, 0.9], [-2.7, 0.7], [-1.72, 0.7]], 1.8, 0), '#26241f');
    b.add(box(1.8, 0.86, 0.05, 0.015), YELLOW, { y: 2.1, z: -2.27, rx: 0.71 }, 'plastic');
    b.add(box(1.78, 0.09, 0.1, 0.02), '#5d6365', { y: 1.72, z: -2.57 }, 'metal');
    b.add(box(1.78, 0.05, 0.46, 0.01), '#6f716c', { y: 0.93, z: -2.6, rx: -0.3 }, 'metal');
    b.add(box(1.86, 0.44, 0.07, 0.02), YELLOW, { y: 0.84, z: -2.86 }, 'plastic');
    stripes(b, -0.9, 0.9, 12, [RED, WHITE], (x) => ({ x, y: 1.02, z: -2.9 }), 0.07, true);
    b.add(box(0.34, 0.16, 0.012, 0.004), WHITE, { y: 0.78, z: -2.9 });
}

/** 兩側的噴畫：自己畫的山、田、朱槿，字也是自己想的 */
function mural(): THREE.CanvasTexture {
    return canvasTexture(768, 352, (g) => {
        const sky = g.createLinearGradient(0, 0, 0, 352);
        sky.addColorStop(0, '#2f93cf');
        sky.addColorStop(1, '#bfe6ee');
        g.fillStyle = sky;
        g.fillRect(0, 0, 768, 352);
        const hill = (y: number, tall: number, k: number, color: string) => {
            g.fillStyle = color;
            g.beginPath();
            g.moveTo(0, 352);
            for (let x = 0; x <= 768; x += 12) g.lineTo(x, y - tall * Math.sin(x * k + y));
            g.lineTo(768, 352);
            g.fill();
        };
        hill(226, 34, 0.009, '#5fa88a');
        hill(268, 20, 0.013, '#3f8f58');
        hill(310, 9, 0.02, '#7dbb4e');
        // 朱槿
        for (const [x, y, r] of [[78, 262, 62], [168, 312, 40], [706, 300, 46]] as const) {
            g.fillStyle = '#2d6f3c';
            for (const a of [0.6, 2.4, 4.2]) {
                g.beginPath();
                g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.62, r * 0.27, a, 0, Math.PI * 2);
                g.fill();
            }
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2 - 0.4;
                g.fillStyle = i % 2 ? '#ee5a70' : '#e4405c';
                g.beginPath();
                g.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.52, r * 0.4, a, 0, Math.PI * 2);
                g.fill();
            }
            g.strokeStyle = '#ffd23f';
            g.lineWidth = r * 0.11;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + r * 0.6, y - r * 0.55);
            g.stroke();
        }
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        for (const [text, y, size] of [['垃圾分好', 92, 92], ['街上乾淨', 200, 92]] as const) {
            g.font = `900 ${size}px ${FONT.sign}`;
            g.strokeStyle = '#fff';
            g.lineWidth = 16;
            g.strokeText(text, 440, y);
            g.fillStyle = '#c9242b';
            g.fillText(text, 440, y);
        }
    });
}

export class GarbageTruck {
    readonly root = new THREE.Group();
    /** 左右兩邊輪流亮的警示燈 */
    private readonly lamps: { bulb: THREE.MeshBasicMaterial; halo: THREE.SpriteMaterial }[] = [];
    private readonly pool: THREE.MeshBasicMaterial;
    /** 燈小小地閃就好 */
    calm = false;
    private glare = 1;
    /** 會跟著天色變暗的 */
    private readonly skin: (THREE.MeshLambertMaterial | THREE.MeshStandardMaterial)[] = [];

    constructor() {
        const b = new Batch();
        cab(b);
        chassis(b);
        bin(b);
        tail(b);
        const body = b.build(false);
        for (const mesh of body.children as THREE.Mesh[]) {
            const old = mesh.material as THREE.Material;
            if (!(old instanceof THREE.MeshLambertMaterial || old instanceof THREE.MeshStandardMaterial)) continue;
            const mine = old.clone();
            if (old.defines && 'LAMP_SHINE' in old.defines) shiny(mine as THREE.MeshStandardMaterial);
            this.skin.push((mesh.material = mine));
        }
        this.root.add(body);

        const art = matte({ map: mural() });
        this.skin.push(art);
        const [long, tall] = [BODY.front - BODY.back - 0.22, BODY.top - BODY.low - 0.2];
        for (const s of [-1, 1]) {
            const side = new THREE.Mesh(new THREE.PlaneGeometry(long, tall), art);
            side.position.set(s * (W / 2 - 0.032), (BODY.top + BODY.low) / 2, (BODY.front + BODY.back) / 2);
            side.rotation.y = (s * Math.PI) / 2;
            this.root.add(side);
        }

        for (const s of [-1, 1]) {
            const bulb = new THREE.MeshBasicMaterial({ toneMapped: false });
            const halo = new THREE.SpriteMaterial({ map: haloTexture(), color: '#ffa21a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
            // 車頭頂上、車尾頂上各一顆，加上那一邊的方向燈
            for (const [x, y, z, r, glow] of [[0.7, 2.4, 2.1, 0.085, 1], [0.8, 2.56, -1.86, 0.075, 0.9], [0.93, 0.72, 2.92, 0.04, 0.4], [0.68, 0.6, -2.9, 0.035, 0.4], [1, 0.98, 1.5, 0.03, 0.3]] as const) {
                const lamp = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), bulb);
                lamp.position.set(s * x, y, z);
                const shine = new THREE.Sprite(halo);
                shine.position.copy(lamp.position);
                shine.scale.setScalar(glow);
                this.root.add(lamp, shine);
            }
            this.lamps.push({ bulb, halo });
        }
        const shade = blob(1.35, 3.2, 0.75);
        shade.position.y = 0.012;
        const light = texturedPlane(4.4, 7.4, haloTexture(), true) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
        light.geometry.rotateX(-Math.PI / 2);
        light.position.y = 0.016;
        this.pool = light.material;
        Object.assign(this.pool, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
        this.root.add(shade, light);
        this.dress(new THREE.Color(1, 1, 1));
        this.tick(0, 0, 0);
    }

    /** 天黑了車身也要暗下來，路燈還照得到一點 */
    dress(sky: THREE.Color): void {
        for (const m of this.skin) m.color.copy(sky).lerp(new THREE.Color(1, 1, 1), 0.35);
    }

    /** `night`：0 白天 → 1 晚上，燈光照得比較開 */
    tick(dt: number, now: number, night: number): void {
        this.glare = chase(this.glare, this.calm ? 0.2 : 1, 3, dt);
        let sum = 0;
        this.lamps.forEach(({ bulb, halo }, i) => {
            const on = Math.max(0, Math.sin((now * BLINK_HZ + i * 0.5) * Math.PI * 2)) ** 0.6;
            bulb.color.set('#ff9a14').multiplyScalar(0.35 + 0.65 * on);
            halo.opacity = on * this.glare * (0.45 + 0.45 * night);
            sum += on;
        });
        this.pool.color.set('#ff8a12').multiplyScalar(sum * this.glare * (0.05 + 0.22 * night));
    }
}
