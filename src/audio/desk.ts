/** 混音台：音樂、音效、環境音三路，加一點鐵皮屋的回音 */
import type { ClipName, Clips } from './clips.ts';

export interface Tone {
    f: number;
    /** 滑到這個音高 */
    to?: number;
    at?: number;
    dur: number;
    type?: OscillatorType;
    gain?: number;
    attack?: number;
    /** 送多少進回音 */
    room?: number;
    pan?: number;
    bus?: GainNode;
}
export interface Hiss {
    f: number;
    to?: number;
    q?: number;
    type?: BiquadFilterType;
    at?: number;
    dur: number;
    gain?: number;
    attack?: number;
    room?: number;
    pan?: number;
    bus?: GainNode;
}

export interface Play {
    name: ClipName;
    at?: number;
    /** 放多快：越慢越低沉，聽起來東西越大 */
    rate?: number;
    gain?: number;
    room?: number;
    /** 只放中間一小段：從第幾秒、放多久 */
    from?: number;
    dur?: number;
}

/** 有人講話時音樂退到這麼小聲 */
const DUCK = 0.55;
const DUCK_S = 0.15;

const ROOM_S = 1.1;
/** 量出來的：預設音量時音樂約 −21 LUFS，跟一般手機遊戲差不多 */
const LOUD = 2.3;

export class Desk {
    readonly ctx: AudioContext;
    readonly music: GainNode;
    /** 音樂從天花板的喇叭放出來：坐在池邊聽起來悶一點、遠一點 */
    readonly speaker: BiquadFilterNode;
    readonly sfx: GainNode;
    readonly voice: GainNode;
    readonly room: ConvolverNode;
    private readonly duck: GainNode;
    readonly noise: AudioBuffer;
    private readonly clips: Clips;

    constructor(clips: Clips) {
        this.clips = clips;
        const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
        // 手機喇叭小：先整體推大，再用限幅器擋住，疊再多聲音也不會破
        const out = ctx.createGain();
        out.gain.value = LOUD;
        const glue = ctx.createDynamicsCompressor();
        glue.threshold.value = -14;
        glue.ratio.value = 3;
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -4;
        limit.knee.value = 0;
        limit.ratio.value = 20;
        limit.attack.value = 0.001;
        limit.release.value = 0.09;
        out.connect(glue).connect(limit).connect(ctx.destination);

        this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const n = this.noise.getChannelData(0);
        for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;

        this.sfx = ctx.createGain();
        this.sfx.connect(out);
        this.music = ctx.createGain();
        this.speaker = ctx.createBiquadFilter();
        this.speaker.type = 'lowpass';
        this.speaker.frequency.value = 9000;
        this.duck = ctx.createGain();
        this.speaker.connect(this.music);
        this.music.connect(this.duck).connect(out);
        this.voice = ctx.createGain();
        this.voice.connect(out);

        this.room = ctx.createConvolver();
        const len = Math.floor(ctx.sampleRate * ROOM_S);
        const ir = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
        }
        this.room.buffer = ir;
        const wet = ctx.createGain();
        wet.gain.value = 0.35;
        this.room.connect(wet).connect(this.sfx);
    }

    get now(): number {
        return this.ctx.currentTime;
    }

    /** 接到輸出：音量包絡、左右、回音 */
    out(gain: GainNode, bus: GainNode, pan: number, room: number): void {
        let node: AudioNode = gain;
        if (pan) {
            const p = this.ctx.createStereoPanner();
            p.pan.value = pan;
            gain.connect(p);
            node = p;
        }
        node.connect(bus);
        if (room) {
            const send = this.ctx.createGain();
            send.gain.value = room;
            node.connect(send).connect(this.room);
        }
    }

    env(at: number, dur: number, gain: number, attack: number): GainNode {
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.01, dur));
        return g;
    }

    tone({ f, to, at = 0, dur, type = 'sine', gain = 0.3, attack = 0.004, room = 0, pan = 0, bus = this.sfx }: Tone): void {
        const t = this.now + at;
        const o = this.ctx.createOscillator();
        o.type = type;
        o.frequency.setValueAtTime(f, t);
        if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
        const g = this.env(t, dur, gain, attack);
        o.connect(g);
        this.out(g, bus, pan, room);
        o.start(t);
        o.stop(t + dur + 0.05);
    }

    hiss({ f, to, q = 1, type = 'bandpass', at = 0, dur, gain = 0.3, attack = 0.003, room = 0, pan = 0, bus = this.sfx }: Hiss): void {
        const t = this.now + at;
        const s = this.ctx.createBufferSource();
        s.buffer = this.noise;
        s.loop = true;
        const b = this.ctx.createBiquadFilter();
        b.type = type;
        b.Q.value = q;
        b.frequency.setValueAtTime(f, t);
        if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
        const g = this.env(t, dur, gain, attack);
        s.connect(b).connect(g);
        this.out(g, bus, pan, room);
        s.start(t, Math.random() * 1.5);
        s.stop(t + dur + 0.05);
    }

    /** 錄好的聲音 */
    clip({ name, at = 0, rate = 1, gain = 0.5, room = 0, from = 0, dur }: Play): void {
        const c = this.clips.pick(name);
        if (!c) return;
        const t = this.now + at;
        const s = this.ctx.createBufferSource();
        s.buffer = c.sound;
        s.playbackRate.value = rate;
        const g = dur ? this.env(t, dur, gain, dur * 0.25) : this.ctx.createGain();
        if (!dur) g.gain.value = gain;
        s.connect(g);
        this.out(g, this.sfx, 0, room);
        s.start(t, c.lead + from);
        if (dur) s.stop(t + dur);
    }

    /** 人講話。`pa` 是從天花板的喇叭出來的。回傳停掉它的方法 */
    say(sound: AudioBuffer, pan: number, pa: boolean): () => void {
        const { ctx, now } = this;
        const s = ctx.createBufferSource();
        s.buffer = sound;
        const g = ctx.createGain();
        if (pa) {
            // 喇叭小：低音高音都出不來
            const low = ctx.createBiquadFilter();
            low.type = 'highpass';
            low.frequency.value = 420;
            const high = ctx.createBiquadFilter();
            high.type = 'lowpass';
            high.frequency.value = 3600;
            s.connect(low).connect(high).connect(g);
        } else s.connect(g);
        this.out(g, this.voice, pan, pa ? 0.7 : 0.1);
        this.duck.gain.cancelScheduledValues(now);
        this.duck.gain.setTargetAtTime(DUCK, now, DUCK_S);
        this.duck.gain.setTargetAtTime(1, now + sound.duration, DUCK_S * 2);
        s.start(now);
        return () => {
            const t = this.now;
            g.gain.setTargetAtTime(0, t, 0.03);
            this.duck.gain.cancelScheduledValues(t);
            this.duck.gain.setTargetAtTime(1, t, DUCK_S * 2);
            s.stop(t + 0.15);
        };
    }

    /** 錄好的聲音一直重複放，先不出聲 */
    clipLoop(name: ClipName, seconds: number): GainNode | null {
        const c = this.clips.pick(name);
        if (!c) return null;
        const s = this.ctx.createBufferSource();
        s.buffer = c.sound;
        s.loop = true;
        s.loopStart = c.lead + 0.1;
        s.loopEnd = s.loopStart + seconds;
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        s.connect(gain).connect(this.sfx);
        s.start(0, s.loopStart);
        return gain;
    }

    /** 一直響著、只改音量與頻率的聲音 */
    loop(type: BiquadFilterType, f: number, q: number): { gain: GainNode; filter: BiquadFilterNode } {
        const s = this.ctx.createBufferSource();
        s.buffer = this.noise;
        s.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.value = f;
        filter.Q.value = q;
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        s.connect(filter).connect(gain).connect(this.sfx);
        s.start();
        return { gain, filter };
    }
}

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** 'A4' → 440 */
export function pitch(name: string): number {
    const octave = Number(name.slice(-1));
    return 440 * Math.pow(2, (NAMES.indexOf(name.slice(0, -1)) - 9) / 12 + octave - 4);
}
