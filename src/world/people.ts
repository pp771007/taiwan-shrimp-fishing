/** 店裡的人：同一副 Q 版骨架，靠髮型、衣服、配件認人 */
import * as THREE from 'three';
import type { Catch } from '../engine/fishing.ts';
import type { NpcId } from '../engine/game.ts';
import { coverOf, lookKey, type Look } from '../engine/look.ts';
import { FLOOR_Y, STOOL_Y } from './layout.ts';
import { FEATURES, Face, ears, featuresOf, nose, type Features } from './face.ts';
import { BODY, apron, belt, chain, flowers, highCollar, jersey, lit, neckband, necktie, patch, pendant, satchel, shirtCollar, strap, tankNeck, zip } from './clothes.ts';
import { sleeve } from './costumes.ts';
import { foot } from './feet.ts';
import { glove } from './gloves.ts';
import { hair } from './hair.ts';
import { cap, goggles, headband, headcloth, helmet, schoolHat, winBand, type Hat } from './hats.ts';
import { Batch, Roll, advance, ball, box, brew, chase, cyl, lathe, pill, ring, rush, snapshot, studio as backdrop, tube, type Work } from './kit.ts';
import { hips, legSit, legWalk, legsStand, skirtsOn } from './legs.ts';
import { glasses, type Bodies, type Half, type Outfit } from './outfit.ts';
import { Shrimp } from './shrimp.ts';
import { shelved } from './shelf.ts';
import { Skull } from './skull.ts';
import { beard, sew } from './wardrobe.ts';

export type PersonId = NpcId | 'boss' | 'accountant';

/** 頭髮先照帽子壓好，再戴上去 */
const under = (hat: Hat, { head, skull }: Bodies, ...[style, color]: [Parameters<typeof hair>[2], string]) => {
    hair(head, skull, style, color, hat.press);
    hat.put(head, skull);
};
const BACKWARDS = cap('#d43f34', '#d43f34', true);
const PRO_CAP = cap('#ff7a1a', '#17110f', false, undefined, goggles('#39d6c6', '#22242c'));
const RIDER_HELMET = helmet('#2c2f38', '#f0b41c');

const OUTFITS: Record<PersonId, Outfit> = {
    uncle: {
        skin: '#d99e72', tall: 0.97, wide: 1.06, top: '#f6f5ee', sleeve: 'none', trousers: '#4d5a6b', shoes: null, brow: '#efeee8',
        face: { shape: 'square', eyes: 'slim', brow: 'thick', nose: 'wide', mouth: 'smirk', mark: 'wrinkle', mouthY: 0.35, eyeSize: 0.6 },
        dress({ head, body, skull }) {
            // 頭頂光的、兩側白髮、白鬍子
            hair(head, skull, 'fringe', '#dcdad2', winBand().press);
            beard(head, skull, 'mustache', '#dcdad2');
            headband(head, '#e8503a', 1.056);
            // 汗衫的領口與肩上的毛巾
            tankNeck(body, '#d99e72', '#dcdacd');
            strap(body, '#9ed3e6', 0.092, 0.062, 0.16, 0.15, 0.013);
            for (const x of [0.076, 0.108]) strap(body, '#ffffff', x, 0.009, 0.176, 0.166, 0.003, 0.012);
        },
    },
    kid: {
        skin: '#f1c39c', tall: 0.74, wide: 0.88, top: '#ffd23f', sleeve: 'short', trousers: '#2f5fa8', shoes: '#ffffff', brow: '#2b1d17',
        face: { shape: 'chubby', eyes: 'star', brow: 'short', nose: 'tiny', mouth: 'open', mark: 'rosy', eyeY: 0.35, mouthY: 0.6 },
        dress(b) {
            under(schoolHat, b, 'bowl', '#2b1d17');
            belt(b.body, 0.215, 0.036, '#ffffff');
            belt(b.body, 0.152, 0.028, '#ff6b4a');
            neckband(b.body, '#ffffff');
            satchel(b.body, '#e2463c', '#b8322a');
        },
    },
    him: {
        skin: '#e8b48a', tall: 1.02, wide: 0.98, top: '#25262c', sleeve: 'short', trousers: '#5b6f96', shoes: '#f0f0f0', brow: '#1d1512',
        face: { shape: 'oval', eyes: 'big', brow: 'flat', nose: 'high', mouth: 'fang', eyeSize: 0.4 },
        dress(b) {
            under(BACKWARDS, b, 'short', '#1d1512');
            neckband(b.body, '#3a3c45');
            patch(b.body, 0, 0.225, 0.1, 0.066, '#ffffff');
            chain(b.body, '#e6e6e6', 0.318, 0.0042, 'metal');
        },
    },
    her: {
        skin: '#f6cfae', tall: 0.94, wide: 0.9, top: '#ff9ab8', sleeve: 'short', trousers: '#f4efe6', shoes: '#ff7ba4', brow: '#5a3220', earless: true,
        face: { shape: 'oval', eyes: 'lash', eyeColor: 1, brow: 'arch', nose: 'tiny', mouth: 'smile', eyeSize: 0.6 },
        dress({ head, body, skull }) {
            hair(head, skull, 'long', '#6a3a22');
            for (const s of [-1, 1]) head.add(ball(0.027, 10), '#ff4d7d', { x: 0.13 + s * 0.026, y: 0.115, z: 0.055, s: [1, 0.8, 0.6] }, 'plastic');
            head.add(ball(0.012, 8), '#ffd23f', { x: 0.13, y: 0.115, z: 0.07 }, 'plastic');
            neckband(body, '#ffffff');
            belt(body, 0.1, 0.03, '#ffffff');
        },
    },
    pro: {
        skin: '#cf9468', tall: 1.04, wide: 1, top: '#1747a8', sleeve: 'short', trousers: '#23252d', shoes: '#ff7a1a', brow: '#17110f',
        face: { shape: 'heart', eyes: 'almond', brow: 'angry', nose: 'high', mouth: 'smirk', browY: 0.4 },
        dress(b) {
            under(PRO_CAP, b, 'short', '#17110f');
            jersey(b.body, '#ff7a1a');
        },
    },
    rider: {
        skin: '#dba57a', tall: 1, wide: 1.02, top: '#f0b41c', sleeve: 'long', trousers: '#2a2c33', shoes: '#33363d', brow: '#211713',
        face: { shape: 'round', eyes: 'dot', brow: 'worry', nose: 'button', mouth: 'grin', mark: 'plaster', browY: 0.4 },
        dress(b) {
            under(RIDER_HELMET, b, 'side', '#211713');
            belt(b.body, 0.185, 0.03, '#e9edf0', 'metal');
            zip(b.body, '#2c2f38', 'matte');
            highCollar(b.body, '#f0b41c');
        },
    },
    teacher: {
        skin: '#cf9870', tall: 1.03, wide: 1.04, top: '#d8362c', sleeve: 'long', piping: '#ffffff', trousers: '#d8362c', shoes: '#ffffff', brow: '#6f6e6a',
        face: { shape: 'square', eyes: 'fierce', brow: 'thick', nose: 'wide', mouth: 'flat', mark: 'wrinkle', eyeSize: 0.4 },
        dress({ head, body, skull }) {
            hair(head, skull, 'buzz', '#8f8f8b');
            zip(body, '#ffffff', 'matte');
            highCollar(body, '#d8362c');
            chain(body, '#ffd23f', 0.205, 0.0045);
            pendant(body, box(0.045, 0.026, 0.024, 0.008), 0.197, '#dfe6e6', 0, 0.012);
        },
    },
    chef: {
        skin: '#dca377', tall: 0.99, wide: 1.2, top: '#f7f7f2', sleeve: 'short', trousers: '#2b2d35', shoes: '#26262a', brow: '#1a1310',
        face: { shape: 'chubby', eyes: 'smile', brow: 'thick', nose: 'button', mouth: 'grin', faceW: 0.6 },
        dress(b) {
            under(headcloth(), b, 'buzz', '#1a1310');
            beard(b.head, b.skull, 'goatee', '#1a1310');
            neckband(b.body, '#e4e4dc');
            apron(b.body, '#2a3b57');
        },
    },
    accountant: {
        skin: '#ecc39d', tall: 1, wide: 0.94, top: '#eef3fa', sleeve: 'long', trousers: '#3b4256', shoes: '#26262a', brow: '#2a211e',
        face: { shape: 'heart', eyes: 'sleepy', brow: 'flat', nose: 'long', mouth: 'flat', faceH: 0.65, noseSize: 0.4 },
        dress({ head, body, skull, f }) {
            hair(head, skull, 'side', '#2a211e');
            glasses(head, skull, f, { color: '#23262f', square: true });
            necktie(body, '#b3202a', '#8d1820');
            shirtCollar(body, '#ffffff', 0.03);
            patch(body, 0.078, 0.236, 0.05, 0.052, '#c6d4e8');
            pendant(body, pill(0.0042, 0.034, 8), 0.26, '#2f7fd0', BODY.side(0.082, 0.26), 0.003, 'plastic');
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
            flowers(body, ['#ff6b4a', '#ffd23f', '#ffffff']);
            shirtCollar(body, '#1f8f8a');
            chain(body, '#ffc93c', 0.3, 0.0078, 'metal');
            pendant(body, box(0.03, 0.036, 0.011, 0.004), 0.284, '#ffc93c');
        },
    },
};

/** 哪幾項變了，哪一塊就要重做。剩下的都是五官，重畫臉就好 */
const HALVES: Record<Half, readonly (keyof Look)[]> = { head: ['skin', 'shape', 'hair', 'hairColor', 'hat', 'hatColor', 'beard', 'glasses', 'glassesColor'], body: ['skin', 'top', 'topColor', 'bottom', 'bottomColor', 'socks', 'socksColor', 'shoes', 'shoesColor', 'gloves', 'glovesColor'] };
/** 臉那一片的形狀、膚色、眉毛顏色 */
const MASK: readonly (keyof Look)[] = ['skin', 'shape', 'hairColor'];
const same = (a: Look, b: Look, keys: readonly (keyof Look)[]) => keys.every((k) => a[k] === b[k]);
/** 眼鏡跟著眼睛的位置走 */
const sameHead = (a: Look, b: Look) => same(a, b, HALVES.head) && (coverOf(a, 'hat') === null) === (coverOf(b, 'hat') === null) && (b.glasses === 'none' || same(a, b, ['eyeGap', 'eyeY']));

type P3 = readonly [number, number, number];
const drop = (group: THREE.Object3D) => {
    group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    group.removeFromParent();
};

/** 袖子到手臂的哪裡（肩膀 0、手肘 0.5、手 1）、多粗 */
const SLEEVES = { none: { to: 0, r: 0.036 }, short: { to: 0.43, r: 0.0445 }, long: { to: 0.94, r: 0.041 } } as const;
/** 一隻手：手臂是從肩膀順順彎到手的一條，袖子是同一條上面比較粗的一截，袖口捲一圈 */
function armOf(b: Batch, o: Outfit, side: number, shoulder: P3, elbow: P3, hand: P3): void {
    const { to, r } = o.cut ? { to: o.cut.to, r: 0 } : SLEEVES[o.sleeve];
    const upper: P3 = [side * 0.19, 0.25, elbow[2] * 0.4];
    const lower: P3 = [(elbow[0] + hand[0]) / 2 + side * 0.012, (elbow[1] + hand[1]) / 2 - 0.012, (elbow[2] + hand[2]) / 2 + 0.01];
    const line = new THREE.CatmullRomCurve3([shoulder, upper, elbow, lower, hand].map((p) => new THREE.Vector3(...p)));
    const part = (from: number, end: number, out = 0) => Array.from({ length: 9 }, (_, i) => {
        const t = from + ((end - from) * i) / 8;
        const way = line.getTangent(t);
        // 手臂外側：跟手臂垂直、最靠身體外面的那個方向
        return line.getPoint(t).addScaledVector(new THREE.Vector3(side, 0.3, 0).projectOnPlane(way).normalize(), out).toArray();
    });
    if (o.cut ? to < 0.9 : o.sleeve !== 'long') b.add(tube(part(to ? to - 0.12 : 0, 1), 0.0345, 20, 12), o.skin, {}, 'skin');
    glove(b, o.mine?.gloves.id ?? 'none', o.mine?.gloves.color ?? '', o.skin, line, side);
    const joint = { x: shoulder[0] * 0.94, y: shoulder[1] - 0.012, z: shoulder[2] };
    if (!to) {
        b.add(ball(0.049, 18), o.skin, joint, 'skin');
        return;
    }
    if (o.cut) {
        b.add(ball(o.cut.joint ?? 0.054, 18), o.cut.cap ?? o.cut.dye?.(0, 0) ?? o.sleeveColor ?? o.top, joint, o.cut.kind);
        sleeve(b, line, side, o.cut, o.sleeveColor ?? o.top);
        return;
    }
    /** 繞著袖子的一圈 */
    const hoop = (t: number, wide: number, thick: number) => new THREE.TorusGeometry(wide, thick, 8, 20)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), line.getTangent(t))).translate(...line.getPoint(t).toArray());
    const cloth = o.sleeveColor ?? o.top;
    b.add(ball(0.054, 18), cloth, joint, 'matte', () => 0.98);
    b.add(tube(part(0, to), r, 16, 14), cloth);
    // 剛好在袖口的那一圈會跟捲邊疊在一起，不畫
    for (const t of o.rings?.at ?? []) if (t < to - 0.02) b.add(hoop(t, r - 0.0022, 0.0042), o.rings!.color);
    b.add(hoop(to, r - 0.0045, 0.0062), o.cuff ?? cloth, {}, 'matte', () => 0.94);
    if (o.piping) b.add(tube(part(0.04, to - 0.03, r - 0.003), 0.0062, 20, 7), o.piping);
}

const sizeOf = (o: Outfit) => new THREE.Vector3(o.tall * o.wide, o.tall, o.tall * (0.5 + o.wide / 2));

/** 坐著釣蝦、站著（手在胸前）、走路（手腳會擺） */
export type Stance = 'sit' | 'stand' | 'walk';
/** 走路：胯下多高、手腳擺多開（弧度）、走一公尺跨幾步的一半 */
const HIP_Y = -0.07;
const HIP_X = 0.079;
const SWING = { leg: 0.62, arm: 0.5, perM: 1.15 };
/** 走多快的時候擺到最開（公尺／秒） */
const FULL_PACE = 1.8;
/** 側身走的時候，步子剩幾成：一前一後的桶子就在腳前腳後 */
const SIDLE_STEP = 0.35;

/** 老闆兩手放在桌面上，不能照一般站著的高度：櫃台高，手會陷進桌子裡 */
const DESK_HAND = (side: number): [number, number, number] => [side * 0.115, 0.167, 0.255];
/** 伸手：手臂最短縮到幾成、最長伸到幾倍、多快到 */
const REACH = { least: 0.8, most: 1.6, rate: 15 };
const [turned, toward, resting] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
/** 肩膀多高。兩手一起舉要繞著這裡轉，繞著腰轉的話肩膀會跟著往後跑，手就跟身體分家 */
const SHOULDER_Y = 0.315;
const UP = new THREE.Vector3(0, 1, 0);
/** 歡呼的時候兩手往旁邊張開幾弧度 */
const SPREAD = 1.05;
/** 坐著的人兩手握著竿子的地方，竿子從這裡往旁邊斜 */
const GRASP = new THREE.Vector3(0.002, 0.148, 0.243);
/** 竿尾，從握竿的地方量 */
const TIP = new THREE.Vector3(0, 0.61, 1.584).sub(GRASP);
/** 線從竿尾垂多長 */
const LINE_M = 0.24;
const LINE = new THREE.CylinderGeometry(0.0018, 0.0018, LINE_M, 4).translate(0, -LINE_M / 2, 0);
const LINE_MAT = new THREE.MeshBasicMaterial({ color: '#dfeef0' });
/** 客人釣到的都是最常見的那兩種，跟你釣到的是同一個模型。隔著池子看，放大一點才看得清楚 */
const PREY = [['female', 56], ['male', 92], ['female', 64], ['male', 112]] as const;
const PREY_SCALE = 1.25;
/** 拉著的時候竿子往旁邊斜幾弧度，蝦才不會掛在他臉前面 */
const PULL_LEAN = 0.24;

/** 兩隻手各舉成什麼樣子：往前舉幾弧度、往外張幾弧度。0 是他的右手 */
export type Gesture = (t: number) => readonly [readonly [number, number], readonly [number, number]];
/** 釣蝦場的公用竿，握把在原點、竿尾朝上 */
export function poleStick(): THREE.Group {
    const rod = new Batch();
    rod.add(cyl(0.004, 0.0115, 1.42, 8), '#2d2d33', { y: 0.69 }, 'plastic');
    rod.add(cyl(0.0155, 0.0155, 0.2, 10), '#b98a5a');
    return rod.build(false);
}

/** 脖子最多轉這麼多 */
const HEED = 1.25;

export class Person {
    readonly root = new THREE.Group();
    readonly id: PersonId | 'me';
    private readonly head = new THREE.Group();
    private readonly torso = new THREE.Group();
    private readonly arms = new THREE.Group();
    /** 頭（不含臉、鼻子）和身體（不含會動的手腳）的模型 */
    private readonly models: Partial<Record<Half, THREE.Group>> = {};
    private face: Face;
    private skull!: Skull;
    private skin: string;
    /** 玩家自己的長相 */
    private worn: Look | null;
    /** 臉部縮放以外的頭部比例 */
    private readonly headScale: THREE.Vector3;
    private nose = new THREE.Group();
    /** 竿子跟釣上來的那隻，在 `arms` 裡面 */
    private readonly pole = new THREE.Group();
    private readonly catch: THREE.Group;
    /** 掛著的那隻，釣到才做；`hauls` 釣過幾隻，`haul` 這一隻離水幾秒了 */
    private prey: Shrimp | null = null;
    private hauls = 0;
    private haul = 0;
    private readonly phase: number;
    private pull = 0;
    /** 在替人高興，還剩幾秒 */
    private joy = 0;
    private glee = 0;
    /** 比贏了，竿子舉高高；比輸了，頭垂下去 */
    private proud = 0;
    private raise = 0;
    private sorry = 0;
    private droop = 0;
    /** 手有多空：0 正在拿東西 */
    private spare = 1;
    /** 坐著（站著）的時候身體多高 */
    private readonly waist: number;
    /** 會動的手腳，左右各一 */
    private readonly limbs: { legs: THREE.Group[]; arms: THREE.Group[] } = { legs: [], arms: [] };
    /** 手掌平常在肩膀的哪裡 */
    private readonly rests: THREE.Vector3[] = [];
    private readonly goals: (THREE.Vector3 | null)[] = [null, null];
    /** 伸手的時候手肘往上抬幾弧度 */
    /** 站櫃台的人：往前彎幾弧度、低頭幾弧度 */
    lean = 0;
    dip = 0;
    /** 現在走多快（公尺／秒） */
    pace = 0;
    /** 側身：上半身轉幾弧度，腳和臉還是朝著走的方向 */
    turn = 0;
    private stride = 0;
    /** 走路的人手上在比什麼；`null` 是跟著腳步擺 */
    gesture: Gesture | null = null;
    private readonly posed = [0, 0];
    /** 腿彎到剩幾成長：正要站起來、正要坐下 */
    knees = 1;
    /** 坐著的人在唸：拿竿子點著講 */
    private readonly held: [number, number][] = [[0, 0], [0, 0]];
    private age = 0;
    private gripe = 0;
    private tapping = 0;
    /** 穿窄裙子步子小 */
    private gait = 1;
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
    /** 轉頭看著哪裡：有人站在旁邊要跟他換東西 */
    heed: { x: number; z: number } | null = null;
    /** 多愛東張西望 */
    gaze = 1;
    /** 兩手一起拿東西的時候，東西掛在這裡 */
    readonly grip = new THREE.Group();
    /** 左右兩隻手，從肩膀轉。坐著的人兩手握著竿子，沒有分開 */
    get hands(): readonly THREE.Group[] {
        return this.limbs.arms;
    }

    /** 店裡的人給代號，玩家自己給長相。`photo`：只拍一張照的話，臉畫多細。`twin`：同一個人的另一個身體 */
    constructor(who: PersonId | Look, private readonly stance: Stance = 'sit', private photo?: number, twin?: Person | null) {
        const id = (this.id = typeof who === 'string' ? who : 'me');
        this.worn = typeof who === 'string' ? null : { ...who };
        const key = `person:${typeof who === 'string' ? who : lookKey(who)}:${stance}:${photo === undefined ? '' : 'photo'}`;
        const { o, f, wear } = shelved(key, () => {
            const o = typeof who === 'string' ? OUTFITS[who] : rush(sew(who));
            const f = featuresOf(o.face);
            this.skull = new Skull(f.shape);
            return { o, f, wear: rush(this.build(o, f)) };
        });
        this.phase = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
        this.skin = o.skin;
        this.head.position.y = 0.55;
        this.torso.add(this.head, this.arms, this.grip);
        wear();
        this.face = this.mask(o, f, twin?.face);

        // 竿子與釣上來的那隻
        this.catch = new THREE.Group();
        if (stance === 'sit') {
            const rod = new Batch();
            rod.add(cyl(0.004, 0.0115, 1.42, 8), '#2d2d33', { y: 0.36, z: 0.92, rx: Math.PI / 2 - 0.36 }, 'plastic');
            rod.add(cyl(0.0155, 0.0155, 0.2, 10), '#b98a5a', { y: 0.16, z: 0.27, rx: Math.PI / 2 - 0.36 });
            const stick = rod.build(false);
            stick.position.copy(GRASP).negate();
            this.pole.position.copy(GRASP);
            this.pole.add(stick);
            this.arms.add(this.pole);
            this.catch.add(new THREE.Mesh(LINE, LINE_MAT));
            // 掛在人身上、不掛在竿子上：蝦子永遠直直垂下來，也不會被胖瘦拉歪
            this.root.add(this.catch);
            this.catch.visible = false;
        }

        this.waist = this.torso.position.y = stance === 'sit' ? STOOL_Y + 0.045 : FLOOR_Y + 0.52 * o.tall;
        this.torso.scale.copy(sizeOf(o));
        // 胖瘦只影響身體，頭不要跟著變形
        this.headScale = new THREE.Vector3(1 / o.wide, 1, 1 / (0.5 + o.wide / 2)).multiplyScalar(id === 'kid' ? 1.16 : 1);
        this.setFeatures(f);
        this.root.add(this.torso);
    }

    private mask(o: Outfit, f: Features, twin?: Face): Face {
        const { id, photo } = this;
        const face = new Face(this.skull, f, o.skin, o.brow, photo ?? (id === 'me' || id === 'boss' ? 512 : 256), photo !== undefined, twin);
        this.head.add(face.mesh);
        return face;
    }

    /** 捏出頭和身體，回一個「換上去」：全部捏好才一次換，中間不會看到半個人。`only`：只做一半 */
    private *build(o: Outfit, f: Features, only?: Half, skull = this.skull): Work<() => void> {
        const swaps: (() => void)[] = [];
        const parts: Bodies = { head: new Batch(), body: new Batch(), skull, f };
        if (only !== 'body') {
            parts.head.add(skull.mesh(), o.skin, {}, 'skin', (_x, y) => 0.97 + y * 0.25);
            if (!o.earless) ears(parts.head, skull, o.skin);
        }
        yield;
        if (only !== 'head') swaps.push(yield* this.trunk(o, parts.body));
        o.dress(parts, only);
        for (const half of only ? [only] : (['head', 'body'] as const)) {
            yield* parts[half].bake();
            const made = parts[half].build();
            swaps.push(() => {
                const old = this.models[half];
                if (old) drop(old);
                this[half === 'head' ? 'head' : 'torso'].add((this.models[half] = made));
            });
            yield;
        }
        return () => swaps.forEach((swap) => swap());
    }
    /** 身體、手、腳 */
    private *trunk(o: Outfit, body: Batch): Work<() => void> {
        const { id, stance, photo } = this;
        const swaps = [() => void (this.gait = o.skirts?.some((x) => x.narrow) ? 0.34 : 1)];
        const size = sizeOf(o);
        body.add(BODY.shell(), o.top, {}, 'matte', lit);
        body.add(cyl(0.052, 0.058, 0.09, 18), o.skin, { y: 0.4 }, 'skin', () => 0.86);
        yield;
        if (o.mine) hips(body, o, stance === 'sit');
        else body.add(lathe([[0, -0.05], [0.09, -0.05], [0.128, -0.041], [0.147, -0.018], [0.151, 0.01], [0.15, 0.05]], 30), o.trousers, { s: [1, 1, 0.84] });
        yield;
        if (stance !== 'sit') o.mine?.trim?.(body);
        yield;
        if (o.skirts) skirtsOn(body, o.skirts, stance === 'sit');
        // 店裡的人的照片只拍到腰，腿跟腳不用做
        for (const s of photo === undefined || o.mine ? [-1, 1] : []) {
            yield;
            // 椅子前腳到池壁只有十七公分多，再高大的人鞋子也只能這麼長，不然會插進牆裡
            const long = Math.min(0.175, 0.172 / size.z);
            const toe = Math.min(0.29, 0.289 / size.z);
            if (stance === 'walk') {
                const leg = new Batch();
                if (o.mine) legWalk(leg, o, s, HIP_Y);
                else {
                    leg.add(pill(0.066, 0.36, 12), o.trousers, { y: -0.25 - HIP_Y });
                    foot(leg, o, s, [0.095, 0.06, 0.19], { y: -0.49 - HIP_Y, z: 0.03 });
                }
                const pivot = leg.build();
                pivot.position.set(s * HIP_X, HIP_Y, 0);
                this.limbs.legs.push(pivot);
                this.torso.add(pivot);
            } else if (o.mine) {
                if (stance === 'stand') legsStand(body, o, s);
                else legSit(body, o, s, long, toe);
            } else if (stance === 'stand') {
                body.add(pill(0.066, 0.36, 12), o.trousers, { x: s * 0.078, y: -0.25 });
                foot(body, o, s, [0.095, 0.06, 0.19], { x: s * 0.08, y: -0.49, z: 0.03 });
            } else {
                body.add(pill(0.064, 0.2, 12), o.trousers, { x: s * 0.088, y: 0.03, z: 0.14, rx: Math.PI / 2 - 0.05, ry: s * 0.12 });
                body.add(pill(0.048, 0.24, 12), id === 'uncle' ? o.skin : o.trousers, { x: s * 0.104, y: -0.17, z: 0.255 });
                foot(body, o, s, [0.086, 0.052, long], { x: s * 0.106, y: -0.365, z: toe }, long);
            }
        }
        // 手：袖子到哪裡、皮膚到哪裡
        const both = new Batch();
        for (const s of [-1, 1]) {
            yield;
            const arms = stance === 'sit' ? both : new Batch();
            const shoulder: [number, number, number] = [s * 0.142, SHOULDER_Y, 0];
            const elbow: [number, number, number] = stance === 'walk' ? [s * 0.212, 0.185, 0] : stance === 'stand' ? [s * 0.215, 0.17, 0.05] : [s * 0.198, 0.165, 0.09];
            const hand: [number, number, number] = stance === 'walk' ? [s * 0.222, 0.06, 0.05] : id === 'boss' ? DESK_HAND(s) : stance === 'stand' ? [s * 0.12, 0.105, 0.225] : s > 0 ? [0.045, 0.165, 0.27] : [-0.04, 0.13, 0.215];
            armOf(arms, o, s, shoulder, elbow, hand);
            if (stance === 'sit') continue;
            yield* arms.bake();
            const arm = arms.build();
            arm.position.set(-shoulder[0], -shoulder[1], -shoulder[2]);
            const i = s < 0 ? 0 : 1;
            const again = this.limbs.arms[i];
            if (again) {
                // 換衣服：關節留著，只換掛在上面的手
                swaps.push(() => {
                    drop(again.children[0]!);
                    again.add(arm);
                });
                continue;
            }
            const pivot = new THREE.Group();
            pivot.position.set(...shoulder);
            pivot.add(arm);
            this.limbs.arms.push(pivot);
            this.rests.push(new THREE.Vector3(...hand).sub(pivot.position));
            // 站著的人兩手一起舉（`cheer`），走路的各擺各的
            (stance === 'stand' ? this.arms : this.torso).add(pivot);
        }
        if (stance === 'sit') this.arms.add(...both.build().children);
        yield;
        return () => swaps.forEach((swap) => swap());
    }

    private setFeatures(f: Features): void {
        drop(this.nose);
        this.head.add((this.nose = nose(this.skull, f, this.skin)));
        this.head.scale.set(0.88 + f.faceW * 0.24, 0.88 + f.faceH * 0.24, 1).multiply(this.headScale);
    }
    /** 站著的玩家換造型：變了的那一塊才重做。做到一半不做了也沒關係，最後一步才換上去。`photo`：拍照的臉要改畫多細 */
    *wearing(look: Look, photo = this.photo): Work {
        const old = this.worn!;
        const o = yield* sew(look);
        const f = featuresOf(look);
        const skull = old.shape === look.shape ? this.skull : new Skull(f.shape);
        const head = sameHead(old, look) ? null : yield* this.build(o, f, 'head', skull);
        const body = same(old, look, HALVES.body) ? null : yield* this.build(o, f, 'body', skull);
        const sharp = photo === this.photo;
        Object.assign(this, { photo, skull, skin: o.skin, worn: { ...look } });
        head?.();
        body?.();
        if (!sharp || !same(old, look, MASK)) {
            const { face } = this;
            this.face = this.mask(o, f);
            face.dispose();
            drop(face.mesh);
        } else if (!same(old, look, FEATURES)) this.face.paint(f);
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
    /** 站著的人伸手到 `at`（世界座標），搆不到就伸長一點；`null` 放回原來的地方。0 是他的右手 */
    reach(hand: 0 | 1, at: THREE.Vector3 | null): void {
        this.goals[hand] = at;
    }
    /** 手掌現在在哪裡（世界座標） */
    palm(hand: 0 | 1, out: THREE.Vector3): THREE.Vector3 {
        return this.limbs.arms[hand]!.localToWorld(out.copy(this.rests[hand]!));
    }
    private stretch(dt: number): void {
        this.limbs.arms.forEach((arm, i) => {
            const [rest, goal] = [this.rests[i]!, this.goals[i]];
            let size = 1;
            // 舉起來的時候往兩旁張開，不然手會戳到臉
            turned.setFromAxisAngle(UP, (i ? 1 : -1) * SPREAD * this.glee * this.spare);
            if (goal) {
                this.arms.worldToLocal(toward.copy(goal)).sub(arm.position);
                size = Math.max(REACH.least, Math.min(REACH.most, toward.length() / rest.length()));
                turned.setFromUnitVectors(resting.copy(rest).normalize(), toward.normalize());
            }
            arm.quaternion.slerp(turned, 1 - Math.exp(-REACH.rate * dt));
            arm.scale.setScalar(chase(arm.scale.x, size, REACH.rate, dt));
        });
    }
    /** 往那邊看，跟著歡呼 */
    cheer(at: THREE.Vector3, secs: number): void {
        this.watch(at, secs);
        this.joy = secs;
    }

    /** 贏了：坐著跳、連竿子一起舉起來 */
    triumph(at: THREE.Vector3, secs: number): void {
        this.cheer(at, secs);
        this.proud = secs;
    }
    /** 輸了：看你一眼，垂下頭來搖 */
    sulk(at: THREE.Vector3, secs: number): void {
        this.watch(at, secs);
        this.joy = 0;
        this.sorry = secs;
    }
    /** 坐著唸人：看著你，竿子跟著一點一點 */
    grumble(at: THREE.Vector3, secs: number): void {
        this.watch(at, secs);
        this.gripe = secs;
    }
    calm(): void {
        this.joy = this.proud = this.sorry = this.gripe = 0;
    }

    tick(dt: number, t: number, pulling: boolean): void {
        const p = t + this.phase;
        this.joy = Math.max(0, this.joy - dt);
        this.glee = chase(this.glee, this.joy > 0 ? 1 : 0, 8, dt);
        this.proud = Math.max(0, this.proud - dt);
        this.sorry = Math.max(0, this.sorry - dt);
        this.raise = chase(this.raise, this.proud > 0 ? 1 : 0, 9, dt);
        this.droop = chase(this.droop, this.sorry > 0 ? 1 : 0, 5, dt);
        this.gripe = Math.max(0, this.gripe - dt);
        this.tapping = chase(this.tapping, this.gripe > 0 ? 1 : 0, 7, dt);
        this.torso.position.y = this.waist + Math.abs(Math.sin(p * 8)) * 0.045 * this.glee;
        this.pull = chase(this.pull, pulling ? 1 : 0, pulling ? 7 : 4, dt);
        this.nextLook -= dt;
        if (this.nextLook <= 0) {
            this.wantLook = Math.sin(p * 7.3) * 0.55 * this.gaze;
            this.nextLook = 2.5 + (Math.sin(p * 3.1) + 1) * 2.6;
        }
        if (this.heed) {
            const { position, rotation } = this.root;
            const turn = Math.atan2(position.x - this.heed.x, position.z - this.heed.z) - rotation.y;
            this.wantLook = Math.max(-HEED, Math.min(HEED, Math.atan2(Math.sin(turn), Math.cos(turn))));
            this.nextLook = 0.4;
        }
        this.look = chase(this.look, this.wantLook * (1 - this.pull), 3.2, dt);
        this.nod = chase(this.nod, this.talk > 0 ? 1 : 0, 8, dt);
        this.talk = Math.max(0, this.talk - dt);
        this.head.rotation.set(0.14 + this.dip - this.pull * 0.25 + Math.sin(p * 1.3) * 0.02 + this.nod * Math.sin(t * 15) * 0.055, this.look, Math.sin(p * 0.7) * 0.03 + this.nod * Math.sin(t * 6) * 0.05);
        this.head.rotation.x += this.droop * 0.34;
        this.head.rotation.y += this.droop * Math.sin(t * 5) * 0.2;
        this.torso.rotation.x = 0.05 + this.lean - this.pull * 0.13 + this.droop * 0.2 - this.raise * 0.06;
        this.arms.rotation.x = -this.pull * 0.42 + Math.sin(p * 0.9) * 0.008 - this.raise * (0.56 + Math.sin(t * 11) * 0.14) * (1 - this.pull * 0.8) - this.droop * 0.1 - this.tapping * (0.2 + Math.abs(Math.sin(t * 7)) * 0.16);
        // 竿子往旁邊斜，才不會擋在他臉前面。掛著蝦的少斜、少舉一點，不然蝦會跑出畫面
        this.pole.rotation.y = this.raise * (0.68 - this.pull * 0.38 + Math.sin(t * 5.5) * (0.12 - this.pull * 0.08)) + this.pull * (1 - this.raise) * PULL_LEAN;
        // 手上沒竿子的才舉得起來
        if (this.stance === 'stand') {
            // 高興歸高興，手上有事就先做事
            this.spare = chase(this.spare, this.goals.some(Boolean) ? 0 : 1, 12, dt);
            this.arms.rotation.x -= this.glee * this.spare * (1.5 + Math.sin(t * 13) * 0.25);
        }
        const up = this.arms.rotation.x;
        this.arms.position.set(0, SHOULDER_Y * (1 - Math.cos(up)) + Math.sin(p * 1.6) * 0.0035, -SHOULDER_Y * Math.sin(up));
        if (this.stance === 'stand') this.stretch(dt);
        if (this.stance === 'walk') this.walk(dt);
        this.dangle(dt, t);
        this.blink -= dt;
        if (this.blink < 0) this.blink = 2.2 + ((Math.sin(p * 11) + 1) * 2);
        this.face.show(this.blink < 0.11 || this.droop > 0.6, (this.talk > 0 && Math.sin(t * 17) > -0.15) || this.joy > 0);
    }

    /** 釣到的那隻掛在竿尾：剛離水彈得兇，慢慢變成抽一下停一下 */
    private dangle(dt: number, t: number): void {
        const { catch: hook } = this;
        const show = this.stance === 'sit' && this.pull > 0.4;
        if (show && !hook.visible) this.bait();
        hook.visible = show;
        if (!show) return;
        this.haul += dt;
        const wild = Math.max(0.12, 1 - this.haul / 1.3, 0.75 * Math.max(0, Math.sin(this.haul * 2.6 - 1.4)) ** 6);
        this.pole.updateWorldMatrix(true, false);
        this.root.worldToLocal(this.pole.localToWorld(hook.position.copy(TIP)));
        hook.rotation.set(Math.sin(t * 2.9) * 0.05, Math.PI / 2 + Math.sin(t * 1.3 + this.phase) * 0.7, Math.sin(t * 3.7) * 0.07 + Math.sin(t * 19) * 0.12 * wild);
        this.prey!.tick(dt, t + this.phase, wild);
    }
    private bait(): void {
        this.haul = 0;
        const [species, g] = PREY[(this.phase + this.hauls++) % PREY.length]!;
        if (this.prey?.species === species) return;
        this.prey?.dispose();
        const { root } = (this.prey = new Shrimp(species, g));
        root.scale.multiplyScalar(PREY_SCALE);
        // 頭朝上，鉤在嘴上
        root.rotation.x = -Math.PI / 2;
        root.position.y = -LINE_M - 0.52 * root.scale.x;
        // 店裡的影子只在有人換位子的時候重畫，掛著的這隻不可以留在地上
        root.traverse((o) => (o.castShadow = false));
        this.catch.add(root);
    }

    /** 手馬上擺成 `gesture` 現在的樣子，不用慢慢舉過去 */
    strike(): void {
        this.gesture?.(this.age).forEach(([lift, out], i) => {
            this.posed[i] = 1;
            this.held[i] = [lift, out];
        });
    }
    private walk(dt: number): void {
        this.stride = chase(this.stride, Math.min(1, this.pace / FULL_PACE), 12, dt);
        const before = Math.floor(this.step);
        this.step += this.pace * SWING.perM * 2 * dt;
        if (Math.floor(this.step) !== before) this.onStep();
        // 每走一步（`step` 加一）換一隻腳；腳踩到地的時候兩腳張最開
        const { torso, limbs, turn } = this;
        const swing = Math.cos(this.step * Math.PI) * this.stride * (1 - (1 - SIDLE_STEP) * Math.min(1, Math.abs(turn)));
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        limbs.legs.forEach((leg, i) => {
            const side = i ? HIP_X : -HIP_X;
            leg.position.set(side * cos, HIP_Y, side * sin);
            // 身體往前彎的時候腿還是直的站著
            leg.rotation.set(swing * SWING.leg * this.gait * (i ? -1 : 1) - this.lean, -turn, 0, 'YXZ');
        });
        const pose = this.gesture?.(this.age);
        this.age += dt;
        limbs.arms.forEach((arm, i) => {
            const [lift, out] = pose?.[i] ?? [0, 0];
            const k = (this.posed[i] = chase(this.posed[i]!, pose ? 1 : 0, 10, dt));
            this.held[i]![0] = chase(this.held[i]![0], lift, 16, dt);
            this.held[i]![1] = chase(this.held[i]![1], out, 16, dt);
            arm.rotation.x = swing * SWING.arm * (i ? 1 : -1) * (1 - k) - this.held[i]![0];
            arm.rotation.z = this.held[i]![1] * (i ? 1 : -1);
        });
        for (const leg of limbs.legs) leg.scale.y = this.knees;
        // 兩腳併攏的時候最高，張開的時候身體低一點，腳底才踩得到地
        torso.position.y = this.waist - (1 - Math.cos(swing * SWING.leg * this.gait)) * 0.42 - (1 - this.knees) * (this.waist + HIP_Y * torso.scale.y - FLOOR_Y);
        torso.rotation.set(0.05 * this.stride * cos + this.lean, turn, swing * 0.035);
        this.head.rotation.x -= 0.12;
        this.head.rotation.y -= turn;
    }

    dispose(): void {
        this.face.dispose();
        this.prey?.dispose();
        drop(this.root);
    }
}

/** 大頭照拍哪裡：鏡頭多窄、往下看多少、人轉多少。`from`：鏡頭放在頭頂往下多少，拍腳的時候蹲低一點 */
const CROPS: Record<'face' | 'body' | 'hair' | 'cheek' | 'eyes' | 'nose' | 'lips' | 'legs' | 'feet' | 'hands' | 'whole', { fov: number; down: number; turn: number; from?: number }> = {
    face: { fov: 22, down: 0.275, turn: 0 },
    body: { fov: 24, down: 0.44, turn: 0 },
    /** 頭頂到肩膀 */
    hair: { fov: 23, down: 0.28, turn: -0.35 },
    cheek: { fov: 13, down: 0.265, turn: 0.18 },
    eyes: { fov: 9, down: 0.235, turn: 0.16 },
    nose: { fov: 9, down: 0.285, turn: 0.55 },
    lips: { fov: 9, down: 0.325, turn: 0.16 },
    legs: { fov: 26, down: 1.04, turn: 0.35, from: 0.85 },
    feet: { fov: 14, down: 1.26, turn: 0.55, from: 0.8 },
    hands: { fov: 16, down: 0.75, turn: 0.2, from: 0.5 },
    whole: { fov: 43, down: 0.7, turn: 0.2, from: 0.5 },
};
export type Crop = keyof typeof CROPS;

let studio: THREE.Scene | null = null;
const pxOf = (size: number, crop: Crop) => Math.min(512, Math.round((size * 28) / CROPS[crop].fov));
/** 對著 `person` 架好鏡頭，交給 `shoot` 拍 */
function frame<T>(person: Person, crop: Crop, turn: number, shoot: (scene: THREE.Scene, cam: THREE.Camera) => T): T {
    if (!studio) {
        studio = new THREE.Scene();
        const key = new THREE.DirectionalLight('#fff4e0', 1.9);
        key.position.set(1, 1.6, 2.4);
        studio.add(new THREE.HemisphereLight('#ffffff', '#d9c7ae', 2.4), key);
    }
    const { fov, down, turn: way, from = 0.27 } = CROPS[crop];
    studio.add(person.root);
    person.root.rotation.y = way + turn;
    const at = person.top(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 10);
    cam.position.set(0.35, at.y - from, 1.72);
    cam.lookAt(0, at.y - down, 0);
    const shot = shoot(studio, cam);
    studio.remove(person.root);
    return shot;
}
/** 開店時先把大頭照的畫法準備好，借 `person` 站一下 */
export const brewPortrait = (renderer: THREE.WebGLRenderer, person: Person) => frame(person, 'face', 0, (scene, cam) => brew(renderer, scene, cam));
function sitting(who: PersonId | Look, px: number): Person {
    const person = new Person(who, 'stand', px);
    person.tick(0.016, 0.2, false);
    return person;
}

/** 照相館裡的自己：留著，下一張換一下造型就能再拍 */
let me: { person: Person; look: Look; px: number } | null = null;
const seated = (look: Look, px: number) => me?.look === look && me.px === px;
/** 正在替自己換衣服的那一張。只有一個自己，所以一次一張；`ahead` 的先拍，別張等它拍完 */
let turn: { ahead: boolean } | null = null;
/** 換好 `look` 坐著等拍 */
function* seat(mine: { ahead: boolean }, look: Look, px: number): Work {
    while (!seated(look, px)) {
        if (!mine.ahead && turn?.ahead) {
            yield;
            continue;
        }
        turn = mine;
        if (!me) me = { person: sitting(look, px), look, px };
        else {
            const dressing = me.person.wearing(look, px);
            while (turn === mine && !dressing.next().done) yield;
            // 做到一半被插隊，從頭來
            if (turn !== mine) continue;
            Object.assign(me, { look, px });
        }
        yield;
    }
}

/** 大頭照：榜單、對話泡泡用 */
export function* portrait(renderer: THREE.WebGLRenderer, who: PersonId | Look, size = 160, crop: Crop = 'face'): Work<Promise<string>> {
    const px = pxOf(size, crop);
    const shoot = (person: Person) => frame(person, crop, 0, (scene, cam) => snapshot(renderer, scene, cam, size));
    if (typeof who === 'string') {
        const person = sitting(who, px);
        const shot = shoot(person);
        person.dispose();
        return shot;
    }
    const mine = { ahead: true };
    try {
        yield* seat(mine, who, px);
        return shoot(me!.person);
    } finally {
        if (turn === mine) turn = null;
    }
}

/** 圖鑑裡自己釣到的那一張：兩手捧著那隻，越重看起來越大 */
export function* trophy(renderer: THREE.WebGLRenderer, env: THREE.Texture, { species, g, color }: Catch, look: Look, size: number): Work<Promise<string>> {
    const mine = { ahead: true };
    try {
        yield* seat(mine, look, TROPHY.face);
        const shrimp = new Shrimp(species, g, color);
        yield;
        // 做蝦的那一格可能有人插隊換了衣服
        yield* seat(mine, look, TROPHY.face);
        const { person } = me!;
        const scene = booth(env);
        scene.add(person.root, shrimp.root);
        person.root.rotation.y = 0;
        const top = person.top(new THREE.Vector3()).y;
        const cam = new THREE.PerspectiveCamera(TROPHY.fov, 1, 0.1, 10);
        cam.position.set(0, top - TROPHY.down, TROPHY.dist);
        const scale = Math.min(TROPHY.most, shrimp.root.scale.x * TROPHY.grow);
        shrimp.root.scale.setScalar(scale);
        shrimp.pose(0.16);
        if (species !== 'marble') shrimp.brandish();
        shrimp.root.rotation.set(0.1, TROPHY.turn, 0, 'YXZ');
        const at = new THREE.Vector3(0, top - TROPHY.chest, TROPHY.out);
        shrimp.root.position.copy(at).addScaledVector(ALONG, -scale * 0.2);
        // 手在頭的下面和肚子下面
        const under = at.y - scale * 0.13;
        person.reach(0, new THREE.Vector3(-scale * 0.44, under, at.z - 0.015));
        person.reach(1, new THREE.Vector3(scale * 0.14, under, at.z - 0.015));
        person.cheer(cam.position, 9);
        for (let i = 0; i < 12; i++) person.tick(0.1, 0.2, false);
        const shot = snapshot(renderer, scene, cam, size);
        scene.remove(person.root, shrimp.root);
        // 大頭照也是拍這個人，手和頭要放回去
        person.calm();
        for (const i of [0, 1] as const) person.reach(i, null);
        person.watch(new THREE.Vector3(0, 0, 5), 9);
        for (let i = 0; i < 12; i++) person.tick(0.1, 0.2, false);
        lastPrey.get(shrimp.clear)?.dispose();
        lastPrey.set(shrimp.clear, shrimp);
        return shot;
    } finally {
        if (turn === mine) turn = null;
    }
}
const TROPHY = { face: 384, fov: 27, dist: 1.95, down: 0.39, chest: 0.6, out: 0.33, turn: 1.02, grow: 1.55, most: 0.44 } as const;
/** 蝦頭朝哪邊 */
const ALONG = new THREE.Vector3(1, 0, 0);
let stage: THREE.Scene | null = null;
const booth = (env: THREE.Texture) => (stage ??= backdrop(env));
/** 實心、半透明各留一隻到下一張拍完，顯示卡才不會把畫法丟掉 */
const lastPrey = new Map<boolean, Shrimp>();

/** 挑造型的那一整排照片。做衣服、捏人、拍照各算一步 */
export class Album {
    private readonly roll: Roll;
    private next: { look: Look; px: number; work: Work } | null = null;
    constructor(renderer: THREE.WebGLRenderer, private readonly size: number) {
        this.roll = new Roll(renderer, size);
    }
    /** 做下一步，拍好了回 `true`。同一張要拿同一個 `look` 一直叫到拍好 */
    step(look: Look, crop: Crop, done: (url: string) => void, fail: () => void): boolean {
        const px = pxOf(this.size, crop);
        if (!seated(look, px)) {
            if (this.next?.look !== look || this.next.px !== px) this.next = { look, px, work: seat({ ahead: false }, look, px) };
            if (advance(this.next.work)) this.next = null;
            return false;
        }
        this.next = null;
        if (!this.roll.ready) return false;
        frame(me!.person, crop, 0, (scene, cam) => this.roll.take(scene, cam, { done, fail }));
        return true;
    }
    tick(dt: number): void {
        this.roll.tick(dt);
    }
    dispose(): void {
        this.roll.dispose();
    }
}
/** 門口那隻躺著的土狗：脖子上有項圈，睡著了偶爾抖一下耳朵、搖一下尾巴 */
export class Dog {
    readonly root = new THREE.Group();
    private readonly tail: THREE.Group;
    private readonly chest: THREE.Group;
    private readonly ears: THREE.Group[];

    constructor() {
        const [fur, back, cream] = ['#d39a58', '#b57a3c', '#f6e3c4'];
        const b = new Batch();
        // 躺平之前 -z 是背：背上顏色深一點
        b.add(pill(0.115, 0.27, 28), fur, { y: 0.115, rx: Math.PI / 2 }, 'matte', (_x, _y, z) => 0.97 - 0.2 * Math.max(0, -z / 0.115) ** 2);
        b.add(ball(0.094, 20), cream, { y: 0.076, z: 0.165, s: [1, 0.82, 1] });
        for (const s of [-1, 1]) {
            b.add(pill(0.033, 0.17, 14), fur, { x: s * 0.075, y: 0.037, z: 0.31, rx: Math.PI / 2 });
            b.add(ball(0.038, 14), cream, { x: s * 0.075, y: 0.035, z: 0.42, s: [1.05, 0.8, 1.2] });
            for (const k of [-1, 0, 1]) b.add(ball(0.0135, 10), cream, { x: s * 0.075 + k * 0.02, y: 0.027, z: 0.459 - Math.abs(k) * 0.006 }, 'matte', () => 0.95);
            b.add(pill(0.06, 0.1, 18), fur, { x: s * 0.105, y: 0.078, z: -0.12, rx: 1.1 });
            b.add(pill(0.029, 0.11, 12), fur, { x: s * 0.137, y: 0.031, z: -0.03, rx: Math.PI / 2 });
            b.add(ball(0.031, 12), cream, { x: s * 0.137, y: 0.03, z: 0.045, s: [1, 0.8, 1.15] });
        }
        // 項圈和牌子
        b.add(ring(0.083, 0.0125, 30), '#d6231c', { y: 0.118, z: 0.262, rx: 0.24, s: [1, 1, 1] }, 'plastic');
        b.add(cyl(0.017, 0.017, 0.005, 18), '#ffcf33', { x: 0.052, y: 0.052, z: 0.292, rx: Math.PI / 2 - 0.3 }, 'metal');
        this.chest = b.build();
        const h = new Batch();
        h.add(ball(0.098, 28), fur, { s: [1, 0.94, 1] });
        for (const s of [-1, 1]) h.add(ball(0.044, 16), cream, { x: s * 0.044, y: -0.03, z: 0.052, s: [1, 0.86, 1] });
        h.add(ball(0.054, 20), cream, { y: -0.028, z: 0.084, s: [0.92, 0.76, 1.2] });
        h.add(ball(0.0195, 16), '#17110f', { y: -0.003, z: 0.146, s: [1.25, 0.85, 0.8] }, 'plastic');
        h.add(tube([[-0.02, -0.043, 0.136], [-0.008, -0.036, 0.146], [0, -0.03, 0.149], [0.008, -0.036, 0.146], [0.02, -0.043, 0.136]], 0.0022, 14, 6), '#5a3a26');
        for (const s of [-1, 1]) {
            // 睡著的眼睛：一條彎線；上面兩點眉毛
            h.add(ring(0.0165, 0.0036, 14, Math.PI), '#3a2417', { x: s * 0.042, y: 0.02, z: 0.0865, rz: Math.PI });
            h.add(ball(0.0095, 10), cream, { x: s * 0.034, y: 0.052, z: 0.0815, s: [1.2, 0.8, 0.5] });
        }
        const head = h.build();
        this.ears = [-1, 1].map((s) => {
            const ear = new Batch()
                .add(new THREE.ConeGeometry(0.037, 0.088, 18), back, { y: 0.036, s: [1, 1, 0.62] })
                .add(new THREE.ConeGeometry(0.023, 0.06, 14), '#f0b79a', { y: 0.03, z: 0.0115, s: [1, 1, 0.55] })
                .build();
            ear.position.set(s * 0.056, 0.066, -0.01);
            ear.rotation.z = s * -0.24;
            head.add(ear);
            return ear;
        });
        head.position.set(0, 0.125, 0.33);
        head.rotation.set(0.28, 0.35, 0.1);
        const t = new Batch();
        t.add(tube([[0, 0, 0], [0, 0.03, -0.09], [0.06, 0.05, -0.16], [0.13, 0.05, -0.15]], 0.022, 18, 12), back);
        t.add(ball(0.0225, 12), cream, { x: 0.13, y: 0.05, z: -0.15, s: [1.3, 1, 1] });
        this.tail = t.build();
        this.tail.position.set(0, 0.1, -0.23);
        this.root.add(this.chest, head, this.tail);
    }

    tick(t: number): void {
        const breath = 1 + Math.sin(t * 1.5) * 0.022;
        this.chest.scale.set(breath, breath, 1);
        const wag = Math.max(0, Math.sin(t * 0.23)) ** 6;
        this.tail.rotation.y = Math.sin(t * 9) * 0.45 * wag;
        const twitch = Math.max(0, Math.sin(t * 0.61 + 1)) ** 40;
        this.ears.forEach((ear, i) => (ear.rotation.x = Math.sin(t * 38 + i) * 0.3 * twitch * (i ? 1 : 0.35)));
    }
}
