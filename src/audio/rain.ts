/**
 * 雨聲：沙沙的一片，聽不到一滴一滴敲鐵皮。幾千顆細細的雨滴疊在一起就是雨聲；音色照四段純雨聲實錄量的。
 * 第一次下雨的時候在背景算好兩段，之後只是重複放，不會每一格都在算
 */
import type { Desk } from './desk.ts';

/** 太低的取樣率會少掉沙沙的那一層 */
const RATE = 32000;
/** 四段純雨聲實錄平均：每三分之二個八度多大聲（分貝） */
const SOFT: readonly (readonly [number, number])[] = [
    [100, -20], [160, -16.6], [250, -13.1], [400, -10.5], [630, -8.8], [1000, -7.7], [1600, -8.4], [2500, -9.5], [4000, -10.7], [6300, -12.5], [10000, -14], [14000, -16.1],
];
/** 一滴裡有幾個音：多才沙沙的，少會聽到一個調子 */
const GRAINS = 14;
const KERNEL_S = 0.08;
/** 前面這段尾巴還沒疊滿，不放 */
const LEAD_S = 0.25;
/**
 * 兩層：遠的一大片、近一點細細的。`each`：一秒幾滴，`decay`：一滴響多久，`rms`：多大聲。
 * 兩段不一樣長，疊起來要很久才會重複
 */
const LAYERS = {
    near: { secs: 9.7, each: 1500, decay: 0.0022, rms: 0.0045 },
    far: { secs: 7.3, each: 6000, decay: 0.004, rms: 0.0095 },
} as const;
type Layer = keyof typeof LAYERS;
/** 眼睛在浮標上、停電、鎮店蝦靠近的時候退到後面 */
const HUSHED = 0.6;
/** 一陣大一陣小：幾秒換一次、差多少 */
const GUST = { every: [2, 6], depth: 0.22 } as const;

/** 一滴雨的聲音，很短 */
function drop(decay: number): Float32Array<ArrayBuffer> {
    const out = new Float32Array(Math.round(KERNEL_S * RATE));
    for (const [hz, db] of SOFT) {
        const band = new Float32Array(out.length);
        for (let i = 0; i < GRAINS; i++) {
            const step = (2 * Math.PI * hz * 2 ** (((i + Math.random()) / GRAINS - 0.5) * (2 / 3))) / RATE;
            // 低的音響得久一點
            const long = decay * (1 + 700 / hz) * RATE;
            const keep = Math.exp(-1 / long);
            const phase = Math.random() * 2 * Math.PI;
            // 前兩點推出後面每一點，不用每點都算 sin
            let a = Math.sin(phase - step) / keep;
            let b = Math.sin(phase);
            const turn = 2 * keep * Math.cos(step);
            const fade = keep * keep;
            // 小到聽不見就不用再算
            const till = Math.min(out.length, Math.ceil(long * 8));
            for (let n = 0; n < till; n++) {
                band[n]! += b;
                const next = turn * b - fade * a;
                a = b;
                b = next;
            }
        }
        // 幾個音湊在一起有時會互相抵消，照量到的大小補回來
        const loud = 10 ** (db / 20) / Math.sqrt(band.reduce((sum, v) => sum + v * v, 0));
        for (let n = 0; n < out.length; n++) out[n]! += band[n]! * loud;
    }
    return out;
}

/** 讓畫面先畫一格：慢的手機一口氣算完會頓 */
const breath = () => new Promise<void>((go) => setTimeout(go, 20));

/** 算好一層，頭尾接得起來。疊水滴是瀏覽器在別的執行緒做的，主畫面不會頓 */
export async function bake(layer: Layer): Promise<AudioBuffer> {
    const { secs, each, decay, rms } = LAYERS[layer];
    const off = new OfflineAudioContext(2, Math.round((LEAD_S + secs) * RATE), RATE);
    const drops = off.createBuffer(2, Math.round(secs * RATE), RATE);
    const grain = off.createBuffer(2, Math.round(KERNEL_S * RATE), RATE);
    for (let c = 0; c < 2; c++) {
        const d = drops.getChannelData(c);
        for (let i = each * secs; i > 0; i--) {
            // 大小差不多才沙沙的，有特別大的就會一顆一顆敲
            const size = 0.5 + Math.random() * 0.5;
            d[Math.floor(Math.random() * d.length)]! += Math.random() < 0.5 ? size : -size;
        }
        await breath();
        grain.copyToChannel(drop(decay), c);
        await breath();
    }
    // 有些滴剛好在中間，兩邊都聽得到
    const [left, right] = [drops.getChannelData(0), drops.getChannelData(1)];
    for (let i = 0; i < left.length; i++) {
        const [l, r] = [left[i]!, right[i]!];
        if (!l && !r) continue;
        left[i] = l + r * 0.3;
        right[i] = r + l * 0.3;
    }
    const src = off.createBufferSource();
    src.buffer = drops;
    src.loop = true;
    const ring = off.createConvolver();
    ring.normalize = false;
    ring.buffer = grain;
    src.connect(ring).connect(off.destination);
    src.start();
    const sound = await off.startRendering();
    // 每次敲出來的音色不一樣，音量要一樣。跳著量就夠了
    const wave = sound.getChannelData(0);
    let sum = 0;
    let n = 0;
    for (let i = Math.round(LEAD_S * RATE); i < wave.length; i += 7, n++) sum += wave[i]! ** 2;
    levels.set(sound, rms / Math.sqrt(sum / n));
    return sound;
}
/** 算好的那段要乘多少才是該有的音量 */
const levels = new WeakMap<AudioBuffer, number>();

/** 雨多大的時候兩層各開多少：小雨細細的，大了後面那一大片才上來 */
export const blend = (rain: number): Record<Layer, number> => ({ near: Math.min(1, rain * 1.6), far: rain ** 1.3 });

export class Rain {
    private readonly d: Desk;
    private readonly sounds: Partial<Record<Layer, AudioBuffer>> = {};
    private baking = false;
    private playing: { level: GainNode; gains: Record<Layer, GainNode>; srcs: AudioBufferSourceNode[] } | null = null;
    private amount = 0;
    private hushed = false;
    private gustIn = 0;

    constructor(d: Desk) {
        this.d = d;
    }

    /** 雨現在多大，隨時可以叫 */
    fall(amount: number): void {
        if (amount === this.amount) return;
        this.amount = amount;
        if (amount > 0 && !this.playing) void this.start();
        else if (amount <= 0) this.stop();
        else this.mix();
    }

    hush(on: boolean): void {
        if (on === this.hushed) return;
        this.hushed = on;
        this.swell();
    }

    tick(dt: number): void {
        if (!this.playing || (this.gustIn -= dt) > 0) return;
        this.gustIn = GUST.every[0] + Math.random() * (GUST.every[1] - GUST.every[0]);
        this.swell();
    }

    private swell(): void {
        this.playing?.level.gain.setTargetAtTime((this.hushed ? HUSHED : 1) * (1 - Math.random() * GUST.depth), this.d.now, 0.9);
    }

    private mix(): void {
        const p = this.playing;
        if (!p) return;
        const open = blend(this.amount);
        for (const layer of Object.keys(LAYERS) as Layer[]) p.gains[layer].gain.setTargetAtTime(open[layer] * levels.get(this.sounds[layer]!)!, this.d.now, 0.5);
    }

    private async start(): Promise<void> {
        if (this.baking) return;
        this.baking = true;
        try {
            for (const layer of Object.keys(LAYERS) as Layer[]) this.sounds[layer] ??= await bake(layer);
        } catch {
            // 這台算不出來：只看得到雨，照樣玩
            return;
        }
        this.baking = false;
        // 算好的時候雨已經停了
        if (this.amount <= 0 || this.playing) return;
        const { ctx } = this.d;
        const level = ctx.createGain();
        level.gain.value = this.hushed ? HUSHED : 1;
        level.connect(this.d.sfx);
        const srcs: AudioBufferSourceNode[] = [];
        const play = (layer: Layer): GainNode => {
            const src = ctx.createBufferSource();
            src.buffer = this.sounds[layer]!;
            src.loop = true;
            src.loopStart = LEAD_S;
            src.loopEnd = LEAD_S + LAYERS[layer].secs;
            const gain = ctx.createGain();
            gain.gain.value = 0;
            src.connect(gain).connect(level);
            src.start(0, LEAD_S + Math.random() * LAYERS[layer].secs);
            srcs.push(src);
            return gain;
        };
        this.playing = { level, gains: { near: play('near'), far: play('far') }, srcs };
        this.mix();
    }

    private stop(): void {
        const p = this.playing;
        if (!p) return;
        this.playing = null;
        p.level.gain.setTargetAtTime(0, this.d.now, 0.4);
        for (const s of p.srcs) s.stop(this.d.now + 2.5);
        p.srcs[0]!.onended = () => p.level.disconnect();
    }
}
