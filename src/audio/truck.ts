/** 垃圾車開到門口停一下再開走，放的是第五代單音版的〈少女的祈禱〉。曲子是公共財，聲音自己合成；速度、音高、音色照真車量的 */
import type { Desk } from './desk.ts';

/** 一格：三連音的一個音 */
const STEP_S = 0.248;
/** 真車晶片的音高，本來就有一點走音 */
const HZ: Readonly<Record<string, number>> = {
    B3: 242.3, Eb4: 311, Gb4: 367, Ab4: 413.5, A4: 437, B4: 486, Eb5: 623, E5: 660, Gb5: 733.5, Ab5: 825.3, A5: 869, Bb5: 917, B5: 972,
    Db6: 1101.7, Eb6: 1246, E6: 1320, Gb6: 1467, Ab6: 1650.7,
};
/** 音名，冒號後面是幾格，沒寫就是一格 */
const SONG = 'Ab4 B4 E5 Ab5 B5 E6 Ab6:3 Ab6:2 Gb6 Gb6:2 E6 E6 Eb6 Db6 Db6:3 B3 Eb4 Gb4 B4 Eb5 Gb5 Eb6:3 Eb6:2 Db6 Db6:2 B5 B5 A5 Ab5 Ab5:6 '
    + 'Ab4 B4 E5 Ab5 B5 E6 Ab6:3 Ab6:2 Gb6 Gb6:2 E6 E6 Eb6 Db6 Db6:3 Eb4 Gb4 A4 B4 Eb5 Gb5 Ab4 B4 E5 Ab5 B5 E6 B5 Bb5 B5 Ab6:2 Gb6 E6:7';
/** 按下去就一直弱下去：[幾秒, 幾分貝] */
const FADING = [[0.012, 1.5], [0.05, 0], [0.13, -2.5], [0.24, -4.3], [0.3, -5.6], [0.5, -7.2], [0.74, -9.3], [1.1, -12.5], [1.74, -16]] as const;
/** 起音、收音：太快會有「啪」一聲 */
const EDGE_S = 0.004;
/** 擴大機的交連電容：方波的平頂會斜下來 */
const DROOP_S = 0.002;
/** 開多快、離門口多近（公尺）；第幾秒停好、又開走；煞車跟起步各要幾秒 */
const DRIVE = { mps: 4.2, near: 6, stop: 7.4, go: 15.4, slow: 2.5, gather: 3 };
/** 開頭冒出來、最後開遠 */
const EASE_S = { in: 1.5, out: 3 };
const POINTS_PER_S = 20;
/** 平常多大聲；線在水裡、老闆在放蝦的時候退到後面 */
const LEVEL = { open: 0.13, hushed: 0.04 };
/** 店裡的音樂讓多少出來。兩首疊在一起會很吵 */
const DUCK = { open: 0.2, hushed: 0.7 };
const SOUND_MPS = 343;

export interface Beep { hz: number; at: number; dur: number }
export function melody(): Beep[] {
    let at = 0;
    return SONG.split(' ').map((s) => {
        const [name, steps = '1'] = s.split(':');
        const beep = { hz: HZ[name!]!, at, dur: Number(steps) * STEP_S };
        at += beep.dur;
        return beep;
    });
}

/** 開場 `t` 秒的時候離門口正中間幾公尺，還沒到是負的。聲音跟畫面都照這條走 */
export function route(t: number): number {
    const { mps, stop, go, slow, gather } = DRIVE;
    const [left, gone] = [stop - t, t - go];
    if (left > slow) return -mps * (left - slow / 2);
    if (left > 0) return (-mps * left * left) / slow / 2;
    if (gone < 0) return 0;
    return gone < gather ? (mps * gone * gone) / gather / 2 : mps * (gone - gather / 2);
}
/** 整趟幾秒：一首放完剛好開遠 */
export const TRIP_S = melody().reduce((s, b) => s + b.dur, 0) + 0.1;

export class Truck {
    private readonly d: Desk;
    private playing: { chip: OscillatorNode; level: GainNode; facing: GainNode; start: number; hushed: boolean } | null = null;

    constructor(d: Desk) {
        this.d = d;
    }

    /** 已經有一台在外面就不再來 */
    come(): void {
        if (this.playing) return;
        const { ctx } = this.d;
        const beeps = melody();
        const start = this.d.now + 0.05;
        const total = TRIP_S;

        const chip = ctx.createOscillator();
        chip.type = 'square';
        const env = ctx.createGain();
        env.gain.setValueAtTime(0, 0);
        for (const { hz, at, dur } of beeps) {
            const t = start + at;
            chip.frequency.setValueAtTime(hz, t);
            env.gain.setValueAtTime(0, t);
            let g = 0;
            for (const [s, db] of FADING) {
                if (s >= dur - EDGE_S) break;
                g = 10 ** (db / 20);
                env.gain.linearRampToValueAtTime(g, t + s);
            }
            env.gain.setValueAtTime(g, t + dur - EDGE_S);
            env.gain.linearRampToValueAtTime(0, t + dur);
        }

        const bend = (type: BiquadFilterType, f: number, q: number, gain = 0) => {
            const b = ctx.createBiquadFilter();
            b.type = type;
            b.frequency.value = f;
            b.Q.value = q;
            b.gain.value = gain;
            return b;
        };
        // 車頂的鐵喇叭：太低、太高的都出不來
        const horn = [
            ctx.createIIRFilter([1, -1], [1, -Math.exp(-1 / (DROOP_S * ctx.sampleRate))]),
            bend('highpass', 300, 0.6), bend('peaking', 1800, 0.9, 2.5), bend('lowpass', 6500, 0.6),
        ];

        const far = (t: number) => Math.hypot(route(t), DRIVE.near);
        const drive = (p: AudioParam, f: (t: number) => number) => {
            const n = Math.ceil(total * POINTS_PER_S);
            p.setValueCurveAtTime(Float32Array.from({ length: n }, (_, i) => f((i / (n - 1)) * total)), start, total);
        };
        // 開過來音高會高一點點，開走會低一點點
        const lag = ctx.createDelay(1);
        drive(lag.delayTime, (t) => far(t) / SOUND_MPS);
        const air = bend('lowpass', 2200, 0.5);
        drive(air.frequency, (t) => 2200 + 8000 * Math.exp(-(far(t) - DRIVE.near) / 25));
        const path = ctx.createGain();
        path.gain.value = 0;
        drive(path.gain, (t) => (DRIVE.near / far(t)) ** 0.75 * Math.min(1, t / EASE_S.in, (total - t) / EASE_S.out));
        // 從左邊還是右邊來，要看玩家面向哪裡
        const side = ctx.createStereoPanner();
        const across = ctx.createConstantSource();
        across.offset.value = 0;
        drive(across.offset, (t) => (0.45 * route(t)) / far(t));
        const facing = ctx.createGain();
        across.connect(facing).connect(side.pan);
        across.start(start);
        across.stop(start + total);
        const level = ctx.createGain();
        level.gain.value = LEVEL.open;

        [env, ...horn, lag, air, path, side, level].reduce<AudioNode>((from, to) => from.connect(to), chip);
        this.d.out(level, this.d.sfx, 0, 0.6);
        chip.start(start);
        chip.stop(start + total);
        const now = (this.playing = { chip, level, facing, start, hushed: false });
        chip.onended = () => {
            level.disconnect();
            if (this.playing !== now) return;
            this.playing = null;
            this.duck(1);
        };
        this.duck(DUCK.open);
    }

    /** 放到第幾秒；沒在放是 `null` */
    get at(): number | null {
        return this.playing && this.d.now - this.playing.start;
    }

    /** 玩家面向哪裡：1 看著門外（車子從左開到右）→ -1 背對著門 */
    face(k: number): void {
        this.playing?.facing.gain.setTargetAtTime(k, this.d.now, 0.1);
    }

    /** 眼睛在浮標上的時候退到後面 */
    hush(on: boolean): void {
        if (!this.playing || this.playing.hushed === on) return;
        this.playing.hushed = on;
        this.playing.level.gain.setTargetAtTime(on ? LEVEL.hushed : LEVEL.open, this.d.now, 0.25);
        this.duck(on ? DUCK.hushed : DUCK.open);
    }

    /** 停電、比賽這些要安靜的場合：馬上收掉 */
    leave(): void {
        const p = this.playing;
        if (!p) return;
        p.level.gain.cancelScheduledValues(this.d.now);
        p.level.gain.setTargetAtTime(0, this.d.now, 0.2);
        p.chip.stop(this.d.now + 1.2);
        this.playing = null;
        this.duck(1);
    }

    private duck(to: number): void {
        this.d.duck.gain.setTargetAtTime(to, this.d.now, 0.6);
    }
}
