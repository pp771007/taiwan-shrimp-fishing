/**
 * 店裡放的音樂：電子琴帶節奏盒的那卡西味道，兩首原創小曲輪流放。
 * 旋律一格是半拍，`-` 是延長、`.` 是休息。
 */
import { pitch, type Desk } from './desk.ts';

interface Tune {
    bpm: number;
    parts: Record<string, { chords: string; melody: string }>;
    form: string;
}

const CHACHA: Tune = {
    bpm: 112,
    form: 'AABA',
    parts: {
        A: {
            chords: 'Am Am Dm Am F G E7 Am',
            melody: `A4 . C5 D5 E5 - D5 C5 | A4 - G4 A4 C5 - - . | D5 . F5 E5 D5 - C5 A4 | C5 - D5 C5 A4 - - . |
                     A4 . C5 D5 F5 - E5 D5 | D5 - B4 D5 G5 - E5 D5 | E5 - D5 B4 G#4 - B4 D5 | C5 B4 A4 - - - . .`,
        },
        B: {
            chords: 'C G Am Em F Dm E7 E7',
            melody: `E5 - - G5 A5 - G5 E5 | D5 - - E5 G5 - E5 D5 | C5 - D5 E5 A5 - G5 E5 | G5 - E5 D5 E5 - - . |
                     F5 - - A5 C6 - A5 F5 | D5 - F5 A5 G5 - F5 D5 | E5 - G#5 B5 D6 - B5 G#5 | E5 - - - D5 C5 B4 G#4`,
        },
    },
};
const BOSSA: Tune = {
    bpm: 98,
    form: 'AABA',
    parts: {
        A: {
            chords: 'C Am F G C Am Dm G',
            melody: `G4 - A4 C5 E5 - D5 C5 | A4 - - C5 E5 - - . | F5 - E5 D5 C5 - A4 - | G4 - A4 B4 D5 - - . |
                     E5 - G5 E5 D5 - C5 D5 | E5 - D5 C5 A4 - - . | D5 - F5 E5 D5 - C5 A4 | B4 - A4 G4 C5 - - .`,
        },
        B: {
            chords: 'F Em Dm C F Em Dm G',
            melody: `A5 - G5 F5 C5 - F5 - | G5 - F5 E5 B4 - E5 - | F5 - E5 D5 A4 - D5 - | E5 - - - G4 A4 C5 D5 |
                     A5 - G5 F5 C5 - F5 A5 | G5 - - E5 B4 - E5 G5 | F5 - E5 D5 F5 - A5 - | G5 - - - D5 - B4 -`,
        },
    },
};

const CHORDS: Record<string, readonly string[]> = {
    Am: ['A2', 'A3', 'C4', 'E4'], Dm: ['D2', 'A3', 'D4', 'F4'], Em: ['E2', 'G3', 'B3', 'E4'], E7: ['E2', 'G#3', 'B3', 'D4'],
    C: ['C2', 'G3', 'C4', 'E4'], F: ['F2', 'A3', 'C4', 'F4'], G: ['G2', 'G3', 'B3', 'D4'],
};

const STEPS = 8;
const AHEAD_S = 0.45;
const EVERY_MS = 120;

interface Note {
    f: number;
    len: number;
}

/** 攤平成一格一格：每格要彈什麼、和弦是哪個 */
function flatten(t: Tune): { notes: (Note | null)[]; chords: string[] } {
    const notes: (Note | null)[] = [];
    const chords: string[] = [];
    for (const name of t.form) {
        const part = t.parts[name]!;
        chords.push(...part.chords.split(' '));
        for (const cell of part.melody.replace(/\|/g, ' ').trim().split(/\s+/)) {
            const last = notes.findLast((n) => n !== null);
            if (cell === '-') {
                if (last) last.len++;
                notes.push(null);
            } else notes.push(cell === '.' ? null : { f: pitch(cell), len: 1 });
        }
    }
    return { notes, chords };
}

export type Mood = 'lobby' | 'pool' | 'match' | 'off';

export class Band {
    private readonly d: Desk;
    private readonly organ: PeriodicWave;
    private readonly tunes = [CHACHA, BOSSA].map((t) => ({ bpm: t.bpm, ...flatten(t) }));
    private which = 0;
    private step = 0;
    private next = 0;
    private timer = 0;
    private mood: Mood = 'off';

    constructor(d: Desk) {
        this.d = d;
        // 拉桿風琴：基頻低一個八度，疊上 8'、5⅓'、4'、2⅔'、2'
        const real = new Float32Array(17);
        const imag = new Float32Array(17);
        for (const [i, v] of [[1, 0.35], [2, 1], [3, 0.42], [4, 0.6], [6, 0.24], [8, 0.3], [16, 0.08]] as const) imag[i] = v;
        this.organ = d.ctx.createPeriodicWave(real, imag);
    }

    play(mood: Mood): void {
        if (mood === this.mood) return;
        const was = this.mood;
        this.mood = mood;
        const { speaker, ctx } = this.d;
        speaker.frequency.setTargetAtTime(mood === 'pool' ? 2300 : 9000, ctx.currentTime, 0.4);
        if (mood === 'off') {
            window.clearInterval(this.timer);
            return;
        }
        if (mood === 'match' || was === 'match') {
            this.which = 0;
            this.step = 0;
        }
        if (was === 'off') {
            this.next = ctx.currentTime + 0.15;
            this.timer = window.setInterval(() => this.fill(), EVERY_MS);
        }
    }

    private fill(): void {
        const { ctx } = this.d;
        if (ctx.state !== 'running') return;
        // 分頁被凍住再回來，落後太多就從現在接
        if (this.next < ctx.currentTime - 0.3) this.next = ctx.currentTime + 0.05;
        while (this.next < ctx.currentTime + AHEAD_S) {
            const tune = this.tunes[this.which]!;
            const beat = 30 / (this.mood === 'match' ? 138 : tune.bpm);
            this.cell(tune, this.step, this.next, beat);
            this.next += beat;
            if (++this.step >= tune.notes.length) {
                this.step = 0;
                if (this.mood !== 'match') this.which = (this.which + 1) % this.tunes.length;
            }
        }
    }

    private cell(tune: { notes: (Note | null)[]; chords: string[] }, step: number, at: number, beat: number): void {
        const s = step % STEPS;
        const chord = CHORDS[tune.chords[Math.floor(step / STEPS)]!]!;
        const note = tune.notes[step];
        // 第二次的 A 段高八度、副旋律輕一點，才不會整首都一樣厚
        const chorus = Math.floor(step / (STEPS * 8));
        if (note) this.lead(note.f * (chorus === 1 ? 2 : 1), at, note.len * beat, chorus === 1 ? 0.055 : 0.085);
        const root = pitch(chord[0]!);
        if (s === 0) this.strings(chord.slice(1), at, beat * STEPS);
        if (s === 0) this.bass(root, at, beat * 2.6);
        if (s === 3) this.bass(root * 1.5, at, beat * 0.9);
        if (s === 4) this.bass(root * 2, at, beat * 1.8);
        if (s === 6 && this.mood === 'match') this.bass(root * 1.5, at, beat);
        if (s === 2 || s === 6 || s === 7) for (const n of chord.slice(1)) this.stab(pitch(n), at, beat * (s === 7 ? 0.7 : 0.9));
        this.drums(s, at);
    }

    private lead(f: number, at: number, dur: number, gain: number): void {
        const { ctx, speaker } = this.d;
        const o = ctx.createOscillator();
        o.setPeriodicWave(this.organ);
        // 從下面一點滑上去，電子琴師傅的習慣
        o.frequency.setValueAtTime((f / 2) * 0.955, at);
        o.frequency.exponentialRampToValueAtTime(f / 2, at + 0.055);
        const vib = ctx.createOscillator();
        vib.frequency.value = 6.1;
        const depth = ctx.createGain();
        depth.gain.setValueAtTime(0, at);
        depth.gain.linearRampToValueAtTime(f * 0.0042, at + 0.26);
        vib.connect(depth).connect(o.frequency);
        const g = ctx.createGain();
        const end = at + dur * 0.93;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(gain, at + 0.012);
        g.gain.setValueAtTime(gain, Math.max(at + 0.02, end - 0.04));
        g.gain.linearRampToValueAtTime(0, end);
        o.connect(g).connect(speaker);
        const send = ctx.createGain();
        send.gain.value = 0.25;
        g.connect(send).connect(this.d.room);
        for (const n of [o, vib]) {
            n.start(at);
            n.stop(end + 0.03);
        }
    }

    /** 電子琴的弦樂鍵：整小節墊著，旋律換氣的時候才不會整個空掉 */
    private strings(names: readonly string[], at: number, dur: number): void {
        const { ctx, speaker } = this.d;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.02, at + 0.18);
        g.gain.setValueAtTime(0.02, at + dur - 0.05);
        g.gain.linearRampToValueAtTime(0, at + dur + 0.22);
        const soft = ctx.createBiquadFilter();
        soft.type = 'lowpass';
        soft.frequency.value = 1500;
        soft.connect(g).connect(speaker);
        for (const n of names) for (const off of [-6, 7]) {
            const o = ctx.createOscillator();
            o.type = 'sawtooth';
            o.frequency.value = pitch(n);
            o.detune.value = off;
            o.connect(soft);
            o.start(at);
            o.stop(at + dur + 0.25);
        }
    }

    private stab(f: number, at: number, dur: number): void {
        const { ctx, speaker } = this.d;
        const o = ctx.createOscillator();
        o.setPeriodicWave(this.organ);
        o.frequency.value = f / 2;
        const g = this.d.env(at, dur, 0.022, 0.008);
        o.connect(g).connect(speaker);
        o.start(at);
        o.stop(at + dur + 0.05);
    }

    private bass(f: number, at: number, dur: number): void {
        const { ctx, speaker } = this.d;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        const g = this.d.env(at, dur, 0.2, 0.008);
        o.connect(g).connect(speaker);
        o.start(at);
        o.stop(at + dur + 0.05);
    }

    /** 節奏盒 */
    private drums(s: number, at: number): void {
        const { d } = this;
        const when = at - d.now;
        const bus = this.d.speaker as unknown as GainNode;
        const hard = this.mood === 'match';
        d.hiss({ f: 7800, q: 0.8, type: 'highpass', at: when, dur: s % 2 ? 0.035 : 0.055, gain: s % 2 ? 0.02 : 0.032, bus });
        if (s === 0 || s === 4 || (hard && s === 3)) d.tone({ f: 128, to: 46, at: when, dur: 0.17, gain: 0.24, bus });
        if (s === 2 || (hard && s === 6)) d.hiss({ f: 1900, q: 0.7, at: when, dur: 0.12, gain: 0.07, bus });
        if (s === 6 || s === 7) d.tone({ f: s === 6 ? 330 : 420, to: 260, at: when, dur: 0.09, gain: 0.07, type: 'triangle', bus });
        if (s === 3) d.tone({ f: 1750, at: when, dur: 0.03, gain: 0.03, type: 'square', bus });
    }
}
