/** 客人被你的線煩到：站起來唸你一句，拿著竿子走去坐別的位子。起身、坐下照真人影片：身體先往前傾才站得起來，前後大約一秒 */
import * as THREE from 'three';
import type { NpcId } from '../engine/game.ts';
import type { Seat } from '../engine/pool.ts';
import { STOOL_SLIDE_M, seatWay, type Spot } from './floor.ts';
import { blob, chase, smooth01 } from './kit.ts';
import { FLOOR_Y } from './layout.ts';
import { Person, poleStick, type Gesture } from './people.ts';

type Act = 'off' | 'rise' | 'talk' | 'walk' | 'greet' | 'sit' | 'settle';
/** 往前傾、站直；走到了看你一眼；坐下；坐下以後直起身子 */
const SECS = { lean: 0.42, up: 0.45, greet: 1.7, down: 0.6, settle: 0.4 } as const;
/** 椅子：身體往前傾到一半開始往後頂，花幾秒；走到旁邊的時候拉開，花幾秒；屁股一碰到就挪回原位 */
const SLIDE = { from: 0.5, push: 0.28, pull: 0.3, tuck: 0.25 } as const;
const BOW = 0.48;
/** 正要站起來的時候，腿剩幾成長 */
const CROUCH = 0.84;
/** 走得再遠也不要走超過幾秒 */
const MOST_S = 8.5;
const TURN_RATE = 9;

/** 竿子扛在右手，左手空著比劃 */
const CARRY = [0.95, 0.12] as const;
const wave = (t: number, per: number) => Math.sin(t * per);
const only = (left: (t: number) => readonly [number, number]): Gesture => (t) => [CARRY, left(t)];
const rest = only(() => [0, 0.05]);
/** 身體往前傾的時候拿竿子的手跟著收回來，不然手和竿子會插進池壁 */
const bowed = (lean: number): Gesture => () => [[CARRY[0] - lean * 0.9, CARRY[1]], [lean * 0.3, 0.05]];

/** 每個人的樣子：走多快、講話時比什麼、走開那幾步比什麼、坐下之前比什麼；`hop` 氣到跳腳 */
interface Manner {
    pace: number;
    talk: Gesture;
    leave: Gesture;
    greet: Gesture;
    hop?: number;
}
const MANNERS: Partial<Record<NpcId, Manner>> = {
    // 指著你一直跳，用跑的，到了對面揮手氣你
    kid: { pace: 2.5, hop: 0.055, talk: only((t) => [1.5 + wave(t, 15) * 0.16, 0]), leave: only((t) => [0.5, 0.4 + wave(t, 12) * 0.2]), greet: only((t) => [2.7, 0.35 + wave(t, 13) * 0.35]) },
    // 手一揮算了，慢慢走；坐下之前指指自己的眼睛再指你
    pro: { pace: 1.7, talk: only((t) => [0.75 + wave(t, 5) * 0.1, 0.75 + wave(t, 5) * 0.35]), leave: rest, greet: only((t) => (t % 1.1 < 0.5 ? [2.45, -0.35] : [1.5, 0])) },
    // 伸手「請」，邊走邊揮手，到了比個敬禮
    rider: { pace: 2.3, talk: only((t) => [1.05, 0.55 + wave(t, 3.5) * 0.18]), leave: only((t) => [2.5, 0.45 + wave(t, 12) * 0.3]), greet: only((t) => (t % 1.7 < 0.85 ? [2.5, -0.2] : [1.9, 0.25])) },
    // 手指頭點著唸，到了再點兩下
    teacher: { pace: 1.9, talk: only((t) => [1.95 + wave(t, 9) * 0.26, 0.05]), leave: rest, greet: only((t) => [1.6 + Math.max(0, wave(t, 9)) * 0.35, 0]) },
    // 兩手一攤，走開搖搖手，到了拍拍肚子
    chef: { pace: 1.6, talk: (t) => [[1.0, 0.45 + wave(t, 4) * 0.12], [0.9, 0.85 + wave(t, 4) * 0.12]], leave: only((t) => [1.3, 0.35 + wave(t, 10) * 0.3]), greet: only((t) => [0.72 + wave(t, 11) * 0.1, -0.55]) },
};
export const walks = (id: string): id is NpcId => id in MANNERS;

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Mover {
    readonly root = new THREE.Group();
    /** 把椅子往後挪幾公尺 */
    onStool: (seat: Seat, back: number) => void = () => {};
    /** 坐下了 */
    onSat: (id: NpcId, seat: Seat) => void = () => {};
    private readonly bodies = new Map<NpcId, Person>();
    private readonly shade = blob(0.26, 0.26, 0.55);
    private act: Act = 'off';
    private age = 0;
    private id: NpcId | null = null;
    private sitter: Person | null = null;
    private from: Seat | null = null;
    private to: Seat | null = null;
    /** 要去坐的那張拉開多少了，0 到 1 */
    private pulled = 0;
    private way: Spot[] = [];
    private pace = 0;
    private face = 0;
    /** 他在看誰：玩家的眼睛 */
    private readonly you = new THREE.Vector3();

    constructor() {
        this.shade.position.y = FLOOR_Y + 0.008;
        this.shade.visible = false;
        this.root.add(this.shade);
    }

    /** 會走路的身體先捏好。同一個人的臉跟坐著的共用 */
    prepare(id: NpcId, twin: Person): Person {
        const body = new Person(id, 'walk', undefined, twin);
        const stick = poleStick();
        // 手掌的位置，竿子往後斜靠在肩膀上
        stick.position.set(-0.08, -0.21, 0.06);
        stick.rotation.set(CARRY[0] - 0.3, 0, 0.1);
        body.hands[0]!.add(stick);
        body.gaze = 0.4;
        // 影子是一次畫好的，走來走去的人不能留在裡面
        body.root.traverse((o) => (o.castShadow = false));
        body.root.visible = false;
        this.bodies.set(id, body);
        this.root.add(body.root);
        return body;
    }
    has(id: NpcId): boolean {
        return this.bodies.has(id);
    }
    drop(id: NpcId): void {
        if (this.id === id) this.stop();
        this.bodies.get(id)?.dispose();
        this.bodies.delete(id);
    }

    /** 現在是誰、站著的那個身體 */
    get who(): NpcId | null {
        return this.id;
    }
    get body(): Person | null {
        return this.id && this.act !== 'off' && this.act !== 'settle' && !(this.act === 'rise' && this.age < SECS.lean) ? this.bodies.get(this.id)! : null;
    }

    start(id: NpcId, sitter: Person, from: Seat, to: Seat, you: THREE.Vector3): void {
        this.stop();
        const way = seatWay(from, to);
        this.tidy();
        Object.assign(this, { id, sitter, from, to, pulled: 0 });
        this.way = way.slice(1);
        this.you.copy(you);
        this.face = sitter.root.rotation.y;
        const far = way.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - way[i - 1]!.x, p.z - way[i - 1]!.z) : 0), 0);
        this.pace = Math.max(MANNERS[id]!.pace, far / MOST_S);
        const body = this.bodies.get(id)!;
        body.root.position.set(way[0]!.x, 0, way[0]!.z);
        body.gesture = rest;
        body.talk = 0;
        sitter.watch(you, 2);
        this.turnTo('rise');
    }
    /** 唸完了，走 */
    leave(): void {
        if (this.act === 'rise' || this.act === 'talk') this.turnTo('walk');
    }
    /** 沒人在看了，直接坐好 */
    finish(): void {
        const { id, to } = this;
        if (!id || !to) {
            this.tidy();
            return;
        }
        const sat = this.act === 'settle';
        this.stop();
        this.onStool(to, 0);
        this.tidy();
        if (!sat) this.onSat(id, to);
    }
    /** 空著的那張還擺在後面，靠回去。沒人扶著，所以要趁看不到的時候 */
    tidy(): void {
        if (this.from) this.onStool(this.from, 0);
        this.from = null;
    }
    /** 人走了，還沒靠回去的椅子 */
    get astray(): Seat | null {
        return this.act === 'off' ? this.from : null;
    }
    stop(): void {
        const { id, sitter } = this;
        if (!id) return;
        this.bodies.get(id)!.root.visible = this.shade.visible = false;
        sitter!.lean = 0;
        sitter!.root.visible = true;
        this.id = this.sitter = this.to = null;
        this.turnTo('off');
    }
    private turnTo(act: Act): void {
        this.act = act;
        this.age = 0;
    }

    tick(dt: number, t: number): void {
        const { id, sitter } = this;
        if (!id) return;
        this.age += dt;
        const body = this.bodies.get(id)!;
        const manner = MANNERS[id]!;
        const at = body.root.position;
        let want = this.face;
        let gone = 0;
        let hop = 0;
        const toYou = Math.atan2(this.you.x - at.x, this.you.z - at.z);
        switch (this.act) {
            case 'rise': {
                const k = this.age / SECS.lean;
                this.onStool(this.from!, STOOL_SLIDE_M * smooth01((this.age - SECS.lean * SLIDE.from) / SLIDE.push));
                if (k < 1) {
                    sitter!.lean = BOW * smooth01(k);
                    return;
                }
                const up = smooth01((this.age - SECS.lean) / SECS.up);
                this.show(body, sitter!);
                body.lean = BOW * (1 - up);
                body.gesture = bowed(body.lean);
                if (up < 0.85) body.strike();
                body.knees = CROUCH + (1 - CROUCH) * up;
                // 先直起身子再轉：彎著腰轉，竿子會掃過池壁
                if (up > 0.85) want = toYou;
                if (this.age >= SECS.lean + SECS.up) this.turnTo('talk');
                break;
            }
            case 'talk':
                want = toYou;
                body.gesture = manner.talk;
                hop = Math.abs(Math.sin(this.age * 9)) * (manner.hop ?? 0);
                break;
            case 'walk': {
                this.show(body, sitter!);
                this.onStool(this.from!, STOOL_SLIDE_M);
                // 剩兩段路：繞到椅子旁邊、站到它前面
                if (this.way.length <= 2) this.pull(dt);
                body.lean = chase(body.lean, 0, 10, dt);
                body.knees = chase(body.knees, 1, 10, dt);
                body.gesture = this.age < 1.6 ? manner.leave : rest;
                const ahead = this.way[0];
                if (ahead) want = Math.atan2(ahead.x - at.x, ahead.z - at.z);
                // 先轉過去再邁開
                const off = Math.abs(angle(want - this.face));
                gone = this.stride(at, this.pace * dt * Math.max(0.15, 1 - off / 1.8));
                if (!this.way.length) this.turnTo('greet');
                break;
            }
            case 'greet':
                want = toYou;
                this.pull(dt);
                body.gesture = this.age > 0.25 ? manner.greet : rest;
                if (this.age >= SECS.greet) this.turnTo('sit');
                break;
            case 'sit': {
                const k = Math.min(1, this.age / SECS.down);
                want = this.to!.yaw + Math.PI;
                body.lean = BOW * smooth01(k);
                body.gesture = bowed(body.lean);
                body.knees = 1 - (1 - CROUCH) * smooth01(k);
                if (k < 1) break;
                body.root.visible = this.shade.visible = false;
                sitter!.root.visible = true;
                sitter!.lean = BOW;
                this.turnTo('settle');
                this.onSat(id, this.to!);
                return;
            }
            case 'settle': {
                // 坐著把椅子往前挪
                const k = smooth01(Math.min(1, this.age / SECS.settle));
                sitter!.lean = BOW * (1 - k);
                this.onStool(this.to!, STOOL_SLIDE_M * (1 - Math.min(1, this.age / SLIDE.tuck)) ** 2);
                if (k === 1) {
                    this.stop();
                    this.onShade();
                }
                return;
            }
        }
        this.face += angle(want - this.face) * (1 - Math.exp(-TURN_RATE * dt));
        body.pace = dt > 0 ? gone / dt : 0;
        at.y = hop;
        body.root.rotation.y = this.face;
        if (this.act === 'talk' || this.act === 'greet') body.watch(this.you, 0.3);
        body.tick(dt, t, false);
        this.shade.position.x = at.x;
        this.shade.position.z = at.z;
    }
    private pull(dt: number): void {
        this.pulled = Math.min(1, this.pulled + dt / SLIDE.pull);
        this.onStool(this.to!, STOOL_SLIDE_M * smooth01(this.pulled));
    }
    private show(body: Person, sitter: Person): void {
        if (body.root.visible) return;
        body.root.visible = this.shade.visible = true;
        sitter.root.visible = false;
        sitter.lean = 0;
        this.onShade();
    }
    /** 影子要重畫：坐著的人站起來了、椅子挪好了 */
    onShade: () => void = () => {};
    private stride(at: Spot, far: number): number {
        let left = far;
        while (this.way.length && left > 0) {
            const next = this.way[0]!;
            const [dx, dz] = [next.x - at.x, next.z - at.z];
            const gap = Math.hypot(dx, dz);
            const k = gap > left ? left / gap : 1;
            at.x += dx * k;
            at.z += dz * k;
            left -= gap;
            if (k === 1) this.way.shift();
        }
        return far;
    }
}
