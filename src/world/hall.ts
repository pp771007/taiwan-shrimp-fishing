/** 整間店：鐵皮屋、池子、櫃台、冰箱、烤台、電動、門口的夜市街 */
import * as THREE from 'three';
import { BUBBLES, POOL, SEATS, type Seat } from '../engine/pool.ts';
import { almanac } from './almanac.ts';
import { Counter } from './counter.ts';
import { shiny } from './lamps.ts';
import { BINS, CALENDAR, CEILING_Y, CRATES, DOOR, EXTINGUISHER, FLOOR_Y, FOAM, FRIDGE, GRILL, LED, MOP, RIM_TOP, RIM_W, ROOM, SIGN, SINK, SPARES, STOOL_Y, TUBES, WINDOWS } from './layout.ts';
import { Batch, angle, ball, blob, box, canvasTexture, cyl, finish, haloTexture, lathe, matte, ring, scatter, splay, texturedPlane, tube } from './kit.ts';
import { machines, type Machines } from './machines.ts';
import { Street } from './street.ts';
import { rest } from './matrices.ts';
import { FONT, Television, Ticker, calendarPage, clockFace, floorTexture, poster, priceBoard, signTexture, tileTexture } from './signs.ts';

const RED = '#e02b22';
const STEEL = '#9fb0b3';

export interface Hall {
    group: THREE.Group;
    ticker: Ticker;
    tv: Television;
    counter: Counter;
    /** 電動和夾娃娃機 */
    games: Machines;
    /** 烤台裡的炭 */
    charcoal: THREE.Object3D;
    /** 池邊的號碼牌，照座位排 */
    plates: THREE.Mesh[];
    stools: Stools;
    /** 1 = 正常、0 = 停電 */
    setPower: (k: number) => void;
    /** 牆上的鐘、日曆、外面的天色是真的時間 */
    tell: (now: Date) => void;
    /** 垃圾車離門口正中間幾公尺，還沒到是負的；`null` 沒有車。`calm`：玩家在看浮標，警示燈不要搶眼 */
    truck: (x: number | null, calm: boolean) => void;
    /** 外面雨多大：0 沒下 → 1 最大。`calm`：玩家在看浮標，門口的雨淡一點 */
    rain: (amount: number, calm: boolean) => void;
    tick: (dt: number, t: number) => void;
}

/** 燈箱、燈管旁邊那圈光暈。不用後製，手機也跑得動 */
export function halo(color: THREE.ColorRepresentation, w: number, h: number, alpha: number): THREE.Mesh {
    const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: haloTexture(), color, transparent: true, opacity: alpha, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }),
    );
    mesh.renderOrder = 5;
    return mesh;
}

/** 浪板：一條一條的鐵皮。`cuts`：一個浪切幾段 */
function corrugated(w: number, h: number, color: string, cuts = 4): THREE.BufferGeometry {
    const waves = Math.round(w / 0.16);
    const geo = new THREE.PlaneGeometry(w, h, waves * cuts, 1);
    const pos = geo.attributes.position!;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(((pos.getX(i) + w / 2) / w) * waves * Math.PI * 2) * 0.018);
    geo.computeVertexNormals();
    const c = new THREE.Color(color);
    const colors = new Float32Array(pos.count * 3);
    const rnd = scatter(3);
    const column = Array.from({ length: waves * cuts + 1 }, () => 0.93 + rnd() * 0.1);
    for (let i = 0; i < pos.count; i++) {
        const dirt = (pos.getY(i) < 0 ? 0.8 : 1) * column[i % (waves * cuts + 1)]!;
        colors.set([c.r * dirt, c.g * dirt, c.b * dirt], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
}

/** 人和桌椅先畫，後面的牆才知道哪裡被擋住、不用算 */
const BEHIND = 0.4;
function shell(group: THREE.Group): void {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2).rotateX(-Math.PI / 2), shiny(new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.38, metalness: 0.05, envMapIntensity: 0.8 })));
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    // 大半塊壓在池子底下，最後畫，被擋住的就不用算。牆和屋頂也是
    floor.renderOrder = 0.5;
    group.add(floor);

    const height = CEILING_Y - FLOOR_Y;
    const wallMat = finish('matte');
    const upper = height - 1.15;
    const wall = (w: number, x: number, z: number, ry: number) => {
        const g = new THREE.Group();
        const iron = new THREE.Mesh(corrugated(w, upper, '#d8ddcf'), wallMat);
        iron.position.y = FLOOR_Y + 1.15 + upper / 2;
        iron.receiveShadow = true;
        iron.renderOrder = BEHIND;
        g.add(iron);
        g.position.set(x, 0, z);
        g.rotation.y = ry;
        group.add(g);
    };
    wall(ROOM.x * 2, 0, -ROOM.z, 0);
    wall(ROOM.z * 2, -ROOM.x, 0, Math.PI / 2);
    wall(ROOM.z * 2, ROOM.x, 0, -Math.PI / 2);
    // 門那一面留洞
    const side = ROOM.x - DOOR.w / 2;
    wall(side, -(DOOR.w / 2 + side / 2), ROOM.z, Math.PI);
    wall(side, DOOR.w / 2 + side / 2, ROOM.z, Math.PI);

    const b = new Batch();
    // 牆腳刷綠漆、一條白線
    const skirt = (w: number, x: number, z: number, ry: number) => {
        b.origin({ x, z, ry });
        b.add(box(w, 1.15, 0.05, 0), '#3f8f6d', { y: FLOOR_Y + 0.575 }, 'matte', (_x, y) => 0.72 + 0.34 * (y + 0.575));
        // 白線跟浪板中間留一條暗縫：直接頂到浪板的話，交界會是一條歪歪扭扭的邊
        for (const s of [-1, 1]) b.add(box(w, 0.045, 0.011, 0), '#f3f1df', { y: FLOOR_Y + 1.16, z: s * 0.029 });
        b.add(box(w, 0.006, 0.05, 0), '#2b4238', { y: FLOOR_Y + 1.153 });
    };
    skirt(ROOM.x * 2, 0, -ROOM.z, 0);
    skirt(ROOM.z * 2, -ROOM.x, 0, Math.PI / 2);
    skirt(ROOM.z * 2, ROOM.x, 0, Math.PI / 2);
    skirt(side, -(DOOR.w / 2 + side / 2), ROOM.z, 0);
    skirt(side, DOOR.w / 2 + side / 2, ROOM.z, 0);
    b.origin();
    // 門楣與捲門
    b.add(box(DOOR.w + 0.3, CEILING_Y - (FLOOR_Y + DOOR.h), 0.14, 0), '#c8cec2', { y: (CEILING_Y + FLOOR_Y + DOOR.h) / 2, z: ROOM.z });
    b.add(cyl(0.16, 0.16, DOOR.w + 0.2, 18), '#8b9896', { y: FLOOR_Y + DOOR.h + 0.02, z: ROOM.z - 0.16, rz: Math.PI / 2 }, 'metal');
    for (const s of [-1, 1]) b.add(box(0.1, DOOR.h, 0.2, 0.01), '#7f8d8b', { x: s * DOOR.w / 2, y: FLOOR_Y + DOOR.h / 2, z: ROOM.z - 0.03 }, 'metal');

    // 屋頂的鋼架
    const steel = new Batch();
    for (const x of [-4.4, -1.5, 1.5, 4.4]) {
        steel.add(box(0.1, 0.1, ROOM.z * 2, 0), '#5d6f6c', { x, y: CEILING_Y - 0.12 });
        steel.add(box(0.07, 0.07, ROOM.z * 2, 0), '#5d6f6c', { x, y: CEILING_Y - 0.42 });
        for (let i = -6; i <= 6; i++) steel.add(box(0.035, 0.42, 0.035, 0), '#5d6f6c', { x, y: CEILING_Y - 0.27, z: i * 0.8, rx: i % 2 ? 0.85 : -0.85 });
    }
    const frame = steel.build(false);
    group.add(frame);
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(box(0.16, height, 0.16, 0.01), '#5d6f6c', { x: x * (ROOM.x - 0.1), y: (CEILING_Y + FLOOR_Y) / 2, z: z * (ROOM.z - 0.1) });
    const skirts = b.build(false);
    group.add(skirts);
    for (const m of [...frame.children, ...skirts.children]) m.renderOrder = BEHIND;

    // 屋頂離得遠、又被燈光切得很碎，少切一段看不出來，省下的時間很可觀
    const roof = new THREE.Mesh(corrugated(ROOM.x * 2, ROOM.z * 2, '#8e9b94', 3), wallMat);
    roof.rotation.x = Math.PI / 2;
    roof.position.y = CEILING_Y;
    roof.renderOrder = BEHIND;
    group.add(roof);
}

function pool(group: THREE.Group): THREE.Mesh[] {
    const outer = { x: POOL.x + RIM_W, z: POOL.z + RIM_W };
    const height = RIM_TOP - FLOOR_Y;
    const mosaic = (u: number, v: number) => new THREE.MeshStandardMaterial({ map: tileTexture('#4ea9c4', '#8fd4de', '#dfeeea', [u, v]), roughness: 0.25, envMapIntensity: 0.9 });
    const side = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mosaic(w * 1.1, h * 1.1));
        m.position.set(x, y, z);
        m.rotation.y = ry;
        m.receiveShadow = true;
        group.add(m);
    };
    const y = (RIM_TOP + FLOOR_Y) / 2;
    side(outer.x * 2, height, 0, y, outer.z, 0);
    side(outer.x * 2, height, 0, y, -outer.z, Math.PI);
    side(outer.z * 2, height, outer.x, y, 0, Math.PI / 2);
    side(outer.z * 2, height, -outer.x, y, 0, -Math.PI / 2);
    // 池內壁
    const deep = RIM_TOP - FLOOR_Y - 0.02;
    side(POOL.x * 2, deep, 0, RIM_TOP - deep / 2, -POOL.z, 0);
    side(POOL.x * 2, deep, 0, RIM_TOP - deep / 2, POOL.z, Math.PI);
    side(POOL.z * 2, deep, -POOL.x, RIM_TOP - deep / 2, 0, Math.PI / 2);
    side(POOL.z * 2, deep, POOL.x, RIM_TOP - deep / 2, 0, -Math.PI / 2);
    const bottom = new THREE.Mesh(new THREE.PlaneGeometry(POOL.x * 2, POOL.z * 2).rotateX(-Math.PI / 2), matte({ color: '#2f5748' }));
    bottom.position.y = RIM_TOP - deep;
    group.add(bottom);

    const b = new Batch();
    const wet = (_x: number, _y: number, z: number) => 0.94 + 0.06 * Math.sin(z * 40);
    for (const s of [-1, 1]) {
        b.add(box(outer.x * 2 + 0.06, 0.07, RIM_W + 0.05, 0.03, 3), '#eef3ee', { y: RIM_TOP, z: s * (POOL.z + RIM_W / 2) }, 'plastic', wet);
        b.add(box(RIM_W + 0.05, 0.07, POOL.z * 2 + 0.04, 0.03, 3), '#eef3ee', { x: s * (POOL.x + RIM_W / 2), y: RIM_TOP }, 'plastic', wet);
    }
    // 打氣石的水管
    for (const [i, p] of BUBBLES.entries()) {
        const s = p.z < 0 ? -1 : 1;
        b.add(tube([[p.x, -0.5, p.z], [p.x + 0.04, -0.12, s * (POOL.z - 0.12)], [p.x + 0.05, 0.12, s * (POOL.z - 0.02)], [p.x + 0.06, RIM_TOP + 0.05, s * (POOL.z + 0.03)], [p.x + 0.08, RIM_TOP + 0.052, s * (outer.z - 0.03)], [p.x + 0.09, RIM_TOP - 0.08, s * (outer.z + 0.05)], [p.x + 0.1, FLOOR_Y + 0.03, s * (outer.z + 0.09)]], 0.011, 44, 6), i % 2 ? '#bfe6d6' : '#d8efe0', {}, 'plastic');
    }
    // 每個位子：置竿架、勾蝦網的鉤子
    for (const s of SEATS) {
        b.origin({ x: s.x + Math.sin(s.yaw) * -0.5, z: s.z + Math.cos(s.yaw) * -0.5, ry: s.yaw });
        b.add(cyl(0.012, 0.012, 0.13, 8), STEEL, { x: 0.36, y: RIM_TOP + 0.08 }, 'metal');
        b.add(ring(0.028, 0.008, 14, Math.PI), STEEL, { x: 0.36, y: RIM_TOP + 0.17, rz: Math.PI }, 'metal');
    }
    group.add(b.build());

    // 位子號碼：貼在池邊的小牌
    const cols = 7;
    const numbers = canvasTexture(cols * 96, 192, (g) => {
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (let i = 0; i < SEATS.length; i++) {
            const x = (i % cols) * 96;
            const yy = Math.floor(i / cols) * 96;
            g.fillStyle = '#ffd23f';
            g.fillRect(x, yy, 96, 96);
            g.strokeStyle = '#1c2b4a';
            g.lineWidth = 6;
            g.strokeRect(x + 6, yy + 6, 84, 84);
            g.fillStyle = '#1c2b4a';
            g.font = `62px ${FONT.ui}`;
            g.fillText(String(i + 1), x + 48, yy + 52);
        }
    });
    const plates = SEATS.map((s) => {
        const geo = new THREE.PlaneGeometry(0.13, 0.13).rotateX(-Math.PI / 2);
        const uv = geo.attributes.uv!;
        const cx = s.id % cols;
        const cy = 1 - Math.floor(s.id / cols);
        for (let i = 0; i < 4; i++) uv.setXY(i, (cx + uv.getX(i)) / cols, (cy + uv.getY(i)) / 2);
        geo.rotateY(s.yaw);
        geo.translate(s.x - Math.sin(s.yaw) * 0.5, RIM_TOP + 0.037, s.z - Math.cos(s.yaw) * 0.5);
        return geo;
    });
    const plateMat = new THREE.MeshStandardMaterial({ map: numbers, roughness: 0.5 });
    const meshes = plates.map((g) => new THREE.Mesh(g, plateMat));
    group.add(...meshes);
    return meshes;
}

/** 塑膠椅疊起來，一張比一張高多少：剛好是椅面加裙邊 */
export const STACK_M = 0.092;
/**
 * 台灣每間店都有的那種紅色塑膠椅。腳是薄薄的 L 形、往外張，疊的時候上面那張套在下面那張的外面。
 * 板子要比「疊一張、腳往外移的距離」（`STACK_M * SPLAY`）薄，不然會互相穿過去
 */
export function stool(b: Batch, color = RED): void {
    const top = STOOL_Y - FLOOR_Y;
    const SPLAY = 0.09;
    const WALL = 0.007;
    const LEG_W = 0.07;
    const legH = top - 0.05;
    /** 腳最上面，外側離中心多遠 */
    const out = 0.174;
    b.add(box(0.328, 0.035, 0.328, 0.016, 3), color, { y: top }, 'plastic');
    b.add(box(0.342, 0.05, 0.342, 0.018, 2), color, { y: top - 0.045 }, 'plastic', () => 0.88);
    b.add(cyl(0.035, 0.035, 0.002, 16), '#6d0f0b', { y: top + 0.0175 });
    const leg = splay(angle(LEG_W, legH, WALL).translate(out, 0, -out), legH, SPLAY, -SPLAY);
    const barY = 0.17;
    const barOut = out + (legH - barY) * SPLAY;
    const bar = splay(box((barOut - LEG_W) * 2 + 0.01, 0.035, WALL - 0.001, 0.002).translate(0, barY, -barOut + WALL / 2), barY, 0, -SPLAY);
    for (let i = 0; i < 4; i++) {
        b.add(leg, color, { ry: (i * Math.PI) / 2 }, 'plastic', (_x, y) => 0.82 + 0.4 * y);
        b.add(bar, color, { ry: (i * Math.PI) / 2 }, 'plastic', () => 0.85);
    }
}

/** 裝玻璃瓶汽水的塑膠籃：四面鏤空，一格一瓶。瓶子比籃子矮，才疊得上去 */
const CRATE_H = 0.27;
function crate(b: Batch, color: string, soda: string, cap: string, seed: number): void {
    const [w, d, wall] = [CRATES.w - 0.02, CRATES.d - 0.02, 0.012];
    const [cols, rows] = [6, 4];
    const [px, pz] = [(w - wall * 2) / cols, (d - wall * 2) / rows];
    b.add(box(w, 0.014, d, 0.004), color, { y: 0.009 }, 'plastic', () => 0.7);
    for (const s of [-1, 1]) {
        for (const [y, h] of [[0.035, 0.066], [CRATE_H - 0.028, 0.052]] as const) {
            b.add(box(w, h, wall, 0.004), color, { y, z: s * (d - wall) / 2 }, 'plastic');
            b.add(box(wall, h, d, 0.004), color, { y, x: s * (w - wall) / 2 }, 'plastic');
        }
        // 直的條子。短邊中間空著，那是手伸進去提的地方
        for (let i = 0; i <= cols; i++) b.add(box(0.018, CRATE_H - 0.03, wall * 0.8, 0), color, { x: (i - cols / 2) * (px - 0.001), y: CRATE_H / 2, z: s * (d - wall) / 2 }, 'plastic', () => 0.92);
        for (const z of [-2, -1, 1, 2]) b.add(box(wall * 0.8, CRATE_H - 0.03, 0.018, 0), color, { x: s * (w - wall) / 2, y: CRATE_H / 2, z: z * (pz - 0.001) }, 'plastic', () => 0.92);
    }
    for (let i = 1; i < cols; i++) b.add(box(0.005, 0.07, d - wall * 2, 0), color, { x: (i - cols / 2) * px, y: 0.15 }, 'plastic', () => 0.75);
    for (let i = 1; i < rows; i++) b.add(box(w - wall * 2, 0.07, 0.005, 0), color, { z: (i - rows / 2) * pz, y: 0.15 }, 'plastic', () => 0.75);
    const glass = lathe([[0, 0], [0.029, 0], [0.032, 0.008], [0.032, 0.115], [0.027, 0.14], [0.0125, 0.175], [0.0125, 0.21], [0, 0.21]], 10);
    const lid = cyl(0.0145, 0.0165, 0.013, 10);
    const rnd = scatter(seed);
    for (let i = 0; i < cols * rows; i++) {
        // 有人拿走幾瓶
        if (rnd() < 0.14) continue;
        const at = { x: ((i % cols) - (cols - 1) / 2) * px, z: (Math.floor(i / cols) - (rows - 1) / 2) * pz };
        b.add(glass, soda, { ...at, y: 0.017 }, 'plastic', (_x, y) => 0.85 + y);
        b.add(lid, cap, { ...at, y: 0.232 }, 'plastic');
    }
}

/** 沿著左右兩面牆放的東西 */
function alongWalls(group: THREE.Group): void {
    const b = new Batch();
    // 洗手台：不鏽鋼，兩個水槽，水龍頭上吊一顆網袋肥皂
    b.origin({ x: SINK.x, y: FLOOR_Y, z: SINK.z, ry: -Math.PI / 2 });
    const [w, d, rim, deep] = [SINK.w, SINK.d, 0.86, 0.17];
    const bright = '#e6ecea';
    const inside = '#b4bfbc';
    b.add(box(w, 0.022, 0.13, 0.008), bright, { y: rim, z: -d / 2 + 0.065 }, 'metal');
    b.add(box(w, deep + 0.02, 0.022, 0.008), bright, { y: rim - deep / 2, z: d / 2 - 0.011 }, 'metal');
    b.add(box(w, 0.022, 0.05, 0.008), bright, { y: rim, z: d / 2 - 0.025 }, 'metal');
    for (const s of [-1, 1]) {
        b.add(box(0.022, deep + 0.02, d, 0.008), bright, { x: s * (w / 2 - 0.011), y: rim - deep / 2 }, 'metal');
        b.add(box(0.05, 0.022, d, 0.008), bright, { x: s * (w / 2 - 0.025), y: rim }, 'metal');
    }
    b.add(box(0.07, 0.022, d, 0.008), bright, { y: rim }, 'metal');
    b.add(box(0.03, deep, d - 0.04, 0), inside, { y: rim - deep / 2 }, 'matte', () => 0.9);
    b.add(box(w - 0.04, deep, 0.01, 0), inside, { y: rim - deep / 2, z: -d / 2 + 0.125 }, 'matte', (_x, y) => 0.8 + y * 1.6);
    b.add(box(w - 0.04, 0.012, d - 0.04, 0), inside, { y: rim - deep }, 'matte', () => 0.72);
    for (const x of [-0.3, 0.3]) {
        b.add(cyl(0.032, 0.032, 0.006, 16), '#59635f', { x, y: rim - deep + 0.008, z: 0.05 }, 'metal');
        b.add(tube([[x, rim, -0.19], [x, rim + 0.2, -0.19], [x, rim + 0.25, -0.12], [x, rim + 0.22, -0.02], [x, rim + 0.16, 0]], 0.014, 18, 10), '#d6dedd', {}, 'metal');
        b.add(cyl(0.024, 0.028, 0.03, 14), '#d6dedd', { x, y: rim + 0.02, z: -0.19 }, 'metal');
        b.add(cyl(0.02, 0.02, 0.022, 12), '#d6dedd', { x: x + 0.085, y: rim + 0.022, z: -0.19 }, 'metal');
        b.add(box(0.07, 0.012, 0.016, 0.005), '#d6dedd', { x: x + 0.085, y: rim + 0.038, z: -0.19 }, 'metal');
        b.add(cyl(0.022, 0.022, rim - deep, 10), '#cfd4cf', { x, y: (rim - deep) / 2, z: -0.05 }, 'plastic');
    }
    for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) for (const z of [-d / 2 + 0.04, d / 2 - 0.04]) b.add(cyl(0.016, 0.016, rim - deep, 8), '#aab5b3', { x, y: (rim - deep) / 2, z }, 'metal');
    const soap = { x: -0.3, y: rim + 0.105, z: -0.1 };
    b.add(ball(0.03, 14), '#f7f3dc', { ...soap, s: [0.85, 1.25, 0.7] }, 'plastic');
    for (let i = 0; i < 4; i++) b.add(ring(0.038, 0.0022, 20), '#ff7a1a', { ...soap, ry: (i * Math.PI) / 4, s: [0.85, 1.15, 0.85] });
    for (const y of [-0.018, 0, 0.018]) b.add(ring(0.032 - Math.abs(y) * 0.25, 0.0022, 20), '#ff7a1a', { ...soap, y: soap.y + y, rx: Math.PI / 2 });
    b.add(tube([[soap.x, soap.y + 0.04, soap.z], [soap.x + 0.004, soap.y + 0.09, soap.z], [soap.x, rim + 0.262, soap.z]], 0.003, 6, 6), '#ff7a1a');

    // 飲料籃
    b.origin({ x: CRATES.x, y: FLOOR_Y, z: CRATES.z, ry: -Math.PI / 2 });
    crate(b, '#f2a51c', '#ff8f3a', '#f4f4ee', 5);
    b.origin({ x: CRATES.x, y: FLOOR_Y + CRATE_H, z: CRATES.z, ry: -Math.PI / 2 });
    crate(b, '#2f7fd0', '#aef0e6', '#e02b22', 9);

    // 保麗龍箱：蓋子推開一半，裡面是冰
    b.origin({ x: FOAM.x, y: FLOOR_Y, z: FOAM.z, ry: Math.PI / 2 });
    const [fw, fd, fh, thick] = [0.66, 0.44, 0.34, 0.045];
    const foam = '#f6f8f5';
    const left = -FOAM.w / 2 + fw / 2;
    b.add(box(fw, thick, fd, 0.012), foam, { x: left, y: thick / 2 });
    for (const s of [-1, 1]) {
        b.add(box(fw, fh, thick, 0.014), foam, { x: left, y: fh / 2, z: s * (fd - thick) / 2 });
        b.add(box(thick, fh, fd, 0.014), foam, { x: left + s * (fw - thick) / 2, y: fh / 2 });
    }
    b.add(box(fw + 0.02, 0.055, fd + 0.02, 0.018), foam, { x: FOAM.w / 2 - fw / 2 - 0.01, y: fh + 0.028 }, 'matte', (_x, y) => (y < 0 ? 0.9 : 1));
    const rnd = scatter(23);
    b.add(box(fw - thick * 2, 0.02, fd - thick * 2, 0), '#bfe3ee', { x: left, y: 0.245 });
    for (let i = 0; i < 54; i++) b.add(box(0.045, 0.045, 0.045, 0.008), i % 3 ? '#e4f6fb' : '#c9ebf5', { x: left + (rnd() - 0.5) * (fw - thick * 2 - 0.07), y: 0.262 + rnd() * 0.022, z: (rnd() - 0.5) * (fd - thick * 2 - 0.07), rx: rnd() * 3, ry: rnd() * 3 }, 'plastic');
    group.add(b.build());
    const mark = texturedPlane(0.34, 0.2, canvasTexture(256, 150, (g) => {
        g.fillStyle = foam;
        g.fillRect(0, 0, 256, 150);
        g.fillStyle = '#c3261c';
        g.font = `120px ${FONT.hand}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('活蝦', 128, 80);
    }));
    mark.position.set(FOAM.x + fd / 2 + 0.002, FLOOR_Y + 0.17, FOAM.z - left);
    mark.rotation.y = Math.PI / 2;
    group.add(mark);
    for (const p of [SPARES, CRATES, FOAM]) {
        const shade = blob(p.d * 0.75, p.w * 0.72, 0.5);
        shade.position.set(p.x, FLOOR_Y + 0.004, p.z);
        group.add(shade);
    }
}

/** 池邊的椅子。全部捏成一塊省得一張一張畫，要挪哪張就只改那一張的點 */
export class Stools {
    private readonly home = new Map<number, { mesh: THREE.Mesh; at: number[]; x: number[]; z: number[] }[]>();
    private readonly out = new Map<number, number>();
    constructor(private readonly models: THREE.Group, private readonly shades: readonly THREE.Mesh[]) {}

    /** 這張椅子離開原本的地方，往後退 `back` 公尺 */
    slide(s: Seat, back: number): void {
        if ((this.out.get(s.id) ?? 0) === back) return;
        this.out.set(s.id, back);
        const [dx, dz] = [Math.sin(s.yaw) * back, Math.cos(s.yaw) * back];
        for (const { mesh, at, x, z } of this.partsOf(s)) {
            const points = mesh.geometry.attributes.position as THREE.BufferAttribute;
            at.forEach((i, k) => points.setX(i, x[k]! + dx).setZ(i, z[k]! + dz));
            points.needsUpdate = true;
        }
        const shade = this.shades[s.id]!;
        shade.position.x = s.x + dx;
        shade.position.z = s.z + dz;
        shade.updateMatrix();
        shade.matrixWorldNeedsUpdate = true;
    }
    /** 哪些點是這張椅子的：椅子隔得夠開，看位置就分得出來 */
    private partsOf(s: Seat) {
        let parts = this.home.get(s.id);
        if (!parts) {
            parts = (this.models.children as THREE.Mesh[]).map((mesh) => {
                const points = mesh.geometry.attributes.position!;
                const at: number[] = [];
                for (let i = 0; i < points.count; i++) if (Math.abs(points.getX(i) - s.x) < 0.3 && Math.abs(points.getZ(i) - s.z) < 0.3) at.push(i);
                return { mesh, at, x: at.map((i) => points.getX(i)), z: at.map((i) => points.getZ(i)) };
            });
            this.home.set(s.id, parts);
        }
        return parts;
    }
}

function seats(group: THREE.Group): Stools {
    const b = new Batch();
    const red = new Batch();
    const blue = new Batch();
    stool(red);
    stool(blue, '#2f7fd0');
    for (const s of SEATS) b.stamp(red, { x: s.x, y: FLOOR_Y, z: s.z, ry: s.yaw + (s.id % 3) * 0.06 - 0.05 });
    // 疊在牆角的備用椅
    for (let i = 0; i < 6; i++) b.stamp(i % 3 === 1 ? blue : red, { x: SPARES.x, y: FLOOR_Y + i * STACK_M, z: SPARES.z });
    const models = b.build();
    group.add(models);
    return new Stools(models, SEATS.map((s) => {
        const shade = blob(0.34, 0.34, 0.55);
        shade.position.set(s.x, FLOOR_Y + 0.004, s.z);
        group.add(shade);
        return shade;
    }));
}

function lights(group: THREE.Group): THREE.Mesh[] {
    const b = new Batch();
    const glow: THREE.Mesh[] = [];
    for (const z of TUBES.z) for (const x of TUBES.x) {
        b.origin({ x, y: TUBES.y, z });
        b.add(box(TUBES.len + 0.12, 0.05, 0.2, 0.01), '#e9eeea', { y: 0.075 });
        for (const s of [-1, 1]) {
            b.add(cyl(0.022, 0.022, TUBES.len, 10), '#f4fff9', { z: s * 0.05, y: 0.022, rz: Math.PI / 2 }, 'glow');
            b.add(box(0.05, 0.07, 0.07, 0.01), '#cfd6d2', { x: s * (TUBES.len / 2 + 0.01), y: 0.03 });
        }
        for (const s of [-0.7, 0.7]) b.add(cyl(0.006, 0.006, CEILING_Y - TUBES.y - 0.09, 5), '#444', { x: s, y: (CEILING_Y - TUBES.y + 0.09) / 2 });
        const h = halo('#c9fff0', TUBES.len * 1.35, 0.75, 0.2);
        h.position.set(x, TUBES.y, z);
        h.rotation.x = Math.PI / 2;
        glow.push(h);
        group.add(h);
    }
    group.add(b.build(false));
    return glow;
}

/** 日撕日曆：紅底板上釘一疊紙，過了半夜換下一張 */
function calendar(group: THREE.Group): (now: Date) => void {
    const { x, y, w, h } = CALENDAR;
    const z = -ROOM.z + 0.07;
    const b = new Batch().origin({ x, y, z });
    b.add(box(w + 0.07, h + 0.13, 0.014, 0.006), '#c8241d', { y: 0.02 });
    // 還沒撕的那一疊，越底下越歪一點
    for (let i = 0; i < 3; i++) b.add(box(w + 0.004, h, 0.013, 0), i % 2 ? '#e9e3d2' : '#f7f2e4', { x: (1 - i) * 0.0025, z: 0.0135 + i * 0.013 });
    b.add(box(w + 0.02, 0.05, 0.05, 0.006), '#e8b53a', { y: h / 2, z: 0.024 });
    b.add(cyl(0.011, 0.011, 0.02, 12), '#8d9698', { y: h / 2 + 0.056, z: 0.01, rx: Math.PI / 2 }, 'metal');
    group.add(b.build());
    let shown = new Date();
    const page = texturedPlane(w, h, calendarPage(almanac(shown)));
    page.position.set(x, y, z + 0.047);
    page.receiveShadow = true;
    group.add(page);
    return (now) => {
        if (now.toDateString() === shown.toDateString()) return;
        shown = now;
        const mat = page.material as THREE.MeshLambertMaterial;
        mat.map!.dispose();
        mat.map = calendarPage(almanac(now));
    };
}

/** 招牌、跑馬燈、價目表、海報、電視、時鐘 */
function wallThings(group: THREE.Group, ticker: Ticker, tv: Television): { glow: THREE.Mesh[]; hands: THREE.Mesh[] } {
    const glow: THREE.Mesh[] = [];
    const back = -ROOM.z + 0.06;
    const b = new Batch();

    b.add(box(SIGN.w + 0.12, SIGN.h + 0.12, 0.2, 0.03), '#f0e6c4', { y: SIGN.y, z: back + 0.06 });
    const sign = texturedPlane(SIGN.w, SIGN.h, signTexture(), true);
    sign.position.set(0, SIGN.y, back + 0.17);
    group.add(sign);
    const signGlow = halo('#ff4a2e', SIGN.w * 1.7, SIGN.h * 3, 0.3);
    signGlow.position.set(0, SIGN.y, back + 0.2);
    group.add(signGlow);
    glow.push(signGlow);

    const led = (z: number, y: number, ry: number) => {
        b.add(box(LED.w + 0.1, LED.h + 0.09, 0.09, 0.015), '#1b1b1f', { y, z }, 'plastic');
        const m = new THREE.Mesh(new THREE.PlaneGeometry(LED.w, LED.h), ticker.material);
        m.position.set(0, y, z + (ry ? -0.051 : 0.051));
        m.rotation.y = ry;
        group.add(m);
    };
    led(back + 0.05, LED.y, 0);
    led(ROOM.z - 0.18, FLOOR_Y + DOOR.h + 0.36, Math.PI);

    const hang = (map: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry: number, tilt = 0) => {
        const m = texturedPlane(w, h, map);
        m.position.set(x, y, z);
        m.rotation.set(0, ry, tilt, 'YXZ');
        m.receiveShadow = true;
        group.add(m);
    };
    hang(priceBoard(), 0.98, 1.3, -3.62, 1.66, back + 0.02, 0, -0.012);
    hang(poster('grill'), 0.92, 1.3, 4.5, 1.62, back + 0.02, 0, 0.014);
    hang(poster('rule'), 0.66, 0.93, ROOM.x - 0.05, 1.35, -1.9, -Math.PI / 2, 0.02);
    hang(poster('contest'), 0.8, 1.13, -ROOM.x + 0.05, 1.42, 1.1, Math.PI / 2, -0.015);
    hang(poster('contest'), 0.66, 0.93, 2.32, 1.4, ROOM.z - 0.05, Math.PI, 0.02);

    // 電視掛在牆角
    b.origin({ x: 3.02, y: 2.22, z: back + 0.42, ry: -0.25, rx: 0.16 });
    b.add(box(0.74, 0.58, 0.32, 0.05, 3), '#2c2a2b', {}, 'plastic');
    b.add(box(0.46, 0.4, 0.26, 0.05), '#232122', { z: -0.24 }, 'plastic');
    b.add(cyl(0.022, 0.022, 0.02, 12), '#9a9a9a', { x: 0.315, y: 0.1, z: 0.165, rx: Math.PI / 2 }, 'metal');
    b.add(cyl(0.022, 0.022, 0.02, 12), '#9a9a9a', { x: 0.315, y: 0.02, z: 0.165, rx: Math.PI / 2 }, 'metal');
    b.add(cyl(0.012, 0.012, 0.5, 8), '#555', { y: 0.45, z: -0.2 });
    for (const s of [-1, 1]) b.add(cyl(0.004, 0.003, 0.42, 6), '#ccc', { x: s * 0.12, y: 0.46, z: -0.05, rz: s * -0.5 }, 'metal');
    b.origin();
    const screen = texturedPlane(0.54, 0.43, tv.texture, true);
    screen.position.set(3.02, 2.22, back + 0.42);
    screen.rotation.set(0.16, -0.25, 0, 'YXZ');
    screen.translateZ(0.163);
    screen.translateX(-0.055);
    group.add(screen);

    const clock = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), new THREE.MeshStandardMaterial({ map: clockFace(), roughness: 0.4 }));
    clock.position.set(-2.5, 2.3, back + 0.05);
    group.add(clock);
    const hands = ([[0.095, 0.016, '#222'], [0.145, 0.011, '#222'], [0.155, 0.005, '#d6231c']] as const).map(([len, wide, color], i) => {
        const hand = new THREE.Mesh(new THREE.PlaneGeometry(wide, len + 0.025).translate(0, len / 2 - 0.012, 0), matte({ color }));
        hand.position.set(-2.5, 2.3, back + 0.054 + i * 0.002);
        group.add(hand);
        return hand;
    });
    b.add(ring(0.205, 0.018, 32), '#c0392b', { x: -2.5, y: 2.3, z: back + 0.05 }, 'plastic');

    // 側牆：抽風機、窗
    b.origin({ x: -ROOM.x + 0.08, y: 2.1, z: -2.3, ry: Math.PI / 2 });
    b.add(box(0.7, 0.7, 0.08, 0.02), '#77837f', {}, 'metal');
    b.add(cyl(0.29, 0.29, 0.06, 28), '#111a1a', { z: 0.03, rx: Math.PI / 2 });
    for (const s of [1, -1]) {
        b.origin({ x: s * (ROOM.x - 0.05), y: WINDOWS.y, z: WINDOWS.z(s), ry: -s * Math.PI / 2 });
        for (const k of [-1, 1]) {
            b.add(box(WINDOWS.w + 0.1, 0.05, 0.07, 0.01), '#a9b5b0', { y: k * (WINDOWS.h / 2 + 0.025) }, 'metal');
            b.add(box(0.05, WINDOWS.h + 0.1, 0.07, 0.01), '#a9b5b0', { x: k * (WINDOWS.w / 2 + 0.025) }, 'metal');
        }
        // 玻璃外面是 `street.ts` 畫的天，這裡只有框和中間那條
        b.add(box(0.03, WINDOWS.h, 0.05, 0), '#a9b5b0', {}, 'metal');
        b.add(box(0.05, 0.12, 0.03, 0.01), '#dfe6e4', { x: 0.05, y: -0.05, z: 0.03 }, 'plastic');
    }
    b.origin();
    group.add(b.build());
    return { glow, hands };
}

/** 櫃台：玻璃檯面、電子秤、收銀機、招財貓、釣具、蝦網 */
/** 冰箱裡的飲料，跟領到的一樣：紅茶、沙士、運動飲料、提神飲料、彈珠汽水。最下面那層一半是七彩汽水 */
function drinkModels(): Batch[] {
    const bottle = (body: string, tag: string, cap: string, shape: readonly (readonly [number, number])[], band: readonly [number, number, number]) => new Batch()
        .add(lathe(shape, 10), body, {}, 'plastic')
        .add(cyl(band[2] + 0.0008, band[2] + 0.0008, band[1] - band[0], 10, true), tag, { y: (band[0] + band[1]) / 2 }, 'plastic')
        .add(cyl(0.0125, 0.0125, 0.014, 8), cap, { y: shape.at(-1)![1] + 0.004 }, 'plastic');
    const tea = new Batch()
        .add(box(0.058, 0.108, 0.05, 0.004), '#e2703a', { y: 0.054 }, 'plastic')
        .add(cyl(0.0005, 0.041, 0.03, 4), '#f6a86a', { y: 0.121, ry: Math.PI / 4, s: [1, 1, 0.86] }, 'plastic')
        .add(box(0.05, 0.016, 0.006, 0.002), '#c1502c', { y: 0.139 }, 'plastic')
        .add(box(0.044, 0.05, 0.003, 0), '#fff3cf', { y: 0.056, z: 0.0252 })
        .add(ball(0.014, 10), '#b5432a', { y: 0.054, z: 0.0265, s: [1.1, 0.7, 0.2] });
    const pop = bottle('#6b3a20', '#f4e4bd', '#d9b23c', [[0, 0], [0.026, 0], [0.029, 0.01], [0.029, 0.085], [0.024, 0.11], [0.0115, 0.138], [0.0115, 0.162]], [0.03, 0.074, 0.029]);
    const sport = bottle('#a9dff5', '#2f7fd0', '#ffffff', [[0, 0], [0.028, 0], [0.031, 0.01], [0.031, 0.045], [0.027, 0.058], [0.031, 0.072], [0.031, 0.11], [0.0145, 0.142], [0.0145, 0.158]], [0.074, 0.108, 0.031]);
    const tonic = new Batch()
        .add(lathe([[0, 0], [0.024, 0], [0.027, 0.008], [0.027, 0.07], [0.02, 0.088], [0.017, 0.092]], 10), '#a8611b', {}, 'plastic')
        .add(cyl(0.019, 0.019, 0.026, 10), '#ffd23f', { y: 0.104 }, 'plastic')
        .add(cyl(0.0278, 0.0278, 0.036, 10, true), '#c22a22', { y: 0.04 }, 'plastic');
    const ramune = bottle('#7fe3e6', '#ffffff', '#3aa7ff', [[0, 0], [0.026, 0], [0.029, 0.01], [0.029, 0.072], [0.0135, 0.098], [0.0185, 0.114], [0.0125, 0.13], [0.0145, 0.158]], [0.02, 0.058, 0.029])
        .add(ball(0.0145, 8), '#eafcff', { y: 0.114, z: 0.006 }, 'plastic');
    const rainbow = bottle('#fff6fb', '#ff6f91', '#8a62e8', [[0, 0], [0.026, 0], [0.029, 0.01], [0.029, 0.085], [0.024, 0.11], [0.0115, 0.138], [0.0115, 0.162]], [0.055, 0.076, 0.029]);
    for (const [i, c] of ['#3aa7ff', '#5fd07a', '#ffd23f'].entries()) rainbow.add(cyl(0.0298, 0.0298, 0.0125, 10, true), c, { y: 0.023 + i * 0.0125 }, 'plastic');
    return [ramune, tonic, sport, pop, tea, rainbow];
}

function fridge(group: THREE.Group): THREE.Mesh {
    const b = new Batch();
    b.origin({ x: FRIDGE.x, y: FLOOR_Y, z: FRIDGE.z });
    const blue = '#2b62b5';
    // 箱子是空心的，飲料真的放在裡面
    b.add(box(0.86, 1.95, 0.24, 0.03), blue, { y: 0.975, z: -0.21 }, 'plastic');
    for (const s of [-1, 1]) b.add(box(0.055, 1.95, 0.62, 0.022), blue, { x: s * 0.4025, y: 0.975, z: 0.01 }, 'plastic');
    b.add(box(0.86, 0.38, 0.62, 0.03), blue, { y: 1.76, z: 0.01 }, 'plastic');
    b.add(box(0.86, 0.16, 0.62, 0.03), blue, { y: 0.08, z: 0.01 }, 'plastic');
    for (let i = 0; i < 5; i++) b.add(box(0.6, 0.009, 0.01, 0), '#173a72', { y: 0.05 + i * 0.02, z: 0.322 });
    b.add(box(0.76, 1.42, 0.01, 0), '#e9fbff', { y: 0.865, z: -0.085 }, 'glow');
    b.add(box(0.74, 0.02, 0.03, 0.006), '#ffffff', { y: 1.555, z: 0.27 }, 'glow');
    const [rainbow, ...models] = drinkModels().reverse() as [Batch, ...Batch[]];
    models.reverse();
    const tags = ['#3aa7ff', '#c22a22', '#2f7fd0', '#6b3a20', '#e2703a'];
    const rnd = scatter(31);
    models.forEach((model, row) => {
        const y = 0.172 + row * 0.276;
        b.origin({ x: FRIDGE.x, y: FLOOR_Y, z: FRIDGE.z });
        b.add(box(0.75, 0.01, 0.34, 0), '#d5e2e6', { y: y - 0.006, z: 0.09 }, 'plastic');
        b.add(box(0.75, 0.026, 0.008, 0.002), '#f7fbfb', { y, z: 0.264 }, 'plastic');
        for (let i = 0; i < 8; i++) {
            const x = -0.322 + i * 0.092;
            if (i % 2) b.add(box(0.05, 0.018, 0.003, 0), tags[row]!, { x: x - 0.046, y, z: 0.2695 });
            for (const z of [0.2, 0.115]) {
                // 賣掉幾瓶，後面那排才看得到缺口
                if (z < 0.2 && rnd() < 0.18) continue;
                b.stamp(row === 0 && i >= 4 ? rainbow : model, { x: FRIDGE.x + x + (rnd() - 0.5) * 0.006, y: FLOOR_Y + y, z: FRIDGE.z + z, ry: (rnd() - 0.5) * 0.5 });
            }
        }
    });
    b.origin({ x: FRIDGE.x, y: FLOOR_Y, z: FRIDGE.z });
    // 玻璃門：鋁框、把手、鉸鏈
    const steel = '#dfe7ea';
    for (const s of [-1, 1]) b.add(box(0.05, 1.44, 0.035, 0.01), steel, { x: s * 0.385, y: 0.865, z: 0.335 }, 'metal');
    for (const y of [0.17, 1.56]) b.add(box(0.8, 0.05, 0.035, 0.01), steel, { y, z: 0.335 }, 'metal');
    b.add(tube([[0.372, 0.68, 0.352], [0.372, 0.7, 0.395], [0.372, 1.05, 0.395], [0.372, 1.07, 0.352]], 0.0125, 18, 10), '#8fa0a6', {}, 'metal');
    for (const y of [0.3, 1.42]) b.add(cyl(0.012, 0.012, 0.07, 10), '#8fa0a6', { x: -0.414, y, z: 0.34 }, 'metal');
    b.add(box(0.8, 0.26, 0.03, 0.012), '#ffd23f', { y: 1.76, z: 0.325 }, 'plastic');
    group.add(b.build());
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.73, 1.36), matte({
        transparent: true, depthWrite: false, map: canvasTexture(128, 240, (g) => {
            g.fillStyle = 'rgba(220,245,250,.07)';
            g.fillRect(0, 0, 128, 240);
            g.fillStyle = 'rgba(255,255,255,.24)';
            for (const [x, w] of [[-30, 20], [6, 6], [64, 12]] as const) {
                g.beginPath();
                g.moveTo(x + 80, 0);
                g.lineTo(x + 80 + w, 0);
                g.lineTo(x + w, 240);
                g.lineTo(x, 240);
                g.fill();
            }
        }),
    }));
    glass.position.set(FRIDGE.x, FLOOR_Y + 0.865, FRIDGE.z + 0.34);
    group.add(glass);
    const label = texturedPlane(0.76, 0.22, canvasTexture(384, 112, (g) => {
        g.fillStyle = '#fff4d8';
        g.fillRect(0, 0, 384, 112);
        g.fillStyle = '#d6231c';
        g.font = `900 74px ${FONT.sign}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('雙弓專用', 192, 60);
    }), true);
    label.position.set(FRIDGE.x, FLOOR_Y + 1.76, FRIDGE.z + 0.342);
    group.add(label);
    const glow = halo('#a9f2ff', 1.9, 2.6, 0.24);
    glow.position.set(FRIDGE.x, FLOOR_Y + 0.95, FRIDGE.z + 0.46);
    group.add(glow);
    return glow;
}

/** 烤蝦台：鐵桌、炭火、烤網、一碗鹽 */
function grillTable(group: THREE.Group): { embers: THREE.Mesh; charcoal: THREE.Object3D } {
    const b = new Batch();
    // 湊近烤的時候收起來，換成看得出哪裡旺的那一片（coals.ts）
    const lumps = new Batch();
    b.origin({ x: GRILL.x, y: FLOOR_Y, z: GRILL.z });
    const top = GRILL.top - FLOOR_Y;
    b.add(box(1.7, 0.06, 0.86, 0.02), '#aab6b6', { y: top - 0.1 }, 'metal');
    for (const x of [-0.75, 0.75]) for (const z of [-0.34, 0.34]) b.add(cyl(0.025, 0.025, top - 0.12, 8), '#76858a', { x, y: (top - 0.12) / 2, z }, 'metal');
    b.add(box(1.02, 0.12, 0.6, 0.03), '#3a3532', { x: 0, y: top - 0.04 }, 'matte');
    b.add(box(0.94, 0.03, 0.52, 0.01), '#1c1412', { x: 0, y: top - 0.005 });
    // 爐子的邊框，烤網就架在上面
    for (const s of [-1, 1]) {
        b.add(box(1.02, 0.06, 0.036, 0.008), '#3a3532', { y: top + 0.002, z: s * 0.282 }, 'matte');
        b.add(box(0.036, 0.06, 0.6, 0.008), '#3a3532', { x: s * 0.492, y: top + 0.002 }, 'matte');
    }
    const rnd = scatter(14);
    for (let i = 0; i < 80; i++) {
        const hot = rnd();
        lumps.add(new THREE.DodecahedronGeometry(0.03 + rnd() * 0.018), hot > 0.45 ? (hot > 0.8 ? '#ffb347' : '#ff5a1e') : '#2a1d1a', { x: GRILL.x + (rnd() - 0.5) * 0.86, y: GRILL.top, z: GRILL.z + (rnd() - 0.5) * 0.46, rx: rnd() * 3, ry: rnd() * 3 }, hot > 0.45 ? 'glow' : 'matte');
    }
    for (let i = 0; i < 17; i++) b.add(cyl(0.0045, 0.0045, 0.58, 6), '#8f8f8f', { x: -0.48 + i * 0.06, y: top + 0.045, rx: Math.PI / 2 }, 'metal');
    for (const z of [-0.24, 0, 0.24]) b.add(cyl(0.006, 0.006, 1.05, 6), '#8f8f8f', { y: top + 0.037, z, rz: Math.PI / 2 }, 'metal');
    b.add(lathe([[0, 0], [0.06, 0], [0.1, 0.05], [0.104, 0.052], [0.09, 0.052], [0.05, 0.012], [0, 0.012]]), '#f3f3ee', { x: 0.68, y: top - 0.07, z: 0.12 }, 'plastic');
    b.add(ball(0.078, 14), '#ffffff', { x: 0.68, y: top - 0.055, z: 0.12, s: [1, 0.55, 1] });
    // 胡椒罐、插竹籤的罐子、夾子、扇子、紙盤
    const desk = top - 0.07;
    b.add(cyl(0.028, 0.03, 0.13, 16), '#d43a26', { x: -0.7, y: desk + 0.065, z: 0.12 }, 'plastic');
    b.add(cyl(0.0285, 0.0285, 0.05, 16, true), '#fff6dc', { x: -0.7, y: desk + 0.066, z: 0.12, s: [1.06, 1, 1.06] }, 'plastic');
    b.add(cyl(0.022, 0.029, 0.03, 16), '#2f8a3b', { x: -0.7, y: desk + 0.145, z: 0.12 }, 'plastic');
    b.add(lathe([[0, 0], [0.042, 0], [0.046, 0.008], [0.046, 0.11], [0.041, 0.11], [0.04, 0.012], [0, 0.012]], 20), '#7d8f95', { x: -0.7, y: desk, z: -0.18 }, 'metal');
    for (let i = 0; i < 12; i++) b.add(cyl(0.0022, 0.0022, 0.2, 5), '#e6c48c', { x: -0.7 + Math.cos(i * 2.4) * 0.024, y: desk + 0.13, z: -0.18 + Math.sin(i * 2.4) * 0.024, rx: Math.sin(i * 2.4) * 0.14, rz: -Math.cos(i * 2.4) * 0.14 });
    for (const s of [-1, 1]) b.add(tube([[0.69, desk + 0.012, -0.33], [0.69 + s * 0.022, desk + 0.014, -0.24], [0.69 + s * 0.03, desk + 0.012, -0.12], [0.69 + s * 0.008, desk + 0.01, -0.03]], 0.0062, 14, 8), '#d6dedd', {}, 'metal');
    b.add(ball(0.0125, 12), '#d43a26', { x: 0.69, y: desk + 0.013, z: -0.335 }, 'plastic');
    for (let i = 0; i < 5; i++) b.add(cyl(0.075, 0.056, 0.008, 24), i % 2 ? '#f4efe2' : '#fffaf0', { x: 0.7, y: desk + 0.006 + i * 0.006, z: 0.32 });
    b.add(cyl(0.085, 0.085, 0.004, 24, false), '#e8b04a', { x: -0.68, y: desk + 0.006, z: 0.32, s: [1, 1, 0.92] });
    b.add(box(0.016, 0.008, 0.12, 0.004), '#8d5632', { x: -0.6, y: desk + 0.008, z: 0.345, ry: 1.2 });
    // 桌子底下：層板上一袋木炭、一個小水桶
    b.add(box(1.5, 0.024, 0.68, 0.008), '#8b979a', { y: 0.2 }, 'metal');
    b.add(box(0.34, 0.36, 0.2, 0.035, 3), '#c9a06a', { x: -0.36, y: 0.39, z: 0.02 }, 'matte', (_x, y) => 0.94 + y * 0.3);
    b.add(box(0.31, 0.05, 0.05, 0.012), '#b98d58', { x: -0.36, y: 0.575, z: 0.02, rx: 0.25 });
    b.add(box(0.27, 0.006, 0.054, 0), '#fff6dc', { x: -0.36, y: 0.572, z: 0.02, rx: 0.25 });
    for (let i = 0; i < 7; i++) b.add(new THREE.DodecahedronGeometry(0.035 + rnd() * 0.015), '#2a2624', { x: -0.05 + rnd() * 0.24, y: 0.24, z: (rnd() - 0.5) * 0.3, rx: rnd() * 3, ry: rnd() * 3 });
    b.add(lathe([[0, 0], [0.1, 0], [0.125, 0.2], [0.135, 0.205], [0.12, 0.206], [0.095, 0.012], [0, 0.012]], 22), '#d43a26', { x: 0.46, y: 0.212, z: 0.02 }, 'plastic');
    group.add(b.build());
    const sack = texturedPlane(0.22, 0.2, canvasTexture(220, 200, (g) => {
        g.fillStyle = '#c0392b';
        g.fillRect(0, 0, 220, 200);
        g.fillStyle = '#fff6dc';
        g.font = `900 92px ${FONT.sign}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('木炭', 110, 104);
    }));
    sack.position.set(GRILL.x - 0.36, FLOOR_Y + 0.38, GRILL.z + 0.1215);
    group.add(sack);
    const glow = halo('#ff7a2a', 1.7, 1.1, 0.3);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(GRILL.x, GRILL.top + 0.03, GRILL.z);
    const charcoal = lumps.build();
    group.add(glow, charcoal);
    return { embers: glow, charcoal };
}


/** 牆邊的零碎：撈網、電線管和插座、擦手紙、拖把水桶、垃圾桶、滅火器 */
function odds(group: THREE.Group): void {
    const b = new Batch();
    // 左邊牆上掛一排撈網
    b.origin({ x: -ROOM.x + 0.09, y: 0.98, z: -1.42, ry: Math.PI / 2 });
    b.add(box(0.98, 0.05, 0.026, 0.008), '#8d5632', { y: 0.02 });
    ['#2f7fd0', '#e2463c', '#2f9a63'].forEach((c, i) => {
        const x = -0.33 + i * 0.33;
        b.add(cyl(0.007, 0.007, 0.05, 10), '#dfe5e7', { x, y: 0.02, z: 0.03, rx: Math.PI / 2 }, 'metal');
        b.add(cyl(0.0085, 0.0085, 0.44, 10), '#c9955f', { x, y: -0.19, z: 0.036 });
        b.add(cyl(0.0125, 0.0125, 0.13, 12), c, { x, y: -0.06, z: 0.036 }, 'plastic');
        b.add(ring(0.1, 0.006, 26), '#dfe5e7', { x, y: -0.515, z: 0.036 }, 'metal');
        // 網子是一個袋子，往下垂
        const net = (a: number, deep: number): [number, number, number] => {
            const [cos, sin] = [Math.cos(a), Math.sin(a)];
            const r = 0.1 * Math.cos((deep * Math.PI) / 2) ** 0.7;
            return [x + cos * r, -0.515 + sin * r * (1 - deep * 0.3) - deep * 0.15, 0.036 + Math.sin(deep * Math.PI * 0.62) * 0.075];
        };
        for (let k = 0; k < 16; k++) b.add(tube([0, 0.25, 0.5, 0.75, 0.97].map((d) => net((k / 16) * Math.PI * 2, d)), 0.0022, 10, 4), '#e9f3ee');
        for (const d of [0.2, 0.4, 0.6, 0.78]) b.add(tube(Array.from({ length: 13 }, (_, k) => net((k / 12) * Math.PI * 2, d)), 0.002, 26, 4), '#e9f3ee');
    });

    // 電線管沿著牆走，往下接插座
    for (const s of [-1, 1]) {
        b.origin({ x: s * (ROOM.x - 0.06), z: 0 });
        b.add(cyl(0.012, 0.012, ROOM.z * 2 - 0.3, 8), '#d9ddd2', { y: 2.12, rx: Math.PI / 2 });
        for (const z of [-3.4, -1.1, 1.05, 3.1]) b.add(box(0.03, 0.03, 0.05, 0.006), '#c3c9bd', { y: 2.12, z });
        for (const z of s > 0 ? [0.92] : [0.86, -3.1]) {
            b.add(cyl(0.01, 0.01, 1.42, 8), '#d9ddd2', { y: 1.41, z });
            b.add(box(0.05, 0.12, 0.085, 0.01), '#f3f1e6', { y: 0.68, z }, 'plastic');
            for (const y of [0.705, 0.655]) for (const dz of [-0.013, 0.013]) b.add(box(0.008, 0.018, 0.005, 0), '#3a3d40', { x: -s * 0.0235, y, z: z + dz });
        }
    }

    // 洗手台上面：擦手紙、一條毛巾
    b.origin({ x: ROOM.x - 0.12, y: 0.98, z: SINK.z + 0.42, ry: -Math.PI / 2 });
    b.add(box(0.27, 0.2, 0.11, 0.022, 3), '#f3f1e6', {}, 'plastic');
    b.add(box(0.2, 0.02, 0.012, 0.004), '#5b656a', { y: -0.095, z: 0.03 });
    b.add(box(0.17, 0.09, 0.004, 0), '#fffdf5', { y: -0.135, z: 0.03, rx: 0.08 });
    b.add(cyl(0.011, 0.011, 0.4, 10), '#dfe5e7', { x: 0.72, y: 0.06, z: 0.03, rz: Math.PI / 2 }, 'metal');
    for (const s of [-1, 1]) {
        b.add(cyl(0.008, 0.008, 0.13, 8), '#dfe5e7', { x: 0.72 + s * 0.185, y: 0.06, z: -0.035, rx: Math.PI / 2 }, 'metal');
        b.add(cyl(0.024, 0.024, 0.03, 14), '#dfe5e7', { x: 0.72 + s * 0.185, y: 0.06, z: -0.09, rx: Math.PI / 2 }, 'metal');
    }
    b.add(box(0.24, 0.32, 0.02, 0.008), '#5fb7c9', { x: 0.72, y: -0.09, z: 0.034 });
    for (const y of [-0.2, -0.175]) b.add(box(0.242, 0.009, 0.023, 0), '#fff6dc', { x: 0.72, y, z: 0.034 });

    // 拖把立在有滾輪的水桶裡
    b.origin({ x: MOP.x, y: FLOOR_Y, z: MOP.z });
    b.add(lathe([[0, 0.03], [0.12, 0.03], [0.128, 0.04], [0.15, 0.27], [0.162, 0.275], [0.162, 0.288], [0.143, 0.288], [0.12, 0.06], [0, 0.06]], 24), '#f0b52b', {}, 'plastic');
    b.add(cyl(0.135, 0.135, 0.006, 24), '#8fb3b0', { y: 0.2 }, 'plastic');
    for (let i = 0; i < 4; i++) b.add(ball(0.02, 10), '#2b2d33', { x: Math.cos(i * 1.571 + 0.78) * 0.1, y: 0.02, z: Math.sin(i * 1.571 + 0.78) * 0.1 });
    b.add(ring(0.145, 0.006, 20, Math.PI), '#dfe5e7', { y: 0.28, ry: Math.PI / 2, rx: 0.9 }, 'metal');
    b.add(tube([[-0.01, 0.2, 0], [0.05, 0.75, 0.01], [0.15, 1.42, 0.02]], 0.0115, 8, 10), '#c9955f');
    b.add(ball(0.013, 10), '#e2463c', { x: 0.151, y: 1.425, z: 0.02 }, 'plastic');
    for (let i = 0; i < 14; i++) {
        const a = i * 0.449;
        b.add(tube([[0, 0.31, 0], [Math.cos(a) * 0.05, 0.27, Math.sin(a) * 0.05], [Math.cos(a) * 0.085, 0.19, Math.sin(a) * 0.085]], 0.013, 6, 6), i % 2 ? '#f3efe2' : '#dcd7c6');
    }

    // 兩個垃圾桶：一般、回收
    ['#6d7a80', '#2f9a63'].forEach((c, i) => {
        b.origin({ x: BINS.x, y: FLOOR_Y, z: BINS.z + (i - 0.5) * 0.33 });
        b.add(lathe([[0, 0], [0.115, 0], [0.122, 0.012], [0.146, 0.44], [0, 0.44]], 26), c, {}, 'plastic');
        for (const y of [0.13, 0.31]) b.add(ring(0.1215 + y * 0.056, 0.004, 26), c, { y, rx: Math.PI / 2 }, 'plastic', () => 0.82);
        b.add(lathe([[0.155, 0.43], [0.157, 0.462], [0.14, 0.5], [0.085, 0.535], [0, 0.545]], 26), c, {}, 'plastic', () => 0.88);
        b.add(box(0.05, 0.07, 0.15, 0.008), '#23282b', { x: 0.118, y: 0.488, rz: 0.72 });
    });
    const shade = blob(0.24, 0.46, 0.45);
    shade.position.set(BINS.x, FLOOR_Y + 0.004, BINS.z);
    const damp = blob(0.26, 0.26, 0.45);
    damp.position.set(MOP.x, FLOOR_Y + 0.004, MOP.z);
    group.add(shade, damp);

    // 滅火器和牆上的牌子
    b.origin({ x: EXTINGUISHER.x, y: FLOOR_Y, z: EXTINGUISHER.z, ry: Math.PI });
    b.add(box(0.2, 0.03, 0.2, 0.01), '#2b2d33', { y: 0.015 }, 'plastic');
    b.add(lathe([[0, 0.03], [0.062, 0.03], [0.068, 0.045], [0.068, 0.33], [0.05, 0.375], [0.022, 0.392], [0.02, 0.41], [0, 0.41]], 24), '#d6231c', {}, 'plastic');
    b.add(cyl(0.0686, 0.0686, 0.12, 24, true), '#fff6dc', { y: 0.2 }, 'plastic');
    b.add(cyl(0.0692, 0.0692, 0.02, 24, true), '#2f7fd0', { y: 0.235 }, 'plastic');
    b.add(cyl(0.017, 0.02, 0.04, 14), '#dfe5e7', { y: 0.425 }, 'metal');
    b.add(box(0.016, 0.012, 0.11, 0.005), '#2b2d33', { y: 0.462, z: 0.02, rx: -0.2 }, 'plastic');
    b.add(box(0.016, 0.01, 0.09, 0.004), '#2b2d33', { y: 0.44, z: 0.028 }, 'plastic');
    b.add(tube([[0.018, 0.43, 0], [0.09, 0.42, 0.01], [0.094, 0.28, 0.012], [0.078, 0.14, 0.02]], 0.0085, 18, 8), '#23252a');
    b.add(cyl(0.012, 0.018, 0.06, 12), '#23252a', { x: 0.077, y: 0.11, z: 0.021 }, 'plastic');
    b.origin();
    group.add(b.build());
    const plaque = texturedPlane(0.15, 0.34, canvasTexture(90, 204, (g) => {
        g.fillStyle = '#d6231c';
        g.fillRect(0, 0, 90, 204);
        g.strokeStyle = '#fff';
        g.lineWidth = 4;
        g.strokeRect(6, 6, 78, 192);
        g.fillStyle = '#fff';
        g.font = `900 52px ${FONT.sign}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        [...'滅火器'].forEach((ch, i) => g.fillText(ch, 45, 44 + i * 59));
    }));
    plaque.position.set(EXTINGUISHER.x, FLOOR_Y + 0.98, ROOM.z - 0.085);
    plaque.rotation.y = Math.PI;
    group.add(plaque);
}

const FAN_Y = 2.42;
/** 天花板的吊扇與牆上的抽風機 */
function fans(group: THREE.Group): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const x of [-2.1, 2.1]) {
        const b = new Batch();
        const up = CEILING_Y - FAN_Y;
        b.add(cyl(0.012, 0.012, up, 8), '#e8ece8', { y: up / 2 });
        b.add(cyl(0.03, 0.06, 0.07, 16), '#e8ece8', { y: up - 0.045 }, 'plastic');
        b.add(cyl(0.11, 0.09, 0.12, 20), '#e8ece8', {}, 'plastic');
        for (let i = 0; i < 4; i++) b.add(box(0.72, 0.012, 0.13, 0.005), '#d9ddd6', { x: Math.cos((i * Math.PI) / 2) * 0.46, z: Math.sin((i * Math.PI) / 2) * 0.46, ry: (-i * Math.PI) / 2, rx: 0.16, y: -0.02 }, 'plastic');
        const fan = b.build(false);
        fan.position.set(x, FAN_Y, 1.25 * Math.sign(x));
        group.add(fan);
        out.push(fan);
    }
    const ex = new Batch();
    // 每一片先自己斜、再繞一圈擺好。`rx` 和 `rz` 寫在一起的話五片會歪向同一邊，轉起來整台一起亮、一起暗。不用金屬：會輪流閃日光燈的倒影
    for (let i = 0; i < 5; i++) ex.origin({ rz: i * 1.2566 }).add(box(0.24, 0.13, 0.012, 0.005), '#93a19d', { x: 0.14, rx: 0.4 });
    const blades = ex.build(false);
    const mount = new THREE.Group();
    mount.position.set(-ROOM.x + 0.17, 2.1, -2.3);
    mount.rotation.y = Math.PI / 2;
    mount.add(blades);
    group.add(mount);
    out.push(blades);
    return out;
}

export function buildHall(): Hall {
    const group = new THREE.Group();
    const ticker = new Ticker();
    const tv = new Television();
    shell(group);
    const plates = pool(group);
    const stools = seats(group);
    alongWalls(group);
    const { glow, hands } = wallThings(group, ticker, tv);
    const turnPage = calendar(group);
    const halos = [...lights(group), ...glow];
    const counter = new Counter();
    group.add(counter.root);
    halos.push(fridge(group));
    const { embers, charcoal } = grillTable(group);
    const games = machines();
    group.add(games.root);
    halos.push(...games.glow);
    odds(group);
    const street = new Street();
    group.add(street.root);
    const spinning = fans(group);

    // 會轉的只有電風扇和鐘的指針。裡面有東西會動的（櫃台、機台、街上）不受影響，不動的只是最外面那一層
    rest(group, ...group.children.filter((o) => !spinning.includes(o) && !hands.some((h) => h === o)));

    const full = halos.map((h) => (h.material as THREE.MeshBasicMaterial).opacity);
    const glowMat = finish('glow') as THREE.MeshBasicMaterial;
    const unlit: THREE.MeshBasicMaterial[] = [];
    group.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.map && o.material.blending === THREE.NormalBlending && !o.material.transparent) unlit.push(o.material);
    });

    let power = 1;
    return {
        group, ticker, tv, plates, stools, counter, games, charcoal,
        setPower(k) {
            power = k;
            halos.forEach((h, i) => ((h.material as THREE.MeshBasicMaterial).opacity = full[i]! * k));
            glowMat.color.setScalar(0.04 + 0.96 * k);
            for (const m of unlit) m.color.setScalar(0.05 + 0.95 * k);
            street.power = counter.power = k;
            games.power(k);
        },
        tell(now) {
            const [s, m] = [now.getSeconds(), now.getMinutes()];
            [(now.getHours() + m / 60) / 12, m / 60, s / 60].forEach((k, i) => (hands[i]!.rotation.z = -k * Math.PI * 2));
            turnPage(now);
            street.tell(now);
        },
        truck: (x, calm) => street.truck(x, calm),
        rain: (amount, calm) => street.rain(amount, calm),
        tick(dt, t) {
            if (power > 0.5) {
                ticker.tick(dt);
                tv.tick(dt);
            }
            street.tick(dt);
            games.tick(dt);
            spinning.forEach((f, i) => (i < 2 ? (f.rotation.y += dt * 6.5 * power) : (f.rotation.z += dt * 9 * power)));
            (embers.material as THREE.MeshBasicMaterial).opacity = 0.13 + 0.05 * Math.sin(t * 2.7) + 0.02 * Math.sin(t * 7.1);
        },
    };
}
