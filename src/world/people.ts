/** 店裡的人：同一副 Q 版骨架，靠髮型、衣服、配件認人 */
import * as THREE from 'three';
import type { NpcId } from '../engine/game.ts';
import type { Look } from '../engine/look.ts';
import { FLOOR_Y, STOOL_Y } from './layout.ts';
import { Batch, ball, box, chase, cyl, lathe, pill, ring, snapshot, tube } from './kit.ts';
import { EYE_X, EYE_Y, R, TORSO, TORSO_FLAT, apron, cap, curls, face, flowers, glasses, hair, headcloth, helmet, hoop, jersey, schoolHat, type Bodies, type Outfit } from './outfit.ts';
import { outfitOf } from './wardrobe.ts';

export type PersonId = NpcId | 'boss' | 'accountant';

const OUTFITS: Record<PersonId, Outfit> = {
    uncle: {
        skin: '#d99e72', tall: 0.97, wide: 1.06, top: '#f6f5ee', sleeve: 'none', trousers: '#4d5a6b', shoes: '#2f7fd0', mouth: 'smirk', brow: '#dcdcd6',
        dress({ head, body }) {
            // 頭頂光的、兩側白髮、白鬍子
            hair(head, '#eceae2', [[0.112, 0.0, -0.045, 0.42, 0.55, 0.72], [-0.112, 0.0, -0.045, 0.42, 0.55, 0.72], [0, -0.012, -0.115, 0.82, 0.5, 0.42]]);
            head.add(pill(0.014, 0.05, 8), '#eceae2', { y: -0.052, z: 0.16, rz: Math.PI / 2 });
            head.add(box(0.31, 0.04, 0.02, 0.008), '#e8503a', { y: 0.075, z: 0.0, s: [1, 1, 1] }, 'matte');
            head.add(cyl(R * 1.015, R * 1.03, 0.045, 28, true), '#e8503a', { y: 0.068, rx: -0.08 });
            // 汗衫的領口與肩上的毛巾
            body.add(ring(0.082, 0.012, 22), '#dcdacd', { y: 0.365, rx: Math.PI / 2 - 0.25, z: 0.015 });
            body.add(tube([[0.1, 0.18, 0.12], [0.115, 0.32, 0.1], [0.11, 0.38, 0], [0.11, 0.3, -0.12], [0.105, 0.17, -0.14]], 0.03, 22, 8), '#9ed3e6', {});
            body.add(tube([[0.128, 0.19, 0.125], [0.142, 0.325, 0.1], [0.137, 0.385, 0]], 0.0075, 16, 6), '#ffffff', {});
        },
    },
    kid: {
        skin: '#f1c39c', tall: 0.74, wide: 0.88, top: '#ffd23f', sleeve: 'short', trousers: '#2f5fa8', shoes: '#ffffff', mouth: 'open', brow: '#2b1d17',
        dress({ head, body }) {
            hair(head, '#2b1d17', [[0, 0.03, -0.03, 1.05, 0.98, 1.0], [0, 0.075, 0.08, 0.86, 0.36, 0.52]]);
            schoolHat(head);
            hoop(body, 0.24, 0.151, 0.04, '#ffffff');
            hoop(body, 0.17, 0.158, 0.03, '#ff6b4a');
            body.add(box(0.21, 0.25, 0.1, 0.035, 3), '#e2463c', { y: 0.24, z: -0.16 }, 'plastic');
            for (const s of [-1, 1]) body.add(tube([[s * 0.075, 0.36, -0.1], [s * 0.085, 0.37, 0.06], [s * 0.085, 0.22, 0.125], [s * 0.09, 0.13, 0.02]], 0.014, 16, 6), '#b8322a');
        },
    },
    him: {
        skin: '#e8b48a', tall: 1.02, wide: 0.98, top: '#25262c', sleeve: 'short', trousers: '#5b6f96', shoes: '#f0f0f0', mouth: 'smile', brow: '#1d1512',
        dress({ head, body }) {
            hair(head, '#1d1512', [[0, 0.02, -0.035, 1.05, 0.94, 1.0]]);
            cap(head, '#d43f34', '#d43f34', true);
            // 反戴的帽子，瀏海從帽帶下面露出來
            for (const [x, w] of [[-0.05, 0.05], [0.005, 0.042], [0.055, 0.034]] as const) head.add(ball(w, 12), '#1d1512', { x, y: 0.062, z: 0.128, s: [1, 0.5, 0.6], rz: x * 5 }, 'matte');
            body.add(box(0.1, 0.07, 0.012, 0.005), '#ffffff', { y: 0.27, z: 0.122 });
            body.add(ring(0.075, 0.0055, 26), '#e6e6e6', { y: 0.352, rx: Math.PI / 2 - 0.35, z: 0.02 }, 'metal');
        },
    },
    her: {
        skin: '#f6cfae', tall: 0.94, wide: 0.9, top: '#ff9ab8', sleeve: 'short', trousers: '#f4efe6', shoes: '#ff7ba4', mouth: 'smile', brow: '#4a2a1c',
        dress({ head, body }) {
            hair(head, '#5a3220', [[0, 0.028, -0.032, 1.09, 1.03, 1.04], [0.078, 0.07, 0.075, 0.55, 0.52, 0.6], [-0.06, 0.082, 0.085, 0.62, 0.42, 0.52]]);
            for (const s of [-1, 1]) head.add(tube([[s * 0.145, 0.02, 0.0], [s * 0.172, -0.1, 0.02], [s * 0.15, -0.22, 0.03], [s * 0.165, -0.3, 0.045]], 0.037, 16, 9), '#5a3220');
            hair(head, '#5a3220', [[0, -0.13, -0.09, 0.95, 0.85, 0.5]]);
            for (const s of [-1, 1]) head.add(ball(0.027, 10), '#ff4d7d', { x: 0.13 + s * 0.026, y: 0.115, z: 0.055, s: [1, 0.8, 0.6] }, 'plastic');
            head.add(ball(0.012, 8), '#ffd23f', { x: 0.13, y: 0.115, z: 0.07 }, 'plastic');
            hoop(body, 0.115, 0.165, 0.03, '#ffffff');
        },
    },
    pro: {
        skin: '#cf9468', tall: 1.04, wide: 1, top: '#1747a8', sleeve: 'short', trousers: '#23252d', shoes: '#ff7a1a', mouth: 'flat', brow: '#17110f',
        dress({ head, body }) {
            hair(head, '#17110f', [[0, 0.022, -0.035, 1.04, 0.94, 0.99]]);
            cap(head, '#ff7a1a', '#17110f');
            // 帽簷上的偏光鏡
            for (const s of [-1, 1]) head.add(box(0.075, 0.042, 0.016, 0.014, 3), '#39d6c6', { x: s * 0.044, y: 0.125, z: 0.168, rx: -0.5, ry: s * 0.24 }, 'plastic');
            jersey(body, '#ff7a1a');
        },
    },
    rider: {
        skin: '#dba57a', tall: 1, wide: 1.02, top: '#f0b41c', sleeve: 'long', trousers: '#2a2c33', shoes: '#33363d', mouth: 'open', brow: '#211713',
        dress({ head, body }) {
            hair(head, '#211713', [[0, 0.0, -0.03, 1.02, 0.95, 0.98]]);
            helmet(head, '#2c2f38', '#f0b41c');
            hoop(body, 0.2, 0.162, 0.03, '#e9edf0', 'metal');
            body.add(box(0.012, 0.28, 0.01, 0.002), '#2c2f38', { y: 0.22, z: 0.13 });
        },
    },
    teacher: {
        skin: '#cf9870', tall: 1.03, wide: 1.04, top: '#d8362c', sleeve: 'long', trousers: '#d8362c', shoes: '#ffffff', mouth: 'flat', brow: '#8f8f8b',
        dress({ head, body }) {
            hair(head, '#8f8f8b', [[0, 0.045, -0.04, 1.03, 0.92, 0.96], [0, 0.118, 0.055, 0.8, 0.32, 0.6]]);
            for (const s of [-1, 1]) body.add(tube([[s * 0.152, 0.1, 0.01], [s * 0.147, 0.23, 0.012], [s * 0.115, 0.34, 0.01]], 0.009, 14, 6), '#ffffff');
            body.add(tube([[0.06, 0.37, 0.07], [0.045, 0.27, 0.132], [0, 0.2, 0.145], [-0.045, 0.27, 0.132], [-0.06, 0.37, 0.07]], 0.005, 20, 6), '#ffd23f');
            body.add(box(0.045, 0.026, 0.024, 0.008), '#dfe6e6', { y: 0.19, z: 0.152 }, 'metal');
        },
    },
    chef: {
        skin: '#dca377', tall: 0.99, wide: 1.2, top: '#f7f7f2', sleeve: 'short', trousers: '#2b2d35', shoes: '#26262a', mouth: 'smile', brow: '#1a1310',
        dress({ head, body }) {
            hair(head, '#1a1310', [[0, 0.02, -0.035, 1.03, 0.94, 0.98]]);
            headcloth(head);
            head.add(pill(0.01, 0.045, 6), '#1a1310', { y: -0.1, z: 0.138, rz: Math.PI / 2 });
            apron(body, '#2a3b57');
        },
    },
    accountant: {
        skin: '#ecc39d', tall: 1, wide: 0.94, top: '#eef3fa', sleeve: 'long', trousers: '#3b4256', shoes: '#26262a', mouth: 'flat', brow: '#2a211e',
        dress({ head, body }) {
            hair(head, '#2a211e', [[0.05, 0.05, -0.035, 0.98, 0.94, 0.98], [-0.035, 0.112, 0.06, 0.92, 0.34, 0.58]]);
            glasses(head, '#23262f');
            body.add(box(0.032, 0.2, 0.012, 0.005), '#b3202a', { y: 0.235, z: 0.136, rx: -0.12 });
            body.add(box(0.036, 0.034, 0.016, 0.006), '#8d1820', { y: 0.345, z: 0.1 });
            for (const s of [-1, 1]) body.add(box(0.06, 0.03, 0.04, 0.008), '#ffffff', { x: s * 0.042, y: 0.362, z: 0.076, rz: s * -0.45, rx: 0.5 });
            body.add(box(0.045, 0.05, 0.012, 0.004), '#dfe8f4', { x: 0.075, y: 0.26, z: 0.118, ry: 0.5 });
            body.add(cyl(0.0045, 0.0045, 0.06, 6), '#2f7fd0', { x: 0.078, y: 0.285, z: 0.126 }, 'plastic');
        },
    },
    boss: {
        skin: '#d8a075', tall: 1.06, wide: 1.2, top: '#1f8f8a', sleeve: 'short', trousers: '#3a3f4a', shoes: '#e2463c', mouth: 'smile', brow: '#231712',
        dress({ head, body }) {
            // 電棒燙、墨鏡架頭上、金項鍊、花襯衫
            curls(head, '#231712');
            glasses(head, '#c79a3a', '#3a2a18', 0.125);
            head.add(pill(0.0115, 0.055, 6), '#231712', { y: -0.05, z: 0.161, rz: Math.PI / 2 });
            flowers(body, '#1f8f8a', ['#ff6b4a', '#ffd23f', '#ffffff']);
            body.add(ring(0.092, 0.0095, 28), '#ffc93c', { y: 0.342, rx: Math.PI / 2 - 0.45, z: 0.03 }, 'metal');
            body.add(box(0.03, 0.035, 0.01, 0.004), '#ffc93c', { y: 0.292, z: 0.124 }, 'metal');
        },
    },
};

export class Person {
    readonly root = new THREE.Group();
    readonly id: PersonId | 'me';
    private readonly head: THREE.Group;
    private readonly torso: THREE.Group;
    private readonly arms: THREE.Group;
    private readonly lids: THREE.Group;
    private readonly catch: THREE.Group;
    private readonly phase: number;
    private pull = 0;
    private look = 0;
    private nod = 0;
    private wantLook = 0;
    private nextLook = 0;
    private blink = 2;
    /** 講話、驚訝：頭一直點 */
    talk = 0;

    /** 店裡的人給代號，玩家自己給長相 */
    constructor(who: PersonId | Look, standing = false) {
        const id = (this.id = typeof who === 'string' ? who : 'me');
        const o = typeof who === 'string' ? OUTFITS[who] : outfitOf(who);
        this.phase = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
        const parts: Bodies = { head: new Batch(), body: new Batch() };
        const { head, body } = parts;
        const skin = (_x: number, y: number) => 0.97 + y * 0.25;

        // 頭
        head.add(ball(R, 30), o.skin, { s: [1, 0.96, 0.98] }, 'skin', skin);
        for (const s of [-1, 1]) head.add(ball(0.036, 12), o.skin, { x: s * 0.162, y: -0.008, z: -0.005, s: [0.5, 1, 0.8] }, 'skin', () => 0.94);
        const lid = face(head, o);
        // 身體
        body.add(lathe([[0, 0], ...TORSO, [0, 0.39]], 26), o.top, { s: [1, 1, TORSO_FLAT] }, 'matte', (_x, y) => 0.8 + y * 0.62);
        body.add(cyl(0.052, 0.058, 0.09, 14), o.skin, { y: 0.4 }, 'skin', () => 0.86);
        body.add(lathe([[0, 0], [0.14, 0], [0.168, 0.05], [0.16, 0.1], [0, 0.1]], 22), o.trousers, { y: -0.045, s: [1, 1, 0.88] });
        for (const s of [-1, 1]) {
            if (standing) {
                body.add(pill(0.066, 0.36, 12), o.trousers, { x: s * 0.078, y: -0.25 });
                body.add(box(0.095, 0.06, 0.19, 0.028, 3), o.shoes, { x: s * 0.08, y: -0.49, z: 0.03 }, 'plastic');
            } else {
                body.add(pill(0.064, 0.2, 12), o.trousers, { x: s * 0.088, y: 0.03, z: 0.14, rx: Math.PI / 2 - 0.05, ry: s * 0.12 });
                body.add(pill(0.048, 0.24, 12), id === 'uncle' ? o.skin : o.trousers, { x: s * 0.104, y: -0.17, z: 0.255 });
                body.add(box(0.086, 0.052, 0.175, 0.024, 3), o.shoes, { x: s * 0.106, y: -0.365, z: 0.29 }, 'plastic');
            }
        }
        // 手：袖子到哪裡、皮膚到哪裡
        const arms = new Batch();
        for (const s of [-1, 1]) {
            const shoulder: [number, number, number] = [s * 0.142, 0.315, 0];
            const elbow: [number, number, number] = standing ? [s * 0.215, 0.17, 0.05] : [s * 0.198, 0.165, 0.09];
            const hand: [number, number, number] = standing ? [s * 0.12, 0.105, 0.225] : s > 0 ? [0.045, 0.165, 0.27] : [-0.04, 0.13, 0.215];
            const cloth = o.sleeve === 'none' ? o.skin : o.top;
            arms.add(ball(0.054, 14), cloth, { x: shoulder[0] * 0.94, y: shoulder[1] - 0.012, z: shoulder[2] }, 'matte', () => 0.96);
            arms.add(tube([shoulder, [s * 0.19, 0.25, 0.03], elbow], 0.043, 12, 10), cloth, {}, 'matte');
            arms.add(tube([elbow, [(elbow[0] + hand[0]) / 2 + s * 0.012, (elbow[1] + hand[1]) / 2 - 0.012, (elbow[2] + hand[2]) / 2 + 0.01], hand], 0.034, 12, 10), o.sleeve === 'long' ? o.top : o.skin, {}, o.sleeve === 'long' ? 'matte' : 'skin');
            arms.add(ball(0.04, 14), o.skin, { x: hand[0], y: hand[1], z: hand[2] }, 'skin');
        }

        o.dress(parts);
        this.head = head.build();
        this.torso = new THREE.Group();
        this.torso.add(body.build());
        this.arms = arms.build();
        this.head.position.y = 0.55;
        this.torso.add(this.head, this.arms);

        // 眨眼：一片膚色蓋下來
        const lids = new Batch();
        if (lid) for (const s of [-1, 1]) lids.add(ball(0.0265 * lid, 12), o.skin, { x: s * EYE_X * (o.face?.eyeGap ?? 1), y: EYE_Y, z: 0.1465, s: [1, 1.22, 0.62] }, 'skin', () => 0.93);
        this.lids = lids.build(false);
        this.lids.visible = false;
        this.head.add(this.lids);

        // 竿子與釣上來的那隻
        this.catch = new THREE.Group();
        if (!standing) {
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

        this.torso.position.y = standing ? FLOOR_Y + 0.52 * o.tall : STOOL_Y + 0.045;
        this.torso.scale.set(o.tall * o.wide, o.tall, o.tall * (0.5 + o.wide / 2));
        // 胖瘦只影響身體，頭不要跟著變形
        this.head.scale.set(1 / o.wide, 1, 1 / (0.5 + o.wide / 2));
        if (id === 'kid') this.head.scale.multiplyScalar(1.16);
        if (o.face) this.head.scale.multiply(new THREE.Vector3(o.face.w, o.face.h, 1));
        this.root.add(this.torso);
    }

    /** 頭頂在哪裡（世界座標），對話泡泡用 */
    top(out: THREE.Vector3): THREE.Vector3 {
        return this.head.getWorldPosition(out).add(new THREE.Vector3(0, 0.26, 0));
    }

    tick(dt: number, t: number, pulling: boolean): void {
        const p = t + this.phase;
        this.pull = chase(this.pull, pulling ? 1 : 0, pulling ? 7 : 4, dt);
        this.nextLook -= dt;
        if (this.nextLook <= 0) {
            this.wantLook = Math.sin(p * 7.3) * 0.55;
            this.nextLook = 2.5 + (Math.sin(p * 3.1) + 1) * 2.6;
        }
        this.look = chase(this.look, this.wantLook * (1 - this.pull), 3.2, dt);
        this.nod = chase(this.nod, this.talk > 0 ? 1 : 0, 8, dt);
        this.talk = Math.max(0, this.talk - dt);
        this.head.rotation.set(0.14 - this.pull * 0.25 + Math.sin(p * 1.3) * 0.02 + this.nod * Math.sin(t * 15) * 0.055, this.look, Math.sin(p * 0.7) * 0.03 + this.nod * Math.sin(t * 6) * 0.05);
        this.torso.rotation.x = 0.05 - this.pull * 0.13;
        this.arms.position.y = Math.sin(p * 1.6) * 0.0035;
        this.arms.rotation.x = -this.pull * 0.42 + Math.sin(p * 0.9) * 0.008;
        this.catch.visible = this.pull > 0.4;
        if (this.catch.visible) this.catch.rotation.set(this.arms.rotation.x * -1 + Math.sin(t * 17) * 0.12, 0, Math.sin(t * 13) * 0.22);
        this.blink -= dt;
        if (this.blink < 0) this.blink = 2.2 + ((Math.sin(p * 11) + 1) * 2);
        this.lids.visible = this.blink < 0.11;
    }

    dispose(): void {
        this.root.traverse((o) => {
            if (o instanceof THREE.Mesh) o.geometry.dispose();
        });
        this.root.removeFromParent();
    }
}

/** 大頭照：榜單、對話泡泡、挑造型用。`body` 是拍到腰的 */
export function portrait(renderer: THREE.WebGLRenderer, who: PersonId | Look, size = 160, crop: 'face' | 'body' = 'face'): string {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#d9c7ae', 2.4));
    const key = new THREE.DirectionalLight('#fff4e0', 1.9);
    key.position.set(1, 1.6, 2.4);
    scene.add(key);
    const person = new Person(who, true);
    scene.add(person.root);
    person.tick(0.016, 0.2, false);
    const at = person.top(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(crop === 'face' ? 22 : 24, 1, 0.1, 10);
    cam.position.set(at.x + 0.35, at.y - 0.27, 1.72);
    cam.lookAt(at.x, at.y - (crop === 'face' ? 0.275 : 0.44), 0);
    const url = snapshot(renderer, scene, cam, size);
    person.dispose();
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
