/** 會動的小東西：水花、氣泡、水底的蝦群、放蝦、煙、鄰座的浮標 */
import * as THREE from 'three';
import { GATHER_MAX, type Fishing } from '../engine/fishing.ts';
import type { Npc } from '../engine/game.ts';
import { BUBBLES, POOL, type Pool } from '../engine/pool.ts';
import { canvasTexture, chase, finish, lerp } from './kit.ts';
import { shoalGeometry } from './shrimp.ts';
import type { Water } from './water.ts';

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const p = new THREE.Vector3();
const s = new THREE.Vector3();
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

const DROPS = 90;
/** 水珠：一次噴一把，掉回水面就不見 */
export class Drops {
    readonly mesh: THREE.InstancedMesh;
    private readonly list = Array.from({ length: DROPS }, () => ({ x: 0, y: -1, z: 0, vx: 0, vy: 0, vz: 0, r: 0, life: 0 }));
    private next = 0;

    constructor() {
        this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: '#d8f5ea', roughness: 0.08, transparent: true, opacity: 0.82, envMapIntensity: 1.6 }), DROPS);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 4;
        for (let i = 0; i < DROPS; i++) {
            this.mesh.setMatrixAt(i, HIDDEN);
            // 顏色一開始就要有：第一次噴才加的話，顯示卡當場重新準備，會頓一下
            this.mesh.setColorAt(i, new THREE.Color('#ffffff'));
        }
    }

    burst(x: number, y: number, z: number, n: number, power: number, color?: THREE.ColorRepresentation): void {
        for (let i = 0; i < n; i++) {
            const d = this.list[this.next]!;
            const a = Math.random() * Math.PI * 2;
            const out = (0.25 + Math.random() * 0.75) * power;
            Object.assign(d, { x, y, z, vx: Math.cos(a) * out * 0.7, vz: Math.sin(a) * out * 0.7, vy: (0.7 + Math.random()) * power * 1.25, r: 0.004 + Math.random() * 0.008, life: 1.4 });
            this.mesh.setColorAt(this.next, new THREE.Color(color ?? '#ffffff'));
            this.next = (this.next + 1) % DROPS;
        }
        this.mesh.instanceColor!.needsUpdate = true;
    }

    tick(dt: number): void {
        this.list.forEach((d, i) => {
            if (d.life <= 0) return;
            d.life -= dt;
            d.vy -= 6.2 * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            d.z += d.vz * dt;
            if (d.y < 0 && d.vy < 0) d.life = 0;
            this.mesh.setMatrixAt(i, d.life > 0 ? m.compose(p.set(d.x, d.y, d.z), q.identity(), s.set(d.r, d.r * (1 + Math.min(1.4, Math.abs(d.vy) * 0.4)), d.r)) : HIDDEN);
        });
        this.mesh.instanceMatrix.needsUpdate = true;
    }
}

const FOAM = 66;
/** 打氣石冒上來的泡泡 */
export class Foam {
    readonly mesh: THREE.InstancedMesh;
    private readonly list = Array.from({ length: FOAM }, (_, i) => ({ at: i % BUBBLES.length, x: 0, z: 0, r: 0, t: Math.random(), speed: 0.8 + Math.random() }));

    constructor() {
        this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#dff7ea', roughness: 0.05, transparent: true, opacity: 0.42, envMapIntensity: 2.2, depthWrite: false }), FOAM);
        this.mesh.renderOrder = 3;
        this.mesh.frustumCulled = false;
    }

    tick(dt: number): void {
        this.list.forEach((b, i) => {
            b.t += dt * b.speed;
            if (b.t >= 1) {
                const c = BUBBLES[b.at]!;
                const a = Math.random() * Math.PI * 2;
                const far = Math.pow(Math.random(), 0.8) * 0.42;
                Object.assign(b, { t: 0, x: c.x + Math.cos(a) * far, z: c.z + Math.sin(a) * far, r: 0.008 + Math.random() * 0.022, speed: 0.7 + Math.random() * 1.5 });
            }
            const k = b.r * Math.min(1, b.t * 5) * (b.t > 0.92 ? 1.25 : 1);
            this.mesh.setMatrixAt(i, m.compose(p.set(b.x, 0, b.z), q.identity(), s.set(k, k * 0.75, k)));
        });
        this.mesh.instanceMatrix.needsUpdate = true;
    }
}

const SWARM = 46;
interface Swimmer {
    x: number;
    z: number;
    y: number;
    a: number;
    want: number;
    speed: number;
    turn: number;
    size: number;
    home: number;
    ox: number;
    oz: number;
}
/** 閒晃的離線這麼遠 */
const KEEP_OFF_M = 0.55;
/** 水底看得到的蝦影：哪一區多，就是哪一區好釣 */
export class Swarm {
    readonly mesh: THREE.InstancedMesh;
    private readonly list: Swimmer[];
    private hop = 1.5;

    constructor() {
        this.mesh = new THREE.InstancedMesh(shoalGeometry(), finish('plastic'), SWARM);
        this.mesh.frustumCulled = false;
        this.list = Array.from({ length: SWARM }, (_, i) => {
            const a = Math.random() * Math.PI * 2;
            const far = Math.pow(Math.random(), 0.6);
            return { x: 0, z: 0, y: -0.07 - Math.random() * 0.13, a, want: a, speed: 0.03, turn: 0, size: 0.72 + Math.random() * 0.55, home: i < 38 ? i % 4 : -1, ox: Math.cos(a) * far, oz: Math.sin(a) * far };
        });
        for (const w of this.list) {
            w.x = w.ox * POOL.x * 0.9;
            w.z = w.oz * POOL.z * 0.9;
        }
    }

    /** `bold`：停電，蝦子以為天黑了，到處在跳。`line`：線下在哪，閒晃的要繞開，不然會被當成來咬餌的 */
    tick(dt: number, t: number, pool: Pool, bold: boolean, water: Water, drops: Drops, line: { x: number; z: number } | null): void {
        this.list.forEach((w, i) => {
            const shoal = pool.shoals[w.home];
            const tx = shoal ? shoal.x + w.ox * shoal.r * 1.15 : w.ox * POOL.x * 0.92;
            const tz = shoal ? shoal.z + w.oz * shoal.r * 1.15 : w.oz * POOL.z * 0.92;
            w.turn -= dt;
            if (w.turn < 0) {
                w.turn = 1.5 + Math.random() * 4;
                const a = Math.random() * Math.PI * 2;
                const far = Math.pow(Math.random(), 0.6);
                w.ox = lerp(w.ox, Math.cos(a) * far, 0.5);
                w.oz = lerp(w.oz, Math.sin(a) * far, 0.5);
                if (Math.random() < 0.12) w.speed = 0.75;
            }
            const dx = tx - w.x;
            const dz = tz - w.z;
            const far = Math.hypot(dx, dz);
            if (far > 0.05) w.want = Math.atan2(dx, dz);
            const diff = Math.atan2(Math.sin(w.want - w.a), Math.cos(w.want - w.a));
            w.a += diff * Math.min(1, dt * 2.2);
            const base = far > 0.7 ? 0.3 : far > 0.05 ? 0.055 : 0;
            w.speed += (base - w.speed) * Math.min(1, dt * 2.5);
            if (line) {
                const ax = w.x - line.x;
                const az = w.z - line.z;
                const near = Math.hypot(ax, az) + 1e-4;
                const push = Math.max(0, KEEP_OFF_M - near) * Math.min(1, dt * 3);
                w.x += (ax / near) * push;
                w.z += (az / near) * push;
            }
            w.x = Math.min(POOL.x - 0.15, Math.max(-POOL.x + 0.15, w.x + Math.sin(w.a) * w.speed * dt));
            w.z = Math.min(POOL.z - 0.15, Math.max(-POOL.z + 0.15, w.z + Math.cos(w.a) * w.speed * dt));
            const bob = Math.sin(t * 2 + i) * 0.006;
            this.mesh.setMatrixAt(i, m.compose(p.set(w.x, w.y + bob, w.z), q.setFromEuler(e.set(Math.sin(t * 3 + i) * 0.05, w.a + Math.sin(t * 5 + i * 2) * 0.05, 0)), s.setScalar(w.size)));
        });
        this.mesh.instanceMatrix.needsUpdate = true;
        // 有蝦的地方水面會動
        this.hop -= dt * (1 + pool.rush * 2.5 + (bold ? 3 : 0));
        if (this.hop < 0) {
            this.hop = 0.9 + Math.random() * 2.2;
            const w = this.list[Math.floor(Math.random() * 38)]!;
            water.ripple(w.x, w.z, 0.1 + Math.random() * 0.1);
            if (Math.random() < 0.22 + pool.rush * 0.3 + (bold ? 0.4 : 0)) drops.burst(w.x, 0, w.z, 6, 0.75);
        }
    }
}

/** 聚過來的排前面，最後一格是被抖竿引來看一眼的。咬餌的那隻不畫：看得到牠在吃，就不用看浮標了 */
const CURIOUS = GATHER_MAX;
const GUESTS = CURIOUS + 1;
const DART_S = 0.55;
const CURIOUS_S = 2.6;
/** 畫面上看得清楚的那一塊（左右、上下各 -1 … 1）：右下角是手，上面的字佔多少由 `Scout.top` 講 */
const CLEAR = { left: -0.72, right: 0.7, bottom: -0.5, handX: 0.12, handY: -0.08 };
/** 竿子從浮標右上方斜到右下角：在這個高度，它擋在哪裡、擋多寬 */
const rodAt = (y: number) => 0.15 + (0.45 - y) * 0.44;
const ROD_HALF = 0.15;
/** 剪影的顏色：平常比水深，停電的時候要比水亮才看得到 */
const SHADE = { lit: '#0a2b27', dark: '#63b3a4' } as const;

/** 坐在位子上盯著釣點看，水面上這一點落在畫面哪裡 */
export type Sight = (x: number, z: number) => { x: number; y: number };
export interface Scout {
    see: Sight;
    /** 釣點、螢幕形狀有沒有變 */
    key: string;
    /** 再往上就被字蓋住 */
    top: number;
}
/** 從釣點往哪個方向（`a` 是世界座標的角度）、多遠 */
interface Way {
    a: number;
    far: number;
}
interface Guest {
    x: number;
    z: number;
    a: number;
    /** 0 看不到 … 1 全身 */
    show: number;
    /** 被嚇到，正在往外衝，還剩幾秒 */
    dart: number;
    size: number;
}
/** 衝著這支鉤子來的蝦：比池子裡其他的靠近水面、顏色深，一眼數得出幾隻、多大隻、還有多遠 */
export class Guests {
    readonly mesh: THREE.InstancedMesh;
    // 畫在水面上層的剪影：水再晃也數得出來
    private readonly ink = new THREE.MeshBasicMaterial({ color: SHADE.lit, transparent: true, opacity: 0.66, depthWrite: false });
    private readonly list: Guest[] = Array.from({ length: GUESTS }, () => ({ x: 0, z: 0, a: 0, show: 0, dart: 0, size: 1 }));
    private curious = 0;
    private slots: Way[] = [];
    private slotsFor = '';

    constructor() {
        this.mesh = new THREE.InstancedMesh(shoalGeometry(), this.ink, GUESTS);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 3;
        for (let i = 0; i < GUESTS; i++) this.mesh.setMatrixAt(i, HIDDEN);
    }

    /** 抖得剛好：附近一隻游過來看一眼 */
    peek(): void {
        this.curious = CURIOUS_S;
    }

    /** 人離開座位：這些蝦是衝著他的鉤子來的，跟著散 */
    clear(): void {
        this.mesh.visible = false;
        this.curious = 0;
        for (const g of this.list) g.show = g.dart = 0;
    }

    /** 站這裡看不看得到：0 剛好，越大越糟。池子外面最糟，再來是手，再來是竿子後面 */
    private hidden(f: Fishing, w: Way, scout: Scout): number {
        const x = f.spot.x + Math.sin(w.a) * w.far;
        const z = f.spot.z + Math.cos(w.a) * w.far;
        const at = scout.see(x, z);
        const out = Math.max(0, Math.abs(x) - POOL.x + 0.16, Math.abs(z) - POOL.z + 0.16);
        return out * 12 + Math.max(0, CLEAR.left - at.x, at.x - CLEAR.right) + Math.max(0, at.y - scout.top, CLEAR.bottom - at.y)
            + (at.x > CLEAR.handX && at.y < CLEAR.handY ? 0.4 : 0) + (Math.abs(at.x - rodAt(at.y)) < ROD_HALF ? 0.2 : 0);
    }

    /** 五隻各站哪裡：都看得到，而且彼此離得最開，才數得出來 */
    private arrange(f: Fishing, scout: Scout): void {
        if (this.slotsFor === scout.key) return;
        this.slotsFor = scout.key;
        const ways = [0.34, 0.46, 0.58].flatMap((far) => Array.from({ length: 20 }, (_, i): Way => ({ a: (i / 20) * Math.PI * 2, far })));
        const left = ways.map((w) => ({ w, bad: this.hidden(f, w, scout) })).sort((a, b) => a.bad - b.bad);
        const fine = left.filter((k, i) => k.bad < 0.02 || i < GATHER_MAX * 2).map((k) => k.w);
        const gap = (a: Way, b: Way) => Math.hypot(Math.sin(a.a) * a.far - Math.sin(b.a) * b.far, Math.cos(a.a) * a.far - Math.cos(b.a) * b.far);
        this.slots = [fine[0]!];
        while (this.slots.length < GATHER_MAX) {
            const apart = (w: Way) => Math.min(...this.slots.map((s) => gap(s, w)));
            this.slots.push(fine.reduce((a, b) => (apart(b) > apart(a) ? b : a)));
        }
    }

    tick(dt: number, t: number, f: Fishing, scout: Scout, dark: boolean, water: Water): void {
        this.mesh.visible = true;
        this.ink.color.set(SHADE[dark ? 'dark' : 'lit']);
        // 咬餌的時候照樣待到時間到：牠突然走掉，也等於在說有蝦來吃了
        this.curious = f.phase === 'soak' || f.phase === 'bite' ? Math.max(0, this.curious - dt) : 0;
        const { x, z } = f.spot;
        this.arrange(f, scout);
        this.list.forEach((g, i) => {
            const want = this.place(i, t, f);
            if (want) {
                const dx = Math.sin(want.a);
                const dz = Math.cos(want.a);
                const at = { x: Math.max(-POOL.x + 0.1, Math.min(POOL.x - 0.1, x + dx * want.far)), z: Math.max(-POOL.z + 0.1, Math.min(POOL.z - 0.1, z + dz * want.far)) };
                if (g.show <= 0) {
                    // 從外面游進來，不是憑空冒出來
                    g.x = x + dx * (want.far + 0.4);
                    g.z = z + dz * (want.far + 0.4);
                    g.a = Math.atan2(x - g.x, z - g.z);
                }
                g.dart = 0;
                g.size = want.size;
                g.show = Math.min(1, g.show + dt * 3);
                const k = 1 - Math.exp(-dt * 4);
                g.x += (at.x - g.x) * k;
                g.z += (at.z - g.z) * k;
                const face = Math.atan2(x - g.x, z - g.z) + want.turn;
                g.a += Math.atan2(Math.sin(face - g.a), Math.cos(face - g.a)) * Math.min(1, dt * 6);
            } else if (g.show > 0) {
                if (g.dart === 0) {
                    g.dart = DART_S;
                    g.a = Math.atan2(g.x - x, g.z - z) + (Math.random() - 0.5) * 0.7;
                    water.ripple(g.x, g.z, 0.14);
                } else {
                    g.dart = Math.max(0.001, g.dart - dt);
                    g.x += Math.sin(g.a) * 2.4 * dt;
                    g.z += Math.cos(g.a) * 2.4 * dt;
                    g.show = g.dart / DART_S;
                    if (g.dart <= 0.001) g.show = g.dart = 0;
                }
            }
            this.mesh.setMatrixAt(i, g.show > 0
                ? m.compose(p.set(g.x, -0.045 + Math.sin(t * 2 + i) * 0.005, g.z), q.setFromEuler(e.set(0, g.a + Math.sin(t * 6 + i * 2) * 0.07, 0)), s.setScalar(g.size * g.show))
                : HIDDEN);
        });
        this.mesh.instanceMatrix.needsUpdate = true;
    }

    /** 這一隻現在該在哪：離釣點多遠、哪個方向、頭轉多少（0 朝著餌） */
    private place(i: number, t: number, f: Fishing): (Way & { turn: number; size: number }) | null {
        const slot = this.slots[Math.min(i, GATHER_MAX - 1)]!;
        if (i < CURIOUS) return i < f.gathered ? { a: slot.a + Math.sin(t * 0.6 + i * 2.1) * 0.14, far: slot.far, turn: -Math.PI / 2 + 0.35, size: 0.72 + (i % 3) * 0.09 } : null;
        return this.curious > 0 ? { a: slot.a, far: 0.3, turn: 0, size: 0.8 } : null;
    }
}

const CRUMBS = 16;
/** 雞肝散掉之前，一屑一屑浮上來：越多越快散光 */
export class Crumbs {
    readonly mesh: THREE.InstancedMesh;
    private readonly list = Array.from({ length: CRUMBS }, (_, i) => ({ a: i * 2.4, far: 0.05 + (i % 5) * 0.045, r: 0.008 + (i % 3) * 0.004 }));

    constructor() {
        this.mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({ color: '#b0452c', roughness: 0.8 }), CRUMBS);
        this.mesh.frustumCulled = false;
    }

    /** `amount` 0 還好 … 1 散光 */
    tick(t: number, amount: number, x: number, z: number): void {
        this.mesh.visible = amount > 0;
        if (!amount) return;
        this.list.forEach((c, i) => {
            const age = amount * CRUMBS - i;
            const far = c.far + Math.max(0, age) * 0.012;
            const a = c.a + t * 0.12;
            this.mesh.setMatrixAt(i, age > 0
                ? m.compose(p.set(x + Math.cos(a) * far, 0.003 + Math.sin(t * 3 + i) * 0.003, z + Math.sin(a) * far), q.setFromEuler(e.set(i, t * 0.4 + i, 0)), s.setScalar(c.r * Math.min(1, age)))
                : HIDDEN);
        });
        this.mesh.instanceMatrix.needsUpdate = true;
    }
}

const SCRAPS = 90;
const SCRAP_COLORS = ['#ff3b2e', '#ffd23f', '#35c26b', '#ff86ad', '#3fa7ff', '#fff6dc'];
const SCRAP_S = 2.8;
/** 拉炮的紙花：噴上去，翻著慢慢飄下來 */
export class Confetti {
    readonly mesh: THREE.InstancedMesh;
    private readonly list = Array.from({ length: SCRAPS }, (_, i) => ({ at: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, spin: 0, seed: i * 2.4 }));
    private next = 0;

    constructor() {
        this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.011, 0.019), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: '#3a3a3a' }), SCRAPS);
        this.mesh.frustumCulled = false;
        this.list.forEach((_, i) => {
            this.mesh.setMatrixAt(i, HIDDEN);
            this.mesh.setColorAt(i, new THREE.Color(SCRAP_COLORS[i % SCRAP_COLORS.length]));
        });
    }

    /** 從 `from` 往 `aim` 噴一把 */
    pop(from: THREE.Vector3, aim: THREE.Vector3, n: number): void {
        for (let i = 0; i < n; i++) {
            const c = this.list[this.next]!;
            this.next = (this.next + 1) % SCRAPS;
            c.at.copy(from);
            c.v.copy(aim).multiplyScalar(0.55 + Math.random() * 0.75).add(p.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.9));
            c.life = SCRAP_S * (0.75 + Math.random() * 0.25);
            c.spin = 5 + Math.random() * 9;
        }
    }

    tick(dt: number): void {
        this.list.forEach((c, i) => {
            if (c.life <= 0) return;
            c.life -= dt;
            // 紙很輕：一下子就被空氣擋住，之後左右晃著掉
            c.v.multiplyScalar(Math.exp(-dt * 2.6));
            c.v.y -= dt * 1.1;
            c.at.addScaledVector(c.v, dt);
            const k = c.life * c.spin + c.seed;
            this.mesh.setMatrixAt(i, c.life > 0
                ? m.compose(p.set(c.at.x + Math.sin(k * 0.5) * 0.012, c.at.y, c.at.z + Math.cos(k * 0.5) * 0.012), q.setFromEuler(e.set(k, c.seed, k * 0.7)), s.setScalar(Math.min(1, c.life * 3)))
                : HIDDEN);
        });
        this.mesh.instanceMatrix.needsUpdate = true;
    }
}

const RAY_COUNT = 14;
/** 第一次釣到、個人最重：蝦子後面一圈紅黃的光芒，像夜市看板 */
export class Rays {
    readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    private turn = 0;
    private open = 0;

    constructor() {
        const map = canvasTexture(512, 512, (g) => {
            for (let i = 0; i < RAY_COUNT * 2; i++) {
                const a = (i / (RAY_COUNT * 2)) * Math.PI * 2;
                g.fillStyle = i % 2 ? '#ff5a2a' : '#ffe25a';
                g.beginPath();
                g.moveTo(256, 256);
                g.arc(256, 256, 256, a, a + Math.PI / RAY_COUNT + 0.004);
                g.fill();
            }
            const fade = g.createRadialGradient(256, 256, 0, 256, 256, 256);
            fade.addColorStop(0, 'rgba(0,0,0,1)');
            fade.addColorStop(0.45, 'rgba(0,0,0,.92)');
            fade.addColorStop(1, 'rgba(0,0,0,0)');
            g.globalCompositeOperation = 'destination-in';
            g.fillStyle = fade;
            g.fillRect(0, 0, 512, 512);
        });
        this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
        this.mesh.renderOrder = 6;
        this.mesh.visible = false;
    }

    /** `on` 要不要亮；`at` 蝦子後面、`size` 直徑幾公尺 */
    tick(dt: number, on: boolean, at: THREE.Vector3, camera: THREE.Camera, size: number): void {
        this.open = on ? chase(this.open, 1, 9, dt) : 0;
        this.mesh.visible = on;
        if (!on) return;
        this.turn += dt * 0.35;
        this.mesh.position.copy(at);
        this.mesh.quaternion.copy(camera.quaternion).multiply(q.setFromAxisAngle(p.set(0, 0, 1), this.turn));
        this.mesh.scale.setScalar(size * this.open);
    }
}

const THROWN = 26;
/** 老闆在池邊站多久 */
const POUR_S = 4.2;
/** 老闆整桶蝦往池子裡倒 */
export class Stocking {
    readonly mesh: THREE.InstancedMesh;
    /** 站在池子哪一頭倒：-1 左、1 右 */
    side = 1;
    /** 桶子傾多少：0 收著、1 整個倒過來 */
    tilt = 0;
    private list: { from: THREE.Vector3; to: THREE.Vector3; t: number; spin: number }[] = [];
    private left = 0;

    get active(): boolean {
        return this.left > 0;
    }

    constructor() {
        this.mesh = new THREE.InstancedMesh(shoalGeometry(), finish('plastic'), THROWN);
        this.mesh.frustumCulled = false;
        for (let i = 0; i < THROWN; i++) this.mesh.setMatrixAt(i, HIDDEN);
    }

    start(pool: Pool): void {
        this.side = Math.random() < 0.5 ? -1 : 1;
        const near = pool.shoals.filter((k) => k.x * this.side > 0);
        this.left = POUR_S;
        this.list = Array.from({ length: THROWN }, (_, i) => {
            const shoal = near[i % near.length] ?? { x: this.side * 2, z: 0, r: 1 };
            const x = shoal.x + (Math.random() - 0.5) * shoal.r * 1.4;
            const z = Math.max(-POOL.z + 0.2, Math.min(POOL.z - 0.2, shoal.z + (Math.random() - 0.5) * shoal.r * 1.4));
            return { from: new THREE.Vector3(this.side * (POOL.x + 0.12), 0.42, (Math.random() - 0.5) * 0.2), to: new THREE.Vector3(x, 0, z), t: -1.1 - i * 0.085, spin: Math.random() * 9 };
        });
    }

    tick(dt: number, water: Water, drops: Drops, splash: () => void): void {
        this.left = Math.max(0, this.left - dt);
        this.tilt += ((this.left > 0.9 && this.left < POUR_S - 0.6 ? 1 : 0) - this.tilt) * Math.min(1, dt * 6);
        if (!this.list.length) return;
        this.list.forEach((k, i) => {
            const was = k.t;
            k.t += dt / 0.72;
            if (k.t < 0 || was >= 1) return;
            if (k.t >= 1) {
                this.mesh.setMatrixAt(i, HIDDEN);
                water.ripple(k.to.x, k.to.z, 0.3);
                drops.burst(k.to.x, 0, k.to.z, 7, 1);
                splash();
                return;
            }
            p.lerpVectors(k.from, k.to, k.t).y += Math.sin(k.t * Math.PI) * 0.75;
            this.mesh.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(k.spin + k.t * 9, k.spin, k.t * 5)), s.setScalar(0.95)));
        });
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.list.every((k) => k.t >= 1)) this.list = [];
    }
}

/** 鄰座的浮標與線 */
export class Neighbours {
    readonly root = new THREE.Group();
    private readonly items: { float: THREE.Group; line: THREE.Line; dip: number }[] = [];

    constructor(floatModel: THREE.Object3D) {
        for (let i = 0; i < 6; i++) {
            const float = new THREE.Group();
            float.add(floatModel.clone(true));
            const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 9 }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: '#dff2ec', transparent: true, opacity: 0.5 }));
            line.frustumCulled = false;
            this.root.add(float, line);
            this.items.push({ float, line, dip: 0 });
        }
    }

    tick(dt: number, t: number, npcs: readonly Npc[], away: ReadonlySet<string>): void {
        this.items.forEach((it, i) => {
            const n = npcs[i];
            const show = n !== undefined && n.pullingMs <= 0 && !away.has(n.id);
            it.float.visible = it.line.visible = show;
            if (!n || !show) return;
            // 快要中之前，他的浮標先沉
            it.dip += ((n.nextMs < 1300 ? 1 : 0) - it.dip) * Math.min(1, dt * 4);
            const y = Math.sin(t * 1.9 + i * 1.7) * 0.005 - it.dip * 0.1;
            it.float.position.set(n.spot.x, y, n.spot.z);
            it.float.rotation.set(Math.sin(t * 1.3 + i) * 0.05, 0, Math.cos(t * 1.1 + i) * 0.05);
            const fx = -Math.sin(n.seat.yaw);
            const fz = -Math.cos(n.seat.yaw);
            const tipX = n.seat.x + fx * 1.52;
            const tipZ = n.seat.z + fz * 1.52;
            const pos = it.line.geometry.attributes.position as THREE.BufferAttribute;
            for (let k = 0; k < 9; k++) {
                const u = k / 8;
                pos.setXYZ(k, lerp(tipX, n.spot.x, u), lerp(0.6, y + 0.2, u) - Math.sin(u * Math.PI) * 0.06, lerp(tipZ, n.spot.z, u));
            }
            pos.needsUpdate = true;
        });
    }
}

const PUFFS = 14;
/** 烤蝦的煙 */
export class Smoke {
    readonly root = new THREE.Group();
    private readonly list: { mesh: THREE.Sprite; t: number; x: number; z: number; dark: number }[] = [];
    private next = 0;
    private readonly base: THREE.Vector3;

    constructor(base: THREE.Vector3) {
        this.base = base;
        const map = canvasTexture(64, 64, (g) => {
            const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
            grad.addColorStop(0, 'rgba(255,255,255,.75)');
            grad.addColorStop(0.5, 'rgba(255,255,255,.25)');
            grad.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = grad;
            g.fillRect(0, 0, 64, 64);
        });
        for (let i = 0; i < PUFFS; i++) {
            const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false }));
            mesh.renderOrder = 7;
            this.list.push({ mesh, t: 2, x: 0, z: 0, dark: 0 });
            this.root.add(mesh);
        }
    }

    puff(x: number, z: number, dark: number): void {
        Object.assign(this.list[this.next]!, { t: 0, x: x + (Math.random() - 0.5) * 0.08, z: z + (Math.random() - 0.5) * 0.08, dark });
        this.next = (this.next + 1) % PUFFS;
    }

    tick(dt: number): void {
        for (const k of this.list) {
            k.t += dt / 1.7;
            const mat = k.mesh.material;
            if (k.t >= 1) {
                mat.opacity = 0;
                continue;
            }
            k.mesh.position.set(this.base.x + k.x + Math.sin(k.t * 5) * 0.02, this.base.y + 0.05 + k.t * 0.5, this.base.z + k.z);
            k.mesh.scale.setScalar(0.08 + k.t * 0.26);
            mat.opacity = Math.sin(Math.min(1, k.t * 1.15) * Math.PI) * lerp(0.3, 0.62, k.dark);
            mat.color.setScalar(lerp(1, 0.12, k.dark));
        }
    }
}
