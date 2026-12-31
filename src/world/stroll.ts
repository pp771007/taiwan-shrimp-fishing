/** 選位子：自己在店裡走。搖桿或點地上走路，拖著轉鏡頭，兩指（滾輪）拉近拉遠，走到空椅子旁邊就能坐 */
import * as THREE from 'three';
import type { SpeciesId } from '../engine/balance.ts';
import type { NpcId } from '../engine/game.ts';
import type { Look } from '../engine/look.ts';
import { SEATS, type Seat } from '../engine/pool.ts';
import { LENS_M, START, clear, retreat, route, standBehind, step, type Spot } from './floor.ts';
import { blob, canvasTexture, chase, lerp, smooth01 } from './kit.ts';
import { CLAW_AT, COUNTER, FLOOR_Y, GRILL, MIRROR, ROLL, STOOL_Y } from './layout.ts';
import { Person } from './people.ts';
import { FONT } from './signs.ts';

const DEG = Math.PI / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** 剛站起來的時候往下看多少 */
const HOME_PITCH = 10 * DEG;
/** 抬頭要看得到高處的海報 */
const PITCH = { min: -52 * DEG, max: 58 * DEG };
/** 走起來之後，抬頭低頭超過這個範圍就慢慢收回來：看完高處的海報往前走，不用再自己把頭低下來。裡面的是玩家自己喜歡的角度，不動 */
const LEVEL = { min: -4 * DEG, max: 32 * DEG, rate: 2.2 };
/** 平常那麼遠的幾倍。拉到最近就是從自己的眼睛看出去，牆上的字才湊得過去看 */
const ZOOM = { min: 0.1, max: 2.2 };
/**
 * 手指滑一點，畫面正中央的景物移幾點。照景物算，直拿、橫拿、電腦轉起來才一樣快；照螢幕高度算的話，直拿只有橫拿的一半。
 * 直拿滑過整個螢幕寬大約回頭（一點半度多，Roblox 的觸控是一度）
 */
const SCENE_PER_FINGER = 5;
/** 上下轉得比左右慢一點 */
const PITCH_SHARE = 0.85;
/** 拇指左右滑是一條弧線，一定會帶到一點上下：往旁邊滑多少，就有這個比例的上下不算 */
const ARC = 0.25;
/** 放開之後滑行一小段，每秒慢下來多少（Pannellum 的 `friction` 是一格 0.15，六十格換算過來） */
const FRICTION = 9.8;
/**
 * 直拿一根拇指沒辦法一邊走一邊轉，所以走起來鏡頭自己轉到背後（勇者鬥惡龍八的直式手機版、Roblox 的 Follow 都這樣），轉到正後面就停。
 * `gain`：差一弧度一秒轉多少，`most`：最快一秒幾弧度。`wait`：自己轉過鏡頭以後，這麼多秒不搶（Roblox 的 `TIME_BEFORE_AUTO_ROTATE`）。
 * `back`：搖桿往下拉、朝著鏡頭走過來，差這麼多就不轉，退兩步看東西不會整間店甩過來
 */
const SWING = { gain: 2, most: 1.4, ease: 6, wait: 2, back: [2.1, 2.6] } as const;
/**
 * 鏡頭自己轉的時候，搖桿推的方向不跟著變：往右推就是一直線往右走。跟著變的話，沿著走道走會越走越歪、撞到牆。
 * 拇指移動了才慢慢換成照現在的畫面算，移到正上方或轉了 `turn` 弧度就換完；`slack` 以內是手抖，不算
 */
const HOLD = { slack: 0.17, turn: 1.05 };
/** 鏡頭跟著人走的快慢（退到平常那麼遠的時候；靠得越近跟得越緊）。直拿左右很窄，慢了的話人會跑到畫面邊邊，前面反而看不到 */
const FOLLOW_RATE = 23;
const EASE_RATE = 14;
/** 離開擋住鏡頭的東西以後，退回去的快慢 */
const BACK_RATE = 9;
const WHEEL_STEP = 0.0012;
/** 一秒走幾公尺：從櫃台到最遠的椅子五秒左右 */
const PACE = 2.3;
const FACE_RATE = 13;
/** 繞著頭頂上面一點轉：人在畫面下半，上半整片看得到路，背後是牆、鏡頭退不開的時候也不會滿眼都是後腦勺。拉近了換成眼睛的高度 */
const OVER_Y = FLOOR_Y + 1.62;
const EYE_Y = FLOOR_Y + 1.16;
/** 坐著的人離「鏡頭到自己」那條線這麼近，就會擋到自己 */
const BLOCK_M = 0.42;
/** 鏡頭離自己的頭這麼近就不畫自己 */
const HIDE_M = 0.45;
/** 鏡頭最高到哪裡，再高會撞到日光燈 */
const LENS_TOP = 2.3;
/** 這麼近就坐得到 */
const REACH_M = 0.66;
const PLACE_REACH_M = 0.8;
/** 直拿的左右本來就窄，上下要開大一點，走路才看得到旁邊 */
const FOV = { tall: 78, wide: 56 };
/** 號碼牌：多大、離椅面多高 */
const TAG = { w: 0.27, h: 0.33, up: 0.62, near: 1.4 };
/** 想換蝦的人頭上那一塊：多大、浮在椅面上面多高、圖畫多細 */
const ASK = { w: 0.44, h: 0.44, up: 1.12, px: 176 };
const MARK_S = { drop: 0.18, fade: 0.18, least: 0.45 };

/** 坐在店裡、想拿東西跟你換蝦的人 */
export interface Trader {
    who: NpcId;
    want: SpeciesId;
    seat: Seat;
    have: number;
    count: number;
    /** 那種蝦的照片。還沒洗好是 `null` */
    photo: string | null;
}
/** 椅子以外走得到、有事可做的地方 */
export type Place = 'mirror' | 'grill' | 'board' | 'counter' | 'claw';
interface Stop {
    id: Place;
    stand: Spot;
    /** 面向門口；沒寫的都面向後面那道牆 */
    front?: true;
    /** 牌子浮在哪裡 */
    tag: THREE.Vector3;
    draw: (g: CanvasRenderingContext2D, x: number, y: number) => void;
    /** 長長一條的：往左右各這麼遠都算站到了 */
    wide?: number;
    /** 離多近才算站到了 */
    reach?: number;
}
const PLACES: readonly Stop[] = [
    { id: 'mirror', stand: { x: MIRROR.x, z: MIRROR.z + 0.93 }, tag: new THREE.Vector3(MIRROR.x, MIRROR.y + MIRROR.h / 2 + TAG.h * 0.75, MIRROR.z + 0.2), draw: drawFace },
    { id: 'grill', stand: { x: GRILL.x, z: GRILL.z + 0.75 }, tag: new THREE.Vector3(GRILL.x, GRILL.top + 0.62, GRILL.z), draw: drawFire },
    { id: 'board', stand: { x: ROLL.x, z: ROLL.z + 1 }, tag: new THREE.Vector3(ROLL.x, ROLL.y + ROLL.h / 2 + 0.06, ROLL.z + 0.2), draw: drawPodium },
    // 對面就是椅子，太早算的話站在椅子後面會坐不下去
    { id: 'counter', stand: { x: COUNTER.x, z: COUNTER.z + 0.58 }, tag: new THREE.Vector3(COUNTER.x + 0.02, FLOOR_Y + 1.84, COUNTER.z - 0.4), draw: drawCoin, wide: 0.95, reach: 0.5 },
    { id: 'claw', stand: { x: CLAW_AT.x, z: CLAW_AT.z - 0.78 }, tag: new THREE.Vector3(CLAW_AT.x, FLOOR_Y + 2.08, CLAW_AT.z - 0.42), draw: drawClaw, front: true },
];
/** 一塊牌子對一個地方，椅子排前面 */
const TAGS = SEATS.length + PLACES.length;
const COLS = 8;
const SHEET = { cols: COLS, rows: Math.ceil((TAGS * 2) / COLS) };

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

/** 一枚錢幣，跟介面上的錢同一個樣子：回蝦換錢、買東西都在這裡 */
function drawCoin(g: CanvasRenderingContext2D, x: number, y: number): void {
    for (const [r, fill, ink, line] of [[31, '#ffc72e', '#2b2320', 6], [20, '#fff0a8', '#a5650a', 3]] as const) {
        g.beginPath();
        g.arc(x, y - 4, r, 0, Math.PI * 2);
        g.fillStyle = fill;
        g.fill();
        g.strokeStyle = ink;
        g.lineWidth = line;
        g.stroke();
    }
    g.save();
    g.translate(x, y - 4);
    g.scale(1.55, 1.55);
    g.translate(-24, -24);
    g.strokeStyle = '#7a4306';
    g.lineWidth = 2.6;
    g.lineCap = 'round';
    g.stroke(new Path2D('M19 18h10M17 24h14M21.5 24c0 5-2 6-4 7M26.5 24v5c0 2 4 2 4.5-.5'));
    g.restore();
}

/** 三支爪子夾著一個禮盒 */
function drawClaw(g: CanvasRenderingContext2D, x: number, y: number): void {
    g.strokeStyle = '#2b2320';
    g.lineJoin = g.lineCap = 'round';
    g.lineWidth = 5;
    g.fillStyle = '#ff6fae';
    g.fillRect(x - 17, y + 4, 34, 24);
    g.strokeRect(x - 17, y + 4, 34, 24);
    g.beginPath();
    g.moveTo(x, y + 4);
    g.lineTo(x, y + 28);
    g.stroke();
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x, y - 38);
    g.lineTo(x, y - 22);
    for (const s of [-1, 1]) {
        g.moveTo(x, y - 20);
        g.lineTo(x + s * 28, y - 4);
        g.lineTo(x + s * 23, y + 17);
    }
    g.stroke();
    g.beginPath();
    g.arc(x, y - 19, 8, 0, Math.PI * 2);
    g.fill();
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

/** 想的事情冒在頭上：白底是還不夠，綠底是可以換了 */
function drawAsk(g: CanvasRenderingContext2D, { have, count }: Trader, photo: CanvasImageSource & { width: number; height: number }): void {
    const { px } = ASK;
    const ready = have >= count;
    g.clearRect(0, 0, px, px);
    g.lineJoin = 'round';
    g.beginPath();
    g.roundRect(6, 6, px - 12, px - 34, 26);
    g.moveTo(px / 2 - 15, px - 29);
    g.lineTo(px / 2, px - 6);
    g.lineTo(px / 2 + 15, px - 29);
    g.fillStyle = ready ? '#2f9e44' : '#ffffff';
    g.strokeStyle = '#2b2320';
    g.lineWidth = 8;
    g.stroke();
    g.fill();
    const k = Math.min((px - 32) / photo.width, 78 / photo.height);
    g.drawImage(photo, (px - photo.width * k) / 2, 16 + (78 - photo.height * k) / 2, photo.width * k, photo.height * k);
    g.font = `40px ${FONT.sign}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = ready ? '#ffffff' : '#16264d';
    g.fillText(`${Math.min(have, count)}/${count}`, px / 2, 119);
}

interface Ask {
    who: NpcId;
    seat: Seat;
    at: THREE.Vector3;
    mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    shown: string;
}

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
    near: number | Place | NpcId | null = null;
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
    private goal: number | Place | NpcId | null = null;
    private asks: Ask[] = [];
    private readonly askShape = new THREE.PlaneGeometry(ASK.w, ASK.h);

    private yaw = 0;
    private pitch = HOME_PITCH;
    /** 平常那麼遠的幾倍 */
    private zoomed = 1;
    private wantZoom = 1;
    /** 被牆擋住之後實際退多遠：靠過去馬上到，離開牆慢慢退 */
    private back = LENS_M.tall;
    /** 手指按著鏡頭、這一格轉了多少、轉多快（弧度／秒）、放開多久了 */
    private held = false;
    private turned = 0;
    private spin = 0;
    private idle = Infinity;
    /** 鏡頭自己轉多快 */
    private swing = 0;
    /** 搖桿的「上」是店裡的哪一邊（跟 `yaw` 一樣算），還有拇指推在哪個角度；沒在推是 null */
    private north = 0;
    private thumb: number | null = null;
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
        this.pitch = HOME_PITCH;
        this.zoomed = this.wantZoom = 1;
        this.back = LENS_M.tall;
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
        this.held = false;
        this.turned = this.spin = this.swing = 0;
        this.idle = Infinity;
        this.thumb = null;
    }

    /** 手指按到畫面上：還在滑行的話停住 */
    grab(): void {
        this.held = true;
        this.spin = this.turned = 0;
    }
    release(): void {
        this.held = false;
    }
    /**
     * 店裡的東西跟著手指走，跟瞄準、挑造型一樣：往右滑，房間就往右移。網頁 3D 的觸控都是這個方向
     * （A-Frame `look-controls` 的 touch、Pannellum）。搖桿遊戲常見的「往右滑是頭往右轉」（Roblox）不要用：
     * 走道窄，滿眼都是房間，房間往反方向跑看起來就是轉反了。
     * 按著時不緩衝：慢半拍的話，來回轉的時候也像轉反
     */
    turn(dx: number, dy: number, height: number): void {
        const k = (SCENE_PER_FINGER * Math.tan((this.fov * DEG) / 2)) / (height / 2);
        this.look(dx * k);
        this.turned += dx * k;
        this.idle = 0;
        const steep = Math.sign(dy) * Math.max(0, Math.abs(dy) - Math.abs(dx) * ARC);
        this.pitch = Math.max(PITCH.min, Math.min(PITCH.max, this.pitch - steep * k * PITCH_SHARE));
    }
    /** 玩家自己轉的：正在走的話，路也跟著彎 */
    private look(by: number): void {
        this.yaw += by;
        this.north += by;
    }
    zoom(by: number): void {
        this.wantZoom = Math.max(ZOOM.min, Math.min(ZOOM.max, this.wantZoom * by));
        this.idle = 0;
    }
    wheel(delta: number): void {
        this.zoom(Math.exp(delta * WHEEL_STEP));
    }
    /** 搖桿往哪邊推（畫面的右、上是正的，推到底是 1） */
    steer(x: number, y: number): void {
        Object.assign(this.stick, { x, y });
    }

    /** 店裡現在有誰想換蝦。照片洗好了才把牌子掛出來 */
    async setTraders(list: readonly Trader[]): Promise<void> {
        for (const a of this.asks.filter((x) => !list.some((t) => t.who === x.who))) this.drop(a);
        await Promise.all(list.map(async (t) => {
            let ask = this.asks.find((a) => a.who === t.who);
            if (!ask) {
                const { px } = ASK;
                const mat = new THREE.MeshBasicMaterial({ map: canvasTexture(px, px, () => {}), transparent: true, alphaTest: 0.4, toneMapped: false, side: THREE.DoubleSide });
                ask = { who: t.who, seat: t.seat, at: new THREE.Vector3(), mesh: new THREE.Mesh(this.askShape, mat), shown: '' };
                ask.mesh.visible = false;
                this.asks.push(ask);
                this.signs.add(ask.mesh);
            }
            ask.seat = t.seat;
            ask.at.set(t.seat.x, STOOL_Y + ASK.up, t.seat.z);
            const key = `${t.have}/${t.count}`;
            if (!t.photo || ask.shown === key) return;
            const img = new Image();
            img.src = t.photo;
            await img.decode();
            if (!this.asks.includes(ask)) return;
            const map = ask.mesh.material.map as THREE.CanvasTexture<HTMLCanvasElement>;
            drawAsk(map.image.getContext('2d')!, t, img);
            map.needsUpdate = true;
            ask.shown = key;
        }));
    }
    private drop(a: Ask): void {
        this.asks = this.asks.filter((x) => x !== a);
        a.mesh.removeFromParent();
        a.mesh.material.map!.dispose();
        a.mesh.material.dispose();
        if (this.near === a.who) this.near = null;
        if (this.goal === a.who) this.goal = null;
    }

    private spotOf(id: number | Place | NpcId): Spot {
        const seat = typeof id === 'number' ? SEATS[id] : this.asks.find((a) => a.who === id)?.seat;
        return seat ? standBehind(seat) : PLACES.find((p) => p.id === id)!.stand;
    }
    /** 走到那張椅子、那個人後面，或是那個地方前面 */
    goTo(id: number | Place | NpcId): void {
        this.go(this.spotOf(id));
        this.goal = id;
    }
    /** 點地上走過去；點到擋住的地方就走到它旁邊 */
    go(to: Spot): void {
        const end = clear(to.x, to.z);
        this.goal = null;
        this.way = route(this.at, end);
        // 點了要去哪，就是要看那邊
        this.idle = Infinity;
        this.mark.position.x = end.x;
        this.mark.position.z = end.z;
        this.mark.visible = true;
        this.markAge = 0;
        this.markLeft = Infinity;
    }

    /** 哪一塊牌子在哪裡（世界座標） */
    get spots(): readonly { id: number | Place | NpcId; at: THREE.Vector3 }[] {
        return [...this.tags, ...this.asks.filter((a) => a.shown).map(({ who, at }) => ({ id: who, at }))];
    }

    tick(dt: number, t: number, taken: (id: number) => boolean, camera: THREE.Camera): void {
        const before = { ...this.at };
        this.walk(dt);
        const [dx, dz] = [this.at.x - before.x, this.at.z - before.z];
        const gone = Math.hypot(dx, dz);
        this.walked += gone;
        this.glide(dt);
        this.drift(dt, dx, dz);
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
            // 走到榜或價目表前面了，牌子不要擋著字
            if (on && (id === 'board' || id === 'counter')) mesh.visible = false;
            mesh.geometry = on ? near : far;
            mesh.scale.setScalar(chase(mesh.scale.x, on ? TAG.near : 1, 14, dt));
            mesh.position.copy(at);
            mesh.position.y += Math.sin(t * 2.6 + i) * 0.018 + (mesh.scale.x - 1) * TAG.h * 0.5;
            mesh.quaternion.copy(camera.quaternion);
        });
        this.asks.forEach(({ who, at, mesh, shown }, i) => {
            // 走到旁邊他就開口了，話框會接在頭上
            mesh.visible = shown !== '' && who !== this.near;
            mesh.position.copy(at);
            mesh.position.y += Math.sin(t * 2.2 + i * 1.9) * 0.022;
            mesh.quaternion.copy(camera.quaternion);
        });
        this.fadeMark(dt);
    }

    /** 手指甩出去，放開再滑一小段 */
    private glide(dt: number): void {
        if (this.held) {
            if (dt > 0) this.spin = lerp(this.spin, this.turned / dt, 0.5);
            this.turned = 0;
            return;
        }
        this.idle += dt;
        this.look(this.spin * dt);
        this.spin *= Math.exp(-FRICTION * dt);
    }
    /** 走起來，鏡頭慢慢轉到背後，頭也慢慢擺平 */
    private drift(dt: number, dx: number, dz: number): void {
        if (dt <= 0) return;
        const pace = Math.min(1, Math.hypot(dx, dz) / dt / PACE);
        const free = !this.held && this.idle > SWING.wait && this.zoomed > 0.5 && pace > 0.1;
        let want = 0;
        if (free) {
            const off = wrap(Math.atan2(dx, dz) - Math.PI - this.yaw);
            const [from, to] = SWING.back;
            const toward = this.thumb === null ? 0 : smooth01((Math.abs(off) - from) / (to - from));
            want = Math.max(-SWING.most, Math.min(SWING.most, off * SWING.gain)) * pace * (1 - toward);
            const level = Math.max(LEVEL.min, Math.min(LEVEL.max, this.pitch));
            this.pitch = chase(this.pitch, level, LEVEL.rate * pace, dt);
        }
        this.swing = chase(this.swing, want, SWING.ease, dt);
        this.yaw += this.swing * dt;
    }
    /** 是不是正朝著旁邊那張椅子、那個人、那個機台走 */
    private facing(dx: number, dz: number): boolean {
        const { near, at } = this;
        if (near === null) return false;
        const place = PLACES.find((p) => p.id === near);
        if (place) return (place.front ? dz : -dz) > 0.7;
        const seat = typeof near === 'number' ? SEATS[near]! : this.asks.find((a) => a.who === near)!.seat;
        return (seat.x - at.x) * dx + (seat.z - at.z) * dz > 0.7 * Math.hypot(seat.x - at.x, seat.z - at.z);
    }
    /** 搖桿的「上」現在是哪一邊 */
    private bearing(thumb: number): number {
        if (this.thumb === null) {
            this.thumb = thumb;
            return (this.north = this.yaw);
        }
        const moved = wrap(thumb - this.thumb);
        const over = Math.max(0, Math.abs(moved) - HOLD.slack);
        // 拇指往「上」移的時候，剛好移到上面換完：鏡頭已經在背後了，換手的途中人照樣走直線
        const upward = this.thumb * moved < 0;
        const whole = upward ? Math.abs(this.thumb) - HOLD.slack : HOLD.turn;
        this.thumb = wrap(this.thumb + Math.sign(moved) * over);
        if (over > 0) this.north += wrap(this.yaw - this.north) * Math.min(1, over / Math.max(over, whole));
        return this.north;
    }

    private closest(taken: (id: number) => boolean): number | Place | NpcId | null {
        // 點了椅子走過去的路上會經過別張，到了才算
        if (this.way.length) return null;
        let best: { id: number | Place | NpcId | null; far: number } = { id: null, far: 1 };
        const look = (id: number | Place | NpcId, to: Spot, reach: number) => {
            const far = Math.hypot(to.x - this.at.x, to.z - this.at.z) / reach;
            if (far < best.far) best = { id, far };
        };
        for (const s of SEATS) if (!taken(s.id)) look(s.id, s, REACH_M);
        for (const { who, seat } of this.asks) look(who, seat, REACH_M);
        for (const { id, stand, wide = 0, reach = PLACE_REACH_M } of PLACES) look(id, { x: Math.max(stand.x - wide, Math.min(stand.x + wide, this.at.x)), z: stand.z }, reach);
        return best.id;
    }

    private walk(dt: number): void {
        const deep = Math.min(1, Math.hypot(this.stick.x, this.stick.y));
        if (deep > 0) {
            this.way = [];
            this.goal = null;
            this.markLeft = Math.min(this.markLeft, MARK_S.fade);
            const north = this.bearing(Math.atan2(this.stick.x, this.stick.y));
            const [sin, cos] = [Math.sin(north), Math.cos(north)];
            const [x, y] = [this.stick.x / deep, this.stick.y / deep];
            const dx = cos * x - sin * y;
            const dz = -sin * x - cos * y;
            const far = PACE * deep * dt;
            const to = step(this.at, dx, dz, far, this.facing(dx, dz));
            const [mx, mz] = [to.x - this.at.x, to.z - this.at.z];
            // 貼著牆滑過去的時候，臉朝走的那邊，不是朝著牆
            const slid = Math.hypot(mx, mz) > far * 0.3;
            this.wantFace = slid ? Math.atan2(mx, mz) : Math.atan2(dx, dz);
            Object.assign(this.at, to);
            return;
        }
        this.thumb = null;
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
            const place = PLACES.find((p) => p.id === goal);
            this.wantFace = place ? (place.front ? 0 : Math.PI) : (typeof goal === 'number' ? SEATS[goal]! : this.asks.find((a) => a.who === goal)!.seat).yaw + Math.PI;
            // 等這一格畫完再換畫面，不然最後一格店裡會少了自己
            if (place) queueMicrotask(() => this.onArrive(place.id));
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

    /** 這個人是不是擋在鏡頭跟自己中間 */
    behind(who: Spot): boolean {
        const { focus, yaw, back } = this;
        const [dx, dz] = [who.x - focus.x, who.z - focus.z];
        const along = dx * Math.sin(yaw) + dz * Math.cos(yaw);
        return along > 0 && along < back && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < BLOCK_M;
    }
    /** 鏡頭該在哪 */
    lens(dt: number, tall: boolean, want: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }): void {
        const { focus, at } = this;
        const usual = tall ? LENS_M.tall : LENS_M.wide;
        const follow = 1 - Math.exp((-FOLLOW_RATE * usual * dt) / Math.max(ZOOM.min, this.back));
        focus.x += (at.x - focus.x) * follow;
        focus.z += (at.z - focus.z) * follow;
        this.zoomed = chase(this.zoomed, this.wantZoom, EASE_RATE, dt);
        const flat = Math.cos(this.pitch);
        const [dx, dz] = [Math.sin(this.yaw) * flat, Math.cos(this.yaw) * flat];
        const room = retreat(focus.x, focus.z, this.yaw, this.zoomed * usual * flat) / flat;
        this.back = room < this.back ? room : chase(this.back, room, BACK_RATE, dt);
        const mid = lerp(EYE_Y, OVER_Y, smooth01((this.zoomed - 0.2) / 0.5));
        const tilt = Math.sin(this.pitch) * this.back;
        // 抬頭的時候鏡頭留在原來的高度，只有臉往上仰：跟著降下去的話，會變成在自己的背後往上看
        const y = Math.min(LENS_TOP, mid + Math.max(0, tilt));
        want.pos.set(focus.x + dx * this.back, y, focus.z + dz * this.back);
        want.look.set(focus.x, tilt > 0 ? mid : y - tilt, focus.z);
        want.fov = this.fov = tall ? FOV.tall : FOV.wide;
        if (this.me) this.me.root.visible = this.shade.visible = Math.hypot(this.back * flat, y - EYE_Y) > HIDE_M;
    }
}
