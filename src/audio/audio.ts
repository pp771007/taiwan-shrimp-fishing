/** 遊戲裡所有的聲音。瀏覽器要玩家碰過畫面才准出聲，`wake()` 之前的呼叫都安靜略過 */
import { Clips } from './clips.ts';
import { Desk, pitch } from './desk.ts';
import { Jukebox, type Mood } from './music.ts';
import { Rain } from './rain.ts';
import { Truck } from './truck.ts';

export type Sound =
    | 'tap' | 'open' | 'close' | 'deny' | 'buy' | 'coins' | 'equip' | 'sit' | 'weigh' | 'beep' | 'till'
    | 'step' | 'cast' | 'splash' | 'heave' | 'dump' | 'plop' | 'nibble' | 'two' | 'scatter' | 'gather'
    | 'hook' | 'flick' | 'thrash' | 'kick' | 'grip' | 'free' | 'run' | 'burst' | 'slip' | 'reel' | 'tangle' | 'knock' | 'claw' | 'stow'
    | 'land' | 'double' | 'record' | 'hurrah' | 'fresh' | 'rank' | 'king' | 'omen'
    | 'gift' | 'unveil' | 'drink' | 'flip' | 'flare' | 'done' | 'burnt' | 'scrub'
    | 'chime' | 'bell' | 'powerOff' | 'powerOn' | 'whistle'
    | 'coin' | 'whirr' | 'clunk' | 'thud'
    | 'timeUp' | 'tock' | 'stamp' | 'victory' | 'defeat';

const arp = (d: Desk, notes: string, gap: number, gain: number, dur: number, type: OscillatorType = 'triangle') =>
    notes.split(' ').forEach((n, i) => d.tone({ f: pitch(n), at: i * gap, dur, gain, type, room: 0.35 }));

/** 每次快慢差一點點，連著聽才不像同一個檔 */
const vary = (rate: number, by = 0.08) => rate * (1 - by + Math.random() * by * 2);
const water = (d: Desk, size: number, gain: number) => d.clip({ name: 'splash', rate: vary(1 / size), gain, room: 0.25 });

/** 旁邊的人拍手 */
const clap = (d: Desk, n: number, secs: number) => {
    for (let i = 0; i < n; i++) d.hiss({ f: 1100 + Math.random() * 1300, q: 1.6, at: 0.1 + Math.random() * secs, dur: 0.03, gain: 0.16 + Math.random() * 0.14, room: 0.3, pan: Math.random() * 1.6 - 0.8 });
};

const PLAY: Record<Sound, (d: Desk) => void> = {
    tap: (d) => d.clip({ name: 'tap', rate: vary(1), gain: 0.24 }),
    open: (d) => d.clip({ name: 'page', rate: vary(1), gain: 0.2 }),
    close: (d) => d.clip({ name: 'slide', rate: vary(1), gain: 0.2 }),
    // 櫃台敲兩下：不行
    deny: (d) => {
        d.clip({ name: 'knock', rate: 0.95, gain: 0.35 });
        d.clip({ name: 'knock', at: 0.13, rate: 0.8, gain: 0.35 });
    },
    // 撕單子、投錢
    buy: (d) => {
        d.clip({ name: 'tear', rate: 1.3, gain: 0.3 });
        d.clip({ name: 'coin', at: 0.26, gain: 0.35, room: 0.2 });
    },
    coins: (d) => d.clip({ name: 'coins', gain: 0.55, room: 0.15 }),
    equip: (d) => d.clip({ name: 'peg', gain: 0.28 }),
    // 一籃蝦放到秤上：盤子沉一下，蝦還在跳
    weigh: (d) => {
        d.clip({ name: 'knock', rate: 0.75, gain: 0.32 });
        water(d, 0.7, 0.14);
        for (const at of [0.1, 0.19, 0.31]) d.hiss({ f: vary(3200, 0.2), q: 2, at, dur: 0.03, gain: 0.1 });
    },
    // 秤好了
    beep: (d) => d.tone({ f: 1975, dur: 0.12, gain: 0.07, type: 'square' }),
    // 收銀機：叮一聲，抽屜彈出來
    till: (d) => {
        for (const [f, g] of [[2093, 0.15], [2637, 0.11], [4186, 0.04]] as const) d.tone({ f, dur: 0.8, gain: g, type: 'triangle', room: 0.3 });
        d.clip({ name: 'slide', at: 0.04, rate: 1.15, gain: 0.42 });
        d.clip({ name: 'coin', at: 0.13, rate: 0.9, gain: 0.3 });
    },
    sit: (d) => {
        d.tone({ f: 150, to: 82, dur: 0.12, gain: 0.3 });
        d.clip({ name: 'cloth', gain: 0.35 });
    },
    // 藍白拖打在水泥地上
    step: (d) => {
        d.hiss({ f: vary(620, 0.15), q: 1.1, dur: 0.035, gain: 0.13 });
        d.tone({ f: vary(150, 0.12), to: 90, dur: 0.05, gain: 0.07 });
    },
    cast: (d) => d.hiss({ f: 500, to: 2600, q: 1.2, dur: 0.26, gain: 0.5, attack: 0.09 }),
    splash: (d) => water(d, 1, 0.42),
    // 整桶甩出去：先聽到風
    heave: (d) => d.hiss({ f: 260, to: 1700, q: 0.8, dur: 0.34, gain: 0.5, attack: 0.14, room: 0.2 }),
    // 一整桶水帶蝦砸進池子，最後幾隻慢一點才掉下來
    dump: (d) => {
        d.tone({ f: 130, to: 46, dur: 0.32, gain: 0.4 });
        d.clip({ name: 'splash', rate: vary(0.52), gain: 0.85, room: 0.35 });
        d.clip({ name: 'splash', at: 0.05, rate: vary(0.8), gain: 0.55, room: 0.3 });
        d.clip({ name: 'splash', at: 0.17, rate: vary(1.15), gain: 0.35, room: 0.3 });
        d.hiss({ f: 2600, to: 900, q: 0.5, at: 0.12, dur: 1.5, gain: 0.13, room: 0.2 });
        for (let i = 0; i < 6; i++) d.clip({ name: 'plop', at: 0.3 + Math.random() * 0.7, rate: vary(1, 0.25), gain: 0.16, room: 0.25 });
    },
    plop: (d) => d.clip({ name: 'plop', rate: vary(1, 0.2), gain: 0.16, room: 0.25 }),
    nibble: (d) => {
        for (const at of [0, 0.09, 0.2]) d.tone({ f: 1050 + Math.random() * 160, to: 760, at, dur: 0.05, gain: 0.2, type: 'triangle', room: 0.12 });
    },
    // 第二隻出水：嘩一聲，接著一串往上跑
    two: (d) => {
        water(d, 1.25, 0.5);
        arp(d, 'C6 E6 G6 C7 E7', 0.06, 0.13, 0.5, 'triangle');
    },
    scatter: (d) => {
        for (let i = 0; i < 5; i++) d.hiss({ f: 700 + i * 260, to: 1900 + i * 200, q: 1.4, at: i * 0.035, dur: 0.16, gain: 0.2 });
    },
    gather: (d) => arp(d, 'G4 C5', 0.08, 0.09, 0.22),
    hook: (d) => {
        d.tone({ f: 260, to: 1250, dur: 0.12, gain: 0.2, type: 'sawtooth' });
        water(d, 1.15, 0.4);
    },
    flick: (d) => {
        for (let i = 0; i < 4; i++) d.clip({ name: 'splash', rate: vary(1.5, 0.2), at: i * 0.075, dur: 0.11, gain: 0.9, room: 0.15 });
    },
    // 大隻的彈：打水打得比較沉、比較久
    thrash: (d) => {
        d.tone({ f: 150, to: 70, dur: 0.16, gain: 0.3 });
        for (let i = 0; i < 5; i++) d.clip({ name: 'splash', rate: vary(1.05, 0.15), at: i * 0.085, dur: 0.17, gain: 1.15, room: 0.2 });
    },
    // 提在手上甩一下：尾巴啪一聲，幾滴水
    kick: (d) => {
        d.hiss({ f: 1500, to: 2600, q: 0.9, dur: 0.06, gain: 0.34 });
        d.clip({ name: 'splash', rate: vary(1.7, 0.2), at: 0.05, dur: 0.1, gain: 0.5, room: 0.12 });
    },
    // 夾住：悶悶的一聲，竿子吱一下
    grip: (d) => {
        d.tone({ f: 120, to: 84, dur: 0.22, gain: 0.34 });
        d.tone({ f: 210, to: 320, at: 0.08, dur: 0.4, gain: 0.07, type: 'sawtooth' });
    },
    free: (d) => {
        d.tone({ f: 300, to: 720, dur: 0.12, gain: 0.22, type: 'triangle' });
        water(d, 1.1, 0.3);
    },
    // 線在水面上劃過去
    run: (d) => {
        d.hiss({ f: 1100, to: 3000, q: 2.2, dur: 0.55, gain: 0.42, attack: 0.06 });
        d.tone({ f: 240, to: 420, dur: 0.4, gain: 0.08, type: 'sawtooth' });
    },
    burst: (d) => {
        d.hiss({ f: 4200, q: 0.9, dur: 0.05, gain: 0.5 });
        d.tone({ f: 980, to: 130, dur: 0.3, gain: 0.26, type: 'sawtooth' });
        water(d, 1.3, 0.34);
    },
    slip: (d) => {
        d.tone({ f: 640, to: 210, dur: 0.34, gain: 0.2, type: 'triangle' });
        water(d, 1, 0.24);
    },
    reel: (d) => d.hiss({ f: 1900, to: 900, q: 1.2, dur: 0.18, gain: 0.34, attack: 0.03 }),
    tangle: (d) => {
        for (let i = 0; i < 5; i++) d.tone({ f: 330 + (i % 2) * 90, at: i * 0.07, dur: 0.07, gain: 0.12, type: 'square' });
    },
    // 竿子敲到竿子，叩叩兩聲
    knock: (d) => {
        for (const [at, gain] of [[0, 0.3], [0.15, 0.24]] as const) {
            d.tone({ f: 620, to: 400, at, dur: 0.055, gain, type: 'triangle' });
            d.hiss({ f: 1500, q: 2.5, at, dur: 0.025, gain: gain * 0.9 });
        }
    },
    claw: (d) => {
        d.clip({ name: 'snap', rate: 1.3, gain: 0.5 });
        d.clip({ name: 'snap', at: 0.09, rate: 1.6, gain: 0.35 });
    },
    coin: (d) => {
        d.clip({ name: 'snap', rate: 1.9, gain: 0.3 });
        arp(d, 'B5 E6', 0.07, 0.16, 0.3, 'square');
    },
    // 馬達走一下
    whirr: (d) => d.tone({ f: 150, to: 210, dur: 0.16, gain: 0.07, type: 'sawtooth' }),
    clunk: (d) => {
        d.clip({ name: 'snap', rate: 0.8, gain: 0.4 });
        d.tone({ f: 190, to: 90, dur: 0.12, gain: 0.16, type: 'square' });
    },
    thud: (d) => {
        d.tone({ f: 130, to: 55, dur: 0.16, gain: 0.4 });
        d.hiss({ f: 700, q: 0.8, dur: 0.07, gain: 0.3 });
    },
    stow: (d) => {
        water(d, 0.75, 0.24);
        d.tone({ f: 660, to: 990, at: 0.05, dur: 0.09, gain: 0.12, type: 'triangle' });
    },
    land: (d) => arp(d, 'G4 C5 E5 G5', 0.085, 0.19, 0.42),
    double: (d) => {
        arp(d, 'G4 C5 E5 G5 C6 E6', 0.075, 0.2, 0.55);
        arp(d, 'C5 E5 G5', 0.0, 0.07, 1.1, 'sawtooth');
    },
    // 破紀錄：拉炮一聲，往上衝四個音
    record: (d) => {
        d.hiss({ f: 1800, to: 500, q: 0.6, dur: 0.12, gain: 0.55 });
        arp(d, 'C5 G5 C6 E6', 0.075, 0.2, 0.6);
        arp(d, 'E7 G7', 0.09, 0.05, 0.6, 'sine');
        clap(d, 14, 0.7);
    },
    // 第一次釣到、個人最重：拉炮、喇叭、全場拍手
    hurrah: (d) => {
        d.hiss({ f: 1800, to: 400, q: 0.6, dur: 0.16, gain: 0.7 });
        for (const [n, at, dur] of [['G4', 0, 0.12], ['C5', 0.13, 0.12], ['E5', 0.26, 0.12], ['G5', 0.4, 0.75], ['E5', 0.4, 0.75], ['C6', 0.4, 0.75]] as const) d.tone({ f: pitch(n), at, dur, gain: 0.13, type: 'sawtooth', room: 0.35 });
        arp(d, 'C6 E6 G6 C7', 0.07, 0.07, 0.7, 'sine');
        clap(d, 44, 1.5);
    },
    fresh: (d) => arp(d, 'E6 G6 B6 E7', 0.07, 0.08, 0.5, 'sine'),
    rank: (d) => {
        for (const [n, at, dur] of [['G4', 0, 0.16], ['G4', 0.17, 0.09], ['G4', 0.27, 0.09], ['C5', 0.38, 0.32], ['E5', 0.38, 0.32], ['G5', 0.72, 0.8], ['E5', 0.72, 0.8], ['C5', 0.72, 0.8]] as const) d.tone({ f: pitch(n), at, dur, gain: 0.13, type: 'sawtooth', attack: 0.015, room: 0.4 });
    },
    // 哨音一短一短一長：時間到
    timeUp: (d) => {
        for (const [at, dur] of [[0, 0.13], [0.2, 0.13], [0.4, 0.95]] as const) {
            d.tone({ f: 2500, to: 2620, at, dur, gain: 0.13, room: 0.4 });
            d.tone({ f: 2740, to: 2660, at, dur, gain: 0.1, room: 0.4 });
        }
    },
    // 最後五秒，一秒一下
    tock: (d) => d.tone({ f: 990, dur: 0.07, gain: 0.13, type: 'triangle', room: 0.15 }),
    // 印章砸在紙上
    stamp: (d) => {
        d.tone({ f: 170, to: 52, dur: 0.2, gain: 0.5 });
        d.hiss({ f: 1500, to: 300, q: 0.7, dur: 0.09, gain: 0.4 });
    },
    // 贏了：喇叭、旁邊的人拍手
    victory: (d) => {
        for (const [n, at, dur] of [['G4', 0, 0.12], ['C5', 0.13, 0.12], ['E5', 0.26, 0.12], ['G5', 0.39, 0.28], ['E5', 0.68, 0.12], ['G5', 0.81, 0.9], ['E5', 0.81, 0.9], ['C5', 0.81, 0.9]] as const) d.tone({ f: pitch(n), at, dur, gain: 0.13, type: 'sawtooth', attack: 0.012, room: 0.4 });
        clap(d, 36, 1.8);
    },
    // 輸了：伸縮喇叭一路往下掉
    defeat: (d) => {
        for (const [f, to, at, dur] of [[311, 300, 0, 0.26], [294, 283, 0.3, 0.26], [277, 266, 0.6, 0.26], [262, 208, 0.9, 0.95]] as const) d.tone({ f, to, at, dur, gain: 0.15, type: 'sawtooth', attack: 0.03, room: 0.35 });
    },
    king: (d) => {
        for (const [n, at, dur] of [['C4', 0, 0.3], ['G4', 0.3, 0.3], ['C5', 0.6, 0.45], ['E5', 1.05, 0.2], ['D5', 1.25, 0.2], ['C5', 1.45, 0.2], ['G5', 1.65, 1.4], ['E5', 1.65, 1.4], ['C5', 1.65, 1.4], ['C4', 1.65, 1.4]] as const) d.tone({ f: pitch(n), at, dur, gain: 0.13, type: 'sawtooth', attack: 0.02, room: 0.55 });
    },
    omen: (d) => {
        // 手機喇叭放不出五十赫茲以下，靠上面那兩個音撐氣氛
        d.tone({ f: 46, to: 34, dur: 3.2, gain: 0.22, attack: 0.7 });
        d.tone({ f: 138, to: 104, dur: 3, gain: 0.16, attack: 0.7, type: 'sawtooth', room: 0.4 });
        d.hiss({ f: 130, to: 70, q: 0.8, type: 'lowpass', dur: 3, gain: 0.25, attack: 0.8, room: 0.5 });
        d.tone({ f: 311, to: 293, at: 0.8, dur: 2.2, gain: 0.1, attack: 0.8, type: 'triangle', room: 0.8 });
    },
    gift: (d) => {
        d.hiss({ f: 2600, to: 5600, q: 0.8, dur: 0.22, gain: 0.16 });
        d.tone({ f: 880, at: 0.18, dur: 0.12, gain: 0.13, type: 'triangle', room: 0.3 });
        d.tone({ f: 1318, at: 0.29, dur: 0.35, gain: 0.13, type: 'triangle', room: 0.3 });
    },
    // 紅布一把抽走，底下亮起來，旁邊的人拍手
    unveil: (d) => {
        d.clip({ name: 'cloth', gain: 0.6 });
        d.hiss({ f: 500, to: 3200, q: 0.8, dur: 0.42, gain: 0.4, attack: 0.16 });
        arp(d, 'C6 E6 G6 C7 E7', 0.06, 0.06, 0.8, 'sine');
        clap(d, 32, 1.4);
    },
    drink: (d) => {
        d.hiss({ f: 5200, to: 2600, q: 0.7, dur: 0.28, gain: 0.26 });
        for (let i = 0; i < 3; i++) d.tone({ f: 260 + i * 34, to: 150 + i * 30, at: 0.42 + i * 0.2, dur: 0.13, gain: 0.26 });
    },
    flip: (d) => {
        d.clip({ name: 'slide', rate: 0.8, gain: 0.2 });
        d.clip({ name: 'sizzle', at: 0.05, from: Math.random() * 2, dur: 0.5, gain: 0.5 });
    },
    flare: (d) => {
        d.hiss({ f: 300, to: 1100, q: 0.6, dur: 0.5, gain: 0.32 });
        d.clip({ name: 'sizzle', at: 0.05, from: Math.random() * 2, dur: 1.2, gain: 0.7 });
    },
    done: (d) => arp(d, 'C5 G5', 0.09, 0.16, 0.3),
    burnt: (d) => {
        d.hiss({ f: 900, to: 300, q: 0.7, dur: 0.6, gain: 0.2 });
        d.tone({ f: 233, to: 140, dur: 0.4, gain: 0.14, type: 'triangle' });
    },
    scrub: (d) => d.clip({ name: 'brush', rate: vary(1.1, 0.15), from: 0.08 + Math.random() * 0.12, dur: 0.17, gain: 0.5 }),
    chime: (d) => ['E5', 'C5', 'D5', 'G4'].forEach((n, i) => {
        for (const [m, g] of [[1, 0.16], [2.01, 0.05], [3.0, 0.025]] as const) d.tone({ f: pitch(n) * m, at: i * 0.34, dur: 0.95, gain: g, room: 0.7 });
    }),
    bell: (d) => {
        for (let i = 0; i < 12; i++) d.tone({ f: i % 2 ? 1480 : 1245, at: i * 0.055, dur: 0.12, gain: 0.12, type: 'triangle', room: 0.4 });
    },
    powerOff: (d) => {
        d.tone({ f: 210, to: 32, dur: 0.9, gain: 0.3, type: 'sawtooth' });
        d.clip({ name: 'switch', gain: 0.6, room: 0.4 });
    },
    powerOn: (d) => {
        for (const at of [0, 0.16, 0.24, 0.5]) d.hiss({ f: 2600, q: 5, at, dur: 0.035, gain: 0.3 });
        d.clip({ name: 'switch', gain: 0.4, room: 0.4 });
        d.tone({ f: 60, to: 120, at: 0.5, dur: 0.7, gain: 0.12, type: 'sawtooth' });
    },
    whistle: (d) => {
        for (const at of [0, 0.24]) {
            d.tone({ f: 2500, to: 2620, at, dur: at ? 0.6 : 0.16, gain: 0.12, room: 0.4 });
            d.tone({ f: 2740, to: 2660, at, dur: at ? 0.6 : 0.16, gain: 0.09, room: 0.4 });
        }
    },
};

/** 母音的兩個共鳴峰 */
const VOWELS = [[760, 1200], [330, 2200], [350, 850], [520, 1800], [480, 950]] as const;
/** 每個人講話多高、多快 */
const VOICES: Record<string, readonly [number, number]> = {
    uncle: [118, 0.115], boss: [138, 0.095], kid: [330, 0.08], him: [158, 0.09], her: [258, 0.085],
    pro: [128, 0.1], rider: [172, 0.072], teacher: [122, 0.12], chef: [134, 0.09], pa: [205, 0.105],
};

/** 煎的聲音剪成這麼長一圈 */
const SIZZLE_S = 3;

export class Audio {
    private readonly clips = new Clips();
    private desk: Desk | null = null;
    private songs: Jukebox | null = null;
    private garbage: Truck | null = null;
    private shower: Rain | null = null;
    private rainy = 0;
    private strain: { gain: GainNode; filter: BiquadFilterNode } | null = null;
    private creak: OscillatorNode | null = null;
    private creakGain: GainNode | null = null;
    private sizzleGain: GainNode | null = null;
    private sizzling = 0;
    private bubbles: { gain: GainNode; filter: BiquadFilterNode } | null = null;
    private mute = false;
    private mood: Mood = 'off';
    private levels = { music: 0, sound: 0 };
    private blip = 0;
    private indoors = 0;

    /** 第一次碰畫面時叫 */
    wake(): void {
        if (this.desk) {
            if (this.desk.ctx.state !== 'running') void this.desk.ctx.resume();
            return;
        }
        if (this.mute || !('AudioContext' in window)) return;
        let d: Desk;
        try {
            d = this.desk = new Desk(this.clips);
        } catch {
            // 喇叭被別的程式佔住、系統不給：沒聲音也要能玩
            this.mute = true;
            return;
        }
        this.songs = new Jukebox(d);
        this.garbage = new Truck(d);
        this.shower = new Rain(d);
        this.shower.fall(this.rainy);
        this.strain = d.loop('bandpass', 700, 4);
        void this.clips.ready.then(() => {
            this.sizzleGain = d.clipLoop('sizzle', SIZZLE_S);
            this.sizzle(this.sizzling);
        });
        this.bubbles = d.loop('bandpass', 520, 0.8);
        // 線繃緊的聲音
        this.creak = d.ctx.createOscillator();
        this.creak.type = 'sawtooth';
        const soft = d.ctx.createBiquadFilter();
        soft.type = 'bandpass';
        soft.frequency.value = 900;
        soft.Q.value = 2;
        this.creakGain = d.ctx.createGain();
        this.creakGain.gain.value = 0;
        this.creak.connect(soft).connect(this.creakGain).connect(d.sfx);
        this.creak.start();
        this.setLevels(this.levels.music, this.levels.sound);
        this.setMood(this.mood);
        void d.ctx.resume();
    }

    setLevels(music: number, sound: number): void {
        this.levels = { music, sound };
        if (!this.desk) return;
        const t = this.desk.now;
        // 聽起來的大小跟數值不是直線關係
        this.desk.music.gain.setTargetAtTime(music * music * 1.05, t, 0.05);
        this.desk.sfx.gain.setTargetAtTime(sound * sound * 1.1, t, 0.05);
    }

    setMood(mood: Mood): void {
        this.mood = mood;
        if (mood === 'off' || mood === 'match') this.garbage?.leave();
        this.songs?.play(mood);
    }

    /** 時間快到了，音樂變急 */
    hurry(on: boolean): void {
        this.songs?.hurry(on);
    }

    play(name: Sound): void {
        if (this.desk?.ctx.state === 'running') PLAY[name](this.desk);
    }

    /** 垃圾車來了 */
    truck(): void {
        if (this.desk?.ctx.state === 'running' && this.levels.sound) this.garbage!.come();
    }
    /** 垃圾車的音樂放到第幾秒；沒在放是 `null` */
    get truckAt(): number | null {
        return this.garbage?.at ?? null;
    }
    faceTruck(k: number): void {
        this.garbage?.face(k);
    }
    hushTruck(on: boolean): void {
        this.garbage?.hush(on);
    }

    /** 外面雨多大：0 沒下 → 1 最大。`hushed`：要專心聽別的，雨聲退到後面 */
    rain(amount: number, hushed: boolean): void {
        this.rainy = amount;
        this.shower?.fall(amount);
        this.shower?.hush(hushed);
    }

    /** 磅秤的數字在跳：`v` 0 剛開始 → 1 到了，越來越高 */
    count(v: number): void {
        if (this.desk?.ctx.state === 'running') this.desk.tone({ f: 520 + v * 760, dur: 0.035, gain: 0.12, type: 'triangle' });
    }

    /** 線多緊：0 沒聲音 → 1 快斷了 */
    tension(v: number): void {
        if (!this.desk || !this.creak || !this.creakGain || !this.strain) return;
        const t = this.desk.now;
        this.creak.frequency.setTargetAtTime(120 + v * 330, t, 0.03);
        this.creakGain.gain.setTargetAtTime(v > 0.35 ? (v - 0.35) * 0.16 : 0, t, 0.04);
        this.strain.gain.gain.setTargetAtTime(v * 0.05, t, 0.05);
        this.strain.filter.frequency.setTargetAtTime(500 + v * 1800, t, 0.05);
    }

    sizzle(v: number): void {
        this.sizzling = v;
        if (this.desk) this.sizzleGain?.gain.setTargetAtTime(v * 0.25, this.desk.now, 0.15);
    }

    /** 環境：打氣的水泡聲。`near` 坐在池邊 1、櫃台 0.4、標題 0.6 */
    ambience(near: number): void {
        this.indoors = near;
        if (this.desk) this.bubbles?.gain.gain.setTargetAtTime(near * 0.045, this.desk.now, 0.6);
    }

    /** 每一格叫一次：零星的水泡、雨一陣大一陣小 */
    tick(dt: number): void {
        this.shower?.tick(dt);
        if (!this.desk || this.indoors <= 0) return;
        this.blip -= dt;
        if (this.blip > 0) return;
        this.blip = 0.05 + Math.random() * 0.22;
        const f = 420 + Math.random() * 900;
        this.desk.tone({ f, to: f * 1.7, dur: 0.05 + Math.random() * 0.04, gain: 0.022 * this.indoors, pan: Math.random() * 1.6 - 0.8 });
    }

    /** 講話聲：聽得出是誰，聽不出講什麼 */
    speak(who: string, length: number): void {
        const d = this.desk;
        if (d?.ctx.state !== 'running') return;
        const [base, gap] = VOICES[who] ?? VOICES.him!;
        const pa = who === 'pa';
        const syllables = Math.min(pa ? 11 : 8, Math.max(2, Math.round(length * 0.7)));
        for (let i = 0; i < syllables; i++) {
            const at = i * gap * (0.9 + Math.random() * 0.25);
            const t = d.now + at;
            const f = base * (1 + (Math.random() - 0.45) * 0.24) * (i === syllables - 1 ? 0.86 : 1);
            const o = d.ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.setValueAtTime(f * 1.06, t);
            o.frequency.linearRampToValueAtTime(f * 0.94, t + gap);
            const env = d.env(t, gap * 0.95, pa ? 0.2 : 0.17, 0.012);
            for (const peak of VOWELS[Math.floor(Math.random() * VOWELS.length)]!) {
                const b = d.ctx.createBiquadFilter();
                b.type = 'bandpass';
                b.frequency.value = peak * (base > 220 ? 1.2 : 1);
                b.Q.value = pa ? 3 : 6;
                o.connect(b).connect(env);
            }
            d.out(env, d.sfx, 0, pa ? 0.8 : 0.12);
            o.start(t);
            o.stop(t + gap + 0.05);
        }
    }

    /** 廣播：叮咚叮咚，再一串聽不懂的 */
    announce(length: number): void {
        this.play('chime');
        window.setTimeout(() => this.speak('pa', length), 1500);
    }

    pause(on: boolean): void {
        if (!this.desk) return;
        if (on) void this.desk.ctx.suspend();
        else void this.desk.ctx.resume();
    }
}
