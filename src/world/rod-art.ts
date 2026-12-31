/** 整支畫在竿子上的花樣。橫的是從握把尾到竿尾，直的是繞一圈；照真的客製竿、和竿的照片畫 */
import * as THREE from 'three';
import { canvasTexture, scatter } from './kit.ts';

const [W, H] = [2048, 128];
/** 握把佔多長；竿尾最後這一截都是紅的，要看它彎到哪 */
const [GRIP, TIP] = [0.143, 0.905];
type Pen = CanvasRenderingContext2D;

const fill = (g: Pen, from: number, to: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(from * W, 0, (to - from) * W, H);
};
/** 一圈一圈纏上去的線，看得到一條一條 */
const thread = (g: Pen, from: number, to: number, color: string, gap = 4) => {
    fill(g, from, to, color);
    for (let x = from * W; x < to * W; x += gap) {
        g.fillStyle = 'rgba(0,0,0,.22)';
        g.fillRect(x, 0, 1, H);
        g.fillStyle = 'rgba(255,255,255,.16)';
        g.fillRect(x + 1, 0, 1, H);
    }
};
/** 繞著竿子交叉的線：同一個形狀左右各畫一次，接縫才接得起來 */
const cross = (g: Pen, from: number, to: number, turns: number, width: number, color: string, shift = 0) => {
    g.save();
    g.beginPath();
    g.rect(from * W, 0, (to - from) * W, H);
    g.clip();
    g.strokeStyle = color;
    g.lineWidth = width;
    const step = ((to - from) * W) / turns;
    for (let i = -2; i <= turns + 1; i++) for (const s of [-1, 1]) {
        const x = from * W + (i + shift) * step;
        g.beginPath();
        g.moveTo(x, s > 0 ? -2 : H + 2);
        g.lineTo(x + step, s > 0 ? H + 2 : -2);
        g.stroke();
    }
    g.restore();
};

const bamboo = (g: Pen) => {
    const grad = g.createLinearGradient(0, 0, W, 0);
    for (const [at, c] of [[0, '#d9b166'], [0.4, '#e3bd72'], [1, '#c99548']] as const) grad.addColorStop(at, c);
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    // 竹子的直紋和燻過的斑
    const rnd = scatter(9);
    for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(110,62,18,${0.05 + rnd() * 0.12})`;
        g.fillRect(rnd() * W, rnd() * H, 60 + rnd() * 200, 1 + rnd() * 2);
    }
    // 竹節：一圈深、一圈亮，節的兩邊燻黑
    for (const at of [0.2, 0.285, 0.375, 0.465, 0.555, 0.645, 0.735, 0.82]) {
        const x = at * W;
        const dark = g.createLinearGradient(x - 34, 0, x + 34, 0);
        dark.addColorStop(0, 'rgba(92,44,10,0)');
        dark.addColorStop(0.5, 'rgba(92,44,10,.75)');
        dark.addColorStop(1, 'rgba(92,44,10,0)');
        g.fillStyle = dark;
        g.fillRect(x - 34, 0, 68, H);
        g.fillStyle = '#4b2408';
        g.fillRect(x - 3, 0, 4, H);
        g.fillStyle = '#ffe3a6';
        g.fillRect(x + 2, 0, 3, H);
    }
    // 握把纏藤，兩頭朱漆鑲金
    thread(g, 0, GRIP, '#7c4a22', 9);
    cross(g, 0, GRIP, 7, 5, '#c98b45');
    for (const [from, to] of [[GRIP, 0.186], [0.41, 0.43], [0.6, 0.615]] as const) {
        fill(g, from, to, '#b3201a');
        for (const x of [from, to - 0.0025]) fill(g, x, x + 0.0025, '#f3c94e');
    }
    cross(g, GRIP + 0.006, 0.18, 3, 3, '#f3c94e');
};
const weave = (g: Pen) => {
    fill(g, 0, 1, '#15171f');
    // 握把上面這一段最靠近眼睛：四色的線斜斜交叉成菱形
    thread(g, 0, GRIP, '#20232e', 7);
    const [a, z] = [GRIP + 0.008, 0.46];
    thread(g, GRIP, z + 0.008, '#10245c');
    for (const [w, c, d] of [[26, '#ff3f7f', 0], [15, '#ffd23f', 0], [6, '#ffffff', 0], [13, '#17c3b2', 0.5], [4, '#ffffff', 0.5]] as const) cross(g, a, z, 5, w, c, d);
    // 線一條一條的紋路
    for (let x = a * W; x < z * W; x += 4) {
        g.fillStyle = 'rgba(0,0,0,.13)';
        g.fillRect(x, 0, 1, H);
    }
    for (const x of [GRIP, z]) { thread(g, x, x + 0.012, '#f3c94e', 3); }
    for (const x of [0.56, 0.66, 0.75, 0.83]) { thread(g, x, x + 0.02, '#ff3f7f', 3); thread(g, x + 0.02, x + 0.026, '#ffd23f', 3); thread(g, x + 0.026, x + 0.046, '#17c3b2', 3); }
};
const marble = (g: Pen) => {
    fill(g, 0, 1, '#0d1430');
    const rnd = scatter(23);
    // 倒上去的漆拉成一絲一絲：同一條線畫好幾種寬度，外面深裡面亮
    const tones = ['#1747a8', '#1fb5c9', '#ff7a1a', '#ffce4a', '#ffffff', '#c22f86'];
    for (let i = 0; i < 150; i++) {
        const color = tones[Math.floor(rnd() * tones.length)]!;
        const [x, y, long, sway, wide] = [rnd() * W, rnd() * H, 90 + rnd() * 240, 10 + rnd() * 34, 1.5 + rnd() ** 2 * 15];
        for (const up of [-H, 0, H]) {
            g.strokeStyle = color;
            g.lineWidth = wide;
            g.lineCap = 'round';
            g.globalAlpha = 0.85;
            g.beginPath();
            g.moveTo(x, y + up);
            g.bezierCurveTo(x + long * 0.3, y + up - sway, x + long * 0.6, y + up + sway * 1.4, x + long, y + up + sway * 0.3);
            g.stroke();
        }
    }
    g.globalAlpha = 1;
    thread(g, 0, GRIP, '#1a1c24', 8);
    cross(g, 0, GRIP, 8, 7, '#ff7a1a');
    for (const x of [GRIP, 0.5, 0.72]) { fill(g, x, x + 0.012, '#dfe4e6'); fill(g, x + 0.004, x + 0.008, '#0d1430'); }
};

export const ARTWORK: Readonly<Record<string, (g: Pen) => void>> = { bamboo, weave, marble };
const made = new Map<string, THREE.Texture>();
/** 沒有整支畫的就是一張白紙，顏色照點上的：材質一直都有貼圖，換花色才不用重編 */
export function artOf(paint: string): THREE.Texture {
    const key = paint in ARTWORK ? paint : 'blank';
    let tex = made.get(key);
    if (!tex) {
        const draw = ARTWORK[key];
        tex = draw
            ? canvasTexture(W, H, (g) => { draw(g); fill(g, TIP, 1, '#ff3b1f'); })
            : canvasTexture(4, 4, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 4, 4); });
        tex.anisotropy = 8;
        made.set(key, tex);
    }
    return tex;
}
