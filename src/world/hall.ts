/** 整間店：鐵皮屋、池子、櫃台、冰箱、烤台、電動、門口的夜市街 */
import * as THREE from 'three';
import { BUBBLES, POOL, SEATS } from '../engine/pool.ts';
import { almanac } from './almanac.ts';
import { shiny } from './lamps.ts';
import { CALENDAR, COUNTER, CEILING_Y, CRATES, DOOR, FLOOR_Y, FOAM, FRIDGE, GRILL, LED, RIM_TOP, RIM_W, ROOM, SIGN, SINK, SPARES, STOOL_Y, TUBES } from './layout.ts';
import { Batch, angle, ball, blob, box, canvasTexture, cyl, finish, haloTexture, lathe, matte, pill, ring, scatter, splay, texturedPlane, tube } from './kit.ts';
import { FONT, Television, Ticker, calendarPage, clockFace, floorTexture, poster, priceBoard, signTexture, tileTexture } from './signs.ts';

const RED = '#e02b22';
const STEEL = '#9fb0b3';

export interface Hall {
    group: THREE.Group;
    ticker: Ticker;
    tv: Television;
    /** 池邊的號碼牌，照座位排 */
    plates: THREE.Mesh[];
    /** 1 = 正常、0 = 停電 */
    setPower: (k: number) => void;
    /** 牆上的鐘和日曆是真的時間 */
    tell: (now: Date) => void;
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

/** 浪板：一條一條的鐵皮 */
function corrugated(w: number, h: number, color: string): THREE.BufferGeometry {
    const waves = Math.round(w / 0.16);
    const geo = new THREE.PlaneGeometry(w, h, waves * 4, 1);
    const pos = geo.attributes.position!;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(((pos.getX(i) + w / 2) / w) * waves * Math.PI * 2) * 0.018);
    geo.computeVertexNormals();
    const c = new THREE.Color(color);
    const colors = new Float32Array(pos.count * 3);
    const rnd = scatter(3);
    const column = Array.from({ length: waves * 4 + 1 }, () => 0.93 + rnd() * 0.1);
    for (let i = 0; i < pos.count; i++) {
        const dirt = (pos.getY(i) < 0 ? 0.8 : 1) * column[i % (waves * 4 + 1)]!;
        colors.set([c.r * dirt, c.g * dirt, c.b * dirt], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
}

function shell(group: THREE.Group): void {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.x * 2, ROOM.z * 2).rotateX(-Math.PI / 2), shiny(new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.38, metalness: 0.05, envMapIntensity: 0.8 })));
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    // 大半塊壓在池子底下，最後畫，被擋住的就不用算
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
    group.add(steel.build(false));
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(box(0.16, height, 0.16, 0.01), '#5d6f6c', { x: x * (ROOM.x - 0.1), y: (CEILING_Y + FLOOR_Y) / 2, z: z * (ROOM.z - 0.1) });
    group.add(b.build(false));

    const roof = new THREE.Mesh(corrugated(ROOM.x * 2, ROOM.z * 2, '#8e9b94'), wallMat);
    roof.rotation.x = Math.PI / 2;
    roof.position.y = CEILING_Y;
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

function seats(group: THREE.Group): void {
    const b = new Batch();
    const red = new Batch();
    const blue = new Batch();
    stool(red);
    stool(blue, '#2f7fd0');
    for (const s of SEATS) b.stamp(red, { x: s.x, y: FLOOR_Y, z: s.z, ry: s.yaw + (s.id % 3) * 0.06 - 0.05 });
    // 疊在牆角的備用椅
    for (let i = 0; i < 6; i++) b.stamp(i % 3 === 1 ? blue : red, { x: SPARES.x, y: FLOOR_Y + i * STACK_M, z: SPARES.z });
    group.add(b.build());
    for (const s of SEATS) {
        const shade = blob(0.34, 0.34, 0.55);
        shade.position.set(s.x, FLOOR_Y + 0.004, s.z);
        group.add(shade);
    }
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
        for (const s of [-0.7, 0.7]) b.add(cyl(0.006, 0.006, CEILING_Y - TUBES.y - 0.1, 5), '#444', { x: s, y: 0.3 });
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
        b.origin({ x: s * (ROOM.x - 0.05), y: 1.55, z: 0.1 * s - 0.2, ry: -s * Math.PI / 2 });
        b.add(box(1.5, 0.95, 0.05, 0.01), '#a9b5b0', {}, 'metal');
        b.add(box(1.4, 0.85, 0.055, 0), '#122136', {}, 'plastic');
        b.add(box(0.03, 0.85, 0.07, 0), '#a9b5b0', {}, 'metal');
    }
    b.origin();
    group.add(b.build());
    return { glow, hands };
}

/** 櫃台：玻璃檯面、電子秤、收銀機、招財貓、釣具、蝦網 */
function counter(group: THREE.Group): THREE.Group {
    const b = new Batch();
    const { w, d, h } = COUNTER;
    b.origin({ x: COUNTER.x, y: FLOOR_Y, z: COUNTER.z });
    b.add(box(w, h - 0.05, d, 0.02), '#b5774a', { y: (h - 0.05) / 2 }, 'matte', (x) => 0.88 + 0.12 * Math.sin(x * 34) * Math.sin(x * 9));
    b.add(box(w - 0.12, 0.32, 0.03, 0.01), '#8d5632', { y: 0.32, z: d / 2 });
    b.add(box(w - 0.12, 0.24, 0.03, 0.01), '#9fd8d2', { y: 0.72, z: d / 2 + 0.002 }, 'plastic');
    b.add(box(w + 0.08, 0.05, d + 0.08, 0.02), '#f2ead6', { y: h - 0.02 }, 'plastic');
    // 電子秤
    b.add(box(0.36, 0.07, 0.3, 0.02), '#e8ecec', { x: 0.52, y: h + 0.04, z: 0.02 }, 'plastic');
    b.add(cyl(0.012, 0.012, 0.1, 8), '#999', { x: 0.52, y: h + 0.1, z: 0.02 }, 'metal');
    // 白鐵盤。用會反光的金屬，招牌的紅整片映上來會變成粉紅色
    b.add(cyl(0.19, 0.15, 0.03, 28), '#aeb8bb', { x: 0.52, y: h + 0.14, z: 0.02 });
    b.add(cyl(0.155, 0.155, 0.002, 28), '#c6cfd1', { x: 0.52, y: h + 0.156, z: 0.02 });
    b.add(box(0.2, 0.035, 0.012, 0), '#0f2a16', { x: 0.52, y: h + 0.045, z: 0.172, rx: -0.1 });
    b.add(box(0.13, 0.018, 0.012, 0), '#59ff8a', { x: 0.53, y: h + 0.045, z: 0.176, rx: -0.1 }, 'glow');
    // 收銀機
    b.add(box(0.34, 0.12, 0.34, 0.02), '#4b5560', { x: -0.62, y: h + 0.07, z: -0.05 }, 'plastic');
    b.add(box(0.3, 0.14, 0.14, 0.02), '#5b6671', { x: -0.62, y: h + 0.19, z: -0.12, rx: 0.25 }, 'plastic');
    b.add(box(0.2, 0.05, 0.01, 0), '#7dffd9', { x: -0.62, y: h + 0.235, z: -0.05, rx: 0.25 }, 'glow');
    // 一桶公用竿
    b.add(cyl(0.13, 0.11, 0.3, 20, true), '#2f7fd0', { x: -1.0, y: h + 0.16, z: 0.1 }, 'plastic');
    b.add(cyl(0.11, 0.11, 0.01, 20), '#235c96', { x: -1.0, y: h + 0.02, z: 0.1 });
    const rnd = scatter(9);
    for (let i = 0; i < 6; i++) b.add(cyl(0.004, 0.011, 0.95, 7), ['#1f8a5b', '#d4492e', '#2d2d33', '#c79a3a'][i % 4]!, { x: -1.0 + (rnd() - 0.5) * 0.12, y: h + 0.5, z: 0.1 + (rnd() - 0.5) * 0.12, rx: (rnd() - 0.5) * 0.35, rz: (rnd() - 0.5) * 0.4 }, 'plastic');
    // 餌盒
    for (const [i, c] of ['#8c3b2e', '#e8b7a0', '#dfeaf0'].entries()) {
        b.add(box(0.15, 0.05, 0.11, 0.012), '#f7f7f2', { x: -0.02 + i * 0.01, y: h + 0.03 + i * 0.052, z: 0.16 - i * 0.006, ry: i * 0.12 }, 'plastic');
        b.add(box(0.13, 0.012, 0.09, 0), c, { x: -0.02 + i * 0.01, y: h + 0.056 + i * 0.052, z: 0.16 - i * 0.006, ry: i * 0.12 });
    }
    // 紅白塑膠袋掛在旁邊
    b.origin({ x: COUNTER.x + w / 2 + 0.05, y: FLOOR_Y + 0.62, z: COUNTER.z + 0.12 });
    for (let i = 0; i < 7; i++) b.add(box(0.012, 0.36 - Math.abs(i - 3) * 0.012, 0.05, 0.004), i % 2 ? '#f5f1ec' : '#e2463c', { z: (i - 3) * 0.045, x: Math.cos((i - 3) * 0.5) * 0.02 });
    b.add(ring(0.05, 0.008, 14, Math.PI), '#e2463c', { y: 0.18, ry: Math.PI / 2 });
    group.add(b.build());

    // 招財貓
    const cat = new Batch();
    cat.add(lathe([[0, 0], [0.085, 0], [0.095, 0.05], [0.08, 0.12], [0.05, 0.15], [0, 0.155]]), '#fffaf0', {}, 'plastic');
    cat.add(ball(0.078), '#fffaf0', { y: 0.2, s: [1.08, 0.92, 0.95] }, 'plastic');
    for (const s of [-1, 1]) {
        cat.add(new THREE.ConeGeometry(0.03, 0.05, 12), '#fffaf0', { x: s * 0.048, y: 0.265, rz: s * -0.3 }, 'plastic');
        cat.add(new THREE.ConeGeometry(0.018, 0.03, 10), '#e2463c', { x: s * 0.047, y: 0.262, z: 0.013, rz: s * -0.3 });
        cat.add(ball(0.009, 10), '#1b1b1b', { x: s * 0.028, y: 0.205, z: 0.072, s: [1, 1.4, 0.5] });
    }
    cat.add(ball(0.007, 8), '#e2463c', { y: 0.188, z: 0.077 });
    cat.add(ring(0.06, 0.012, 24), '#e2263c', { y: 0.148, rx: Math.PI / 2 });
    cat.add(ball(0.017, 12), '#ffcf33', { y: 0.138, z: 0.064 }, 'metal');
    cat.add(cyl(0.045, 0.045, 0.012, 20), '#ffcf33', { y: 0.07, z: 0.09, rx: Math.PI / 2 - 0.2 }, 'metal');
    const catGroup = cat.build();
    catGroup.position.set(COUNTER.x + 0.98, FLOOR_Y + h + 0.005, COUNTER.z - 0.02);
    const paw = new Batch().add(pill(0.02, 0.07, 10), '#fffaf0', { y: 0.045 }, 'plastic').add(ball(0.027, 12), '#fffaf0', { y: 0.1 }, 'plastic').build();
    paw.position.set(-0.072, 0.13, 0.01);
    catGroup.add(paw);
    group.add(catGroup);
    return paw;
}

function fridge(group: THREE.Group): THREE.Mesh {
    const b = new Batch();
    b.origin({ x: FRIDGE.x, y: FLOOR_Y, z: FRIDGE.z });
    b.add(box(0.86, 1.95, 0.66, 0.03), '#2b62b5', { y: 0.975 }, 'plastic');
    b.add(box(0.74, 1.4, 0.02, 0), '#e9fbff', { y: 0.86, z: 0.31 }, 'glow');
    b.add(box(0.8, 0.26, 0.03, 0.01), '#fff4d8', { y: 1.76, z: 0.33 }, 'glow');
    const rnd = scatter(31);
    const colors = ['#c5402d', '#5b2e16', '#2d8f5b', '#f0b52b', '#2f7fd0', '#e86fa0', '#e9f1f3'];
    for (let row = 0; row < 5; row++) {
        b.add(box(0.74, 0.012, 0.09, 0), '#b9c6c9', { y: 0.2 + row * 0.275, z: 0.35 }, 'metal');
        for (let i = 0; i < 8; i++) {
            const c = colors[(row * 3 + Math.floor(i / 2)) % colors.length]!;
            const tall = row % 2 === 0;
            const px = -0.32 + i * 0.091 + (rnd() - 0.5) * 0.008;
            b.add(cyl(0.033, 0.033, tall ? 0.15 : 0.11, 12), c, { x: px, y: 0.205 + row * 0.275 + (tall ? 0.08 : 0.06), z: 0.36 }, 'plastic');
            b.add(cyl(0.034, 0.034, 0.035, 12), '#fff', { x: px, y: 0.205 + row * 0.275 + 0.065, z: 0.36 }, 'plastic');
            if (tall) b.add(cyl(0.013, 0.02, 0.05, 10), c, { x: px, y: 0.205 + row * 0.275 + 0.18, z: 0.36 }, 'plastic');
        }
    }
    for (const x of [-0.4, 0.4]) b.add(box(0.05, 1.46, 0.06, 0.01), '#dfe7ea', { x, y: 0.87, z: 0.36 }, 'metal');
    b.add(box(0.03, 0.4, 0.05, 0.01), '#8fa0a6', { x: 0.4, y: 0.95, z: 0.41 }, 'metal');
    group.add(b.build());
    const label = texturedPlane(0.76, 0.22, canvasTexture(384, 112, (g) => {
        g.fillStyle = '#fff4d8';
        g.fillRect(0, 0, 384, 112);
        g.fillStyle = '#d6231c';
        g.font = `900 74px ${FONT.sign}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('雙弓專用', 192, 60);
    }), true);
    label.position.set(FRIDGE.x, FLOOR_Y + 1.76, FRIDGE.z + 0.347);
    group.add(label);
    const glow = halo('#a9f2ff', 1.9, 2.6, 0.3);
    glow.position.set(FRIDGE.x, FLOOR_Y + 0.95, FRIDGE.z + 0.46);
    group.add(glow);
    return glow;
}

/** 烤蝦台：鐵桌、炭火、烤網、一碗鹽 */
function grillTable(group: THREE.Group): THREE.Mesh {
    const b = new Batch();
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
        b.add(new THREE.DodecahedronGeometry(0.03 + rnd() * 0.018), hot > 0.45 ? (hot > 0.8 ? '#ffb347' : '#ff5a1e') : '#2a1d1a', { x: (rnd() - 0.5) * 0.86, y: top, z: (rnd() - 0.5) * 0.46, rx: rnd() * 3, ry: rnd() * 3 }, hot > 0.45 ? 'glow' : 'matte');
    }
    for (let i = 0; i < 17; i++) b.add(cyl(0.0045, 0.0045, 0.58, 6), '#8f8f8f', { x: -0.48 + i * 0.06, y: top + 0.045, rx: Math.PI / 2 }, 'metal');
    for (const z of [-0.24, 0, 0.24]) b.add(cyl(0.006, 0.006, 1.05, 6), '#8f8f8f', { y: top + 0.037, z, rz: Math.PI / 2 }, 'metal');
    b.add(lathe([[0, 0], [0.06, 0], [0.1, 0.05], [0.104, 0.052], [0.09, 0.052], [0.05, 0.012], [0, 0.012]]), '#f3f3ee', { x: 0.68, y: top - 0.07, z: 0.12 }, 'plastic');
    b.add(ball(0.078, 14), '#ffffff', { x: 0.68, y: top - 0.055, z: 0.12, s: [1, 0.55, 1] });
    b.add(cyl(0.03, 0.03, 0.17, 12), '#d43a26', { x: -0.7, y: top + 0.015, z: 0.12 }, 'plastic');
    b.add(cyl(0.01, 0.03, 0.05, 12), '#2f8a3b', { x: -0.7, y: top + 0.125, z: 0.12 }, 'plastic');
    group.add(b.build());
    const glow = halo('#ff7a2a', 1.7, 1.1, 0.3);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(GRILL.x, GRILL.top + 0.03, GRILL.z);
    group.add(glow);
    return glow;
}

/** 門邊那一排：兩台電動、一台夾娃娃機 */
function machines(group: THREE.Group): THREE.Mesh[] {
    const b = new Batch();
    const glow: THREE.Mesh[] = [];
    const arcade = (x: number, body: string, trim: string, art: 'race' | 'space') => {
        b.origin({ x, y: FLOOR_Y, z: ROOM.z - 0.5, ry: Math.PI });
        b.add(box(0.72, 1.05, 0.7, 0.03), body, { y: 0.525 }, 'plastic');
        b.add(box(0.72, 0.8, 0.36, 0.03), body, { y: 1.4, z: -0.16 }, 'plastic');
        b.add(box(0.72, 0.06, 0.34, 0.02), trim, { y: 0.99, z: 0.24, rx: 0.2 }, 'plastic');
        b.add(box(0.66, 0.2, 0.05, 0.01), trim, { y: 1.7, z: 0.05 }, 'glow');
        for (const s of [-1, 1]) {
            b.add(cyl(0.008, 0.008, 0.08, 8), '#ddd', { x: s * 0.19, y: 1.06, z: 0.22 }, 'metal');
            b.add(ball(0.024, 12), '#ff3b3b', { x: s * 0.19, y: 1.11, z: 0.22 }, 'plastic');
            for (let i = 0; i < 3; i++) b.add(cyl(0.018, 0.018, 0.02, 12), ['#ffd23f', '#37c5ff', '#ff6bb0'][i]!, { x: s * 0.19 + 0.06 + i * 0.045, y: 1.02, z: 0.24, rx: 0.2 }, 'glow');
        }
        const screen = texturedPlane(0.56, 0.44, canvasTexture(128, 100, (g) => {
            g.fillStyle = art === 'race' ? '#4db3ff' : '#090a24';
            g.fillRect(0, 0, 128, 100);
            if (art === 'race') {
                g.fillStyle = '#3aa84a';
                g.fillRect(0, 46, 128, 54);
                g.fillStyle = '#555a66';
                g.beginPath();
                g.moveTo(58, 46);
                g.lineTo(70, 46);
                g.lineTo(118, 100);
                g.lineTo(10, 100);
                g.fill();
                g.fillStyle = '#ff3b3b';
                g.fillRect(50, 74, 28, 14);
                g.fillStyle = '#111';
                g.fillRect(48, 84, 8, 8);
                g.fillRect(72, 84, 8, 8);
            } else {
                const rnd = scatter(8);
                for (let i = 0; i < 40; i++) {
                    g.fillStyle = ['#fff', '#7cf', '#fc6'][i % 3]!;
                    g.fillRect(rnd() * 128, rnd() * 100, 1.6, 1.6);
                }
                g.fillStyle = '#ff7ad9';
                for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) g.fillRect(14 + c * 17, 14 + r * 14, 10, 7);
                g.fillStyle = '#7dff9a';
                g.fillRect(58, 82, 14, 8);
            }
        }), true);
        screen.position.set(x, FLOOR_Y + 1.36, ROOM.z - 0.5 - 0.035);
        screen.rotation.set(0, Math.PI, 0);
        group.add(screen);
        const h = halo(art === 'race' ? '#6fc4ff' : '#ff7ad9', 1.3, 1.4, 0.2);
        h.position.set(x, FLOOR_Y + 1.35, ROOM.z - 0.62);
        h.rotation.y = Math.PI;
        glow.push(h);
        group.add(h);
    };
    arcade(-4.9, '#23306b', '#ff5fb0', 'space');
    arcade(-3.95, '#7a1f2b', '#ffd23f', 'race');

    // 夾娃娃機
    b.origin({ x: 3.6, y: FLOOR_Y, z: ROOM.z - 0.52, ry: Math.PI });
    b.add(box(0.86, 0.74, 0.8, 0.04), '#ff6fae', { y: 0.37 }, 'plastic');
    b.add(box(0.86, 0.24, 0.8, 0.04), '#ff6fae', { y: 1.72 }, 'plastic');
    b.add(box(0.78, 0.05, 0.02, 0), '#fff2a8', { y: 1.72, z: 0.405 }, 'glow');
    for (const x of [-0.4, 0.4]) for (const z of [-0.37, 0.37]) b.add(box(0.045, 0.9, 0.045, 0.01), '#ffd9ea', { x, y: 1.17, z }, 'plastic');
    b.add(box(0.76, 0.85, 0.02, 0), '#fff3fa', { y: 1.17, z: -0.36 }, 'glow');
    b.add(box(0.3, 0.2, 0.04, 0.01), '#8a2250', { x: -0.2, y: 0.3, z: 0.4 }, 'plastic');
    const rnd = scatter(41);
    // 底下一層四乘四，上面三乘三坐在縫裡：隨便丟的會互相穿過去，走近看臉都黏在一起
    const dolls = [4, 3].flatMap((n, layer) => Array.from({ length: n * n }, (_, i) => ({ x: ((i % n) - (n - 1) / 2) * 0.168, y: 0.812 + layer * 0.112, z: (Math.floor(i / n) - (n - 1) / 2) * 0.158 })));
    dolls.forEach((at, i) => {
        const c = ['#ffcf4d', '#7ed0ff', '#ff8f6b', '#9be37a', '#fff', '#c49bff'][(i * 5 + Math.floor(rnd() * 3)) % 6]!;
        const turn = (rnd() - 0.5) * 1.1;
        const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
        const [px, pz] = [at.x + (rnd() - 0.5) * 0.014, at.z];
        const part = (x: number, y: number, z: number) => ({ x: px + x * cos + z * sin, y: at.y + y, z: pz - x * sin + z * cos });
        b.add(ball(0.075, 14), c, part(0, 0, 0));
        for (const s of [-1, 1]) b.add(ball(0.026, 8), c, part(s * 0.048, 0.058, 0));
        for (const s of [-1, 1]) b.add(ball(0.009, 6), '#222', part(s * 0.026, 0.012, 0.07));
        b.add(ball(0.007, 6), '#d6604d', { ...part(0, -0.008, 0.074), s: [1.5, 0.8, 0.6] });
    });
    b.add(cyl(0.008, 0.008, 0.35, 6), '#ccc', { x: 0.1, y: 1.42 }, 'metal');
    for (let i = 0; i < 3; i++) b.add(tube([[0.1, 1.25, 0], [0.1 + Math.cos(i * 2.1) * 0.07, 1.2, Math.sin(i * 2.1) * 0.07], [0.1 + Math.cos(i * 2.1) * 0.03, 1.12, Math.sin(i * 2.1) * 0.03]], 0.008, 8, 6), '#ddd', {}, 'metal');
    const pink = halo('#ff8fcb', 1.7, 1.9, 0.26);
    pink.position.set(3.6, FLOOR_Y + 1.15, ROOM.z - 0.98);
    pink.rotation.y = Math.PI;
    glow.push(pink);
    group.add(pink);

    group.add(b.build());
    return glow;
}

/** 門外：夜裡的街，兩台機車、對面的霓虹 */
function street(group: THREE.Group): void {
    const view = texturedPlane(9, 4.2, canvasTexture(1024, 480, (g) => {
        const sky = g.createLinearGradient(0, 0, 0, 480);
        sky.addColorStop(0, '#0b1230');
        sky.addColorStop(0.6, '#1d2350');
        sky.addColorStop(1, '#241a35');
        g.fillStyle = sky;
        g.fillRect(0, 0, 1024, 480);
        const rnd = scatter(17);
        for (let i = 0; i < 9; i++) {
            const x = i * 118 - 10;
            const h = 190 + rnd() * 190;
            g.fillStyle = ['#1a1d3a', '#20203f', '#171a30'][i % 3]!;
            g.fillRect(x, 420 - h, 112, h);
            for (let wy = 0; wy < h / 34 - 1; wy++) for (let wx = 0; wx < 4; wx++) {
                if (rnd() > 0.55) continue;
                g.fillStyle = rnd() > 0.4 ? 'rgba(255,214,130,.85)' : 'rgba(170,225,255,.7)';
                g.fillRect(x + 12 + wx * 25, 432 - h + wy * 34, 14, 17);
            }
        }
        const neon = (x: number, y: number, text: string, c: string, vertical: boolean) => {
            g.save();
            g.shadowColor = c;
            g.shadowBlur = 24;
            g.strokeStyle = c;
            g.lineWidth = 5;
            const w = vertical ? 58 : text.length * 48 + 20;
            const h = vertical ? text.length * 48 + 20 : 62;
            g.strokeRect(x, y, w, h);
            g.fillStyle = '#fff';
            g.font = `900 42px ${FONT.sign}`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            [...text].forEach((ch, i) => g.fillText(ch, vertical ? x + 29 : x + 34 + i * 48, vertical ? y + 34 + i * 48 : y + 33));
            g.restore();
        };
        neon(250, 120, '熱炒', '#ff4d6d', true);
        neon(640, 96, '檳榔', '#4dff9d', true);
        neon(420, 232, '鹽酥雞', '#ffb02e', false);
        neon(760, 236, '旅社', '#ff6bd6', false);
        g.fillStyle = '#17141f';
        g.fillRect(0, 418, 1024, 62);
        for (const [x, c] of [[270, '#ff4d6d'], [480, '#ffb02e'], [670, '#4dff9d'], [820, '#ff6bd6']] as const) {
            const gr = g.createLinearGradient(0, 418, 0, 480);
            gr.addColorStop(0, `${c}88`);
            gr.addColorStop(1, `${c}00`);
            g.fillStyle = gr;
            g.fillRect(x - 50, 418, 100, 62);
        }
    }), true);
    view.position.set(0, 1.35, ROOM.z + 3.4);
    view.rotation.y = Math.PI;
    group.add(view);

    const b = new Batch();
    b.add(box(9, 0.04, 3.6, 0), '#2b2a33', { y: FLOOR_Y - 0.04, z: ROOM.z + 1.75 });
    const scooter = (x: number, ry: number, color: string) => {
        b.origin({ x, y: FLOOR_Y, z: ROOM.z + 1.15, ry });
        for (const z of [-0.52, 0.52]) {
            b.add(ring(0.17, 0.055, 22), '#17171a', { y: 0.22, z, ry: Math.PI / 2 });
            b.add(cyl(0.09, 0.09, 0.05, 16), '#b9c0c2', { y: 0.22, z, rz: Math.PI / 2 }, 'metal');
        }
        b.add(box(0.27, 0.32, 0.68, 0.1, 3), color, { y: 0.52, z: -0.34 }, 'plastic');
        b.add(box(0.27, 0.07, 0.5, 0.03), '#2a2a2e', { y: 0.3, z: 0.15 }, 'plastic');
        b.add(box(0.3, 0.09, 0.62, 0.04, 3), '#1d1d20', { y: 0.71, z: -0.32 });
        b.add(box(0.3, 0.6, 0.1, 0.05, 3), color, { y: 0.58, z: 0.4, rx: -0.18 }, 'plastic');
        b.add(box(0.2, 0.16, 0.14, 0.05, 3), color, { y: 0.93, z: 0.36 }, 'plastic');
        b.add(ball(0.055, 14), '#fff6cf', { y: 0.93, z: 0.44, s: [1, 1, 0.5] }, 'glow');
        b.add(cyl(0.014, 0.014, 0.52, 8), '#333', { y: 0.99, z: 0.3, rz: Math.PI / 2 }, 'metal');
        for (const s of [-1, 1]) {
            b.add(cyl(0.006, 0.006, 0.16, 6), '#888', { x: s * 0.2, y: 1.07, z: 0.3 }, 'metal');
            b.add(ball(0.045, 12), '#333', { x: s * 0.22, y: 1.16, z: 0.3, s: [1, 0.75, 0.35] }, 'metal');
        }
        b.add(ball(0.04, 10), '#ff2a2a', { y: 0.58, z: -0.68, s: [1.6, 0.8, 0.4] }, 'glow');
    };
    scooter(-0.95, 2.7, '#4fb0a5');
    scooter(-0.2, 2.62, '#e8e4da');
    scooter(1.15, -2.85, '#d43f34');
    group.add(b.build(false));
}

/** 天花板的吊扇與牆上的抽風機 */
function fans(group: THREE.Group): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    for (const x of [-2.1, 2.1]) {
        const b = new Batch();
        b.add(cyl(0.012, 0.012, 0.45, 8), '#e8ece8', { y: 0.22 });
        b.add(cyl(0.11, 0.09, 0.12, 20), '#e8ece8', {}, 'plastic');
        for (let i = 0; i < 4; i++) b.add(box(0.72, 0.012, 0.13, 0.005), '#d9ddd6', { x: Math.cos((i * Math.PI) / 2) * 0.46, z: Math.sin((i * Math.PI) / 2) * 0.46, ry: (-i * Math.PI) / 2, rx: 0.16, y: -0.02 }, 'plastic');
        const fan = b.build(false);
        fan.position.set(x, 2.42, 1.25 * Math.sign(x));
        group.add(fan);
        out.push(fan);
    }
    const ex = new Batch();
    for (let i = 0; i < 5; i++) ex.add(box(0.24, 0.13, 0.012, 0.005), '#93a19d', { x: Math.cos(i * 1.2566) * 0.14, y: Math.sin(i * 1.2566) * 0.14, rz: i * 1.2566, rx: 0.4 }, 'metal');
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
    seats(group);
    alongWalls(group);
    const { glow, hands } = wallThings(group, ticker, tv);
    const turnPage = calendar(group);
    const halos = [...lights(group), ...glow];
    const paw = counter(group);
    halos.push(fridge(group));
    const embers = grillTable(group);
    halos.push(...machines(group));
    street(group);
    const spinning = fans(group);

    const full = halos.map((h) => (h.material as THREE.MeshBasicMaterial).opacity);
    const glowMat = finish('glow') as THREE.MeshBasicMaterial;
    const unlit: THREE.MeshBasicMaterial[] = [];
    group.traverse((o) => {
        if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.map && o.material.blending === THREE.NormalBlending && !o.material.transparent) unlit.push(o.material);
    });

    let power = 1;
    return {
        group, ticker, tv, plates,
        setPower(k) {
            power = k;
            halos.forEach((h, i) => ((h.material as THREE.MeshBasicMaterial).opacity = full[i]! * k));
            glowMat.color.setScalar(0.04 + 0.96 * k);
            for (const m of unlit) m.color.setScalar(0.05 + 0.95 * k);
        },
        tell(now) {
            const [s, m] = [now.getSeconds(), now.getMinutes()];
            [(now.getHours() + m / 60) / 12, m / 60, s / 60].forEach((k, i) => (hands[i]!.rotation.z = -k * Math.PI * 2));
            turnPage(now);
        },
        tick(dt, t) {
            if (power > 0.5) {
                ticker.tick(dt);
                tv.tick(dt);
            }
            spinning.forEach((f, i) => (i < 2 ? (f.rotation.y += dt * 6.5 * power) : (f.rotation.z += dt * 9 * power)));
            paw.rotation.x = -0.25 + Math.sin(t * 3.2) * 0.5;
            (embers.material as THREE.MeshBasicMaterial).opacity = 0.13 + 0.05 * Math.sin(t * 2.7) + 0.02 * Math.sin(t * 7.1);
        },
    };
}
