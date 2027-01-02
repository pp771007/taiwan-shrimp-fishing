/** 把店、人、手上的傢伙、鏡頭接到一局遊戲上。規則一律問 `Game`，這裡只負責看起來怎樣 */
import * as THREE from 'three';
import { rodOf, type MoveKind } from '../engine/balance.ts';
import type { Catch } from '../engine/fishing.ts';
import type { Game, GameEvent, NpcId } from '../engine/game.ts';
import { PLAIN, type Look } from '../engine/look.ts';
import { POOL, SEATS, SEAT_BACK, clampCast, type Seat } from '../engine/pool.ts';
import { Booth } from './booth.ts';
import { Confetti, Crumbs, Drops, Foam, Guests, Neighbours, Rays, Smoke, Swarm, type Scout } from './fx.ts';
import { buildHall, halo, type Hall } from './hall.ts';
import { heftOf, mightOf } from './heft.ts';
import { Kick } from './kick.ts';
import { brew, chase, finish, lerp, onWall, scatter, smooth01, studio, texturedPlane } from './kit.ts';
import { BOSS_AT, onCounter, type Deal } from './counter.ts';
import { catchLight } from './lamps.ts';
import { Coals, DISH_Z } from './coals.ts';
import { GOOD, sideLook, type Grill } from '../engine/grill.ts';
import { CLAW_AT, COUNTER, FLOOR_Y, GRILL, ROLL, ROOM, STOOL_Y, TUBES } from './layout.ts';
import { type PourSpot } from './floor.ts';
import { Dog, Person, brewPortrait } from './people.ts';
import { grasp } from './wardrobe.ts';
import { glance, halfWidth, overlook, pourSpot, swing } from './glance.ts';
import { Pour, SHOW_MS } from './pour.ts';
import { Shrimp } from './shrimp.ts';
import { shelved } from './shelf.ts';
import { KING_PHOTO, honorRoll, kingPhoto, type RollEntry } from './signs.ts';
import { frugal, rest } from './matrices.ts';
import { Mirror } from './mirror.ts';
import { Plate, STILL } from './plate.ts';
import { Mover, walks } from './mover.ts';
import { Stroll } from './stroll.ts';
import { Walls } from './walls.ts';
import { FLOAT_TOP } from './floats.ts';
import { DROOP_M, FLOAT_ABOVE_HOOK, Tackle } from './tackle.ts';
import { Water } from './water.ts';

/** 蝦躺在烤網上多高 */
const GRILL_LIE_Y = GRILL.top + 0.082;
/** 手機直拿的時候，烤網從正中間往旁邊至少看得到多遠（公尺） */
const GRILL_SEE_M = 0.29;

/** 夾娃娃機的玻璃有多寬（一半） */
const CLAW_HALF_M = 0.41;
export type View = 'title' | 'look' | 'counter' | 'seats' | 'fish' | 'grill' | 'claw';
const TITLE_EYE = { x: 0.35, z: 4.75 };
/** 橫著拿的手機高度到這裡為止，成績單放右邊（CatchCard.vue 的 @media） */
const SIDEWAYS_PX = 440;
/** 椅子周圍點得到的範圍 */
const TAP_PX = 44;
/** 往遠處的牆上點，最遠看到哪 */
const TAP_REACH_M = 30;
/** 坐下去的時候，鏡頭離眼睛這麼近就不畫自己 */
const INSIDE_M = 0.9;
/** 鏡頭最後一小段一秒至少走幾公尺、收幾度：每一格不到半個畫素 */
const HOME_M = 0.015;
const HOME_DEG = 0.8;
/** 還差 `far`，這一格該走幾成；差不到一格的份就直接到 */
const homing = (far: number, speed: number, dt: number): number => (far > 0 ? Math.min(1, (speed * dt) / far) : 1);
/** 走路時鏡頭擦過坐著的人，這麼近就先不畫，不然整個畫面都是他的後腦勺 */
const BRUSH_M = 0.95;
/** 坐著的人頭多高 */
const HEAD_Y = FLOOR_Y + 1.05;
/** 櫃台的紙蓋到畫面的幾成以內，老闆的臉都還看得到 */
const DESK_SHARE = 0.56;
/** 再往上推，頭就出畫面了 */
const RAISE_MAX = 0.15;
export type Quality = 'auto' | 'low';

/** 換畫面時鏡頭走過去：位置走直線，頭往近的那一邊轉。只把看的點搬過去的話，站在對面會從頭頂翻過去 */
interface Hop {
    pos: THREE.Vector3;
    yaw: number;
    pitch: number;
    fov: number;
    /** 走到幾成、總共幾秒（0 是還沒算） */
    done: number;
    secs: number;
}

interface Pose {
    pos: THREE.Vector3;
    look: THREE.Vector3;
    /** 直的手機看出去的上下角度；橫的會收窄 */
    fov: number;
}

const EYE_Y = 1.02;
const EYE_BACK_M = 0.24;
/** 蝦子拖著線往旁邊衝多遠。再遠，直拿的手機要整個轉頭才看得到線，一來一回看了會暈 */
const RUN_M = 0.4;
/** 牠往旁邊跑，鏡頭跟幾成：不跟到底，看得出牠在跑，畫面也不會甩。竿子在右手邊，往右跑要跟多一點，線才不會躲到竿子後面 */
const CHASE = { left: 0.5, right: 0.8 } as const;
/** 盯著浮標看的時候拉多近：直的、橫的螢幕 */
const GAZE_FOV = { tall: 47, wide: 34 } as const;
/** 坐著、還沒盯著浮標的時候看多寬 */
const LOUNGE_FOV = { tall: 66, wide: 50 } as const;
/** 看老闆倒蝦，頭抬到看水面上多高的地方 */
const LOOK_UP_Y = 0.42;
/** 聚過來的蝦只站在畫面這個高度以下（-1 … 1），再上去會被左上角的時間和對面的人擋到。矮的螢幕佔得比較多 */
const SHORT_PX = 700;
const CLEAR_BELOW = { tall: 0.34, short: 0.04 } as const;
const HANG_M = 0.42;
/** 竿尾到鉤子的線有多長。蝦竿沒有捲線器，線不會變長變短：竿尾抬多高，蝦就上來多高 */
const LINE_M = 0.86;
/** 浮標動得多快。竿尾跟它一樣快：慢一點的話，抖得快的試探就彎不下去，又變成彎了才是真的 */
const FLOAT_RATE = 26;
/** 完全沒在拉的時候，竿尾比線放低多少 */
const SLACK_M = 0.01;
/** 拉到底的時候鉤子離水面多高：整隻離水就好，再高竿尾會跑出畫面 */
const LIFT_TOP_M = 0.4;
const LIFT_FROM_M = -0.3;
/** 最沉的那種，中鉤那一下把線往下扯多少、竿子多彎多少 */
const PLUNGE_M = 0.17;
const HEFT_BEND = 0.3;
/** 手腕往上扳幾度（弧度）：揚竿、按著拉；牠彈的時候被扯下去、夾住池底時往下墜。真人揚竿那一下約 0.15 秒 */
const COCK = { strike: 0.42, pull: 0.3, flick: 0.16, grip: 0.1, spring: 240, damp: 16 } as const;
/** 揚竿那一下多久（秒） */
const STRIKE_S = 0.15;
/** 手腕在畫面上哪裡（離中間多遠，都是畫面半個寬、半個高的幾成），離鏡頭多遠（公尺） */
const WRIST_AT = { x: 0.74, y: 0.6, z: 0.44 } as const;
/** 往下墜撐多久才慢慢回來（秒） */
const PLUNGE_S = 0.9;
/** 雙弓的第二隻比第一隻低多少：長短鉤，一條子線長、一條短，所以牠晚一步出水 */
const SECOND_LOWER_M = 0.11;
async function picture(url: Promise<string>): Promise<HTMLImageElement> {
    const img = new Image();
    img.src = await url;
    await img.decode();
    return img;
}
/** 天秤的橫桿斜幾弧度：一隻的時候最少、最多，每多幾克多一弧度；兩隻的時候差很多也只斜一點；`held` 提到眼前看時收斜一點，翹起來那頭才不會跑出畫面 */
const LEAN = { least: 0.55, most: 1.05, perG: 330, two: 0.28, held: 0.45 };
/** 橫桿繞著線來回轉幾弧度。照真的天秤雙弓影片：出水時幾乎側著，一秒多張開到最寬；`away` 只有一隻時，提到眼前空的那頭往後轉，才留在畫面裡 */
const TWIRL = { start: 1.35, wide: 0.9, alone: 0.2, held: 0.08, away: 0.6, speed: 1.9 };
/** 頭頂到下巴 */
const HEAD_M = 0.32;
/** 拉炮離眼睛多遠：蝦子提在眼前，紙花要噴在牠前後左右 */
const POP_M = 0.8;
/** 比完抬頭看對手：臉在多高、看的地方往下讓多少、畫面上下框多少公尺（直拿、橫拿），鏡頭最窄最寬幾度 */
const FACE_OFF = { y: 0.55, under: 0.32, underWide: 0.16, high: 2.5, highWide: 1.7, least: 15, most: 62 } as const;
/** 他高興或懊惱幾秒：比字幕久一點，收掉之前不會先停 */
const FACE_OFF_S = 6;
/** 離視線這麼近的人會擋到臉 */
const IN_WAY_M = 0.6;
/** 這時候手整隻放到畫面外：鏡頭拉近，手會大得擋住他 */
const AWAY_HAND = 3.2;
const HAND_GONE = 1.2;
const RAYS_BEHIND_M = 0.45;
const AWE_S = 1.3;
/** 剛勾到的蝦子連尾巴到多深 */
const SHRIMP_DEEP_M = 0.45;
/** 要降就瞄快一點，一次降到夠，不要一階一階愈來愈糊 */
const AIM_S = 1 / 66;
/** 一秒六十格是順的；掉到五十六格以下，會動的字就看得出一頓一頓 */
const SLOW_S = 1 / 56;
const TURNING_S = 1 / 50;
/** 量這麼久就決定：再久的話，換一個畫面頭幾秒都是頓的 */
const LAP_S = 1.2;
/** 剛調完那一下一定會頓，不算 */
const RETUNE_S = 0.4;
const HICCUP_S = 0.05;
/** 暫停的時候隔多久補畫一張、按過東西之後補多久 */
const REST_S = 0.5;
const STALE_S = 1.2;
/** 電腦螢幕最多降到四分之三，再低字就糊了 */
const LEAST_SHARP = 0.75;
/** 烤台上那盞燈；湊近烤的時候要調暗，不然蝦子全白掉 */
const WARM = 4;
/** 只暖身一個人的時候，他和燈在這一層 */
const FRESH = 1;

/** 只給反射用的假房間：上面三排燈管、四面暗牆 */
function reflections(renderer: THREE.WebGLRenderer): THREE.Texture {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#26332f');
    const tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 10, 9.6) });
    for (const z of TUBES.z) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.1, 0.34), tubeMat);
        m.position.set(0, 2.4, z);
        scene.add(m);
    }
    const wall = (w: number, h: number, x: number, y: number, z: number, ry: number, color: THREE.Color) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
        m.position.set(x, y, z);
        m.rotation.y = ry;
        scene.add(m);
    };
    wall(13, 1.6, 0, 1.6, -5, 0, new THREE.Color(0.62, 0.66, 0.58));
    wall(13, 1.6, 0, 1.6, 5, 0, new THREE.Color(0.42, 0.47, 0.5));
    wall(10, 1.6, -6.5, 1.6, 0, Math.PI / 2, new THREE.Color(0.55, 0.6, 0.55));
    wall(10, 1.6, 6.5, 1.6, 0, Math.PI / 2, new THREE.Color(0.55, 0.6, 0.55));
    wall(4, 1, 0, 2, -4.9, 0, new THREE.Color(5, 0.9, 0.6));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.22, 0.18) }));
    floor.position.y = -1;
    scene.add(floor);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const tex = pmrem.fromScene(scene, 0.015).texture;
    pmrem.dispose();
    return tex;
}

/** 在店裡點得到的：幾號椅子、哪個地方、想換蝦的人 */
type Spotted = Parameters<Stroll['goTo']>[0];

export class World {
    readonly renderer: THREE.WebGLRenderer;
    readonly scene = new THREE.Scene();
    readonly camera = new THREE.PerspectiveCamera(60, 1, 0.05, 40);
    readonly hall: Hall;
    env: THREE.Texture;
    view: View = 'title';
    game: Game;
    /** 想下竿的地方 */
    readonly aim = { x: 0, z: 0 };
    aiming = false;
    /** 示範的手正在幫他瞄準、正在幫他揚竿（0 … 1）：動的是真的竿子 */
    showing = false;
    nudge = 0;

    private readonly water = new Water();
    private readonly drops = new Drops();
    private readonly foam = new Foam();
    private readonly swarm = new Swarm();
    private readonly guests = new Guests();
    private readonly confetti = new Confetti();
    private readonly rays = new Rays();
    /** 這一隻要不要打光 */
    private glory = false;
    /** 盯著釣點看的那顆鏡頭。真的鏡頭一直在動，蝦影要站哪裡用這顆算 */
    private readonly gazer = new THREE.PerspectiveCamera();
    private readonly markerMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
    private readonly crumbs = new Crumbs();
    /** 老闆出來放蝦 */
    private readonly pour = new Pour();
    /** 老闆站的地方是照哪個位子挑的 */
    private pourFor = -1;
    private readonly smoke = new Smoke(new THREE.Vector3(GRILL.x, GRILL.top, GRILL.z));
    private readonly tackle = new Tackle();
    private readonly neighbours = new Neighbours();
    private readonly boss = new Person('boss', 'stand');
    private readonly dog = new Dog();
    /** 挑造型的地方 */
    readonly booth: Booth;
    /** 蝦王的照片，掛在價目表跟招牌中間 */
    private readonly kingFrame = new THREE.Mesh(new THREE.PlaneGeometry(0.62, (0.62 * KING_PHOTO.h) / KING_PHOTO.w), new THREE.MeshStandardMaterial({ roughness: 0.45 }));
    private kingFace: Promise<string> | null = null;
    /** 牆上的高手榜 */
    private readonly roll = texturedPlane(ROLL.w, ROLL.h, honorRoll([]));
    private rollOf: unknown = null;
    /** 開店前的準備做完了 */
    private rehearsed = false;
    /** 選位子時在店裡走 */
    readonly stroll = new Stroll();
    /** 被你煩到，起來換位子的人 */
    private readonly mover = new Mover();
    private readonly mirror = new Mirror();
    /** 鏡頭停住的時候，不會動的只拍一次 */
    private readonly plate: Plate;
    private readonly walls: Walls;
    private pasted = false;
    /** 這台照鏡子太吃力，整場都用不會動的玻璃 */
    private dull = false;
    /** 離鏡頭太近、這一格不畫的人 */
    private readonly close: THREE.Object3D[] = [];
    /** 牆上的鐘和手錶上一次走到哪一秒 */
    private second = -1;
    /** 上一次坐的椅子，站起來就在它後面 */
    private sat: Seat | null = null;
    /** 玩家自己坐著的樣子：標題時坐在店裡，坐下的時候鏡頭還沒到也看得到 */
    private me: Person | null = null;
    private people: { person: Person; seat: Seat }[] = [];
    /** 自己現在的樣子、還沒照著捏好的身體、還沒捏好的客人 */
    private look: Look | null = null;
    private due: ('walk' | 'sit')[] = [];
    private coming: Game['npcs'][number][] = [];
    /** 會走路的身體還沒捏的客人 */
    private legless: NpcId[] = [];
    private readonly marker: THREE.Group;
    private readonly hemi: THREE.HemisphereLight;
    private readonly sun: THREE.DirectionalLight;
    private readonly signLight: THREE.PointLight;
    private readonly warm: THREE.PointLight;

    private readonly pose: Pose = { pos: new THREE.Vector3(0.4, 1.3, 4.9), look: new THREE.Vector3(0, 1.3, -5), fov: 58 };
    /** 為了看到瞄準的圈，頭多轉了幾弧度 */
    private turned = 0;
    private readonly want: Pose = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 58 };
    private snap = true;
    private time = 0;
    /** 暫停後多久沒畫了 */
    private rest = 0;
    /** 還要補畫幾秒 */
    private stale = 0;
    /** 畫布剛被清掉，要馬上補畫 */
    private blank = true;
    private power = 1;
    private flicker = 0;
    private omen = 0;
    private shake = 0;
    private hop: Hop | null = null;
    private quality: Quality = 'auto';
    /** 這一輪畫了幾格、花了幾秒 */
    private readonly lap = { frames: 0, secs: 0 };
    /** 降之前是什麼樣子，降完沒比較快就換回來 */
    private before: { ratio: number; pace: number } | null = null;
    private settled = false;
    /** 現在畫得多細：一個 CSS 像素畫幾點 */
    ratio = 1;
    /** 畫布真的開多大。比 `ratio` 大的時候只畫左下角那一塊，再放大到滿版 */
    private room = 1;
    private width = 1;
    private height = 1;

    // 手上的狀態：每一格往目標追
    private readonly tip = new THREE.Vector3(0, 1, 0);
    private readonly bob = new THREE.Vector3(0, 0.5, 0);
    private readonly bobFrom = new THREE.Vector3();
    private readonly swing = new THREE.Vector2();
    private readonly swingV = new THREE.Vector2();
    private sink = 0;
    private load = 0;
    private whip = 0;
    /** 蝦子把線往旁邊拖多遠 */
    private haul = 0;
    /** 按著的時候手往上抬 */
    private heave = 0;
    /** 手腕扳起來多少、正在轉多快：撐回來的時候會過頭一點再停 */
    private cock = 0;
    private cocking = 0;
    /** 揚竿揚到哪了，1 就是線已經拉直 */
    private struck = 0;
    /** 蝦子一彈，把鉤子和竿尾一起往下扯多少 */
    private tug = 0;
    /** 鉤到的有多沉；兩隻的時候只算看得到的那隻，不然還沒出水就洩底 */
    heft = 0;
    /** 剛中鉤往下墜的那一下，1 → 0 */
    private plunge = 0;
    private loose = 0;
    private nudged = 0;
    private lowered = 0;
    /** 手機把顯示卡收走了，畫面是空的 */
    lost = false;
    /** 櫃台上的紙有多高（直拿的時候），太高就把老闆往上推 */
    deskPx = 0;
    private raised = 0;
    /** 擋到鏡頭、先不畫的客人 */
    private readonly away = new Set<string>();
    private lastPhase = '';
    private hooked: Shrimp[] = [];
    /** 提在手上的每一隻：什麼時候甩尾、甩完還在怎麼晃 */
    private kicks: { kick: Kick; might: number; swing: number; speed: number }[] = [];
    /** 提在手上的蝦甩了一下 */
    onKick: (might: number) => void = () => {};
    /** 兩隻分開多少：0 只看得到一隻 … 1 各掛各的 */
    private split = 0;
    /** 天秤的橫桿斜多少、正在往哪邊盪 */
    private tilt = 0;
    private tiltV = 0;
    /** 橫桿繞著線轉：轉了多久、轉多大 */
    private twirl = { t: 0, wide: 0 };
    /** 第二隻剛出水，鏡頭湊近看，還剩幾秒 */
    private awe = 0;
    /** 剛跟誰比完：鏡頭轉過去看他 */
    private rival: Person | null = null;
    /** 竿子敲到別人的竿子，還在抖 */
    private rattle = 0;
    private hookedFor: readonly Catch[] | null = null;
    private readonly held = new THREE.Vector3();

    // 烤台上的
    private readonly coals = new Coals();
    private grilling: { shrimp: Shrimp; x: number; z: number; up: number; to: { x: number; z: number }; side: number; flip: number }[] = [];

    constructor(canvas: HTMLCanvasElement, game: Game) {
        this.game = game;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
        // 檢查著色器對不對要停下來等顯示卡，開發時才需要
        this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
        this.renderer.toneMapping = THREE.NeutralToneMapping;
        this.renderer.toneMappingExposure = 1.02;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        this.renderer.shadowMap.autoUpdate = false;
        this.renderer.localClippingEnabled = true;
        const { scene } = this;
        scene.background = new THREE.Color('#10161a');
        scene.fog = new THREE.Fog('#1a2622', 10, 26);
        this.env = reflections(this.renderer);
        scene.environment = this.env;
        canvas.addEventListener('webglcontextlost', () => (this.lost = true));
        canvas.addEventListener('webglcontextrestored', () => {
            // 模型和貼圖 three 會自己重傳；反射是現場畫出來的，要重畫一次
            this.env = reflections(this.renderer);
            scene.environment = this.env;
            this.booth.scene.environment = this.env;
            this.renderer.shadowMap.needsUpdate = true;
            this.blank = true;
            this.lost = false;
        });

        this.hemi = new THREE.HemisphereLight('#f2fff9', '#b9b39a', 1.7);
        this.sun = new THREE.DirectionalLight('#f8fffa', 1.7);
        this.sun.position.set(2.2, 7, 2.6);
        this.sun.castShadow = true;
        this.sun.shadow.mapSize.set(2048, 2048);
        Object.assign(this.sun.shadow.camera, { left: -7.5, right: 7.5, top: 6.5, bottom: -6.5, near: 1, far: 14 });
        this.sun.shadow.bias = -0.0006;
        this.sun.shadow.normalBias = 0.02;
        this.signLight = new THREE.PointLight('#ff5236', 7, 6, 1.8);
        this.signLight.position.set(0, 2.05, -4.3);
        this.warm = new THREE.PointLight('#ffb066', WARM, 4, 1.8);
        this.warm.position.set(GRILL.x, GRILL.top + 0.75, GRILL.z + 0.2);
        scene.add(this.hemi, this.sun, this.signLight, this.warm);

        this.booth = new Booth(this.env);
        this.hall = shelved('hall', buildHall);
        // 緊貼著招牌掛，直的手機在門口才看得到整張
        this.kingFrame.position.set(-2.44, 1.76, -ROOM.z + 0.09);
        this.kingFrame.visible = false;
        this.hall.group.add(this.kingFrame);
        this.roll.position.set(ROLL.x, ROLL.y, ROLL.z);
        this.roll.receiveShadow = true;
        this.hall.group.add(this.roll);
        for (const still of [this.hall.group, this.mirror.root]) catchLight(still, [this.signLight, this.warm]);
        this.mover.onSat = (id, seat) => this.seated(id, seat);
        this.mover.onStool = (seat, back) => this.hall.stools.slide(seat, back);
        this.mover.onShade = () => void (this.renderer.shadowMap.needsUpdate = true);
        this.boss.root.position.set(BOSS_AT.x, BOSS_AT.y, BOSS_AT.z);
        this.dog.root.position.set(2.55, FLOOR_Y, ROOM.z - 1.0);
        this.dog.root.rotation.y = -2.2;
        this.marker = this.makeMarker();
        scene.add(
            this.hall.group, this.water.mesh, this.drops.mesh, this.foam.mesh, this.swarm.mesh, this.guests.mesh, this.confetti.mesh, this.rays.mesh, this.crumbs.mesh, this.pour.root, this.mover.root, this.smoke.root, this.coals.root,
            this.tackle.root, this.neighbours.root, this.boss.root, this.dog.root, this.marker, this.stroll.root, this.mirror.root,
        );
        rest(this.kingFrame, this.roll, this.mirror.root, this.water.mesh, this.drops.mesh, this.foam.mesh, this.swarm.mesh, this.guests.mesh, this.confetti.mesh, this.crumbs.mesh);
        frugal(scene);
        this.walls = new Walls(this.hall.games.root, this.hall.group, this.mirror.root);
        this.plate = new Plate(scene, this.hall.group, [this.hemi, this.sun, this.signLight, this.warm]);
        this.camera.layers.enable(STILL);
        this.tackle.root.visible = false;
        this.resize();
    }

    // ------ 給外面用的

    /** 開店前先把所有材質編好（連坐下後才出現的手和竿子），第一次坐下才不會頓。`next`：每做一步之前叫一次，鐵門上的進度條才會動 */
    async warmUp(next: (step: 'brew' | 'paint') => Promise<void>): Promise<void> {
        await next('brew');
        // 實心、半透明各留一隻看不見的，編好的才不會被回收。公蝦常常第一隻就來，也先捏好；網子裡上次留下的，隨時會拿去烤
        const early: Pick<Catch, 'species' | 'color'>[] = [{ species: 'female' }, { species: 'male' }, { species: 'soft' }, ...this.game.save.net];
        const spares: THREE.Object3D[] = [];
        const { renderer } = this;
        const shoot = studio(this.env);
        for (const { species, color } of new Map(early.map((c) => [`${c.species}:${c.color ?? ''}`, c])).values()) {
            const spare = new Shrimp(species, 50, color);
            spare.root.visible = false;
            shoot.add(spare.root);
            spares.push(spare.root);
        }
        // 獎品照片用的
        for (const kind of ['matte', 'plastic', 'glow'] as const) shoot.add(new THREE.Mesh(new THREE.PlaneGeometry(), finish(kind)));
        const model = new Person('uncle', 'stand');
        // 圖鑑裡人捧著蝦的那種照片，也在同一個棚拍
        shoot.add(model.root);
        const photos = [brew(renderer, shoot, this.booth.camera)];
        this.scene.add(...spares);
        photos.push(brewPortrait(renderer, model));
        model.root.visible = false;
        this.booth.scene.add(model.root);
        this.booth.make(this.look ?? PLAIN);
        this.scene.traverse((o) => {
            if (o instanceof THREE.Light) o.layers.enable(FRESH);
        });
        await Promise.all([...photos, renderer.compileAsync(this.scene, this.camera), renderer.compileAsync(this.booth.scene, this.booth.camera)]);
        await next('paint');
        this.rehearse(this.scene, this.camera);
        this.plate.rehearse(this.renderer, this.scene, this.camera);
        this.rehearse(this.booth.scene, this.booth.camera);
        this.rehearsed = true;
    }

    /** 還沒輪到出場的也先真的畫一次，畫在一個點上。只編不畫的話，貼圖、只露一半的倒影還是會等到出場那一刻才準備。`only`：只有這一個是新的，其他的不用陪著畫 */
    private rehearse(scene: THREE.Scene, camera: THREE.Camera, only?: THREE.Object3D): void {
        const hidden: THREE.Object3D[] = [];
        const culled: THREE.Object3D[] = [];
        (only ?? scene).traverse((o) => {
            if (!o.visible) hidden.push(o);
            if (o.frustumCulled) culled.push(o);
        });
        const { layers } = camera;
        const { shadowMap } = this.renderer;
        const [seen, shadowDue] = [layers.mask, shadowMap.needsUpdate];
        if (only) {
            only.traverseAncestors((o) => {
                if (!o.visible) hidden.push(o);
            });
            only.traverse((o) => o.layers.enable(FRESH));
            layers.set(FRESH);
            // 這時候畫影子的話，整間店只會剩他一個人的影子
            shadowMap.needsUpdate = false;
        }
        for (const o of hidden) o.visible = true;
        for (const o of culled) o.frustumCulled = false;
        this.renderer.setViewport(0, 0, 1, 1);
        this.renderer.render(scene, camera);
        this.fill();
        for (const o of hidden) o.visible = false;
        for (const o of culled) o.frustumCulled = true;
        if (!only) return;
        only.traverse((o) => o.layers.disable(FRESH));
        layers.mask = seen;
        shadowMap.needsUpdate = shadowDue;
    }

    setGame(game: Game): void {
        this.game = game;
        this.dropHooked();
        this.syncPeople();
    }

    /** 換造型。沒報過名的還沒有人 */
    /** 夾娃娃機探頭看旁邊那片玻璃 */
    clawAside = false;

    setMe(look: Look | null): void {
        if (JSON.stringify(look) === JSON.stringify(this.look)) return;
        this.look = look && { ...look };
        this.due = look ? ['walk', 'sit'] : [];
        if (look) this.tackle.hand.wear(grasp(look));
        else {
            this.me?.dispose();
            this.me = null;
            this.stroll.setMe(null);
        }
        this.makeAll();
    }

    /** 慢的手機捏一個人要七八十毫秒，一格只捏一個：會走的自己、坐著的自己，再來是新到的客人。自己換好之前，舊的先留著 */
    private makeOne(): boolean {
        const mine = this.due.shift();
        const guest = mine ? undefined : this.coming.shift();
        if (mine === 'walk') this.stroll.setMe(this.look);
        else if (mine === 'sit') {
            const seat = this.view === 'title' ? this.farSeat : this.me?.root.visible ? (this.sat?.id ?? null) : null;
            this.me?.dispose();
            this.me = new Person(this.look!, 'sit', undefined, this.stroll.me);
            this.scene.add(this.me.root);
            this.seatMe(seat);
        } else if (guest) {
            const person = new Person(guest.id);
            this.place(person, guest.seat);
            this.scene.add(person.root);
            this.people.push({ person, seat: guest.seat });
            if (walks(guest.id)) this.legless.push(guest.id);
            this.clearView();
            this.renderer.shadowMap.needsUpdate = true;
        } else {
            const id = this.legless.shift();
            const twin = id && this.personOf(id);
            if (!twin) return false;
            const { root } = this.mover.prepare(id, twin);
            if (this.rehearsed) this.rehearse(this.scene, this.camera, root);
            return true;
        }
        // 新的身體先畫過，不然站起來走的那一刻會頓。客人馬上就看得到，不用
        const body = mine === 'walk' ? this.stroll.me : mine ? this.me : null;
        if (body && this.rehearsed) this.rehearse(this.scene, this.camera, body.root);
        return true;
    }
    /** 鐵門還沒拉開的時候頓一下沒人看得到，一次做完 */
    private makeAll(): void {
        if (!this.rehearsed) while (this.makeOne());
    }

    /** 把蝦王的照片掛上牆；`null` 是還沒當上 */
    async hangKing(face: Promise<string> | null): Promise<void> {
        this.kingFace = face;
        let map: THREE.Texture | null = null;
        if (face) {
            const img = await picture(face);
            // 等圖的時候又換了一張
            if (this.kingFace !== face) return;
            map = kingPhoto(img);
        }
        this.kingFrame.material.map?.dispose();
        this.kingFrame.material.map = map;
        this.kingFrame.material.needsUpdate = true;
        this.kingFrame.visible = map !== null;
    }

    /** 重寫牆上的高手榜。照片洗好了才換上去 */
    async hangRoll(rows: readonly (Omit<RollEntry, 'faces'> & { shots: readonly Promise<string>[] })[]): Promise<void> {
        this.rollOf = rows;
        const entries = await Promise.all(rows.map(async (r) => ({ ...r, faces: await Promise.all(r.shots.map(picture)) })));
        if (this.rollOf !== rows) return;
        const mat = this.roll.material as THREE.MeshStandardMaterial;
        mat.map?.dispose();
        mat.map = honorRoll(entries);
    }

    private seatMe(id: number | null): void {
        if (!this.me) return;
        this.me.root.visible = id !== null;
        if (id !== null) this.place(this.me, SEATS[id]!);
        this.renderer.shadowMap.needsUpdate = true;
    }

    /** 標題畫面上看得到臉的空位：對面那排、離中間最近的 */
    private get farSeat(): number | null {
        const free = SEATS.filter((s) => s.z < 0 && Math.abs(s.x) < 2.6 && Math.abs(Math.sin(s.yaw)) < 0.5 && !this.taken(s.id));
        return free.length ? free.reduce((a, b) => (Math.abs(b.x) < Math.abs(a.x) ? b : a)).id : null;
    }

    setView(view: View): void {
        this.hall.counter.stop(this.boss);
        if (view === this.view) return;
        this.mover.finish();
        const { pos, look, fov } = this.pose;
        this.hop = { pos: pos.clone(), ...facing(pos, look), fov, done: 0, secs: 0 };
        if (view === 'seats') this.stroll.enter(this.view === 'look' || this.view === 'grill' || this.view === 'claw' ? 'here' : (this.view === 'fish' && this.sat) || 'counter');
        else this.stroll.leave();
        this.view = view;
        this.hall.games.claw.playing(view === 'claw');
        this.remeasure();
        // 要跟老闆講話，他就得在櫃台
        if (view === 'counter' || view === 'title') this.pour.stop();
        if (view === 'fish') this.takeSeat();
        // 自己那塊號碼牌就在下面那排鈕的後面，疊在一起兩邊都看不清楚
        this.hall.plates.forEach((p, i) => (p.visible = view !== 'fish' || i !== this.game.seat?.id));
        this.seatMe(view === 'title' ? this.farSeat : view === 'fish' ? (this.sat?.id ?? null) : null);
        this.clearView();
        this.renderer.shadowMap.needsUpdate = true;
    }

    /** 標題與櫃台：坐在鏡頭正前方的人先不畫，不然滿畫面都是他的後腦勺 */
    private clearView(): void {
        const [near, room] = this.view === 'counter' ? [COUNTER, 2] : this.view === 'title' ? [TITLE_EYE, 2.7] : [null, 0];
        this.away.clear();
        for (const p of this.people) {
            p.person.root.visible = this.mover.body !== null && this.mover.who === p.person.id ? false : !near || Math.hypot(p.seat.x - near.x, p.seat.z - near.z) > room;
            if (!p.person.root.visible) this.away.add(p.person.id);
        }
    }

    /** 同一岸的人坐在中間會擋住他：先不畫 */
    private clearPath({ root }: Person): void {
        const seat = this.game.seat;
        if (!seat) return;
        const { fx, fz } = axes(seat);
        const [x, z] = [seat.x - fx * EYE_BACK_M, seat.z - fz * EYE_BACK_M];
        const [dx, dz] = [root.position.x - x, root.position.z - z];
        const far = Math.hypot(dx, dz);
        for (const { person } of this.people) {
            const [px, pz] = [person.root.position.x - x, person.root.position.z - z];
            const along = (px * dx + pz * dz) / far;
            if (person.root === root || along <= 0 || along >= far || Math.abs(px * dz - pz * dx) / far > IN_WAY_M) continue;
            person.root.visible = false;
            this.away.add(person.id);
        }
    }

    /** 換鏡頭時直接切過去，不要從店的另一頭飛過來 */
    cut(): void {
        this.snap = true;
    }

    setQuality(q: Quality): void {
        this.quality = q;
        this.ratio = q === 'low' ? 1 : Math.min(window.devicePixelRatio, 2);
        this.sun.castShadow = q !== 'low';
        this.renderer.shadowMap.needsUpdate = true;
        this.resize();
    }

    resize(): void {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.room = this.ratio;
        this.renderer.setPixelRatio(this.room);
        this.renderer.setSize(this.width, this.height, false);
        this.fill();
        this.blank = true;
        this.camera.aspect = this.width / this.height;
    }

    /**
     * 照 `ratio` 決定畫布上畫哪一塊，再放大到滿版。畫布換大小要等顯示卡把排隊的都畫完，會頓一下；換一塊畫不用等。
     * 這樣比較占記憶體，所以等暫停的時候才真的換小。
     */
    private fill(): void {
        const { domElement: canvas } = this.renderer;
        const part = Math.min(1, this.ratio / this.room);
        const [w, h] = [Math.floor(canvas.width * part), Math.floor(canvas.height * part)];
        // 多一點點零頭，換算回像素才不會剛好少一格
        this.renderer.setViewport(0, 0, (w + 0.01) / this.room, (h + 0.01) / this.room);
        // 少算一格，放大以後邊邊才不會混到沒畫的地方
        canvas.style.transform = part < 1 ? `scale(${canvas.width / (w - 1)}, ${canvas.height / (h - 1)})` : '';
    }

    /** 拇指在畫面上滑多少，下竿點就在水面上移多少 */
    drag(dx: number, dy: number): void {
        const seat = this.game.seat;
        if (this.view === 'look') {
            this.booth.drag(dx);
            return;
        }
        if (!seat) return;
        const k = 4.6 / Math.min(this.height, 900);
        const { fx, fz, rx, rz } = axes(seat);
        const x = this.aim.x + (rx * dx - fx * dy) * k;
        const z = this.aim.z + (rz * dx - fz * dy) * k;
        Object.assign(this.aim, clampCast(seat, rodOf(this.game.save.rod).feet, x, z));
    }

    /** 選位子時點了畫面：點椅子或它的牌子就走到後面，點地上就走過去，點牆就走到牆邊 */
    tap(x: number, y: number): void {
        const { camera, stroll } = this;
        const eye = camera.position;
        const way = new THREE.Vector3((x / this.width) * 2 - 1, 1 - (y / this.height) * 2, 0.5).unproject(camera).sub(eye).normalize();
        let best: { id: Spotted | null; far: number } = { id: this.mirror.hit(eye, way) ? 'mirror' : onWall(ROLL, eye, way) ? 'board' : onCounter(eye, way) ? 'counter' : null, far: TAP_PX };
        // 牌子跟東西本身都點得到
        const things = stroll.spots.flatMap(({ id, at }): { id: Spotted; spot: THREE.Vector3 }[] => {
            if (typeof id === 'number' && this.taken(id)) return [];
            const sitter = this.people.find((p) => p.person.id === id);
            const bodies = sitter ? [[sitter.seat.x, HEAD_Y, sitter.seat.z] as const, [sitter.seat.x, STOOL_Y + 0.2, sitter.seat.z] as const] : typeof id === 'number' ? [[SEATS[id]!.x, STOOL_Y, SEATS[id]!.z] as const] : id === 'grill' ? [-0.5, 0, 0.5].map((dx) => [GRILL.x + dx, GRILL.top, GRILL.z] as const) : id === 'claw' ? [0.6, 1.2].map((y) => [CLAW_AT.x, FLOOR_Y + y, CLAW_AT.z] as const) : [];
            return [at.clone(), ...bodies.map((p) => new THREE.Vector3(...p))].map((spot) => ({ id, spot }));
        });
        for (const { id, spot } of things) {
            const p = this.toScreen(spot);
            const far = Math.hypot(p.x - x, p.y - y);
            // 投影過的 z 超過 1 是在鏡頭背後
            if (spot.z < 1 && far < best.far) best = { id, far };
        }
        if (best.id !== null) {
            stroll.goTo(best.id);
            return;
        }
        const far = way.y < 0 ? Math.min(TAP_REACH_M, (FLOOR_Y - eye.y) / way.y) : TAP_REACH_M;
        way.multiplyScalar(far);
        stroll.go({ x: eye.x + way.x, z: eye.z + way.z });
    }

    /** 眼睛現在該看的地方在螢幕的哪裡：瞄準的圈，或是浮標 */
    focus(): { x: number; y: number } {
        const { phase } = this.game.fishing;
        const { bob, aim } = this;
        return this.toScreen(phase === 'ready' ? new THREE.Vector3(aim.x, 0, aim.z) : phase === 'fight' ? bob.clone() : new THREE.Vector3(bob.x, 0, bob.z));
    }
    /** 講一句話的時候貼在哪：剛剛下竿的地方，浮標尖的上面。正在拉的時候要看線，改到水底下（`under`） */
    where(): { x: number; y: number; under: boolean } {
        const { phase, spot } = this.game.fishing;
        const at = phase === 'ready' && !spot.x && !spot.z ? this.aim : spot;
        const under = phase === 'fight';
        return { ...this.toScreen(new THREE.Vector3(at.x, under ? -SHRIMP_DEEP_M : FLOAT_TOP, at.z)), under };
    }

    /** 提到眼前看的時候，每一隻的蝦頭在哪 */
    prizes(): { x: number; y: number }[] {
        return this.view === 'fish' && this.game.fishing.phase === 'landed' ? this.hooked.map((s) => this.toScreen(s.root.parent!.position.clone())) : [];
    }

    toScreen(v: THREE.Vector3): { x: number; y: number } {
        v.project(this.camera);
        return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
    }

    /** 在店裡走的時候，自己的頭頂在畫面上哪裡：稱號掛在那上面 */
    get crownAt(): { x: number; y: number } | null {
        const { me } = this.stroll;
        return this.view === 'seats' && me?.root.visible ? this.toScreen(me.top(new THREE.Vector3())) : null;
    }

    private personOf(id: string) {
        if (id === 'boss') return this.pour.out ? this.pour.boss : this.boss;
        return (this.mover.who === id && this.mover.body) || this.people.find((p) => p.person.id === id)?.person;
    }
    /** 有人正在走去別的位子 */
    get moving(): boolean {
        return this.mover.who !== null;
    }
    /** 老闆不在櫃台：提著桶子在店裡走 */
    get bossOut(): boolean {
        return this.pour.out;
    }

    /** 老闆正在倒蝦，玩家坐著看 */
    get pouring(): boolean {
        return this.view === 'fish' && this.pour.showing;
    }
    gladBoss(): void {
        this.boss.cheer(this.camera.position, 1.1);
    }
    /** 老闆把蝦秤一秤、把錢遞過來 */
    deal(what: Deal): void {
        this.hall.counter.begin(what);
    }
    /** 老闆遞過來的錢在畫面上哪裡 */
    get cashAt(): { x: number; y: number } {
        return this.toScreen(this.hall.counter.cash);
    }
    set onPour(tell: Pour['onStage']) {
        this.pour.onStage = (stage, nth) => {
            const at = this.pour.boss.root.position;
            if (stage === 'call') for (const { person } of this.people) person.watch(at, SHOW_MS / 1000);
            if (stage === 'land') for (const { person } of this.people) person.cheer(at, 1.1);
            tell(stage, nth);
        };
    }
    /** 坐著抬頭看的時候，螢幕寬度的一半是幾弧度 */
    private get loungeHalf(): number {
        const aspect = this.width / this.height;
        return halfWidth(aspect < 0.8 ? LOUNGE_FOV.tall : LOUNGE_FOV.wide, aspect);
    }
    /** 老闆站哪裡倒，這個位子的人才看得到 */
    private pourSpot(seat: Seat): PourSpot {
        const { fx, fz } = axes(seat);
        const ahead = Math.atan2(fx, fz);
        const { pos, look } = this.want;
        const now = this.view === 'fish' ? Math.atan2(look.x - pos.x, look.z - pos.z) : ahead;
        return pourSpot({ x: seat.x - fx * EYE_BACK_M, z: seat.z - fz * EYE_BACK_M }, now, ahead, this.loungeHalf);
    }

    /** 面向門外是 1，背對著是 -1 */
    get towardDoor(): number {
        return this.camera.getWorldDirection(new THREE.Vector3()).z;
    }

    /** 這張椅子有沒有在畫面裡，旁邊留一點 */
    private looksAt(s: Seat): boolean {
        const v = new THREE.Vector3(s.x, STOOL_Y, s.z).project(this.camera);
        return v.z < 1 && Math.abs(v.x) < 1.4 && Math.abs(v.y) < 1.4;
    }
    /** 這個人現在有沒有在畫面裡 */
    sees(id: string): boolean {
        const person = this.personOf(id);
        if (!person?.root.visible) return false;
        const v = person.top(new THREE.Vector3()).project(this.camera);
        return v.z < 1 && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.95;
    }

    /** 誰在講話：對話泡泡的尾巴要指到他頭上 */
    speaker(id: string): { x: number; y: number; chin: number } | null {
        const person = this.personOf(id);
        if (!person) return null;
        person.talk = Math.max(person.talk, 0.3);
        const v = person.top(new THREE.Vector3());
        const behind = v.clone().sub(this.camera.position).dot(this.camera.getWorldDirection(new THREE.Vector3())) < 0;
        const chin = this.toScreen(v.clone().setY(v.y - HEAD_M)).y;
        return behind ? null : { ...this.toScreen(v), chin };
    }

    syncPeople(): void {
        const want = this.game.npcs;
        this.mover.finish();
        this.people = this.people.filter((p) => {
            const n = want.find((w) => w.id === p.person.id);
            if (!n) {
                this.mover.drop(p.person.id as NpcId);
                p.person.dispose();
                return false;
            }
            this.place(p.person, n.seat);
            p.seat = n.seat;
            return true;
        });
        this.coming = want.filter((n) => !this.people.some((p) => p.person.id === n.id));
        this.legless = this.legless.filter((id) => want.some((n) => n.id === id));
        this.makeAll();
        this.clearView();
        this.renderer.shadowMap.needsUpdate = true;
    }

    handle(e: GameEvent): void {
        const f = this.game.fishing;
        const { x, z } = f.spot;
        switch (e.type) {
            case 'splash':
                this.water.ripple(x, z, 0.42);
                this.drops.burst(x, 0, z, 12, 1.1);
                break;
            case 'beat':
                if (e.kind === 'take' || e.kind === 'dive' || e.kind === 'fake') this.water.ripple(x, z, 0.24);
                break;
            case 'knock':
                this.rattle = 1;
                this.personOf(e.id)?.watch(this.camera.position, 1.6);
                break;
            case 'seen':
                this.water.ripple(this.held.x, this.held.z, 0.6);
                this.drops.burst(this.held.x, 0, this.held.z, 14, 1.2);
                break;
            case 'two':
                this.awe = AWE_S;
                this.shake = 0.5;
                this.water.ripple(this.held.x, this.held.z, 0.8);
                this.drops.burst(this.held.x, 0, this.held.z, 30, 1.9);
                break;
            case 'hooked':
                this.heft = heftOf(this.game.fishing.fight!.catches[0]!.g);
                this.plunge = 1;
                this.whip = 1;
                this.shake = 0.5;
                this.water.ripple(x, z, 0.55);
                this.drops.burst(x, 0, z, 16, 1.3);
                break;
            case 'miss':
            case 'reel':
                this.whip = e.type === 'miss' ? 1 : 0.4;
                this.water.ripple(x, z, 0.4);
                this.drops.burst(x, 0, z, e.type === 'miss' ? 12 : 5, 1.1);
                break;
            case 'lose':
                this.whip = 1;
                this.shake = 0.35;
                this.water.ripple(this.held.x, this.held.z, 0.6);
                this.drops.burst(this.held.x, Math.max(0, this.held.y), this.held.z, 18, 1.4);
                break;
            case 'flick': {
                const { heft } = this;
                if (this.held.y < 0.12) {
                    this.water.ripple(this.held.x, this.held.z, 0.5 + heft * 0.35);
                    this.drops.burst(this.held.x, 0, this.held.z, 12 + Math.round(heft * 24), 1.2 + heft * 0.7, undefined, 1 + heft * 0.3);
                } else this.drops.burst(this.held.x, this.held.y - 0.12, this.held.z, 7 + Math.round(heft * 16), 0.9 + heft * 0.5, undefined, 1 + heft * 0.3);
                break;
            }
            case 'run':
                this.water.ripple(this.held.x, this.held.z, 0.5);
                this.drops.burst(this.held.x, Math.max(0, this.held.y), this.held.z, 10, 1.1);
                break;
            case 'grip':
                this.water.ripple(this.held.x, this.held.z, 0.35);
                break;
            case 'free':
                this.whip = 0.5;
                this.shake = 0.3;
                this.water.ripple(this.held.x, this.held.z, 0.55);
                this.drops.burst(this.held.x, Math.max(0, this.held.y), this.held.z, 14, 1.2);
                break;
            case 'stock':
                if (this.game.seat && !this.pour.out) {
                    this.pourFor = this.game.seat.id;
                    this.pour.start(this.pourSpot(this.game.seat));
                }
                break;
            case 'npc': {
                const n = this.game.npcs.find((k) => k.id === e.id);
                if (n) {
                    this.water.ripple(n.spot.x, n.spot.z, 0.5);
                    this.drops.burst(n.spot.x, 0, n.spot.z, 12, 1.2);
                }
                break;
            }
            case 'omen':
                this.omen = 1;
                this.flicker = 1.6;
                this.shake = 0.8;
                break;
            case 'blackout':
                this.flicker = 0.8;
                break;
        }
    }

    /** 釣到值得慶祝的：左右各一支拉炮，店裡的人往這邊看。`grand` 再加一圈光芒 */
    cheer(grand: boolean): void {
        const { camera, confetti } = this;
        const m = camera.matrixWorld.elements;
        const right = new THREE.Vector3(m[0], m[1], m[2]);
        const up = new THREE.Vector3(m[4], m[5], m[6]);
        const hh = Math.tan((camera.fov * Math.PI) / 360) * POP_M;
        const hw = Math.min(hh * camera.aspect, hh);
        const mid = camera.position.clone().addScaledVector(up.clone().cross(right), POP_M);
        for (const s of [-1, 1]) {
            confetti.pop(
                mid.clone().addScaledVector(right, s * hw * 1.05).addScaledVector(up, -hh * 0.15),
                right.clone().multiplyScalar(-s * hw * 1.5).addScaledVector(up, hh * 3.4),
                grand ? 45 : 18,
            );
        }
        this.glory = grand;
        for (const { person } of this.people) person.cheer(camera.position, grand ? 2.4 : 1.4);
        this.personOf('boss')?.cheer(camera.position, grand ? 2.4 : 1.4);
    }

    /** 比完了，抬頭看對手；`null` 是看完了，回來看池子 */
    faceDuel(id: string | null): void {
        this.rival?.calm();
        this.rival = (id && this.personOf(id)) || null;
        this.clearView();
        if (this.rival) {
            // 他舉竿子的時候，線不會跟著竿尾走，所以他的浮標跟線先收起來
            this.away.add(this.rival.id);
            this.clearPath(this.rival);
        }
        this.renderer.shadowMap.needsUpdate = true;
        this.rival?.watch(this.camera.position, FACE_OFF_S);
    }
    /** 轉過去看他。要搬走的（`to`）先站起來；不搬的坐著唸 */
    faceScold(id: NpcId, to: Seat | null): void {
        const p = this.people.find((k) => k.person.id === id);
        if (!p) return;
        this.faceDuel(id);
        if (to && this.mover.has(id)) this.mover.start(id, p.person, p.seat, to, this.camera.position);
        else if (to) this.seated(id, to);
        else p.person.grumble(this.camera.position, FACE_OFF_S);
    }
    /** 唸完了：要搬的人拿著竿子走掉 */
    sendOff(): void {
        this.mover.leave();
    }
    private seated(id: NpcId, to: Seat): void {
        const p = this.people.find((k) => k.person.id === id);
        if (p) {
            this.place(p.person, to);
            p.seat = to;
        }
        this.clearView();
        this.renderer.shadowMap.needsUpdate = true;
        this.onSettled(id);
    }
    /** 換位子的人坐好了 */
    onSettled: (id: NpcId) => void = () => {};
    /** 輸贏蓋上去的那一刻，他的反應和旁邊的人的反應 */
    sealDuel(end: 'won' | 'lost' | 'draw', grand = false): void {
        const at = this.camera.position;
        const { rival } = this;
        if (end === 'won') {
            this.cheer(grand);
            rival?.sulk(at, FACE_OFF_S);
        } else if (end === 'lost' && rival) {
            const his = rival.root.position;
            for (const { person } of this.people) if (person !== rival) person.cheer(his, 1.4);
            rival.triumph(at, FACE_OFF_S);
        }
    }

    // ------ 烤蝦

    layGrill(list: readonly Catch[], grill: Grill): void {
        this.clearGrill();
        const rnd = scatter(list.length + 3);
        this.coals.grill = grill;
        this.hall.charcoal.visible = false;
        this.grilling = list.map((c, i) => {
            const shrimp = new Shrimp(c.species, c.g, c.color);
            shrimp.root.scale.multiplyScalar(Math.min(1, 0.16 / shrimp.root.scale.x));
            shrimp.pose(0.62);
            shrimp.root.rotation.set(0, Math.PI / 2 + (rnd() - 0.5) * 0.3, Math.PI / 2, 'YXZ');
            this.scene.add(shrimp.root);
            const { x, z } = grill.list[i]!;
            return { shrimp, x, z, up: 0, to: { x, z }, side: 0, flip: 0 };
        });
        this.warm.intensity = 2.2;
    }
    clearGrill(): void {
        for (const g of this.grilling) g.shrimp.dispose();
        this.grilling = [];
        this.coals.grill = null;
        this.hall.charcoal.visible = true;
        this.warm.intensity = WARM;
    }
    flipGrill(i: number): void {
        const g = this.grilling[i];
        if (g) g.side++;
    }
    /** 夾著的那一隻現在要去哪 */
    carryGrill(i: number, x: number, z: number): void {
        const g = this.grilling[i];
        if (g) g.to = { x, z };
    }
    /** 每一隻在畫面上哪裡 */
    grillSpots(): { x: number; y: number }[] {
        return this.grilling.map((g) => this.toScreen(g.shrimp.root.position.clone()));
    }
    /** 烤網上的一點在畫面上哪裡 */
    grillAt(x: number, z: number): { x: number; y: number } {
        return this.toScreen(new THREE.Vector3(GRILL.x + x, GRILL_LIE_Y, GRILL.z + z));
    }
    /** 畫面上這一點是烤網的哪裡 */
    grillPoint(x: number, y: number): { x: number; z: number } {
        const { position: eye } = this.camera;
        const way = new THREE.Vector3((x / this.width) * 2 - 1, 1 - (y / this.height) * 2, 0.5).unproject(this.camera).sub(eye);
        const at = way.multiplyScalar((GRILL_LIE_Y - eye.y) / way.y).add(eye);
        return { x: THREE.MathUtils.clamp(at.x - GRILL.x, -0.3, 0.3), z: THREE.MathUtils.clamp(at.z - GRILL.z, -0.25, 0.42) };
    }

    /** 按了東西，暫停著也要補畫 */
    touched(): void {
        this.stale = STALE_S;
    }

    // ------ 每一格

    render(dt: number, moving: boolean): void {
        // 暫停：時間不走，就不用重畫：歇著的顯示卡突然要畫一整張會頓一下。按過東西才補幾張，換了餌、換了竿子才看得到。鏡頭走到一半、紙花還在飄就讓它跑完
        if (!moving && !this.hop && !this.confetti.flying) {
            this.rest += dt;
            this.stale -= dt;
            if (!this.blank && (this.rest < REST_S || (this.stale <= 0 && this.room <= this.ratio))) return;
            dt = 0;
            // 停著沒在畫，這時候把畫布換小不會頓
            if (this.room > this.ratio) this.resize();
        }
        this.rest = 0;
        this.blank = false;
        this.time += dt;
        const t = this.time;
        const { game } = this;
        this.makeOne();
        if (this.view === 'look') {
            this.booth.render(this.renderer, dt, t, this.width, this.height);
            return;
        }
        // 要在畫之前改：放大的倍數跟畫的那一塊要同一格換，換大小還會把畫布清掉
        if (dt) this.adapt(dt);
        this.lighting(dt);
        this.water.tick(dt);
        this.foam.tick(dt);
        this.drops.tick(dt);
        this.smoke.tick(dt);
        this.confetti.tick(dt);
        const { phase } = game.fishing;
        const line = phase === 'flying' || phase === 'soak' || phase === 'bite' ? game.fishing.spot : phase === 'fight' ? this.held : null;
        if (moving) this.swarm.tick(dt, t, game.pool, game.blackoutMs > 0, this.water, this.drops, line);
        if (!game.seat) this.guests.clear();
        else if (moving) this.guests.tick(dt, t, game.fishing, this.scout(game.seat), game.blackoutMs > 0, this.water);
        this.crumbs.tick(t, game.fishing.crumbling, game.fishing.spot.x, game.fishing.spot.z);
        const busy = phase === 'flying' || phase === 'bite' || phase === 'fight' || phase === 'landed';
        if (moving) {
            if (this.view === 'fish' && game.seat && game.seat.id !== this.pourFor) {
                this.pourFor = game.seat.id;
                this.pour.move(this.pourSpot(game.seat));
            }
            this.pour.tick(dt, t, {
                free: this.view !== 'fish' || (!busy && !this.aiming),
                keep: phase === 'soak' ? game.fishing.spot : null,
                walker: this.view === 'seats' && this.stroll.me ? this.stroll.me.root.position : this.mover.body?.root.position ?? null,
            }, this.water, this.drops, this.swarm);
            this.mover.tick(dt, t);
            const { astray } = this.mover;
            if (astray && !this.looksAt(astray)) {
                this.mover.tidy();
                this.renderer.shadowMap.needsUpdate = true;
            }
        }
        // 站起來的那一刻，鏡頭改看站著的身體
        if (this.rival && this.rival.id === this.mover.who) this.rival = this.mover.body ?? this.rival;
        this.neighbours.tick(dt, t, game.npcs, this.away);
        const { near } = this.stroll;
        for (const p of this.people) {
            p.person.heed = this.view === 'seats' && near === p.person.id ? (this.stroll.me?.root.position ?? null) : null;
            p.person.tick(dt, t, (game.npcs.find((n) => n.id === p.person.id)?.pullingMs ?? 0) > 0);
        }
        if (this.me?.root.visible) this.me.tick(dt, t, false);
        if (this.view === 'seats') this.stroll.tick(dt, t, (id) => this.taken(id), this.camera);
        if (this.boss.root.visible === this.pour.out) {
            this.boss.root.visible = !this.pour.out;
            this.renderer.shadowMap.needsUpdate = true;
        }
        if (this.boss.root.visible) this.boss.tick(dt, t, false);
        this.hall.counter.tick(dt, t, this.boss);
        this.dog.tick(t);
        this.hall.tick(dt, t);
        this.grill(dt, t);
        this.marks(dt, t);
        this.frame(dt);
        this.hands(dt, t);
        const now = new Date();
        if (now.getSeconds() !== this.second) {
            this.second = now.getSeconds();
            this.hall.tell(now);
            this.tackle.hand.tell(now);
        }
        this.mirror.on = this.view === 'seats' && this.quality !== 'low' && !this.dull;
        this.mirror.tick(dt, this.camera.position);
        this.mirror.draw(this.renderer, this.scene, this.camera, this.brushPast(), this.stroll.signs, () => this.plate.draw(this.renderer, this.scene, this.camera, this.hemi.intensity + this.warm.intensity * 100));
        this.walls.close();
        if (this.mirror.live) this.plate.skip();
        // 貼上底片以後只要畫一半的東西，不可以跟之前的混在一起算
        if (this.plate.live !== this.pasted) {
            this.pasted = this.plate.live;
            this.remeasure();
        }
    }

    private brushPast(): readonly THREE.Object3D[] {
        this.close.length = 0;
        // 收起來的牆鏡子裡還是要有。走去別的畫面的路上，鏡頭還在牆外面
        if (this.view === 'seats' || this.hop) this.close.push(...this.walls.open(this.camera.position));
        if (this.view !== 'seats') return this.close;
        const { x, y, z } = this.camera.position;
        for (const { person, seat } of this.people) {
            person.root.visible = Math.hypot(seat.x - x, HEAD_Y - y, seat.z - z) > BRUSH_M && !this.stroll.behind(seat);
            if (!person.root.visible) this.close.push(person.root);
        }
        const { boss, out } = this.pour;
        if (out) {
            boss.root.visible = Math.hypot(boss.root.position.x - x, HEAD_Y - y, boss.root.position.z - z) > BRUSH_M;
            if (!boss.root.visible) this.close.push(boss.root);
        }
        return this.close;
    }

    private lighting(dt: number): void {
        const out = this.game.blackoutMs > 0;
        this.power = chase(this.power, out ? 0 : 1, out ? 9 : 5, dt);
        this.flicker = Math.max(0, this.flicker - dt);
        const buzz = this.flicker > 0 && Math.sin(this.time * 47) * Math.sin(this.time * 31) > 0.12 ? 0.35 : 1;
        const k = this.power * buzz;
        this.omen = Math.max(0, this.omen - dt / 9);
        this.water.light = 0.1 + 0.9 * k;
        this.water.omen = Math.min(1, this.omen * 2.2);
        this.hemi.intensity = 0.22 + 1.5 * k;
        this.sun.intensity = 0.1 + 1.6 * k;
        this.signLight.intensity = 5 * k;
        this.scene.environmentIntensity = 0.1 + 0.45 * k;
        this.hall.setPower(k);
    }

    private grill(dt: number, t: number): void {
        this.coals.tick(t);
        const { grill } = this.coals;
        if (!grill) return;
        this.grilling.forEach((g, i) => {
            const s = grill.list[i]!;
            const plated = s.off === 'plate';
            if (plated) g.to = { x: (i - 1) * 0.085, z: DISH_Z };
            else if (!s.held) g.to = { x: s.x, z: s.z };
            g.x = chase(g.x, g.to.x, 22, dt);
            g.z = chase(g.z, g.to.z, 22, dt);
            g.up = chase(g.up, s.held ? 0.07 : plated ? -0.1 : 0, 16, dt);
            g.flip = chase(g.flip, g.side, 11, dt);
            const air = Math.abs(Math.sin(g.flip * Math.PI));
            const { root } = g.shrimp;
            root.visible = s.off !== 'burnt';
            root.position.set(GRILL.x + g.x, GRILL_LIE_Y + g.up + air * 0.16, GRILL.z + g.z);
            root.rotation.z = Math.PI / 2 + g.flip * Math.PI + (s.off || s.held ? 0 : Math.sin(t * 9 + i) * 0.006);
            g.shrimp.roast(s.heat, Math.cos(g.flip * Math.PI));
            if (s.off || s.held) return;
            const dark = smooth01((s.heat[s.down] - GOOD[1]) * 5);
            // 熟了就冒白煙，過頭了變黑煙
            const ripe = sideLook(s.heat[s.down]) === 'raw' ? 0 : 0.09;
            if (Math.random() < (0.01 + 0.02 * grill.hotAt(s.x, s.z) + ripe + dark * 0.06) * dt * 60) this.smoke.puff(g.x, g.z, dark);
        });
    }

    private marks(dt: number, t: number): void {
        const f = this.game.fishing;
        const show = this.view === 'fish' && this.game.isFishing && f.phase === 'ready';
        this.marker.visible = show;
        if (show) {
            this.marker.position.set(this.aim.x, 0.006, this.aim.z);
            // 太靠近別人的浮標，放開就會纏在一起
            this.markerMat.color.set(this.game.snags(this.aim.x, this.aim.z) ? '#ff4a2e' : '#fff3b0');
            const pulse = this.aiming || this.showing ? 1.12 : 1 + Math.sin(t * 3.4) * 0.06;
            this.marker.children[0]!.scale.setScalar(pulse);
            this.marker.children[0]!.rotation.y += dt * 0.7;
        }
    }

    /** 這個畫面的鏡頭該在哪 */
    private aimCamera(dt: number): void {
        const { pos, look } = this.want;
        const tall = this.width / this.height < 0.8;
        const t = this.time;
        if (this.view === 'title') {
            pos.set(TITLE_EYE.x + Math.sin(t * 0.12) * 0.5, 1.28 + Math.sin(t * 0.17) * 0.07, TITLE_EYE.z);
            look.set(0, tall ? 0.5 : 0.8, -5);
            this.want.fov = tall ? 60 : 44;
        } else if (this.view === 'counter') {
            pos.set(COUNTER.x + (tall ? 0.04 : 0.2), 1.34, COUNTER.z + 1.75);
            look.set(COUNTER.x + (tall ? -0.02 : 0.62), tall ? 0.42 : 0.72, COUNTER.z - 0.5);
            this.want.fov = tall ? 66 : 50;
        } else if (this.view === 'seats') this.stroll.lens(dt, tall, this.want);
        else if (this.view === 'grill') {
            pos.set(GRILL.x, GRILL.top + 0.98, GRILL.z + 0.52);
            look.set(GRILL.x, GRILL.top, GRILL.z + (tall ? 0 : 0.02));
            // 又窄又長的手機：退到整片放得到蝦的地方都在畫面裡
            const perM = this.width / 2 / GRILL_SEE_M;
            const far = pos.distanceTo(look);
            this.want.fov = tall ? Math.max(58, THREE.MathUtils.radToDeg(2 * Math.atan(this.height / (2 * far * perM)))) : 44;
        } else if (this.view === 'claw') {
            // 從斜上方看進玻璃裡，前後才分得出來。整台的寬度要放得進畫面
            const [far, high, low] = [tall ? 1.75 : 1.5, FLOOR_Y + 1.62, FLOOR_Y + (tall ? 1.1 : 1.14)];
            if (this.clawAside) pos.set(CLAW_AT.x - far, high, CLAW_AT.z);
            else pos.set(CLAW_AT.x, high, CLAW_AT.z - far);
            look.set(CLAW_AT.x, low, CLAW_AT.z);
            const wide = THREE.MathUtils.radToDeg(2 * Math.atan((CLAW_HALF_M / (1.75 - 0.4)) * (this.height / this.width)));
            this.want.fov = tall ? Math.min(76, Math.max(46, wide)) : 46;
        } else this.seatCamera(tall);
    }

    /** 從這張椅子盯著釣點看，哪裡看得清楚 */
    private scout(seat: Seat): Scout {
        const { fx, fz } = axes(seat);
        const { x, z } = this.game.fishing.spot;
        const { gazer, width, height } = this;
        const key = `${seat.id} ${x} ${z} ${width} ${height}`;
        if (gazer.name !== key) {
            gazer.name = key;
            gazer.aspect = width / height;
            gazer.fov = gazer.aspect < 0.8 ? GAZE_FOV.tall : GAZE_FOV.wide;
            gazer.position.set(seat.x - fx * EYE_BACK_M, EYE_Y, seat.z - fz * EYE_BACK_M);
            gazer.lookAt(x, 0.1, z);
            gazer.updateProjectionMatrix();
            gazer.updateMatrixWorld();
        }
        return { key, top: height < SHORT_PX ? CLEAR_BELOW.short : CLEAR_BELOW.tall, see: (px, pz) => new THREE.Vector3(px, 0, pz).project(gazer) };
    }

    private seatCamera(tall: boolean): void {
        const seat = this.game.seat;
        if (!seat) return;
        const { pos, look } = this.want;
        const { fx, fz } = axes(seat);
        const f = this.game.fishing;
        pos.set(seat.x - fx * EYE_BACK_M, EYE_Y, seat.z - fz * EYE_BACK_M);
        const zoomed = f.phase === 'soak' || f.phase === 'bite' || (f.phase === 'flying' && f.phaseT > 350);
        const { x: px, z: pz } = zoomed ? f.spot : f.phase === 'fight' ? this.reeledTo(seat) : this.aim;
        if (zoomed) {
            look.set(px, 0.1, pz);
            this.want.fov = tall ? GAZE_FOV.tall : GAZE_FOV.wide;
        } else if (f.phase === 'fight') {
            // 橫的畫面矮，抬頭一點、拉遠一點，竿尾才不會跑出去
            const follow = this.haul > 0 ? CHASE.right : CHASE.left;
            look.set(lerp(px, this.held.x, follow), (tall ? 0.05 : 0.22) + this.held.y * 0.7, lerp(pz, this.held.z, follow));
            this.want.fov = tall ? 58 : 48;
            if (this.awe > 0) {
                look.y -= tall ? 0.02 : 0.12;
                this.want.fov = tall ? GAZE_FOV.tall : GAZE_FOV.wide;
            }
        } else {
            const ahead = SEAT_BACK + 1.6;
            const mix = this.aiming || this.showing ? 0.62 : 0.4;
            const { x, z, turn } = overlook(pos, { x: seat.x + fx * ahead, z: seat.z + fz * ahead }, this.aim, mix, this.loungeHalf);
            look.set(x, 0.12, z);
            this.turned = turn;
            this.want.fov = tall ? LOUNGE_FOV.tall : LOUNGE_FOV.wide;
        }
        if (this.rival) {
            const { x, z } = this.rival.root.position;
            // 遠的拉近看、近的抬頭看：人都佔畫面差不多大，底下留給比數
            const far = Math.hypot(x - pos.x, z - pos.z);
            look.set(x, FACE_OFF.y - (tall ? FACE_OFF.under : FACE_OFF.underWide), z);
            this.want.fov = Math.max(FACE_OFF.least, Math.min(FACE_OFF.most, (Math.atan(((tall ? FACE_OFF.high : FACE_OFF.highWide) / 2) / far) * 360) / Math.PI));
            return;
        }
        // 老闆在倒蝦：抬頭轉過去看
        if (!this.pour.showing || this.aiming || f.phase === 'fight') return;
        const facing = Math.atan2(look.x - pos.x, look.z - pos.z);
        const { x, z } = swing(look, pos, glance(pos, facing, this.pour.stage, this.loungeHalf).turn);
        look.set(x, LOOK_UP_Y, z);
        this.want.fov = tall ? LOUNGE_FOV.tall : LOUNGE_FOV.wide;
    }

    private frame(dt: number): void {
        this.aimCamera(dt);
        this.follow(dt);
        this.shake = Math.max(0, this.shake - dt * 1.6);
        this.awe -= dt;
        const j = this.shake * this.shake * 0.02;
        this.camera.position.copy(this.pose.pos);
        this.camera.position.x += Math.sin(this.time * 61) * j;
        this.camera.position.y += Math.sin(this.time * 73) * j;
        this.camera.fov = this.pose.fov;
        this.raiseView(dt);
        this.camera.lookAt(this.pose.look);
        this.camera.updateProjectionMatrix();
        this.camera.updateMatrixWorld();
    }

    private follow(dt: number): void {
        const { pose, want, hop } = this;
        // 走路的時候鏡頭緊跟著手指，緩衝在 `Stroll.lens` 裡
        const k = this.snap || (!hop && this.view === 'seats') ? 1 : 1 - Math.exp(-dt * (this.view === 'fish' && !this.pour.showing ? 5 : 3.4));
        if (hop && !this.snap) {
            const to = facing(want.pos, want.look);
            const turn = Math.atan2(Math.sin(to.yaw - hop.yaw), Math.cos(to.yaw - hop.yaw));
            hop.secs ||= Math.min(1.25, 0.5 + hop.pos.distanceTo(want.pos) * 0.07 + (Math.abs(turn) / Math.PI) * 0.4);
            hop.done = Math.min(1, hop.done + dt / hop.secs);
            const e = smooth01(hop.done);
            const [yaw, pitch] = [hop.yaw + turn * e, lerp(hop.pitch, to.pitch, e)];
            pose.pos.lerpVectors(hop.pos, want.pos, e);
            pose.look.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(want.pos.distanceTo(want.look)).add(pose.pos);
            pose.fov = lerp(hop.fov, want.fov, e);
        } else {
            // 越近走越慢的話，最後一公釐要走一秒，看不出在動卻一直停不下來，底片就貼不上去。所以至少走這麼快
            pose.pos.lerp(want.pos, Math.max(k, homing(pose.pos.distanceTo(want.pos), HOME_M, dt)));
            pose.look.lerp(want.look, Math.max(k, homing(pose.look.distanceTo(want.look), HOME_M, dt)));
            pose.fov = lerp(pose.fov, want.fov, Math.max(k, homing(Math.abs(pose.fov - want.fov), HOME_DEG, dt)));
        }
        if (this.snap || hop?.done === 1) this.hop = null;
        this.snap = false;
        if (this.view === 'fish' && this.me?.root.visible && pose.pos.distanceTo(want.pos) < INSIDE_M) {
            this.seatMe(null);
            this.renderer.shadowMap.needsUpdate = true;
        }
    }

    /** 櫃台的紙太高就整個往上推，老闆的臉才看得到 */
    private raiseView(dt: number): void {
        const { camera, width: w, height: h } = this;
        this.raised = chase(this.raised, this.view === 'counter' ? Math.min(h * RAISE_MAX, Math.max(0, this.deskPx - h * DESK_SHARE)) : 0, 6, dt);
        if (this.raised >= 0.5) camera.setViewOffset(w, h, 0, this.raised, w, h);
        else if (camera.view) camera.clearViewOffset();
    }

    /** 竿子、線、浮標、鉤子上的蝦 */
    private hands(dt: number, t: number): void {
        const seat = this.game.seat;
        const arrived = this.pose.pos.distanceToSquared(this.want.pos) < 0.3;
        const show = this.view === 'fish' && seat !== null && arrived && !(this.rival && this.lowered > HAND_GONE);
        this.tackle.root.visible = show;
        if (!show || !seat) {
            this.water.murk(null);
            // 坐定了才從畫面底下把竿子舉起來
            this.lowered = 1.4;
            return;
        }
        const { save, fishing: f } = this.game;
        this.tackle.equip(save.rod, save.rig, save.flair);
        const { fx, fz, rx, rz } = axes(seat);

        // 手永遠在畫面右下角，鏡頭拉近也不會跑掉
        const m = this.camera.matrixWorld.elements;
        const right = new THREE.Vector3(m[0], m[1], m[2]);
        const up = new THREE.Vector3(m[4], m[5], m[6]);
        const fwd = new THREE.Vector3(-m[8]!, -m[9]!, -m[10]!);
        const depth = WRIST_AT.z;
        const hh = Math.tan((this.camera.fov * Math.PI) / 360) * depth;
        const hw = Math.min(hh * this.camera.aspect, hh * 0.72);
        const phase = f.phase;
        // 看戰利品的時候手放下去，不要擋在蝦子前面
        this.lowered = chase(this.lowered, this.rival ? AWAY_HAND : phase === 'landed' ? 0.75 : phase === 'soak' || phase === 'bite' ? 0.14 : 0, 7, dt);
        this.heave = chase(this.heave, phase === 'fight' && f.holding ? 1 : 0, 9, dt);
        // 前臂和手腕停在原地，出力的只有手腕
        const wrist = this.camera.position.clone().addScaledVector(fwd, depth).addScaledVector(right, hw * (WRIST_AT.x + this.lowered * 0.25)).addScaledVector(up, -hh * (WRIST_AT.y + this.lowered));

        // 竿尾要去哪
        if (phase !== this.lastPhase) {
            this.bobFrom.copy(this.bob);
            this.lastPhase = phase;
            this.struck = 0;
            this.remeasure();
        }
        this.whip = Math.max(0, this.whip - dt * 2.6);
        this.flex(dt, phase === 'fight' ? f.fight!.move : null);
        const inWater = phase === 'soak' || phase === 'bite';
        const fighting = phase === 'fight';
        this.plunge = Math.max(0, this.plunge - dt / PLUNGE_S);
        if (fighting) this.swim(dt, t);
        const target = new THREE.Vector3();
        if (inWater) {
            // 浮標往旁邊滑的時候竿尾跟著走，才不會被竿子擋住
            const side = f.float.slide + 0.05;
            target.set(f.spot.x - fx * 0.2 + rx * side, 0.56, f.spot.z - fz * 0.2 + rz * side);
        } else if (fighting) {
            // 竿尾跟在蝦子正上方；牠往旁邊跑，竿尾慢半拍，線就斜了。竿子在右手邊，往右跑要跟緊一點，不然會擋住浮標
            const behind = this.haul * (this.haul > 0 ? 0.06 : 0.3);
            target.set(this.held.x - fx * 0.08 - rx * behind, this.tip.y, this.held.z - fz * 0.08 - rz * behind);
        } else {
            const ahead = SEAT_BACK + 0.62;
            const side = this.aiming || this.showing ? 0.35 : 0.2;
            target.set(lerp(seat.x + fx * ahead, this.aim.x, side), 0.78, lerp(seat.z + fz * ahead, this.aim.z, side));
            if (phase === 'flying') {
                const p = f.phaseT / f.phaseMs;
                target.set(f.spot.x - fx * 0.2, 0.56 + (p < 0.3 ? 0.35 : 0.1), f.spot.z - fz * 0.2);
            } else {
                if (phase === 'landed' || this.rival) target.set(seat.x + fx * 0.9 + rx * 0.75, 0.3, seat.z + fz * 0.9 + rz * 0.75);
                // 頭多轉了多少，竿子就跟著轉多少，吊著的浮標才不會留在畫面外
                if (!this.rival) Object.assign(target, swing(target, this.want.pos, this.turned));
            }
        }
        this.rattle = Math.max(0, this.rattle - dt * 2.4);
        target.addScaledVector(right, Math.sin(t * 62) * this.rattle * 0.09);
        this.nudged = chase(this.nudged, this.nudge, 12, dt);
        target.y += this.whip * 0.38 + this.nudged * 0.12;
        this.tip.lerp(target, 1 - Math.exp(-dt * (this.whip > 0.1 ? 16 : 8)));
        this.load = chase(this.load, f.load, fighting ? 14 : inWater ? FLOAT_RATE : 7, dt);
        const tip = this.tip.clone();
        let load = this.load;
        if (fighting) {
            const hook = this.knot();
            const across = Math.min(LINE_M * 0.7, Math.hypot(tip.x - hook.x, tip.z - hook.z));
            // 揚竿是手腕頓一下，不是一格就跳上去
            this.struck = Math.min(1, this.struck + dt / STRIKE_S);
            const snap = smooth01(this.struck);
            tip.y = this.tip.y = lerp(this.tip.y, hook.y + Math.sqrt(LINE_M ** 2 - across ** 2) - this.loose * SLACK_M, snap);
            // 快斷的時候整條線跟竿尾一起發抖
            if (f.fight!.red) tip.addScaledVector(right, Math.sin(t * 74) * 0.004);
            load += (this.tug * 3 + this.whip * 0.3 + this.heft * HEFT_BEND) * snap;
        } else tip.y -= load * 0.2;
        const pull = fighting ? this.knot().sub(tip) : inWater ? this.bob.clone().sub(tip) : new THREE.Vector3(0, -1, 0);
        // 手肘在鏡頭外的右下角
        const elbow = this.camera.position.clone().addScaledVector(fwd, 0.16).addScaledVector(right, 0.24).addScaledVector(up, -0.4);
        this.tackle.bend(wrist, tip, pull.normalize(), load, this.cock, elbow);

        this.water.murk(fighting || inWater ? this.hookAt() : null);
        this.drawHooked(dt, t, right, up, fwd);
        this.drawBob(dt, t, inWater, rx, rz);
        this.tackle.uncover(this.camera, fighting ? 'line' : inWater ? 'float' : null, dt);
    }

    /** 蝦被拉到哪了，不算牠自己亂跑的。鏡頭要跟著這裡：一直看著下竿的地方，拉到面前時線就跑出畫面 */
    private reeledTo(seat: Seat): { x: number; z: number } {
        const { spot, fight } = this.game.fishing;
        const { fx, fz, rx, rz } = axes(seat);
        const reach = SEAT_BACK + 0.95;
        const lift = smooth01(fight!.lift);
        // 咬著餌被拖到旁邊的，從那裡開始拉
        const { slide } = this.game.fishing.float;
        return { x: lerp(spot.x + rx * slide, seat.x + fx * reach, lift), z: lerp(spot.z + rz * slide, seat.z + fz * reach, lift) };
    }

    /** 中鉤那一下往下沉多少：很快墜到底，再慢慢浮回來 */
    private get sag(): number {
        return this.heft * PLUNGE_M * smooth01((1 - this.plunge) * 7) * smooth01(this.plunge * 1.6);
    }

    /** 鉤子現在在哪：蝦子彈的時候會被往下扯 */
    private hookAt(): THREE.Vector3 {
        const at = this.held.clone();
        at.y -= this.tug + this.sag;
        return at;
    }

    /** 橫桿停下來會斜多少：只有一隻就往那邊掉，越重越斜；兩隻看哪隻重 */
    private lean(list: readonly Catch[]): number {
        if (!this.tackle.rig.arm) return 0;
        const [a, b] = [list[0]!.g, list[1]?.g];
        return b === undefined ? -Math.min(LEAN.most, LEAN.least + a / LEAN.perG) : Math.max(-LEAN.two, Math.min(LEAN.two, (b - a) / LEAN.perG));
    }

    /** 線尾綁釣組的那一點。蝦在它底下一截，出水以後多提一點，蝦才整隻離開水面 */
    private knot(): THREE.Vector3 {
        const { catches, lift } = this.game.fishing.fight!;
        const { rig } = this.tackle;
        const at = this.hookAt();
        const below = rig.lines[0] + (rig.arm ? DROOP_M + rig.arm * Math.sin(-Math.min(0, this.lean(catches))) : 0);
        at.y += below * smooth01((lift - 0.5) / 0.4);
        return at;
    }

    /** 蝦一彈橫桿就跟著抖，盪過頭再盪回來 */
    private sway(dt: number, to: number): void {
        const step = Math.min(dt, 0.04);
        this.tiltV += ((to - this.tilt) * 70 - this.tiltV * 4.5) * step;
        this.tilt += this.tiltV * step;
    }

    /** 鉤到的蝦在水裡怎麼動 */
    private swim(dt: number, t: number): void {
        const seat = this.game.seat!;
        const { fishing: f } = this.game;
        const fight = f.fight!;
        const { move, dir } = fight;
        const { fx, fz, rx, rz } = axes(seat);
        const at = this.reeledTo(seat);
        this.haul = chase(this.haul, move === 'run' ? dir * RUN_M : 0, move === 'run' ? 4 : 2.5, dt);
        // 一彈就往下扯一把，越大隻扯得越深，放開才慢慢回來；夾住池底是一直往下墜
        const yank = move === 'flick' ? (0.075 + Math.sin(t * 38) * 0.025) * mightOf(this.heft) : move === 'grip' ? 0.045 : fight.warning ? 0.012 + Math.sin(t * 44) * 0.01 : 0;
        this.tug = chase(this.tug, yank, yank > this.tug ? 30 : 11, dt);
        const strain = fight.tension / fight.breakAt;
        // 手在拉，線就是直的；放開夠久才會軟
        this.loose = chase(this.loose, f.holding || fight.red ? 0 : Math.max(0, 1 - strain * 4), 10, dt);
        const still = move === 'grip' ? 0.1 : 1;
        const free = 1 - smooth01(fight.lift * 1.5);
        const runX = Math.sin(t * 2.6) * 0.16 * still * (1 - Math.abs(this.haul) / RUN_M);
        const runZ = Math.cos(t * 2.1) * 0.1;
        const x = at.x + (rx * runX + runZ * fx) * free + rx * this.haul;
        const z = at.z + (rz * runX + runZ * fz) * free + rz * this.haul;
        const inside = (at: number, wall: number) => THREE.MathUtils.clamp(at, 0.12 - wall, wall - 0.12);
        this.held.lerp(new THREE.Vector3(inside(x, POOL.x), lerp(LIFT_FROM_M, LIFT_TOP_M, fight.lift), inside(z, POOL.z)), 1 - Math.exp(-dt * 12));
        const busy = move === 'flick' || move === 'run';
        if (this.held.y < 0.06 && Math.random() < dt * (busy ? 16 : 6)) this.water.ripple(this.held.x, this.held.z, busy ? 0.34 : 0.22);
    }

    /** 手腕出力：揚竿和按著拉往上扳；牠一彈被扯下去再撐回來。快要使招的時候手不動，先看到的還是線 */
    private flex(dt: number, move: MoveKind | null): void {
        const give = move === 'flick' ? COCK.flick * mightOf(this.heft) : move === 'grip' ? COCK.grip : 0;
        const to = Math.max(this.heave * COCK.pull, this.whip * COCK.strike) - give;
        this.cocking += ((to - this.cock) * COCK.spring - this.cocking * COCK.damp) * dt;
        this.cock += this.cocking * dt;
    }

    private drawBob(dt: number, t: number, inWater: boolean, rx: number, rz: number): void {
        const { fishing: f } = this.game;
        const { tackle } = this;
        if (inWater) {
            const pose = f.float;
            this.sink = chase(this.sink, pose.sink, FLOAT_RATE, dt);
            const x = f.spot.x + rx * pose.slide;
            const z = f.spot.z + rz * pose.slide;
            const idle = Math.sin(t * 2.1) * 0.035;
            tackle.standFloat(x, z, this.sink + idle, Math.sin(t * 1.4) * 0.035 + Math.sin(t * 37) * 0.035 * pose.shake, Math.cos(t * 1.15) * 0.035 + Math.cos(t * 41) * 0.045 * pose.shake);
            this.bob.set(x, 0.2 - this.sink * 0.088, z);
            // 線先繃直，竿尾才彎得下去
            tackle.string(this.bob, 0.06 * (1 - Math.min(1, this.load * 16)));
            tackle.dye(null, false, this.height);
            tackle.glow = pose.glow ? 0.65 + 0.25 * Math.sin(t * 9) : this.game.blackoutMs > 0 ? 0.55 : 0;
            if (pose.shake > 0.8 && Math.random() < dt * 7) this.water.ripple(x, z, 0.09);
            this.held.set(x, -0.25, z);
            return;
        }
        tackle.glow = this.game.blackoutMs > 0 ? 0.5 : 0;
        this.sink = 0;
        const mouths = this.hooked.map((s) => s.root.parent!.position);
        if (f.phase === 'fight' && f.fight) {
            tackle.dye(Math.min(1, f.fight.tension / f.fight.breakAt), f.fight.red, this.height);
            // 線多出來 d，中間就會往旁邊飄 √(3/8 × 長度 × d)；右邊是竿子，往左飄
            const upper = LINE_M - FLOAT_ABOVE_HOOK - FLOAT_TOP;
            const drift = Math.sqrt(0.375 * upper * this.loose * SLACK_M);
            tackle.haul(tackle.tip, this.knot(), new THREE.Vector3(-rx, 0, -rz).multiplyScalar(drift), mouths);
            this.bob.copy(tackle.float.position);
            return;
        }
        this.haul = this.tug = 0;
        tackle.dye(null, false, this.height);
        if (f.phase === 'landed' && mouths.length > 0) {
            // 拉上來之後是另一隻手捏著線，提到眼前看
            this.held.set(0, 0, 0);
            mouths.forEach((m, i) => {
                const knot = m.clone().sub(tackle.rig.offset(i));
                knot.y += tackle.rig.lines[i]!;
                this.held.addScaledVector(knot, 1 / mouths.length);
            });
            if (mouths.length > 1 && !tackle.rig.arm) this.held.y += 0.06;
            const pinch = this.held.clone();
            pinch.y += LINE_M;
            tackle.haul(pinch, this.held, new THREE.Vector3(), mouths);
            this.bob.copy(tackle.float.position);
            return;
        }
        // 掛在竿尾下面晃
        const hang = this.tackle.tip.clone();
        hang.y -= HANG_M;
        if (f.phase === 'flying') {
            const p = f.phaseT / f.phaseMs;
            const to = new THREE.Vector3(f.spot.x, 0, f.spot.z);
            hang.lerpVectors(this.bobFrom, to, smooth01(p)).y += Math.sin(p * Math.PI) * 0.42;
        } else if (f.phase === 'busy') {
            hang.lerpVectors(this.bobFrom, hang, smooth01(f.phaseT / 420)).y += Math.sin(Math.min(1, f.phaseT / 420) * Math.PI) * 0.2;
        }
        const was = this.bob.clone();
        this.bob.copy(f.phase === 'flying' ? hang : this.bob.lerp(hang, 1 - Math.exp(-dt * 14)));
        this.swingV.x += ((this.bob.x - was.x) * -9 - this.swing.x * 30) * dt;
        this.swingV.y += ((this.bob.z - was.z) * 9 - this.swing.y * 30) * dt;
        this.swingV.multiplyScalar(Math.exp(-dt * 1.7));
        this.swing.addScaledVector(this.swingV, dt * 6);
        const sx = this.swing.y + Math.sin(t * 2.3) * 0.05;
        const sz = this.swing.x + Math.cos(t * 1.9) * 0.05;
        tackle.hangFloat(this.bob, sx, sz, this.game.seat!.yaw);
        tackle.string(new THREE.Vector3(this.bob.x - Math.sin(sz) * 0.2, this.bob.y + 0.2, this.bob.z + Math.sin(sx) * 0.2), 0.012);
    }

    private drawHooked(dt: number, t: number, right: THREE.Vector3, up: THREE.Vector3, fwd: THREE.Vector3): void {
        const f = this.game.fishing;
        const list = f.phase === 'fight' ? f.fight!.catches : f.phase === 'landed' ? f.catches : null;
        if (list !== this.hookedFor) {
            this.hookedFor = list;
            // 從拉扯變成上岸是同一隻，不用重做
            if (!list || this.hooked.length !== list.length || this.hooked.some((s, i) => s.species !== list[i]!.species || s.color !== list[i]!.color)) {
                this.dropHooked();
                this.hookedFor = list;
                this.split = 0;
                this.tilt = list ? this.lean(list) : 0;
                this.tiltV = 0;
                this.twirl = { t: 0, wide: TWIRL.start };
                for (const c of list ?? []) {
                    const s = new Shrimp(c.species, c.g, c.color);
                    const holder = new THREE.Group();
                    holder.add(s.root);
                    this.scene.add(holder);
                    this.hooked.push(s);
                }
            }
        }
        if (f.phase !== 'landed') {
            this.glory = false;
            this.kicks = [];
        } else if (list && !this.kicks.length) this.kicks = list.map(({ g }) => ({ kick: new Kick(Math.random), might: mightOf(heftOf(g)), swing: 0, speed: 0 }));
        this.shine(dt, up, fwd);
        if (!list) return;
        const landed = f.phase === 'landed';
        const both = landed || f.fight!.out;
        this.split = chase(this.split, both ? 1 : 0, 9, dt);
        const wild = landed ? Math.max(0, 0.9 - f.phaseT / 700) : f.fight!.move === 'flick' ? 1 : f.fight!.move === 'run' ? 0.7 : f.fight!.warning ? 0.5 : 0.12;
        const face = Math.atan2(-fwd.x, -fwd.z);
        const { rig } = this.tackle;
        const flicking = !landed && f.fight!.move === 'flick';
        this.sway(dt, this.lean(list) * (landed && list.length === 1 ? LEAN.held : 1) + (rig.arm ? Math.sin(t * (flicking ? 31 : 5.3)) * (flicking ? 0.5 : 0.05 + wild * 0.12) : 0));
        // 剛出水時兩隻疊在一起，橫桿一轉就張開，再互相繞；提到眼前要對正，不然一前一後
        const { twirl } = this;
        if (both) twirl.t += dt;
        twirl.wide = chase(twirl.wide, !landed ? TWIRL.wide : list.length > 1 ? TWIRL.held : TWIRL.alone, landed ? 5 : 0.6, dt);
        // 只有一隻就讓牠在左邊：右邊是竿子，會擋住
        const yaw = face + Math.cos(twirl.t * TWIRL.speed) * twirl.wide + (list.length > 1 ? 0 : Math.PI - (landed ? TWIRL.away : 0));
        rig.pose(yaw, this.tilt, Math.sin(t * 3.7) * 0.14 - this.tiltV * 0.12, list.length);
        const knot = landed ? null : this.knot();
        this.hooked.forEach((s, i) => {
            const holder = s.root.parent!;
            // 第二隻掛左邊：右邊是握竿的手，會擋住
            const two = this.hooked.length > 1 ? (i ? -1 : 1) : 0;
            const size = s.root.scale.x;
            if (landed) {
                // 拿到眼前看：大隻的離遠一點，整隻都要在畫面裡
                const big = Math.max(...this.hooked.map((h) => h.root.scale.x));
                const dist = Math.max(0.68, big * 2.7) * (two ? 1.2 : 1) * (this.width / this.height < 0.8 ? 1 : 0.84);
                const half = Math.tan((this.camera.fov * Math.PI) / 360) * dist;
                // 手機橫放的時候成績單在右邊，蝦子就掛左邊、放低一點
                const beside = this.width > this.height && this.height <= SIDEWAYS_PX;
                const across = two * Math.min(0.3, this.camera.aspect * 0.46) - (beside ? this.camera.aspect * 0.24 : 0);
                // 天秤：放低一點、往旁邊讓一點，整支橫桿連空鉤都看得到
                const spare = two || beside ? 0 : rig.arm * 0.65;
                const want = this.camera.position.clone().addScaledVector(fwd, dist).addScaledVector(up, half * (beside ? 0.2 : rig.arm ? 0.34 : 0.52) + two * rig.arm * Math.sin(this.tilt)).addScaledVector(right, half * across - spare);
                holder.position.lerp(want, 1 - Math.exp(-dt * 9));
                holder.rotation.y = face + Math.PI / 2 * (two > 0 ? -1 : 1) + Math.sin(t * 0.8 + i) * 0.6;
                holder.rotation.z = Math.sin(t * 2.1 + i) * 0.05 + this.kickOut(i, dt, holder);
            } else {
                // 還沒出水之前只給看一隻，第二隻是驚喜
                holder.visible = both || i === 0;
                holder.position.copy(knot!).add(rig.offset(i));
                holder.position.y -= rig.lines[i]!;
                // 長短鉤的兩隻掛在同一點，要自己分開，一高一低
                if (two && !rig.arm) holder.position.addScaledVector(right, two * 0.07 * this.split).y -= (0.03 + i * SECOND_LOWER_M) * this.split;
                holder.rotation.y = face + Math.PI / 2 + Math.sin(t * 1.7 + i * 2) * 1.1;
                holder.rotation.z = Math.sin(t * 9 + i) * 0.16 * wild * mightOf(this.heft);
            }
            s.root.rotation.x = -Math.PI / 2;
            // 鉤在嘴上：嘴巴對齊掛著的點
            s.root.position.set(0, -0.52 * size, 0);
            s.tick(dt, t + i * 1.3, wild, landed ? 0 : 1 - smooth01((holder.position.y + 0.04) / 0.1), this.kicks[i]?.kick.curl, landed ? 1 - wild : 0);
        });
    }

    /** 提在手上的這隻甩尾：尾巴一捲，整隻盪出去，水珠從尾巴飛出來。回傳現在盪開幾弧度 */
    private kickOut(i: number, dt: number, holder: THREE.Object3D): number {
        const k = this.kicks[i]!;
        if (k.kick.tick(dt)) {
            k.speed += (i % 2 ? -1 : 1) * 1.7 * k.might;
            const tail = holder.position;
            this.drops.burst(tail.x, tail.y - this.hooked[i]!.root.scale.x * 0.95, tail.z, Math.round(12 * k.might), 0.8 + k.might * 0.2, undefined, 0.75);
            this.onKick(k.might);
        }
        const step = Math.min(dt, 0.04);
        k.speed += (k.swing * -60 - k.speed * 3.4) * step;
        k.swing += k.speed * step;
        // 身體一縮，線跟著被往上提一下
        holder.position.y += k.kick.curl * 0.4 * k.might * dt;
        return k.swing;
    }

    /** 光芒打在提到眼前的那隻後面 */
    private shine(dt: number, up: THREE.Vector3, fwd: THREE.Vector3): void {
        const { camera, hooked, glory } = this;
        const at = new THREE.Vector3();
        for (const s of hooked) at.add(s.root.parent!.position);
        if (hooked.length) at.divideScalar(hooked.length);
        const far = at.distanceTo(camera.position) + RAYS_BEHIND_M;
        const big = Math.max(0, ...hooked.map((s) => s.root.scale.x));
        at.addScaledVector(up, -big * 0.6).addScaledVector(fwd, RAYS_BEHIND_M);
        this.rays.tick(dt, glory && hooked.length > 0, at, camera, Math.tan((camera.fov * Math.PI) / 360) * far * 1.9);
    }

    private dropHooked(): void {
        for (const s of this.hooked) {
            const holder = s.root.parent;
            s.dispose();
            holder?.removeFromParent();
        }
        this.hooked = [];
        this.hookedFor = null;
    }

    /** 鏡頭換了，畫面吃力的程度就不一樣，不能跟換之前的比 */
    private remeasure(): void {
        this.before = null;
        this.lap.frames = this.lap.secs = 0;
    }

    /** 真的吃力才降解析度，降了就不再升回來，不然會忽清楚忽模糊 */
    private adapt(dt: number): void {
        const { lap } = this;
        // 偶爾頓一下不算，要一直都慢才算
        if (this.quality !== 'auto' || this.settled || dt >= HICCUP_S) return;
        lap.secs += dt;
        if (lap.secs <= 0) return;
        lap.frames++;
        if (lap.secs < LAP_S) return;
        const pace = lap.secs / lap.frames;
        lap.frames = lap.secs = 0;
        // 坐著的時候鏡頭轉一下就停，停了只要畫一半的東西：差一點點就忍一下，不要為了那一兩秒整場變糊
        if (pace < (this.view === 'fish' && !this.plate.live ? TURNING_S : SLOW_S)) return;
        // 先不照鏡子，還是慢才降解析度
        if (this.mirror.live && !this.dull) {
            this.dull = true;
            lap.secs = -RETUNE_S;
            return;
        }
        const least = Math.min(1, window.devicePixelRatio * LEAST_SHARP);
        if (this.ratio > least) {
            this.before ??= { ratio: this.ratio, pace };
            this.ratio = Math.max(least, this.ratio * Math.max(0.7, Math.sqrt(AIM_S / pace)));
        } else if (this.before && pace > this.before.pace * 0.97) {
            // 降到底還是一樣慢，那是省電模式之類的在限速，不要白白變模糊。只降一階就下結論會被別的程式剛好在忙騙到
            this.ratio = this.before.ratio;
            this.settled = true;
        } else return;
        if (this.ratio > this.room) this.resize();
        else this.fill();
        lap.secs = -RETUNE_S;
    }

    private taken(id: number): boolean {
        return this.game.npcs.some((n) => n.seat.id === id);
    }

    private takeSeat(): void {
        const seat = this.game.seat;
        if (!seat) return;
        this.sat = seat;
        const { fx, fz, rx, rz } = axes(seat);
        // 一坐下瞄的地方，不要剛好在別人的浮標旁邊
        const spots = [0, 0.45, -0.45, 0.9, -0.9].map((side) => clampCast(seat, 5, seat.x + fx * 1.95 + rx * side, seat.z + fz * 1.95 + rz * side));
        Object.assign(this.aim, spots.find((s) => !this.game.snags(s.x, s.z)) ?? spots[0]);
        this.tip.set(seat.x + fx, 0.8, seat.z + fz);
        this.bob.copy(this.tip).y -= HANG_M;
        this.held.set(this.aim.x, -0.3, this.aim.z);
    }

    private place(person: Person, seat: Seat): void {
        person.root.position.set(seat.x, 0, seat.z);
        // 人的臉朝 +z，座位的 yaw 0 是朝 -z
        person.root.rotation.y = seat.yaw + Math.PI;
    }

    private makeMarker(): THREE.Group {
        const g = new THREE.Group();
        const dash = new THREE.Group();
        const mat = this.markerMat;
        for (let i = 0; i < 4; i++) {
            const arc = new THREE.Mesh(new THREE.RingGeometry(0.105, 0.125, 14, 1, i * (Math.PI / 2) + 0.22, Math.PI / 2 - 0.44).rotateX(-Math.PI / 2), mat);
            arc.renderOrder = 6;
            dash.add(arc);
        }
        const dot = new THREE.Mesh(new THREE.CircleGeometry(0.018, 18).rotateX(-Math.PI / 2), mat);
        dot.renderOrder = 6;
        dash.add(dot);
        g.add(dash);
        const glow = halo('#fff3b0', 0.5, 0.5, 0.22);
        glow.rotation.x = -Math.PI / 2;
        g.add(glow);
        return g;
    }
}

/** 從 `pos` 看 `look` 是朝哪個方向 */
function facing(pos: THREE.Vector3, look: THREE.Vector3): { yaw: number; pitch: number } {
    const d = look.clone().sub(pos);
    return { yaw: Math.atan2(d.x, d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/** 從座位看出去的前方與右方 */
function axes(seat: Seat) {
    const fx = -Math.sin(seat.yaw);
    const fz = -Math.cos(seat.yaw);
    return { fx, fz, rx: -fz, rz: fx };
}
