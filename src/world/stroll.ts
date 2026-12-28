/** 選位子：自己在店裡走。搖桿或點地上走路，拖著轉鏡頭，兩指（滾輪）拉近拉遠，走到空椅子旁邊就能坐 */
import * as THREE from 'three';
import type { Look } from '../engine/look.ts';
import { POOL, SEATS, type Seat } from '../engine/pool.ts';
import { START, clear, retreat, route, standBehind, type Spot } from './floor.ts';
import { blob, canvasTexture, chase, lerp, smooth01 } from './kit.ts';
import { FLOOR_Y, GRILL, MIRROR, RIM_TOP, RIM_W, ROLL, STOOL_Y } from './layout.ts';
import { Person } from './people.ts';
import { FONT } from './signs.ts';

const DEG = Math.PI / 180;
/** 剛站起來的樣子：斜上方看著自己的背後 */
const HOME = { pitch: 17 * DEG, dist: 3.1 };
/** `up`：湊到牆邊用自己的眼睛看，要抬得起頭看高處的海報 */
const PITCH = { min: -24 * DEG, up: -52 * DEG, max: 58 * DEG };
/** 拉到最近就是從自己的眼睛看出去，牆上的字才湊得過去看 */
const DIST = { min: 0.15, max: 4.8 };
/** 手指滑一點，畫面正中央的景物移幾點。照景物算，直拿、橫拿、電腦轉起來才一樣快；照螢幕高度算的話，直拿只有橫拿的一半 */
const SCENE_PER_FINGER = 4;
/** 上下轉得比左右慢（Roblox 的觸控也差不多這個比例）：拇指是斜著滑的，不要左右轉的時候一直帶到抬頭低頭 */
const PITCH_SHARE = 0.65;
/** 鏡頭跟著人走的快慢（退到平常那麼遠的時候；靠得越近跟得越緊）。直拿左右很窄，慢了的話人會跑到畫面邊邊，前面反而看不到 */
const FOLLOW_RATE = 12;
const EASE_RATE = 14;
/** 離開擋住鏡頭的東西以後，退回去的快慢 */
const BACK_RATE = 9;
const WHEEL_STEP = 0.0012;
/** 一秒走幾公尺：從櫃台到最遠的椅子五秒左右 */
const PACE = 2.3;
const FACE_RATE = 13;
/** 看著自己的胸口；拉近了就換成眼睛的高度 */
const CHEST_Y = FLOOR_Y + 0.84;
const EYE_Y = FLOOR_Y + 1.16;
/** 背後是牆、鏡頭退不開的時候，抬高這麼多從頭頂上看出去。走道窄，面向池子走都是這樣，不抬高的話整個畫面都是後腦勺 */
const OVER_M = 0.34;
/** 鏡頭離自己這麼近就不畫自己，不然整個畫面都是後腦勺 */
const HIDE_M = 0.8;
/** 鏡頭最低、最高到哪裡：不鑽地板、退到池子上方時不泡進水裡、不撞日光燈 */
const LENS_Y = { min: FLOOR_Y + 0.2, water: RIM_TOP + 0.22, max: 2.3 };
/** 這麼近就坐得到 */
const REACH_M = 0.66;
const PLACE_REACH_M = 0.8;
/** 直拿的左右本來就窄，上下要開大一點，走路才看得到旁邊 */
const FOV = { tall: 70, wide: 50 };
/** 號碼牌：多大、離椅面多高 */
const TAG = { w: 0.27, h: 0.33, up: 0.62, near: 1.4 };
const MARK_S = { drop: 0.18, fade: 0.18, least: 0.45 };

/** 椅子以外走得到、有事可做的地方：站在哪裡（都面向後面那道牆）、牌子浮在哪裡 */
export type Place = 'mirror' | 'grill' | 'board';
const PLACES: readonly { id: Place; stand: Spot; tag: THREE.Vector3; draw: (g: CanvasRenderingContext2D, x: number, y: number) => void }[] = [
    { id: 'mirror', stand: { x: MIRROR.x, z: MIRROR.z + 0.93 }, tag: new THREE.Vector3(MIRROR.x, MIRROR.y + MIRROR.h / 2 + TAG.h * 0.75, MIRROR.z + 0.2), draw: drawFace },
    { id: 'grill', stand: { x: GRILL.x, z: GRILL.z + 0.75 }, tag: new THREE.Vector3(GRILL.x, GRILL.top + 0.62, GRILL.z), draw: drawFire },
    { id: 'board', stand: { x: ROLL.x, z: ROLL.z + 1 }, tag: new THREE.Vector3(ROLL.x, ROLL.y + ROLL.h / 2 + 0.06, ROLL.z + 0.2), draw: drawPodium },
];
/** 一塊牌子對一個地方，椅子排前面 */
const TAGS = SEATS.length + PLACES.length;
const SHEET = { cols: 8, rows: 4 };

/** 烤網上的火 */
function drawFire(g: CanvasRenderingContext2D, x: number, y: number): void {
    for (const [size, color] of [[1, '#ff5a1e'], [0.56, '#ffd23f']] as const) {
        const at = (dx: number, dy: number) => [x + dx * size, y + 20 + (dy - 20) * size] as const;
        g.beginPath();
        g.moveTo(...at(2, -38));
        g.bezierCurveTo(...at(4, -18), ...at(27, -10), ...at(25, 8));
        g.bezierCurveTo(...at(23, 26), ...at(-23, 26), ...at(-25, 8));
        g.bezierCurveTo(...at(-26, -6), ...at(-16, -10), ...at(-15, -22));
        g.bezierCurveTo(...at(-6, -18), ...at(-4, -26), ...at(2, -38));
        g.fillStyle = color;
        g.fill();
    }
    g.strokeStyle = '#2b2320';
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - 31, y + 28);
    g.lineTo(x + 31, y + 28);
    for (const dx of [-16, 0, 16]) {
        g.moveTo(x + dx, y + 20);
        g.lineTo(x + dx, y + 28);
    }
    g.stroke();
}

/** 頒獎台，跟介面上高手榜的圖示同一個樣子 */
function drawPodium(g: CanvasRenderingContext2D, x: number, y: number): void {
    g.strokeStyle = '#2b2320';
    g.lineWidth = 6;
    g.lineCap = 'round';
    for (const [left, top, color] of [[-35, -4, '#dfe6e9'], [12, 7, '#e0955a'], [-12, -29, '#fffdf0']] as const) {
        g.beginPath();
        g.rect(x + left, y + top, left === -12 ? 24 : 23, 28 - top);
        g.fillStyle = color;
        g.fill();
        g.stroke();
    }
    g.beginPath();
    g.moveTo(x - 4, y - 11);
    g.lineTo(x + 1, y - 15);
    g.lineTo(x + 1, y + 10);
    g.stroke();
}

/** 照鏡子的人頭 */
function drawFace(g: CanvasRenderingContext2D, x: number, y: number): void {
    const dot = (dx: number, dy: number, rx: number, ry: number, color: string, from = 0, to = Math.PI * 2) => {
        g.beginPath();
        g.ellipse(x + dx, y + dy, rx, ry, 0, from, to);
        g.fillStyle = color;
        g.fill();
    };
    dot(0, -4, 34, 34, '#2b2320');
    dot(0, 5, 27, 26, '#ffd9b5');
    dot(0, -8, 29, 19, '#2b2320', Math.PI, 0);
    for (const s of [-1, 1]) dot(s * 11, 5, 3.6, 5.2, '#2b2320');
    dot(0, 14, 9, 8, '#c23a2c', 0, Math.PI);
}

/** 牌子印在同一張圖上：前一半是黃的，後一半是走到旁邊的紅的 */
function tagTexture(): THREE.CanvasTexture {
    const [w, h] = [108, 132];
    return canvasTexture(w * SHEET.cols, h * SHEET.rows, (g) => {
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        for (let i = 0; i < TAGS * 2; i++) {
            const near = i >= TAGS;
            const x = (i % SHEET.cols) * w;
            const y = Math.floor(i / SHEET.cols) * h;
            // 牌子下面一個尖角，指著那張椅子
            const board = (inset: number) => {
                g.beginPath();
                g.moveTo(x + 6 + inset, y + 6 + inset);
                g.lineTo(x + w - 6 - inset, y + 6 + inset);
                g.lineTo(x + w - 6 - inset, y + 102 - inset);
                g.lineTo(x + w / 2 + 14, y + 102 - inset);
                g.lineTo(x + w / 2, y + 126 - inset * 1.6);
                g.lineTo(x + w / 2 - 14, y + 102 - inset);
                g.lineTo(x + 6 + inset, y + 102 - inset);
                g.closePath();
            };
            board(0);
            g.fillStyle = near ? '#d6231c' : '#f7c93a';
            g.fill();
            board(7);
            g.strokeStyle = near ? '#ffd23f' : '#16264d';
            g.lineWidth = 5;
            g.stroke();
            const place = PLACES[(i % TAGS) - SEATS.length];
            if (place) {
                place.draw(g, x + w / 2, y + 55);
                continue;
            }
            g.fillStyle = near ? '#fffdf0' : '#16264d';
            g.font = `62px ${FONT.sign}`;
            g.fillText(String((i % TAGS) + 1), x + w / 2, y + 57);
        }
    });
}

const tagShape = (cell: number): THREE.BufferGeometry => {
    const geo = new THREE.PlaneGeometry(TAG.w, TAG.h);
    const uv = geo.attributes.uv!;
    for (let i = 0; i < 4; i++) uv.setXY(i, ((cell % SHEET.cols) + uv.getX(i)) / SHEET.cols, 1 - (Math.floor(cell / SHEET.cols) + 1 - uv.getY(i)) / SHEET.rows);
    return geo;
};

interface Tag {
    /** 幾號椅子，或是哪個地方 */
    id: number | Place;
    at: THREE.Vector3;
    mesh: THREE.Mesh;
    far: THREE.BufferGeometry;
    near: THREE.BufferGeometry;
}

export class Stroll {
    readonly root = new THREE.Group();
    /** 走過多遠（公尺）。會走了就不用再教 */
    walked = 0;
    /** 走到哪一張空椅子旁邊 */
    near: number | Place | null = null;
    onStep: () => void = () => {};
    /** 點了那個地方，走到了 */
    onArrive: (place: Place) => void = () => {};
    /** 浮在空中的牌子 */
    readonly signs = new THREE.Group();

    /** 自己。鏡頭湊太近的時候店裡不畫，鏡子裡還是要有 */
    me: Person | null = null;
    private readonly shade = blob(0.26, 0.26, 0.55);
    private readonly tags: Tag[];
    private readonly mark = new THREE.Group();
    private readonly markMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, depthWrite: false, toneMapped: false });
    private markAge = 0;
    private markLeft = 0;

    private readonly at: Spot = { ...START };
    private face = 0;
    private wantFace = 0;
    private readonly stick = { x: 0, y: 0 };
    private way: Spot[] = [];
    /** 要走去哪張椅子、哪個地方 */
    private goal: number | Place | null = null;

    private yaw = 0;
    private pitch = HOME.pitch;
    private dist = HOME.dist;
    private wantDist = HOME.dist;
    /** 被牆擋住之後實際退多遠：靠過去馬上到，離開牆慢慢退 */
    private back = HOME.dist;
    private fov = FOV.tall;
    private readonly focus = { ...START };

    constructor() {
        const mat = new THREE.MeshBasicMaterial({ map: tagTexture(), transparent: true, alphaTest: 0.4, toneMapped: false, side: THREE.DoubleSide });
        const all = [...SEATS.map((s) => ({ id: s.id, tag: new THREE.Vector3(s.x, STOOL_Y + TAG.up, s.z) })), ...PLACES];
        this.tags = all.map(({ id, tag }, i) => {
            const shapes = { far: tagShape(i), near: tagShape(i + TAGS) };
            return { id, at: tag, ...shapes, mesh: new THREE.Mesh(shapes.far, mat) };
        });
        this.signs.add(...this.tags.map((t) => t.mesh));
        for (const [inner, outer] of [[0.13, 0.19], [0.03, 0.06]] as const) this.mark.add(new THREE.Mesh(new THREE.RingGeometry(inner, outer, 30).rotateX(-Math.PI / 2), this.markMat));
        this.mark.position.y = FLOOR_Y + 0.012;
        this.mark.visible = false;
        this.shade.position.y = FLOOR_Y + 0.008;
        this.root.add(this.shade, this.mark, this.signs);
        this.root.visible = false;
    }

    setMe(look: Look | null): void {
        this.me?.dispose();
        this.me = look && new Person(look, 'walk');
        if (!this.me) return;
        this.me.gaze = 0.5;
        this.me.onStep = () => this.onStep();
        // 影子是一次畫好的，走來走去的人不能留在裡面
        this.me.root.traverse((o) => (o.castShadow = false));
        this.root.add(this.me.root);
    }

    /** 站起來開始走：從座位上（站在椅子後面）、剛離開櫃台，或是照完鏡子、烤完蝦還站在原地 */
    enter(from: Seat | 'counter' | 'here'): void {
        this.stop();
        this.near = null;
        this.root.visible = true;
        this.mark.visible = false;
        if (from === 'here') return;
        const seat = from === 'counter' ? null : from;
        Object.assign(this.at, seat ? standBehind(seat) : START);
        Object.assign(this.focus, this.at);
        // 櫃台出來沿著走道看過去，右手邊就是池子
        this.yaw = seat ? seat.yaw : -Math.PI / 2;
        this.face = this.wantFace = this.yaw + Math.PI;
        this.pitch = HOME.pitch;
        this.dist = this.wantDist = this.back = HOME.dist;
        this.walked = 0;
    }
    leave(): void {
        this.stop();
        this.root.visible = false;
    }
    private stop(): void {
        this.way = [];
        this.goal = null;
        Object.assign(this.stick, { x: 0, y: 0 });
    }

    /**
     * 店裡的東西跟著手指走，跟瞄準、挑造型一樣：往右滑，房間就往右移。網頁 3D 的觸控都是這個方向
     * （A-Frame `look-controls` 的 touch、Pannellum）。搖桿遊戲常見的「往右滑是頭往右轉」（Roblox）不要用：
     * 走道窄，滿眼都是房間，房間往反方向跑看起來就是轉反了。
     * 按著時不緩衝：慢半拍的話，來回轉的時候也像轉反
     */
    turn(dx: number, dy: number, height: number): void {
        const k = (SCENE_PER_FINGER * Math.tan((this.fov * DEG) / 2)) / (height / 2);
        this.yaw += dx * k;
        this.pitch = Math.max(this.lowest, Math.min(PITCH.max, this.pitch - dy * k * PITCH_SHARE));
    }
    private get lowest(): number {
        return lerp(PITCH.up, PITCH.min, smooth01((this.back - 0.5) / 1.2));
    }
    zoom(by: number): void {
        this.wantDist = Math.max(DIST.min, Math.min(DIST.max, this.wantDist * by));
    }
    wheel(delta: number): void {
        this.zoom(Math.exp(delta * WHEEL_STEP));
    }
    /** 搖桿往哪邊推（畫面的右、上是正的，推到底是 1） */
    steer(x: number, y: number): void {
        Object.assign(this.stick, { x, y });
    }

    /** 走到那張椅子後面，或是那個地方前面 */
    goTo(id: number | Place): void {
        this.go(typeof id === 'number' ? standBehind(SEATS[id]!) : PLACES.find((p) => p.id === id)!.stand);
        this.goal = id;
    }
    /** 點地上走過去；點到擋住的地方就走到它旁邊 */
    go(to: Spot): void {
        const end = clear(to.x, to.z);
        this.goal = null;
        this.way = route(this.at, end);
        this.mark.position.x = end.x;
        this.mark.position.z = end.z;
        this.mark.visible = true;
        this.markAge = 0;
        this.markLeft = Infinity;
    }

    /** 哪一塊牌子在哪裡（世界座標） */
    get spots(): readonly { id: number | Place; at: THREE.Vector3 }[] {
        return this.tags;
    }

    tick(dt: number, t: number, taken: (id: number) => boolean, camera: THREE.Camera): void {
        const before = { ...this.at };
        this.walk(dt);
        const gone = Math.hypot(this.at.x - before.x, this.at.z - before.z);
        this.walked += gone;
        const turn = this.wantFace - this.face;
        this.face += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-FACE_RATE * dt));
        const { me } = this;
        if (me) {
            me.pace = dt > 0 ? gone / dt : 0;
            me.root.position.set(this.at.x, 0, this.at.z);
            me.root.rotation.y = this.face;
            me.tick(dt, t, false);
        }
        this.shade.position.x = this.at.x;
        this.shade.position.z = this.at.z;

        this.near = this.closest(taken);
        this.tags.forEach(({ id, at, mesh, far, near }, i) => {
            mesh.visible = typeof id !== 'number' || !taken(id);
            if (!mesh.visible) return;
            const on = id === this.near;
            // 走到榜前面了，牌子不要擋著字
            if (on && id === 'board') mesh.visible = false;
            mesh.geometry = on ? near : far;
            mesh.scale.setScalar(chase(mesh.scale.x, on ? TAG.near : 1, 14, dt));
            mesh.position.copy(at);
            mesh.position.y += Math.sin(t * 2.6 + i) * 0.018 + (mesh.scale.x - 1) * TAG.h * 0.5;
            mesh.quaternion.copy(camera.quaternion);
        });
        this.fadeMark(dt);
    }

    private closest(taken: (id: number) => boolean): number | Place | null {
        // 點了椅子走過去的路上會經過別張，到了才算
        if (this.way.length) return null;
        let best: { id: number | Place | null; far: number } = { id: null, far: 1 };
        const look = (id: number | Place, to: Spot, reach: number) => {
            const far = Math.hypot(to.x - this.at.x, to.z - this.at.z) / reach;
            if (far < best.far) best = { id, far };
        };
        for (const s of SEATS) if (!taken(s.id)) look(s.id, s, REACH_M);
        for (const p of PLACES) look(p.id, p.stand, PLACE_REACH_M);
        return best.id;
    }

    private walk(dt: number): void {
        const deep = Math.min(1, Math.hypot(this.stick.x, this.stick.y));
        if (deep > 0) {
            this.way = [];
            this.goal = null;
            this.markLeft = Math.min(this.markLeft, MARK_S.fade);
            const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
            const [x, y] = [this.stick.x / deep, this.stick.y / deep];
            const dx = cos * x - sin * y;
            const dz = -sin * x - cos * y;
            this.wantFace = Math.atan2(dx, dz);
            Object.assign(this.at, clear(this.at.x + dx * PACE * deep * dt, this.at.z + dz * PACE * deep * dt));
            return;
        }
        let left = PACE * dt;
        while (this.way.length && left > 0) {
            const next = this.way[0]!;
            const [dx, dz] = [next.x - this.at.x, next.z - this.at.z];
            const far = Math.hypot(dx, dz);
            if (far > 0.02) this.wantFace = Math.atan2(dx, dz);
            const k = far > left ? left / far : 1;
            this.at.x += dx * k;
            this.at.z += dz * k;
            left -= far;
            if (k === 1) this.way.shift();
            if (this.way.length) continue;
            const { goal } = this;
            this.goal = null;
            this.markLeft = Math.max(MARK_S.fade, MARK_S.least - this.markAge);
            if (goal === null) continue;
            this.wantFace = typeof goal === 'number' ? SEATS[goal]!.yaw + Math.PI : Math.PI;
            // 等這一格畫完再換畫面，不然最後一格店裡會少了自己
            if (typeof goal !== 'number') queueMicrotask(() => this.onArrive(goal));
        }
    }

    private fadeMark(dt: number): void {
        if (!this.mark.visible) return;
        this.markAge += dt;
        this.markLeft -= dt;
        this.mark.visible = this.markLeft > 0;
        const falling = (1 - Math.min(1, this.markAge / MARK_S.drop)) ** 2;
        this.mark.scale.setScalar(1 + falling * 0.8 + Math.sin(this.markAge * 8) * 0.05);
        this.markMat.opacity = Math.min(1, this.markLeft / MARK_S.fade);
    }

    /** 鏡頭該在哪 */
    lens(dt: number, tall: boolean, want: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }): void {
        const { focus, at } = this;
        const follow = 1 - Math.exp((-FOLLOW_RATE * HOME.dist * dt) / Math.max(DIST.min, this.back));
        focus.x += (at.x - focus.x) * follow;
        focus.z += (at.z - focus.z) * follow;
        this.dist = chase(this.dist, this.wantDist, EASE_RATE, dt);
        this.pitch = Math.max(this.pitch, this.lowest);
        const flat = Math.cos(this.pitch);
        const [dx, dz] = [Math.sin(this.yaw) * flat, Math.cos(this.yaw) * flat];
        const room = retreat(focus.x, focus.z, this.yaw, this.dist * flat) / flat;
        this.back = room < this.back ? room : chase(this.back, room, BACK_RATE, dt);
        const over = smooth01((this.back - 0.35) / 0.4) * smooth01(2 - this.back);
        const y = CHEST_Y + (EYE_Y - CHEST_Y) * smooth01((1.7 - this.back) / 1.2) + OVER_M * over;
        want.look.set(focus.x, y, focus.z);
        const [x, z] = [focus.x + dx * this.back, focus.z + dz * this.back];
        // 池邊有寬度，慢慢抬高：到了水面上才抬的話會跳一下
        const rise = smooth01((Math.max(Math.abs(x) - POOL.x, Math.abs(z) - POOL.z) - RIM_W) / -RIM_W + 1);
        const least = LENS_Y.min + (LENS_Y.water - LENS_Y.min) * rise;
        want.pos.set(x, Math.max(least, Math.min(LENS_Y.max, y + Math.sin(this.pitch) * this.back)), z);
        want.fov = this.fov = tall ? FOV.tall : FOV.wide;
        if (this.me) this.me.root.visible = this.shade.visible = this.back > HIDE_M;
    }
}
