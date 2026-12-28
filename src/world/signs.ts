/** 店裡看得到字的東西：招牌、手寫價目表、海報、跑馬燈、電視、時鐘 */
import * as THREE from 'three';
import { RENEW_PRICE, TICKETS } from '../engine/balance.ts';
import type { Almanac } from './almanac.ts';
import { canvasTexture, penOf, scatter } from './kit.ts';
import { MARK, drawMark } from './mark.ts';

export const FONT = { ui: '"Shrimp UI"', hand: '"Shrimp Hand"', sign: '"Shrimp Sign"', led: '"Shrimp LED"' };

/** 畫布不會等字型，先載好再畫。有一個載不到就用系統字，不可以因此開不了店 */
export async function loadFonts(): Promise<void> {
    // 不可以帶字去問：同一家的「名字用小包」只要含那幾個字，也會被一起抓下來
    await Promise.allSettled(Object.values(FONT).map((f) => document.fonts.load(`32px ${f}`)));
}

type G = CanvasRenderingContext2D;

function rounded(g: G, x: number, y: number, w: number, h: number, r: number): void {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
}

/** 壓克力燈箱招牌：紅底白字、黃框、燈管透出來的不均勻亮度 */
export function signTexture(): THREE.CanvasTexture {
    return canvasTexture(1536, 384, (g) => {
        g.fillStyle = '#fff3c4';
        g.fillRect(0, 0, 1536, 384);
        const red = g.createLinearGradient(0, 0, 0, 384);
        red.addColorStop(0, '#f2392b');
        red.addColorStop(0.5, '#e01f1c');
        red.addColorStop(1, '#b8120f');
        g.fillStyle = red;
        rounded(g, 22, 22, 1492, 340, 26);
        g.fill();
        g.lineWidth = 8;
        g.strokeStyle = '#ffd23f';
        rounded(g, 40, 40, 1456, 304, 18);
        g.stroke();
        for (let i = 0; i < 5; i++) {
            const glow = g.createLinearGradient(0, 50 + i * 62, 0, 110 + i * 62);
            glow.addColorStop(0, 'rgba(255,190,150,0)');
            glow.addColorStop(0.5, 'rgba(255,190,150,.2)');
            glow.addColorStop(1, 'rgba(255,190,150,0)');
            g.fillStyle = glow;
            g.fillRect(48, 50 + i * 62, 1440, 60);
        }
        drawMark(g, 158, 228, 0.82, MARK);
        g.font = `900 214px ${FONT.sign}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 26;
        g.strokeStyle = '#7d0806';
        g.strokeText('台灣釣蝦場', 900, 204);
        g.fillStyle = '#fffdf0';
        g.fillText('台灣釣蝦場', 900, 204);
    });
}

/** 手寫價目表：麥克筆寫在黃色壁報紙上 */
export function priceBoard(): THREE.CanvasTexture {
    return canvasTexture(768, 1024, (g) => {
        g.fillStyle = '#ffd94a';
        g.fillRect(0, 0, 768, 1024);
        const rnd = scatter(11);
        g.globalAlpha = 0.07;
        for (let i = 0; i < 260; i++) {
            g.fillStyle = rnd() > 0.5 ? '#fff' : '#b06b00';
            g.fillRect(rnd() * 768, rnd() * 1024, 2 + rnd() * 60, 1);
        }
        g.globalAlpha = 1;
        g.strokeStyle = '#d6231c';
        g.lineWidth = 12;
        g.strokeRect(24, 24, 720, 976);
        g.textBaseline = 'middle';
        g.textAlign = 'center';
        g.fillStyle = '#d6231c';
        g.font = `112px ${FONT.hand}`;
        g.fillText('釣蝦', 384, 118);
        g.font = `86px ${FONT.hand}`;
        const rows: [string, string, string][] = [
            ...TICKETS.map((t) => [`${t.hours} 小時`, `${t.price}`, '#16264d'] as [string, string, string]),
            ['續一小時', `${RENEW_PRICE}`, '#16264d'],
            ['回蝦', '看重量', '#d6231c'],
            ['雙弓', '送飲料', '#d6231c'],
        ];
        rows.forEach(([a, b, c], i) => {
            const y = 262 + i * 122;
            g.fillStyle = c;
            g.textAlign = 'left';
            g.fillText(a, 68, y);
            g.textAlign = 'right';
            g.fillText(b, 700, y);
            g.strokeStyle = 'rgba(120,60,0,.35)';
            g.lineWidth = 3;
            g.setLineDash([4, 12]);
            g.beginPath();
            g.moveTo(68, y + 58);
            g.lineTo(700, y + 58);
            g.stroke();
            g.setLineDash([]);
        });
    });
}

/** 歷任蝦王掛在牆上的那張：金框、紅牌子 */
export const KING_PHOTO = { w: 384, h: 480 } as const;
export function kingPhoto(face: CanvasImageSource): THREE.CanvasTexture {
    const { w, h } = KING_PHOTO;
    return canvasTexture(w, h, (g) => {
        const gold = g.createLinearGradient(0, 0, w, h);
        for (const [at, color] of [[0, '#fbe08a'], [0.35, '#c98f22'], [0.6, '#f7d873'], [1, '#a86f12']] as const) gold.addColorStop(at, color);
        g.fillStyle = gold;
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#6d4309';
        g.fillRect(26, 26, w - 52, h - 52);
        g.fillStyle = '#a9cfe8';
        g.fillRect(34, 34, w - 68, w - 68);
        g.drawImage(face, 34, 34, w - 68, w - 68);
        g.fillStyle = '#b3160f';
        g.fillRect(34, w - 34, w - 68, h - w);
        g.fillStyle = '#ffe28a';
        g.font = `900 74px ${FONT.sign}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('蝦王', w / 2, h - 34 - (h - w) / 2 + 4);
    });
}

export interface RollEntry {
    place: number;
    name: string;
    hourG: number;
    me: boolean;
    beaten: boolean;
    faces: readonly CanvasImageSource[];
}
/** 貼在牆上的高手榜：跟點開看的那張同一種紙，直著寫，第一名在最右邊 */
export function honorRoll(rows: readonly RollEntry[]): THREE.CanvasTexture {
    const [w, h] = [1536, 634];
    const [post, head] = [64, 104];
    const red = '#d6231c';
    return canvasTexture(w, h, (g) => {
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        /** 直著寫：一個字一格，太長就縮小 */
        const down = (text: string, x: number, y: number, tall: number, size: number) => {
            const step = Math.min(size, tall / text.length);
            g.font = `${step * 0.96}px ${FONT.hand}`;
            [...text].forEach((c, i) => g.fillText(c, x, y + (i + 0.5) * step));
        };
        g.fillStyle = '#ffe04f';
        g.fillRect(0, 0, w, h);
        for (const [x, words] of [[0, '蝦蝦有緣來'], [w - post, '竿竿不落空']] as const) {
            g.fillStyle = '#2148a8';
            g.fillRect(x, 0, post, h);
            g.fillStyle = '#ffe27a';
            down(words, x + post / 2, head + 60, h - head - 120, 74);
        }
        const band = g.createLinearGradient(0, 0, 0, head);
        band.addColorStop(0, '#e02a1c');
        band.addColorStop(1, '#a9120c');
        g.fillStyle = band;
        g.fillRect(0, 0, w, head);
        g.fillStyle = '#ffe27a';
        g.fillRect(0, head - 5, w, 5);
        g.font = `76px ${FONT.hand}`;
        [...'高手榜'].forEach((c, i) => g.fillText(c, w / 2 + (i - 1) * 150, head / 2));

        const col = (w - post * 2) / rows.length;
        rows.forEach((r, i) => {
            const right = w - post - col * i;
            const x = right - col / 2;
            if (i) {
                g.fillStyle = '#d8443a';
                g.fillRect(right - 1, head, 2, h - head);
            }
            // 自己那一條是另外貼上去的紅紙
            if (r.me) {
                g.fillStyle = red;
                g.fillRect(right - col + 5, head + 5, col - 10, h - head - 12);
            }
            const ink = r.me ? '#ffe27a' : '#3a1206';
            g.fillStyle = r.me ? ink : red;
            g.font = `58px ${FONT.hand}`;
            g.fillText(String(r.place), x, head + 38);
            const [pw, ph] = r.faces.length > 1 ? [66, 82] : [88, 104];
            const faces = r.faces.length ? r.faces : [null];
            faces.forEach((face, k) => {
                const left = x - pw / 2 + (k - (faces.length - 1) / 2) * (pw - 8);
                const top = head + 72 + (104 - ph) / 2 + k * 10;
                g.fillStyle = '#fff';
                g.fillRect(left - 4, top - 4, pw + 8, ph + 8);
                g.fillStyle = '#a9cfe8';
                g.fillRect(left, top, pw, ph);
                if (!face) return;
                g.save();
                g.beginPath();
                g.rect(left, top, pw, ph);
                g.clip();
                g.drawImage(face, left + (pw - ph) / 2, top, ph, ph);
                g.restore();
            });
            // 贏過的人蓋淡掉
            if (r.beaten) {
                g.fillStyle = 'rgb(255 224 79 / 0.45)';
                g.fillRect(right - col + 4, head + 66, col - 8, 118);
            }
            g.fillStyle = ink;
            down(r.name, x, head + 196, 212, 54);
            g.font = `50px ${FONT.hand}`;
            g.fillText(String(r.hourG), x, h - 84);
            if (r.beaten) {
                g.fillStyle = red;
                g.fillRect(x - 50, h - 88, 100, 5);
            }
            g.fillStyle = ink;
            g.font = `30px ${FONT.hand}`;
            g.fillText('克', x, h - 38);
        });
    });
}

export function poster(kind: 'grill' | 'rule' | 'contest'): THREE.CanvasTexture {
    return canvasTexture(512, 720, (g) => {
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (kind === 'grill') {
            const bg = g.createLinearGradient(0, 0, 0, 720);
            bg.addColorStop(0, '#ff8a2b');
            bg.addColorStop(1, '#c5250e');
            g.fillStyle = bg;
            g.fillRect(0, 0, 512, 720);
            g.save();
            g.translate(256, 300);
            for (let i = 0; i < 20; i++) {
                g.rotate(Math.PI / 10);
                g.fillStyle = i % 2 ? 'rgba(255,225,120,.36)' : 'rgba(255,255,255,0)';
                g.beginPath();
                g.moveTo(0, 0);
                g.lineTo(-60, -520);
                g.lineTo(60, -520);
                g.fill();
            }
            g.restore();
            drawMark(g, 196, 336, 1.12, { shell: '#ff6a30', pale: '#fff0c9', claw: '#ff9a4d', ink: '#6d0d04' });
            g.font = `900 120px ${FONT.sign}`;
            g.lineWidth = 18;
            g.strokeStyle = '#6d0d04';
            g.strokeText('鹽烤蝦', 256, 588);
            g.fillStyle = '#fff6d0';
            g.fillText('鹽烤蝦', 256, 588);
        } else if (kind === 'rule') {
            g.fillStyle = '#fbfaf2';
            g.fillRect(0, 0, 512, 720);
            g.fillStyle = '#1b6e4b';
            g.fillRect(0, 0, 512, 126);
            g.fillStyle = '#fff';
            g.font = `900 74px ${FONT.sign}`;
            g.fillText('本場規定', 256, 66);
            g.fillStyle = '#2b2b2b';
            g.font = `50px ${FONT.hand}`;
            ['禁止撈蝦', '禁止跳水', '釣到老闆的', '遙控器請歸還'].forEach((line, i) => g.fillText(line, 256, 218 + i * 112));
        } else {
            g.fillStyle = '#123a8c';
            g.fillRect(0, 0, 512, 720);
            g.fillStyle = '#ffcf33';
            g.beginPath();
            g.moveTo(0, 470);
            g.lineTo(512, 360);
            g.lineTo(512, 720);
            g.lineTo(0, 720);
            g.fill();
            g.save();
            g.translate(256, 190);
            g.rotate(-0.12);
            g.font = `900 134px ${FONT.sign}`;
            g.lineWidth = 20;
            g.strokeStyle = '#081d4a';
            g.strokeText('蝦王賽', 0, 0);
            g.fillStyle = '#fff';
            g.fillText('蝦王賽', 0, 0);
            g.restore();
            drawMark(g, 206, 476, 0.94, { ...MARK, ink: '#081d4a' });
            g.fillStyle = '#081d4a';
            g.font = `56px ${FONT.hand}`;
            g.fillText('榜首限定', 256, 642);
        }
    });
}

const LED_W = 1024;
const LED_H = 72;
/** 一整句印在多長的布條上 */
const STRIP_W = 2048;
/** 一顆燈珠多大 */
const BEAD = 5;
/**
 * 牆上那條跑馬燈：發生什麼事就跑什麼字。
 * 字只印一次，滑動交給顯示卡；一顆一顆燈珠跳的話，跟螢幕更新的次數除不盡，看起來會一頓一頓
 */
export class Ticker {
    readonly material: THREE.MeshBasicMaterial;
    private readonly texture: THREE.CanvasTexture;
    private readonly shift = { value: 0 };
    private readonly sg: G;
    private queue: { text: string; color: string }[] = [];
    private x = LED_W;
    private stripW = 0;
    private urgent = false;
    /** 字寫好了，還沒交給顯示卡。寫字和交出去各要幾毫秒，分兩格做；新的字從邊邊滑進來，晚一格看不出來 */
    private printed = false;
    private idle = 0;
    private static readonly IDLE = ['歡迎光臨 台灣釣蝦場', '雙弓送飲料一罐', '蝦子新鮮 每小時放蝦', '釣到不想走 可以續時間', '小心地滑'];

    constructor() {
        const strip = document.createElement('canvas');
        strip.width = STRIP_W;
        strip.height = LED_H;
        this.sg = penOf(strip);
        this.texture = new THREE.CanvasTexture(strip);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.anisotropy = 4;
        this.material = new THREE.MeshBasicMaterial({ map: this.texture, toneMapped: false });
        this.material.onBeforeCompile = (s) => {
            s.uniforms.uShift = this.shift;
            s.fragmentShader = `uniform float uShift;\n${s.fragmentShader}`.replace('#include <map_fragment>', `
                vec2 at = vMapUv * vec2(${LED_W}.0, ${LED_H}.0);
                float along = (at.x - uShift) / ${STRIP_W}.0;
                vec3 word = texture2D(map, vec2(along, vMapUv.y)).rgb * step(0.0, along) * step(along, 1.0);
                // 燈珠之間的縫；遠到一顆不到兩個點就不畫，不然會閃
                vec2 bead = fract(at / ${BEAD}.0);
                float far = smoothstep(0.7, 0.25, max(fwidth(at.x), fwidth(at.y)) / ${BEAD}.0);
                float gap = max(step(bead.x, 0.2), step(bead.y, 0.2));
                diffuseColor.rgb *= (word + vec3(0.008, 0.002, 0.0015)) * mix(0.62, mix(1.0, 0.3, gap), far);
            `);
        };
        this.load(Ticker.IDLE[0]!, '#ff5a2c');
    }

    /** 重要的事馬上插播 */
    say(text: string, color = '#ffd23f'): void {
        if (this.urgent) this.queue.push({ text, color });
        else {
            this.urgent = true;
            this.load(text, color);
        }
    }

    private load(text: string, color: string): void {
        const g = this.sg;
        g.fillStyle = '#000';
        g.fillRect(0, 0, STRIP_W, LED_H);
        g.font = `55px ${FONT.led}`;
        g.textBaseline = 'middle';
        g.fillStyle = color;
        g.fillText(text, 0, LED_H / 2 + 2);
        this.stripW = Math.min(STRIP_W, g.measureText(text).width);
        this.x = LED_W;
        this.printed = true;
    }

    tick(dt: number): void {
        if (this.printed) {
            this.printed = false;
            this.texture.needsUpdate = true;
        }
        this.x -= dt * (this.urgent ? 330 : 190);
        if (this.x < -this.stripW) {
            const next = this.queue.shift();
            this.urgent = next !== undefined;
            if (next) this.load(next.text, next.color);
            else {
                this.idle = (this.idle + 1) % Ticker.IDLE.length;
                this.load(Ticker.IDLE[this.idle]!, '#ff5a2c');
            }
        }
        this.shift.value = this.x;
    }
}

/** 映像管電視：股市台；把遙控器還給老闆之後才會轉台 */
export class Television {
    readonly texture: THREE.CanvasTexture;
    channel: 'stock' | 'baseball' = 'stock';
    private readonly g: G;
    private t = 0;
    private since = 1;
    private readonly walk: number[] = [];

    constructor() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 192;
        this.g = penOf(canvas);
        this.texture = new THREE.CanvasTexture(canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        const rnd = scatter(77);
        let v = 0.5;
        for (let i = 0; i < 90; i++) this.walk.push((v = Math.min(0.95, Math.max(0.05, v + (rnd() - 0.47) * 0.16))));
    }

    tick(dt: number): void {
        this.t += dt;
        this.since += dt;
        if (this.since < 0.12) return;
        this.since = 0;
        const { g } = this;
        if (this.channel === 'stock') this.stock(g);
        else this.baseball(g);
        g.fillStyle = 'rgba(0,0,0,.16)';
        for (let y = 0; y < 192; y += 3) g.fillRect(0, y, 256, 1);
        this.texture.needsUpdate = true;
    }

    private stock(g: G): void {
        g.fillStyle = '#04102e';
        g.fillRect(0, 0, 256, 192);
        g.strokeStyle = 'rgba(120,160,255,.22)';
        for (let y = 60; y < 170; y += 22) {
            g.beginPath();
            g.moveTo(0, y);
            g.lineTo(256, y);
            g.stroke();
        }
        const off = Math.floor(this.t * 2);
        g.lineWidth = 3;
        g.strokeStyle = '#ff4d4d';
        g.beginPath();
        for (let i = 0; i < 44; i++) g.lineTo(i * 6, 168 - this.walk[(i + off) % 90]! * 100);
        g.stroke();
        g.fillStyle = '#b3131a';
        g.fillRect(0, 0, 256, 36);
        g.fillStyle = '#fff';
        g.font = `24px ${FONT.led}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText('蝦子加權指數', 10, 19);
    }

    private baseball(g: G): void {
        g.fillStyle = '#2f8a3b';
        g.fillRect(0, 0, 256, 192);
        g.fillStyle = '#c98a4e';
        g.beginPath();
        g.moveTo(128, 178);
        g.lineTo(214, 108);
        g.lineTo(128, 52);
        g.lineTo(42, 108);
        g.fill();
        g.fillStyle = '#37993f';
        g.beginPath();
        g.moveTo(128, 150);
        g.lineTo(180, 108);
        g.lineTo(128, 74);
        g.lineTo(76, 108);
        g.fill();
        g.fillStyle = '#fff';
        for (const [x, y] of [[128, 172], [206, 108], [128, 58], [50, 108]] as const) g.fillRect(x - 5, y - 4, 10, 8);
        const p = (this.t * 0.5) % 2;
        if (p < 1) {
            g.beginPath();
            g.arc(128 + p * 90, 160 - Math.sin(p * Math.PI) * 120 - p * 60, 5 - p * 2, 0, 7);
            g.fill();
        }
        g.fillStyle = '#10204a';
        g.fillRect(0, 0, 118, 34);
        g.fillStyle = '#ffe26a';
        g.font = `22px ${FONT.led}`;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillText('蝦隊 3:2 蟹隊', 6, 18, 108);
    }
}

export function clockFace(): THREE.CanvasTexture {
    return canvasTexture(256, 256, (g) => {
        g.fillStyle = '#fdfdf8';
        g.fillRect(0, 0, 256, 256);
        g.translate(128, 128);
        g.fillStyle = '#222';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `34px ${FONT.ui}`;
        for (let i = 1; i <= 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            g.fillText(String(i), Math.sin(a) * 92, -Math.cos(a) * 92 + 2);
        }
        g.fillStyle = '#d6231c';
        g.font = `20px ${FONT.ui}`;
        g.fillText('蝦友會敬贈', 0, 42);
    });
}

/** 日撕日曆的一張：平日綠字、放假紅字 */
export function calendarPage({ year, month, day, week, lunar, off }: Almanac): THREE.CanvasTexture {
    const [w, h] = [384, 528];
    return canvasTexture(w, h, (g) => {
        const ink = off ? '#d6231c' : '#127a45';
        g.fillStyle = '#fdfaf0';
        g.fillRect(0, 0, w, h);
        g.textBaseline = 'middle';
        g.fillStyle = g.strokeStyle = ink;
        g.font = `42px ${FONT.hand}`;
        g.textAlign = 'left';
        g.fillText(`${year}年`, 26, 56);
        g.textAlign = 'right';
        g.fillText(`${month}月`, w - 26, 56);
        g.textAlign = 'center';
        g.font = `900 270px ${FONT.sign}`;
        g.fillText(String(day), w / 2, 214);
        g.fillRect(20, 344, w - 40, 72);
        g.lineWidth = 4;
        g.strokeRect(20, 344, w - 40, 164);
        g.font = `44px ${FONT.hand}`;
        if (lunar) g.fillText(`農曆${lunar}`, w / 2, 464, w - 64);
        g.fillStyle = '#fdfaf0';
        g.font = `900 50px ${FONT.sign}`;
        [...week].forEach((c, i) => g.fillText(c, w / 2 + (i - 1) * 92, 381));
    });
}

/** 池壁的小方磁磚 */
export function tileTexture(base: string, alt: string, grout: string, repeat: readonly [number, number]): THREE.CanvasTexture {
    return canvasTexture(256, 256, (g) => {
        g.fillStyle = grout;
        g.fillRect(0, 0, 256, 256);
        const rnd = scatter(5);
        const n = 8;
        const s = 256 / n;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            g.fillStyle = rnd() > 0.72 ? alt : base;
            g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
            const shine = g.createLinearGradient(x * s, y * s, x * s + s, y * s + s);
            shine.addColorStop(0, `rgba(255,255,255,${0.16 + rnd() * 0.16})`);
            shine.addColorStop(0.6, 'rgba(255,255,255,0)');
            shine.addColorStop(1, `rgba(0,0,0,${0.08 + rnd() * 0.1})`);
            g.fillStyle = shine;
            g.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
        }
    }, repeat);
}

/** 磨石子地：濕的、有水漬 */
export function floorTexture(): THREE.CanvasTexture {
    return canvasTexture(512, 512, (g) => {
        g.fillStyle = '#7d8580';
        g.fillRect(0, 0, 512, 512);
        const rnd = scatter(21);
        for (let i = 0; i < 2600; i++) {
            g.fillStyle = ['#5f6a66', '#98a09a', '#b9beb6', '#6f5f55', '#3f4a48'][Math.floor(rnd() * 5)]!;
            g.beginPath();
            g.ellipse(rnd() * 512, rnd() * 512, 1 + rnd() * 3.4, 1 + rnd() * 2.2, rnd() * 3, 0, 7);
            g.fill();
        }
        for (let i = 0; i < 14; i++) {
            g.fillStyle = `rgba(30,44,46,${0.05 + rnd() * 0.08})`;
            g.beginPath();
            g.ellipse(rnd() * 512, rnd() * 512, 30 + rnd() * 80, 20 + rnd() * 50, rnd() * 3, 0, 7);
            g.fill();
        }
        g.strokeStyle = 'rgba(40,46,44,.55)';
        g.lineWidth = 3;
        g.strokeRect(0, 0, 512, 512);
    }, [6, 5]);
}
