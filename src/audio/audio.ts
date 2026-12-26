/** 遊戲裡所有的聲音。瀏覽器要玩家碰過畫面才准出聲，`wake()` 之前的呼叫都安靜略過 */
import { Desk, pitch } from './desk.ts';
import { Jukebox, type Mood } from './music.ts';

export type Sound =
    | 'tap' | 'open' | 'close' | 'deny' | 'buy' | 'coins' | 'equip' | 'sit'
    | 'cast' | 'splash' | 'plop' | 'jig' | 'nibble' | 'fake' | 'carry' | 'take' | 'second' | 'dive' | 'spook'
    | 'hook' | 'flick' | 'burst' | 'slip' | 'reel' | 'tangle' | 'claw' | 'stow'
    | 'land' | 'double' | 'fresh' | 'rank' | 'king' | 'omen'
    | 'gift' | 'drink' | 'flip' | 'done' | 'burnt' | 'scrub' | 'scale'
    | 'chime' | 'bell' | 'powerOff' | 'powerOn' | 'whistle';

const arp = (d: Desk, notes: string, gap: number, gain: number, dur: number, type: OscillatorType = 'triangle') =>
    notes.split(' ').forEach((n, i) => d.tone({ f: pitch(n), at: i * gap, dur, gain, type, room: 0.35 }));

/** 水聲：下墜的短音加一點噴濺 */
const water = (d: Desk, size: number, gain: number) => {
    d.tone({ f: 520 / size, to: 150 / size, dur: 0.13 * size, gain: gain * 0.7, room: 0.25 });
    d.hiss({ f: 1500, to: 520, q: 0.7, dur: 0.2 * size, gain: gain * 0.6, room: 0.3 });
    for (let i = 0; i < 3; i++) d.tone({ f: 700 + Math.random() * 700, to: 1300 + Math.random() * 700, at: 0.06 + i * 0.05 * size, dur: 0.045, gain: gain * 0.16 });
};

const PLAY: Record<Sound, (d: Desk) => void> = {
    tap: (d) => {
        d.tone({ f: 760, to: 520, dur: 0.05, gain: 0.16, type: 'triangle' });
        d.hiss({ f: 3200, q: 1.4, dur: 0.02, gain: 0.07 });
    },
    open: (d) => d.hiss({ f: 1400, to: 4200, q: 0.6, dur: 0.16, gain: 0.12, attack: 0.05 }),
    close: (d) => d.hiss({ f: 3600, to: 1200, q: 0.6, dur: 0.13, gain: 0.1, attack: 0.03 }),
    deny: (d) => {
        d.tone({ f: 196, dur: 0.1, gain: 0.16, type: 'square' });
        d.tone({ f: 156, at: 0.11, dur: 0.15, gain: 0.16, type: 'square' });
    },
    buy: (d) => {
        d.hiss({ f: 5200, q: 2, dur: 0.05, gain: 0.16 });
        d.tone({ f: 1568, at: 0.05, dur: 0.5, gain: 0.14, room: 0.3 });
        d.tone({ f: 2093, at: 0.09, dur: 0.55, gain: 0.12, room: 0.3 });
    },
    coins: (d) => {
        for (let i = 0; i < 7; i++) d.tone({ f: 2100 + Math.random() * 1500, at: i * 0.055 + Math.random() * 0.02, dur: 0.13, gain: 0.085, type: 'triangle', room: 0.2 });
    },
    equip: (d) => {
        d.tone({ f: 420, to: 880, dur: 0.09, gain: 0.14, type: 'triangle' });
        d.hiss({ f: 2600, q: 3, at: 0.07, dur: 0.05, gain: 0.14 });
    },
    sit: (d) => {
        d.tone({ f: 150, to: 82, dur: 0.12, gain: 0.3 });
        d.hiss({ f: 700, to: 1500, q: 2.2, at: 0.05, dur: 0.12, gain: 0.08 });
    },
    cast: (d) => d.hiss({ f: 500, to: 2600, q: 1.2, dur: 0.26, gain: 0.5, attack: 0.09 }),
    splash: (d) => water(d, 1, 0.42),
    plop: (d) => water(d, 0.8 + Math.random() * 0.5, 0.13),
    jig: (d) => d.tone({ f: 880, to: 420, dur: 0.07, gain: 0.14, room: 0.2 }),
    nibble: (d) => {
        for (const at of [0, 0.09, 0.2]) d.tone({ f: 1050 + Math.random() * 160, to: 760, at, dur: 0.05, gain: 0.2, type: 'triangle', room: 0.12 });
    },
    fake: (d) => d.tone({ f: 620, to: 340, dur: 0.12, gain: 0.17, room: 0.15 }),
    carry: (d) => d.hiss({ f: 480, to: 900, q: 2, dur: 0.5, gain: 0.4, attack: 0.2 }),
    take: (d) => {
        d.tone({ f: 360, to: 130, dur: 0.42, gain: 0.34, attack: 0.02, room: 0.25 });
        d.tone({ f: 180, to: 70, dur: 0.5, gain: 0.26, attack: 0.03 });
    },
    second: (d) => {
        d.tone({ f: 400, to: 190, dur: 0.28, gain: 0.26, room: 0.25 });
        d.tone({ f: 1320, at: 0.1, dur: 0.16, gain: 0.09, type: 'triangle' });
    },
    dive: (d) => {
        d.tone({ f: 420, to: 60, dur: 0.6, gain: 0.34, room: 0.25 });
        d.hiss({ f: 900, to: 260, q: 1.2, dur: 0.5, gain: 0.16 });
    },
    spook: (d) => {
        d.hiss({ f: 900, to: 2600, q: 1, dur: 0.22, gain: 0.42 });
        d.tone({ f: 420, to: 760, dur: 0.1, gain: 0.1, type: 'triangle' });
    },
    hook: (d) => {
        d.tone({ f: 260, to: 1250, dur: 0.12, gain: 0.2, type: 'sawtooth' });
        water(d, 1.15, 0.4);
    },
    flick: (d) => {
        for (let i = 0; i < 4; i++) d.hiss({ f: 1100 + Math.random() * 900, to: 500, q: 0.8, at: i * 0.075, dur: 0.075, gain: 0.26, room: 0.15 });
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
    claw: (d) => {
        d.tone({ f: 1500, to: 700, dur: 0.07, gain: 0.22, type: 'square' });
        d.hiss({ f: 3800, q: 2, dur: 0.05, gain: 0.3 });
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
    fresh: (d) => arp(d, 'E6 G6 B6 E7', 0.07, 0.08, 0.5, 'sine'),
    rank: (d) => {
        for (const [n, at, dur] of [['G4', 0, 0.16], ['G4', 0.17, 0.09], ['G4', 0.27, 0.09], ['C5', 0.38, 0.32], ['E5', 0.38, 0.32], ['G5', 0.72, 0.8], ['E5', 0.72, 0.8], ['C5', 0.72, 0.8]] as const) d.tone({ f: pitch(n), at, dur, gain: 0.13, type: 'sawtooth', attack: 0.015, room: 0.4 });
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
    drink: (d) => {
        d.hiss({ f: 5200, to: 2600, q: 0.7, dur: 0.28, gain: 0.26 });
        for (let i = 0; i < 3; i++) d.tone({ f: 260 + i * 34, to: 150 + i * 30, at: 0.42 + i * 0.2, dur: 0.13, gain: 0.26 });
    },
    flip: (d) => {
        d.hiss({ f: 2400, to: 4200, q: 0.8, dur: 0.26, gain: 0.22 });
        d.tone({ f: 300, to: 520, dur: 0.09, gain: 0.12, type: 'triangle' });
    },
    done: (d) => arp(d, 'C5 G5', 0.09, 0.16, 0.3),
    burnt: (d) => {
        d.hiss({ f: 900, to: 300, q: 0.7, dur: 0.6, gain: 0.2 });
        d.tone({ f: 233, to: 140, dur: 0.4, gain: 0.14, type: 'triangle' });
    },
    scrub: (d) => d.hiss({ f: 1500 + Math.random() * 900, q: 0.9, dur: 0.11, gain: 0.34, attack: 0.02 }),
    scale: (d) => {
        d.tone({ f: 1960, dur: 0.07, gain: 0.09, type: 'square' });
        d.tone({ f: 1960, at: 0.12, dur: 0.1, gain: 0.09, type: 'square' });
    },
    chime: (d) => ['E5', 'C5', 'D5', 'G4'].forEach((n, i) => {
        for (const [m, g] of [[1, 0.16], [2.01, 0.05], [3.0, 0.025]] as const) d.tone({ f: pitch(n) * m, at: i * 0.34, dur: 0.95, gain: g, room: 0.7 });
    }),
    bell: (d) => {
        for (let i = 0; i < 12; i++) d.tone({ f: i % 2 ? 1480 : 1245, at: i * 0.055, dur: 0.12, gain: 0.12, type: 'triangle', room: 0.4 });
    },
    powerOff: (d) => {
        d.tone({ f: 210, to: 32, dur: 0.9, gain: 0.3, type: 'sawtooth' });
        d.hiss({ f: 700, q: 2, dur: 0.05, gain: 0.5 });
    },
    powerOn: (d) => {
        for (const at of [0, 0.16, 0.24, 0.5]) d.hiss({ f: 2600, q: 5, at, dur: 0.035, gain: 0.3 });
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

export class Audio {
    private desk: Desk | null = null;
    private songs: Jukebox | null = null;
    private strain: { gain: GainNode; filter: BiquadFilterNode } | null = null;
    private creak: OscillatorNode | null = null;
    private creakGain: GainNode | null = null;
    private sizzleLoop: { gain: GainNode; filter: BiquadFilterNode } | null = null;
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
            d = this.desk = new Desk();
        } catch {
            // 喇叭被別的程式佔住、系統不給：沒聲音也要能玩
            this.mute = true;
            return;
        }
        this.songs = new Jukebox(d);
        this.strain = d.loop('bandpass', 700, 4);
        this.sizzleLoop = d.loop('highpass', 3200, 0.6);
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
        this.songs?.play(mood);
    }

    play(name: Sound): void {
        if (this.desk?.ctx.state === 'running') PLAY[name](this.desk);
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
        if (this.desk) this.sizzleLoop?.gain.gain.setTargetAtTime(v * 0.1, this.desk.now, 0.15);
    }

    /** 環境：打氣的水泡聲。`near` 坐在池邊 1、櫃台 0.4、標題 0.6 */
    ambience(near: number): void {
        this.indoors = near;
        if (this.desk) this.bubbles?.gain.gain.setTargetAtTime(near * 0.045, this.desk.now, 0.6);
    }

    /** 每一格叫一次：零星的水泡 */
    tick(dt: number): void {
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
