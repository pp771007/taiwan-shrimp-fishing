/** 店裡的人：同一副 Q 版骨架，靠髮型、衣服、配件認人 */
import * as THREE from 'three';
import type { NpcId } from '../engine/game.ts';
import type { Look } from '../engine/look.ts';
import { FLOOR_Y, STOOL_Y } from './layout.ts';
import { Face, ears, featuresOf, nose, type Features } from './face.ts';
import { PRESS, hair } from './hair.ts';
import { Batch, ball, box, chase, cyl, lathe, pill, ring, snapshot, tube } from './kit.ts';
import { TORSO, TORSO_FLAT, apron, cap, flowers, glasses, headcloth, helmet, hoop, jersey, schoolHat, type Bodies, type Outfit } from './outfit.ts';
import { R, Skull } from './skull.ts';
import { beard, outfitOf } from './wardrobe.ts';

export type PersonId = NpcId | 'boss' | 'accountant';

const OUTFITS: Record<PersonId, Outfit> = {
    uncle: {
        skin: '#d99e72', tall: 0.97, wide: 1.06, top: '#f6f5ee', sleeve: 'none', trousers: '#4d5a6b', shoes: null, brow: '#efeee8',
        face: { shape: 'square', eyes: 'slim', brow: 'thick', nose: 'wide', mouth: 'smirk', mark: 'wrinkle', mouthY: 0.35, eyeSize: 0.6 },
        dress({ head, body, skull }) {
            // 頭頂光的、兩側白髮、白鬍子
            hair(head, skull, 'fringe', '#dcdad2');
            beard(head, skull, 'mustache', '#dcdad2');
            head.add(box(0.31, 0.04, 0.02, 0.008), '#e8503a', { y: 0.075, z: 0.0, s: [1, 1, 1] }, 'matte');
            head.add(cyl(R * 1.015, R * 1.03, 0.045, 28, true), '#e8503a', { y: 0.068, rx: -0.08 });
            // 汗衫的領口與肩上的毛巾
            body.add(ring(0.082, 0.012, 22), '#dcdacd', { y: 0.365, rx: Math.PI / 2 - 0.25, z: 0.015 });
            body.add(tube([[0.1, 0.18, 0.12], [0.115, 0.32, 0.1], [0.11, 0.38, 0], [0.11, 0.3, -0.12], [0.105, 0.17, -0.14]], 0.03, 22, 8), '#9ed3e6', {});
            body.add(tube([[0.128, 0.19, 0.125], [0.142, 0.325, 0.1], [0.137, 0.385, 0]], 0.0075, 16, 6), '#ffffff', {});
        },
    },
    kid: {
        skin: '#f1c39c', tall: 0.74, wide: 0.88, top: '#ffd23f', sleeve: 'short', trousers: '#2f5fa8', shoes: '#ffffff', brow: '#2b1d17',
        face: { shape: 'chubby', eyes: 'star', brow: 'short', nose: 'tiny', mouth: 'open', mark: 'rosy', eyeY: 0.35, mouthY: 0.6 },
        dress({ head, body, skull }) {
            hair(head, skull, 'bowl', '#2b1d17', PRESS.cover);
            schoolHat(head);
            hoop(body, 0.24, 0.151, 0.04, '#ffffff');
            hoop(body, 0.17, 0.158, 0.03, '#ff6b4a');
            body.add(box(0.21, 0.25, 0.1, 0.035, 3), '#e2463c', { y: 0.24, z: -0.16 }, 'plastic');
            for (const s of [-1, 1]) body.add(tube([[s * 0.075, 0.36, -0.1], [s * 0.085, 0.37, 0.06], [s * 0.085, 0.22, 0.125], [s * 0.09, 0.13, 0.02]], 0.014, 16, 6), '#b8322a');
        },
    },
    him: {
        skin: '#e8b48a', tall: 1.02, wide: 0.98, top: '#25262c', sleeve: 'short', trousers: '#5b6f96', shoes: '#f0f0f0', brow: '#1d1512',
        face: { shape: 'oval', eyes: 'big', brow: 'flat', nose: 'high', mouth: 'fang', eyeSize: 0.4 },
        dress({ head, body, skull }) {
            hair(head, skull, 'short', '#1d1512', PRESS.cover);
            cap(head, '#d43f34', '#d43f34', true, 0.03);
            body.add(box(0.1, 0.07, 0.012, 0.005), '#ffffff', { y: 0.27, z: 0.122 });
            body.add(ring(0.075, 0.0055, 26), '#e6e6e6', { y: 0.352, rx: Math.PI / 2 - 0.35, z: 0.02 }, 'metal');
        },
    },
    her: {
        skin: '#f6cfae', tall: 0.94, wide: 0.9, top: '#ff9ab8', sleeve: 'short', trousers: '#f4efe6', shoes: '#ff7ba4', brow: '#5a3220',
        face: { shape: 'oval', eyes: 'lash', eyeColor: 1, brow: 'arch', nose: 'tiny', mouth: 'smile', eyeSize: 0.6 },
        dress({ head, body, skull }) {
            hair(head, skull, 'long', '#6a3a22');
            for (const s of [-1, 1]) head.add(ball(0.027, 10), '#ff4d7d', { x: 0.13 + s * 0.026, y: 0.115, z: 0.055, s: [1, 0.8, 0.6] }, 'plastic');
            head.add(ball(0.012, 8), '#ffd23f', { x: 0.13, y: 0.115, z: 0.07 }, 'plastic');
            hoop(body, 0.115, 0.165, 0.03, '#ffffff');
        },
    },
    pro: {
        skin: '#cf9468', tall: 1.04, wide: 1, top: '#1747a8', sleeve: 'short', trousers: '#23252d', shoes: '#ff7a1a', brow: '#17110f',
        face: { shape: 'heart', eyes: 'almond', brow: 'angry', nose: 'high', mouth: 'smirk', browY: 0.4 },
        dress({ head, body, skull }) {
            hair(head, skull, 'short', '#17110f', PRESS.cover);
            cap(head, '#ff7a1a', '#17110f', false, 0.022);
            // 帽簷上的偏光鏡
            for (const s of [-1, 1]) head.add(box(0.075, 0.042, 0.016, 0.014, 3), '#39d6c6', { x: s * 0.044, y: 0.15, z: 0.168, rx: -0.5, ry: s * 0.24 }, 'plastic');
            jersey(body, '#ff7a1a');
        },
    },
    rider: {
        skin: '#dba57a', tall: 1, wide: 1.02, top: '#f0b41c', sleeve: 'long', trousers: '#2a2c33', shoes: '#33363d', brow: '#211713',
        face: { shape: 'round', eyes: 'dot', brow: 'worry', nose: 'button', mouth: 'grin', mark: 'plaster', browY: 0.4 },
        dress({ head, body, skull }) {
            hair(head, skull, 'side', '#211713', PRESS.cover);
            helmet(head, '#2c2f38', '#f0b41c');
            hoop(body, 0.2, 0.162, 0.03, '#e9edf0', 'metal');
            body.add(box(0.012, 0.28, 0.01, 0.002), '#2c2f38', { y: 0.22, z: 0.13 });
        },
    },
    teacher: {
        skin: '#cf9870', tall: 1.03, wide: 1.04, top: '#d8362c', sleeve: 'long', trousers: '#d8362c', shoes: '#ffffff', brow: '#6f6e6a',
        face: { shape: 'square', eyes: 'fierce', brow: 'thick', nose: 'wide', mouth: 'flat', mark: 'wrinkle', eyeSize: 0.4 },
        dress({ head, body, skull }) {
            hair(head, skull, 'buzz', '#8f8f8b');
            for (const s of [-1, 1]) body.add(tube([[s * 0.152, 0.1, 0.01], [s * 0.147, 0.23, 0.012], [s * 0.115, 0.34, 0.01]], 0.009, 14, 6), '#ffffff');
            body.add(tube([[0.06, 0.37, 0.07], [0.045, 0.27, 0.132], [0, 0.2, 0.145], [-0.045, 0.27, 0.132], [-0.06, 0.37, 0.07]], 0.005, 20, 6), '#ffd23f');
            body.add(box(0.045, 0.026, 0.024, 0.008), '#dfe6e6', { y: 0.19, z: 0.152 }, 'metal');
        },
    },
    chef: {
        skin: '#dca377', tall: 0.99, wide: 1.2, top: '#f7f7f2', sleeve: 'short', trousers: '#2b2d35', shoes: '#26262a', brow: '#1a1310',
        face: { shape: 'chubby', eyes: 'smile', brow: 'thick', nose: 'button', mouth: 'grin', faceW: 0.6 },
        dress({ head, body, skull }) {
            hair(head, skull, 'buzz', '#1a1310', PRESS.cover);
            headcloth(head);
            beard(head, skull, 'goatee', '#1a1310');
            apron(body, '#2a3b57');
        },
    },
    accountant: {
        skin: '#ecc39d', tall: 1, wide: 0.94, top: '#eef3fa', sleeve: 'long', trousers: '#3b4256', shoes: '#26262a', brow: '#2a211e',
        face: { shape: 'heart', eyes: 'sleepy', brow: 'flat', nose: 'long', mouth: 'flat', faceH: 0.65, noseSize: 0.4 },
        dress({ head, body, skull, f }) {
            hair(head, skull, 'side', '#2a211e');
            glasses(head, skull, f, { color: '#23262f', square: true });
            body.add(box(0.032, 0.2, 0.012, 0.005), '#b3202a', { y: 0.235, z: 0.136, rx: -0.12 });
            body.add(box(0.036, 0.034, 0.016, 0.006), '#8d1820', { y: 0.345, z: 0.1 });
            for (const s of [-1, 1]) body.add(box(0.06, 0.03, 0.04, 0.008), '#ffffff', { x: s * 0.042, y: 0.362, z: 0.076, rz: s * -0.45, rx: 0.5 });
            body.add(box(0.045, 0.05, 0.012, 0.004), '#dfe8f4', { x: 0.075, y: 0.26, z: 0.118, ry: 0.5 });
            body.add(cyl(0.0045, 0.0045, 0.06, 6), '#2f7fd0', { x: 0.078, y: 0.285, z: 0.126 }, 'plastic');
        },
    },
    boss: {
        skin: '#d8a075', tall: 1.06, wide: 1.2, top: '#1f8f8a', sleeve: 'short', trousers: '#3a3f4a', shoes: null, brow: '#231712',
        face: { shape: 'round', eyes: 'droop', brow: 'thick', nose: 'wide', mouth: 'grin', mark: 'mole', mouthY: 0.35, mouthSize: 0.4, eyeSize: 0.4 },
        dress({ head, body, skull, f }) {
            // 電棒燙、墨鏡架頭上、金項鍊、花襯衫
            hair(head, skull, 'perm', '#231712');
            glasses(head, skull, f, { color: '#c79a3a', lens: '#3a2a18', up: 0.125 });
            beard(head, skull, 'mustache', '#231712');
            flowers(body, '#1f8f8a', ['#ff6b4a', '#ffd23f', '#ffffff']);
            body.add(ring(0.092, 0.0095, 28), '#ffc93c', { y: 0.342, rx: Math.PI / 2 - 0.45, z: 0.03 }, 'metal');
            body.add(box(0.03, 0.035, 0.01, 0.004), '#ffc93c', { y: 0.292, z: 0.124 }, 'metal');
        },
    },
};

/** 只改這些的話，重畫臉就好，不用整個人重做 */
const ON_FACE: ReadonlySet<string> = new Set<keyof Look>(['eyes', 'eyeColor', 'brow', 'mouth', 'mark', 'nose', 'faceW', 'faceH', 'eyeSize', 'eyeGap', 'eyeY', 'eyeTilt', 'browY', 'noseSize', 'mouthSize', 'mouthY']);
export const sameBody = (a: Look, b: Look): boolean =>
    (Object.keys(a) as (keyof Look)[]).every((k) => a[k] === b[k] || ON_FACE.has(k)) && (b.glasses === 'none' || (a.eyeGap === b.eyeGap && a.eyeY === b.eyeY));

const drop = (group: THREE.Object3D) => {
    group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    group.removeFromParent();
};

/** 腳底的形狀：前後都是圓的，腳跟窄一點 */
function sole(w: number, l: number, h: number): THREE.BufferGeometry {
    const r = 0.004;
    const s = new THREE.Shape();
    s.absarc(0, w / 2 - l / 2, w / 2 - r, Math.PI, Math.PI * 2, false).absarc(0, l / 2 - w / 2, w * 0.45 - r, 0, Math.PI, false).closePath();
    return new THREE.ExtrudeGeometry(s, { depth: h - r * 2, bevelSize: r, bevelThickness: r, bevelSegments: 1, curveSegments: 7 }).rotateX(-Math.PI / 2).translate(0, r - h / 2, 0);
}

/** 一隻腳。`side` 是左腳還是右腳、`[w, h, l]` 是鞋子多大、`p` 是鞋子的正中間；拖鞋長 `slipper`，腳跟跟鞋子對齊 */
function foot(b: Batch, { shoes, skin }: Outfit, side: number, [w, h, l]: readonly [number, number, number], p: { x?: number; y: number; z: number }, slipper = 0.226): void {
    if (shoes) {
        b.add(box(w, h, l, h * 0.465, 3), shoes, p, 'plastic');
        return;
    }
    const k = slipper / 0.226;
    const at = (x: number, y: number, z: number) => ({ x: (p.x ?? 0) + x * k, y: p.y - h / 2 + y * k, z: p.z + (slipper - l) / 2 + z * k });
    b.add(sole(0.108, 0.226, 0.014), '#2f7fd0', { ...at(0, 0.007, 0), s: k }, 'plastic');
    b.add(sole(0.106, 0.224, 0.012), '#f6f3e8', { ...at(0, 0.019, 0), s: k }, 'plastic');
    b.add(new THREE.CapsuleGeometry(0.036, 0.1, 3, 10), skin, { ...at(0, 0.042, -0.008), rx: Math.PI / 2, s: [1.05 * k, k, 0.72 * k] }, 'skin');
    // 大拇趾在兩腳中間那一側。整隻腳的面數跟一隻鞋差不多，再細也看不出來
    for (let i = 0; i < 5; i++) b.add(new THREE.SphereGeometry(i ? 0.0125 - i * 0.0008 : 0.0165, 7, 4), skin, { ...at((i - 2) * 0.0165 * side, 0.034, 0.086 - i * i * 0.0014), s: k }, 'skin');
    b.add(new THREE.TorusGeometry(0.045, 0.0075, 5, 12, Math.PI), '#2a74cc', { ...at(0, 0.02, 0.046), rx: -0.12, s: [1.04 * k, 1.02 * k, 4.2 * k] }, 'plastic');
}

/** 坐著釣蝦、站著（手在胸前）、走路（手腳會擺） */
export type Stance = 'sit' | 'stand' | 'walk';
/** 走路：胯下多高、手腳擺多開（弧度）、走一公尺跨幾步的一半 */
const HIP_Y = -0.07;
const SWING = { leg: 0.62, arm: 0.5, perM: 1.15 };
/** 走多快的時候擺到最開（公尺／秒） */
const FULL_PACE = 1.8;

export class Person {
    readonly root = new THREE.Group();
    readonly id: PersonId | 'me';
    private readonly head: THREE.Group;
    private readonly torso: THREE.Group;
    private readonly arms: THREE.Group;
    private readonly face: Face;
    private readonly skull: Skull;
    private readonly skin: string;
    /** 臉部縮放以外的頭部比例 */
    private readonly headScale: THREE.Vector3;
    private nose = new THREE.Group();
    private readonly catch: THREE.Group;
    private readonly phase: number;
    private pull = 0;
    /** 在替人高興，還剩幾秒 */
    private joy = 0;
    private glee = 0;
    /** 坐著（站著）的時候身體多高 */
    private readonly waist: number;
    private readonly stance: Stance;
    /** 走路時會擺的手腳，左右各一 */
    private readonly limbs: { legs: THREE.Group[]; arms: THREE.Group[] } = { legs: [], arms: [] };
    /** 現在走多快（公尺／秒） */
    pace = 0;
    private stride = 0;
    private step = 0;
    /** 腳踩到地上的那一刻 */
    onStep: () => void = () => {};
    private look = 0;
    private nod = 0;
    private wantLook = 0;
    private nextLook = 0;
    private blink = 2;
    /** 講話、驚訝：頭一直點 */
    talk = 0;
    /** 多愛東張西望 */
    gaze = 1;
    /** 兩手一起拿東西的時候，東西掛在這裡 */
    readonly grip = new THREE.Group();
    /** 會走路的人左右兩隻手，從肩膀轉 */
    get hands(): readonly THREE.Group[] {
        return this.limbs.arms;
    }

    /** 店裡的人給代號，玩家自己給長相。`photo`：只拍一張照的話，臉畫多細 */
    constructor(who: PersonId | Look, stance: Stance = 'sit', photo?: number) {
        const id = (this.id = typeof who === 'string' ? who : 'me');
        const o = typeof who === 'string' ? OUTFITS[who] : outfitOf(who);
        this.phase = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
        const f = featuresOf(o.face);
        const skull = (this.skull = new Skull(f.shape));
        this.skin = o.skin;
        const parts: Bodies = { head: new Batch(), body: new Batch(), skull, f };
        const { head, body } = parts;
        const size = new THREE.Vector3(o.tall * o.wide, o.tall, o.tall * (0.5 + o.wide / 2));

        // 頭
        head.add(skull.mesh(), o.skin, {}, 'skin', (_x, y) => 0.97 + y * 0.25);
        ears(head, skull, o.skin);
        // 身體
        body.add(lathe([[0, 0], ...TORSO, [0, 0.39]], 26), o.top, { s: [1, 1, TORSO_FLAT] }, 'matte', (_x, y) => 0.8 + y * 0.62);
        body.add(cyl(0.052, 0.058, 0.09, 14), o.skin, { y: 0.4 }, 'skin', () => 0.86);
        body.add(lathe([[0, 0], [0.14, 0], [0.168, 0.05], [0.16, 0.1], [0, 0.1]], 22), o.trousers, { y: -0.045, s: [1, 1, 0.88] });
        for (const s of [-1, 1]) {
            if (stance === 'walk') {
                const leg = new Batch();
                leg.add(pill(0.066, 0.36, 12), o.trousers, { y: -0.25 - HIP_Y });
                foot(leg, o, s, [0.095, 0.06, 0.19], { y: -0.49 - HIP_Y, z: 0.03 });
                const pivot = leg.build();
                pivot.position.set(s * 0.079, HIP_Y, 0);
                this.limbs.legs.push(pivot);
            } else if (stance === 'stand') {
                body.add(pill(0.066, 0.36, 12), o.trousers, { x: s * 0.078, y: -0.25 });
                foot(body, o, s, [0.095, 0.06, 0.19], { x: s * 0.08, y: -0.49, z: 0.03 });
            } else {
                body.add(pill(0.064, 0.2, 12), o.trousers, { x: s * 0.088, y: 0.03, z: 0.14, rx: Math.PI / 2 - 0.05, ry: s * 0.12 });
                body.add(pill(0.048, 0.24, 12), id === 'uncle' ? o.skin : o.trousers, { x: s * 0.104, y: -0.17, z: 0.255 });
                // 椅子前腳到池壁只有十七公分多，再高大的人鞋子也只能這麼長，不然會插進牆裡
                const long = Math.min(0.175, 0.172 / size.z);
                foot(body, o, s, [0.086, 0.052, long], { x: s * 0.106, y: -0.365, z: Math.min(0.29, 0.289 / size.z) }, long);
            }
        }
        // 手：袖子到哪裡、皮膚到哪裡
        const both = new Batch();
        for (const s of [-1, 1]) {
            const arms = stance === 'walk' ? new Batch() : both;
            const shoulder: [number, number, number] = [s * 0.142, 0.315, 0];
            const elbow: [number, number, number] = stance === 'walk' ? [s * 0.212, 0.185, 0] : stance === 'stand' ? [s * 0.215, 0.17, 0.05] : [s * 0.198, 0.165, 0.09];
            const hand: [number, number, number] = stance === 'walk' ? [s * 0.222, 0.06, 0.05] : stance === 'stand' ? [s * 0.12, 0.105, 0.225] : s > 0 ? [0.045, 0.165, 0.27] : [-0.04, 0.13, 0.215];
            // 沒有袖子的，上臂跟前臂要同一種材質、一樣粗，手肘才不會斷成兩截
            const bare = o.sleeve === 'none';
            const cloth = bare ? o.skin : o.top;
            const kind = bare ? 'skin' : 'matte';
            arms.add(ball(bare ? 0.05 : 0.054, 14), cloth, { x: shoulder[0] * 0.94, y: shoulder[1] - 0.012, z: shoulder[2] }, kind, bare ? undefined : () => 0.96);
            arms.add(tube([shoulder, [s * 0.19, 0.25, 0.03], elbow], bare ? 0.036 : 0.043, 12, 10), cloth, {}, kind);
            if (bare) arms.add(ball(0.036, 14), cloth, { x: elbow[0], y: elbow[1], z: elbow[2] }, kind);
            arms.add(tube([elbow, [(elbow[0] + hand[0]) / 2 + s * 0.012, (elbow[1] + hand[1]) / 2 - 0.012, (elbow[2] + hand[2]) / 2 + 0.01], hand], 0.034, 12, 10), o.sleeve === 'long' ? o.top : o.skin, {}, o.sleeve === 'long' ? 'matte' : 'skin');
            arms.add(ball(0.04, 14), o.skin, { x: hand[0], y: hand[1], z: hand[2] }, 'skin');
            if (stance !== 'walk') continue;
            const pivot = new THREE.Group();
            pivot.position.set(...shoulder);
            const arm = arms.build();
            arm.position.set(-shoulder[0], -shoulder[1], -shoulder[2]);
            pivot.add(arm);
            this.limbs.arms.push(pivot);
        }

        o.dress(parts);
        this.head = head.build();
        this.torso = new THREE.Group();
        this.torso.add(body.build());
        this.arms = both.build();
        this.head.position.y = 0.55;
        this.torso.add(this.head, this.arms, this.grip, ...this.limbs.legs, ...this.limbs.arms);
        this.face = new Face(skull, f, o.skin, o.brow, photo ?? (id === 'me' || id === 'boss' ? 512 : 256), photo !== undefined);
        this.head.add(this.face.mesh);

        // 竿子與釣上來的那隻
        this.catch = new THREE.Group();
        if (stance === 'sit') {
            const rod = new Batch();
            rod.add(cyl(0.004, 0.0115, 1.42, 8), '#2d2d33', { y: 0.36, z: 0.92, rx: Math.PI / 2 - 0.36 }, 'plastic');
            rod.add(cyl(0.0155, 0.0155, 0.2, 10), '#b98a5a', { y: 0.16, z: 0.27, rx: Math.PI / 2 - 0.36 });
            this.arms.add(rod.build(false));
            const c = new Batch();
            c.add(cyl(0.0018, 0.0018, 0.42, 4), '#dfeef0', { y: -0.21 }, 'plastic');
            c.add(ball(0.03, 10), '#6d96a8', { y: -0.46, s: [0.9, 1.6, 0.9] }, 'plastic');
            for (let i = 0; i < 4; i++) c.add(ball(0.026 - i * 0.003, 8), i % 2 ? '#517a8c' : '#6d96a8', { y: -0.51 - i * 0.026, z: i * i * 0.007 }, 'plastic');
            c.add(ball(0.028, 8), '#e07a4a', { y: -0.605, z: 0.085, s: [1.1, 0.3, 0.8] }, 'plastic');
            for (const s of [-1, 1]) c.add(tube([[s * 0.02, -0.44, 0], [s * 0.07, -0.5, 0.03], [s * 0.05, -0.61, 0.05]], 0.0075, 10, 6), '#3f74c4', {}, 'plastic');
            this.catch.add(c.build(false));
            this.catch.position.set(0, 0.61, 1.58);
            this.catch.visible = false;
            this.arms.add(this.catch);
        }

        this.stance = stance;
        this.waist = this.torso.position.y = stance === 'sit' ? STOOL_Y + 0.045 : FLOOR_Y + 0.52 * o.tall;
        this.torso.scale.copy(size);
        // 胖瘦只影響身體，頭不要跟著變形
        this.headScale = new THREE.Vector3(1 / o.wide, 1, 1 / (0.5 + o.wide / 2)).multiplyScalar(id === 'kid' ? 1.16 : 1);
        this.setFeatures(f);
        this.root.add(this.torso);
    }

    private setFeatures(f: Features): void {
        drop(this.nose);
        this.head.add((this.nose = nose(this.skull, f, this.skin)));
        this.head.scale.set(0.88 + f.faceW * 0.24, 0.88 + f.faceH * 0.24, 1).multiply(this.headScale);
    }
    /** 換五官。身體、頭髮那些要一樣（`sameBody`） */
    remake(look: Look): void {
        const f = featuresOf(look);
        this.face.paint(f);
        this.setFeatures(f);
    }

    /** 頭頂在哪裡（世界座標），對話泡泡用 */
    top(out: THREE.Vector3): THREE.Vector3 {
        return this.head.getWorldPosition(out).add(new THREE.Vector3(0, 0.26, 0));
    }

    /** 往 `at`（世界座標）那邊看 */
    watch(at: THREE.Vector3, secs: number): void {
        const { position, rotation } = this.root;
        const turn = Math.atan2(at.x - position.x, at.z - position.z) - rotation.y;
        this.wantLook = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(turn), Math.cos(turn))));
        this.nextLook = secs;
    }
    /** 往那邊看，跟著歡呼 */
    cheer(at: THREE.Vector3, secs: number): void {
        this.watch(at, secs);
        this.joy = secs;
    }

    tick(dt: number, t: number, pulling: boolean): void {
        const p = t + this.phase;
        this.joy = Math.max(0, this.joy - dt);
        this.glee = chase(this.glee, this.joy > 0 ? 1 : 0, 8, dt);
        this.torso.position.y = this.waist + Math.abs(Math.sin(p * 8)) * 0.045 * this.glee;
        this.pull = chase(this.pull, pulling ? 1 : 0, pulling ? 7 : 4, dt);
        this.nextLook -= dt;
        if (this.nextLook <= 0) {
            this.wantLook = Math.sin(p * 7.3) * 0.55 * this.gaze;
            this.nextLook = 2.5 + (Math.sin(p * 3.1) + 1) * 2.6;
        }
        this.look = chase(this.look, this.wantLook * (1 - this.pull), 3.2, dt);
        this.nod = chase(this.nod, this.talk > 0 ? 1 : 0, 8, dt);
        this.talk = Math.max(0, this.talk - dt);
        this.head.rotation.set(0.14 - this.pull * 0.25 + Math.sin(p * 1.3) * 0.02 + this.nod * Math.sin(t * 15) * 0.055, this.look, Math.sin(p * 0.7) * 0.03 + this.nod * Math.sin(t * 6) * 0.05);
        this.torso.rotation.x = 0.05 - this.pull * 0.13;
        this.arms.position.y = Math.sin(p * 1.6) * 0.0035;
        this.arms.rotation.x = -this.pull * 0.42 + Math.sin(p * 0.9) * 0.008;
        // 手上沒竿子的才舉得起來
        if (this.stance === 'stand') this.arms.rotation.x -= this.glee * (1.5 + Math.sin(t * 13) * 0.25);
        if (this.stance === 'walk') this.walk(dt);
        this.catch.visible = this.pull > 0.4;
        if (this.catch.visible) this.catch.rotation.set(this.arms.rotation.x * -1 + Math.sin(t * 17) * 0.12, 0, Math.sin(t * 13) * 0.22);
        this.blink -= dt;
        if (this.blink < 0) this.blink = 2.2 + ((Math.sin(p * 11) + 1) * 2);
        this.face.show(this.blink < 0.11, (this.talk > 0 && Math.sin(t * 17) > -0.15) || this.joy > 0);
    }

    private walk(dt: number): void {
        this.stride = chase(this.stride, Math.min(1, this.pace / FULL_PACE), 12, dt);
        const before = Math.floor(this.step);
        this.step += this.pace * SWING.perM * 2 * dt;
        if (Math.floor(this.step) !== before) this.onStep();
        // 每走一步（`step` 加一）換一隻腳；腳踩到地的時候兩腳張最開
        const swing = Math.cos(this.step * Math.PI) * this.stride;
        const { torso, limbs } = this;
        limbs.legs.forEach((leg, i) => (leg.rotation.x = swing * SWING.leg * (i ? -1 : 1)));
        limbs.arms.forEach((arm, i) => (arm.rotation.x = swing * SWING.arm * (i ? 1 : -1)));
        // 兩腳併攏的時候最高，張開的時候身體低一點，腳底才踩得到地
        torso.position.y = this.waist - (1 - Math.cos(swing * SWING.leg)) * 0.42;
        torso.rotation.set(0.05 * this.stride, 0, swing * 0.035);
        this.head.rotation.x -= 0.12;
    }

    dispose(): void {
        this.face.dispose();
        drop(this.root);
    }
}

/** 大頭照拍哪裡：鏡頭多窄、往下看多少、人轉多少 */
const CROPS = {
    face: { fov: 22, down: 0.275, turn: 0 },
    body: { fov: 24, down: 0.44, turn: 0 },
    /** 頭頂到肩膀 */
    hair: { fov: 23, down: 0.28, turn: -0.35 },
    cheek: { fov: 13, down: 0.265, turn: 0.18 },
    eyes: { fov: 9, down: 0.235, turn: 0.16 },
    nose: { fov: 9, down: 0.285, turn: 0.55 },
    lips: { fov: 9, down: 0.325, turn: 0.16 },
} as const;
export type Crop = keyof typeof CROPS;

/** 照相館：上一個人先留著，下一張只有五官不同的話重畫臉就能再拍 */
let studio: THREE.Scene | null = null;
let sitter: { person: Person; look: Look | null; px: number } | null = null;

/** 大頭照：榜單、對話泡泡、挑造型用 */
export function portrait(renderer: THREE.WebGLRenderer, who: PersonId | Look, size = 160, crop: Crop = 'face', turn = 0): Promise<string> {
    if (!studio) {
        studio = new THREE.Scene();
        const key = new THREE.DirectionalLight('#fff4e0', 1.9);
        key.position.set(1, 1.6, 2.4);
        studio.add(new THREE.HemisphereLight('#ffffff', '#d9c7ae', 2.4), key);
    }
    const { fov, down, turn: way } = CROPS[crop];
    const px = Math.min(512, Math.round((size * 28) / fov));
    const before = sitter;
    const look = typeof who === 'string' ? null : who;
    if (look && before?.look && before.px === px && sameBody(before.look, look)) {
        before.person.remake(look);
        before.look = look;
    } else {
        before?.person.root.removeFromParent();
        sitter = { person: new Person(who, 'stand', px), look, px };
        sitter.person.tick(0.016, 0.2, false);
    }
    const { person } = sitter!;
    studio.add(person.root);
    person.root.rotation.y = way + turn;
    const at = person.top(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 10);
    cam.position.set(0.35, at.y - 0.27, 1.72);
    cam.lookAt(0, at.y - down, 0);
    const url = snapshot(renderer, studio, cam, size);
    // 上一個人等這張拍完才送走：先走的話顯示卡會把畫法一起丟掉，下一張又要重新準備
    if (before !== sitter) before?.person.dispose();
    return url;
}
/** 門口那隻躺著的土狗 */
export class Dog {
    readonly root = new THREE.Group();
    private readonly tail: THREE.Group;
    private readonly chest: THREE.Group;

    constructor() {
        const fur = '#c98a4b';
        const b = new Batch();
        b.add(pill(0.115, 0.27, 16), fur, { y: 0.115, rx: Math.PI / 2 }, 'matte', (_x, _y, z) => 0.93 + z * 0.3);
        b.add(ball(0.092, 14), '#f0d9b5', { y: 0.075, z: 0.16, s: [1, 0.8, 1] });
        for (const s of [-1, 1]) {
            b.add(pill(0.032, 0.17, 10), fur, { x: s * 0.075, y: 0.036, z: 0.31, rx: Math.PI / 2 });
            b.add(ball(0.036, 10), '#f0d9b5', { x: s * 0.075, y: 0.034, z: 0.42, s: [1, 0.8, 1.2] });
            b.add(pill(0.055, 0.1, 12), fur, { x: s * 0.105, y: 0.075, z: -0.12, rx: 1.1 });
            b.add(pill(0.028, 0.11, 8), fur, { x: s * 0.135, y: 0.03, z: -0.03, rx: Math.PI / 2 });
        }
        this.chest = b.build();
        const h = new Batch();
        h.add(ball(0.098, 20), fur, { s: [1, 0.94, 1] });
        h.add(ball(0.055, 14), '#f0d9b5', { y: -0.028, z: 0.082, s: [0.95, 0.78, 1.2] });
        h.add(ball(0.019, 10), '#17110f', { y: -0.004, z: 0.146, s: [1.2, 0.85, 0.8] }, 'plastic');
        for (const s of [-1, 1]) {
            h.add(new THREE.ConeGeometry(0.036, 0.085, 12), '#a86a33', { x: s * 0.064, y: 0.098, z: -0.012, rz: s * -0.24 });
            // 睡著的眼睛：一條彎線
            h.add(ring(0.0165, 0.0036, 10, Math.PI), '#3a2417', { x: s * 0.042, y: 0.02, z: 0.0865, rz: Math.PI });
        }
        const head = h.build();
        head.position.set(0, 0.125, 0.33);
        head.rotation.set(0.28, 0.35, 0.1);
        const t = new Batch();
        t.add(tube([[0, 0, 0], [0, 0.03, -0.09], [0.06, 0.05, -0.16], [0.13, 0.05, -0.15]], 0.021, 16, 8), fur);
        this.tail = t.build();
        this.tail.position.set(0, 0.1, -0.23);
        this.root.add(this.chest, head, this.tail);
    }

    tick(t: number): void {
        const breath = 1 + Math.sin(t * 1.5) * 0.022;
        this.chest.scale.set(breath, breath, 1);
        const wag = Math.max(0, Math.sin(t * 0.23)) ** 6;
        this.tail.rotation.y = Math.sin(t * 9) * 0.45 * wag;
    }
}
