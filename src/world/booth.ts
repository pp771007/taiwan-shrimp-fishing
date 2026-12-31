/** 店門口的大頭貼機：挑造型時自己站在布幕前面。跟店裡是分開的一小景，不用陪著算整間店 */
import * as THREE from 'three';
import type { Look } from '../engine/look.ts';
import { advance, chase, matte, paint, type Work } from './kit.ts';
import { Person } from './people.ts';

/** 站著的人頭頂多高 */
const HEAD_TOP = 0.83;
const CURTAIN = { w: 5, h: 4.8, folds: 46, depth: 0.028 };
/** 挑哪裡就湊近看哪裡：鏡頭離多遠、看多低（從頭頂往下算）、多窄、人側過去多少 */
const SHOTS = {
    face: { dist: 1.72, down: 0.27, fov: 23, turn: 0 },
    eyes: { dist: 1.6, down: 0.25, fov: 17, turn: 0 },
    lips: { dist: 1.6, down: 0.285, fov: 18, turn: 0 },
    hair: { dist: 1.75, down: 0.29, fov: 28, turn: -0.42 },
    body: { dist: 1.9, down: 0.4, fov: 34, turn: 0 },
    legs: { dist: 2.3, down: 0.93, fov: 27, turn: -0.35 },
    feet: { dist: 1.9, down: 1.17, fov: 18, turn: -0.55 },
    hands: { dist: 1.8, down: 0.66, fov: 26, turn: -0.2 },
} as const;
export type Shot = keyof typeof SHOTS;

function curtain(): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(CURTAIN.w, CURTAIN.h, 220, 1);
    const at = geo.attributes.position as THREE.BufferAttribute;
    const wave = (x: number) => Math.sin(x * CURTAIN.folds / 2) + 0.35 * Math.sin(x * CURTAIN.folds * 0.81 + 1);
    for (let i = 0; i < at.count; i++) at.setZ(i, wave(at.getX(i)) * CURTAIN.depth);
    geo.computeVertexNormals();
    // 凹進去的摺子暗一點
    paint(geo, '#3f86cf', (x) => 0.86 + wave(x) * 0.13);
    const mesh = new THREE.Mesh(geo, matte({ vertexColors: true }));
    mesh.position.set(0, 0, -0.95);
    return mesh;
}

export class Booth {
    readonly scene = new THREE.Scene();
    readonly camera = new THREE.PerspectiveCamera(SHOTS.face.fov, 1, 0.1, 12);
    shot: Shot = 'face';
    /** 沒被面板蓋到的那一塊；人要站在它正中間 */
    readonly stage = { x: 0, y: 0, w: 1, h: 1 };
    private person: Person | null = null;
    /** 身上這一套、正在做的、做完接著要做的。一件分好幾格做，全部做好才穿上，慢的手機才不會頓 */
    private worn = '';
    private making: { look: Look; smooth: boolean; work: Work } | null = null;
    private next: { look: Look; smooth: boolean } | null = null;
    /** 這一格剛換好 */
    private fresh = false;
    /** 沒有人在挑造型。人留著，下次進來不用重捏 */
    private away = true;
    private turn = 0;
    private spin = 0;
    private rest = 0;
    private readonly now = { dist: 1.72, down: 0.27, fov: 23 };
    /** 換了東西，身體彈一下 */
    private bounce = 0;

    constructor(env: THREE.Texture) {
        this.scene.background = new THREE.Color('#2c6cb3');
        this.scene.environment = env;
        this.scene.environmentIntensity = 0.35;
        const key = new THREE.DirectionalLight('#fff4e2', 2.1);
        key.position.set(1.2, 1.9, 2.6);
        const rim = new THREE.DirectionalLight('#ffd9ee', 0.9);
        rim.position.set(-2, 1.4, -0.4);
        this.scene.add(new THREE.HemisphereLight('#ffffff', '#dccbb0', 2.1), key, rim, curtain());
    }

    /** `smooth`：拉桿正在拉，不要每一下都彈 */
    wear(look: Look, smooth = false): void {
        const { person, away } = this;
        this.away = false;
        if (!person) this.make(look);
        else {
            const same = JSON.stringify(look) === (this.making ? JSON.stringify(this.making.look) : this.worn);
            this.next = same ? null : { look, smooth: smooth || away };
            // 剛走進來，不要先看到上次試穿的樣子
            if (away) person.root.visible = !this.next && !this.making;
        }
    }
    /** 開店前先捏好一個站著等，第一次走進來才不會頓 */
    make(look: Look): void {
        this.person = new Person(look, 'stand');
        this.person.gaze = 0.2;
        this.worn = JSON.stringify(look);
        this.scene.add(this.person.root);
    }
    /** 正在換，或這一格剛換好 */
    get changing(): boolean {
        return this.next !== null || this.making !== null || this.fresh;
    }
    private change(person: Person): void {
        this.fresh = false;
        if (!this.making && this.next) {
            this.making = { ...this.next, work: person.wearing(this.next.look) };
            this.next = null;
        }
        if (!this.making || !advance(this.making.work)) return;
        const { look, smooth } = this.making;
        this.making = null;
        this.fresh = true;
        if (!this.next) person.root.visible = true;
        this.worn = JSON.stringify(look);
        if (!smooth) this.bounce = 1;
    }

    drag(dx: number): void {
        this.turn += dx * 0.011;
        this.spin = dx * 0.011 * 30;
        this.rest = 0;
    }

    clear(): void {
        this.next = null;
        this.away = true;
        this.turn = 0;
    }

    render(renderer: THREE.WebGLRenderer, dt: number, t: number, width: number, height: number): void {
        const { person, camera, stage, now } = this;
        if (!person) return;
        this.change(person);
        // 轉完放著，過一下自己轉回正面
        this.spin *= Math.exp(-dt * 4);
        this.turn += this.spin * dt;
        this.rest += dt;
        const want = SHOTS[this.shot];
        if (this.rest > 1.6) this.turn = chase(this.turn, Math.round(this.turn / (Math.PI * 2)) * Math.PI * 2 + want.turn, 3, dt);
        this.bounce = Math.max(0, this.bounce - dt * 3.4);
        person.tick(dt, t, false);
        const squash = Math.sin(this.bounce * Math.PI * 2) * this.bounce * 0.035;
        person.root.scale.set(1 - squash, 1 + squash, 1 - squash);
        person.root.rotation.y = this.turn + Math.sin(t * 0.6) * 0.07;

        now.dist = chase(now.dist, want.dist, 7, dt);
        now.down = chase(now.down, want.down, 7, dt);
        now.fov = chase(now.fov, want.fov, 7, dt);
        const top = HEAD_TOP;
        // 鏡頭放在下巴的高度，帽簷才不會蓋住眼睛
        camera.position.set(0.12, top - now.down - 0.07, now.dist);
        camera.lookAt(0, top - now.down, 0);
        // 那一塊比較窄的時候拉遠，手肘才不會被切掉
        const aspect = stage.w / stage.h;
        camera.fov = now.fov * Math.max(1, 0.86 / aspect);
        camera.aspect = aspect;
        camera.setViewOffset(stage.w, stage.h, -stage.x, -stage.y, width, height);
        renderer.render(this.scene, camera);
    }
}
