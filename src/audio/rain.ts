/**
 * 雨打在鐵皮屋頂上。每一滴是鐵皮被敲一下，幾千滴疊在一起就是雨聲；音色、左右、疏密照真的鐵皮屋錄音量的。
 * 第一次下雨的時候在背景算好兩段，之後只是重複放，不會每一格都在算
 */
import type { Desk } from './desk.ts';

/** 雨聲 8 kHz 以上幾乎沒有東西，用低一點的取樣率省一半 */
const RATE = 24000;
/** 三段鐵皮屋實錄平均：每三分之一個八度多大聲（分貝） */
const TIN: readonly (readonly [number, number])[] = [
    [100, -18], [125, -16], [160, -14], [200, -12], [250, -13], [315, -12], [400, -13], [500, -12.5], [630, -11.3], [800, -12], [1000, -12.2],
    [1250, -11.3], [1600, -11.8], [2000, -13], [2500, -14.3], [3150, -17.3], [4000, -19.5], [5000, -23], [6300, -23.7], [8000, -28],
];
/** 鐵皮一敲，一段裡有幾個音在響 */
const RINGS = 6;
const KERNEL_S = 0.16;
/** 前面這段尾巴還沒疊滿，不放 */
const LEAD_S = 0.25;
/**
 * 兩層：聽得出一滴一滴的、整片的。`each`：一秒幾滴，`decay`：敲一下響多久，`rms`：多大聲。
 * 兩段不一樣長，疊起來要很久才會重複
 */
const LAYERS = {
    patter: { secs: 9.7, each: 26, decay: 0.022, rms: 0.0075 },
    roar: { secs: 7.3, each: 2600, decay: 0.009, rms: 0.0135 },
} as const;
type Layer = keyof typeof LAYERS;
/** 眼睛在浮標上、停電、鎮店蝦靠近的時候退到後面 */
const HUSHED = 0.6;
/** 一陣大一陣小：幾秒換一次、差多少 */
const GUST = { every: [2, 6], depth: 0.22 } as const;

/** 鐵皮被敲一下的聲音 */
function knock(decay: number): Float32Array<ArrayBuffer> {
    const out = new Float32Array(Math.round(KERNEL_S * RATE));
    for (const [hz, db] of TIN) {
        const loud = 10 ** (db / 20);
        for (let i = 0; i < RINGS; i++) {
            const step = (2 * Math.PI * hz * 2 ** ((i + Math.random()) / RINGS / 3 - 1 / 6)) / RATE;
            // 高的音先停
            const long = decay * (400 / (hz + 400) + 0.6) * RATE;
            const keep = Math.exp(-1 / long);
            const phase = Math.random() * 2 * Math.PI;
            // 前兩點推出後面每一點，不用每點都算 sin。響得短的，同樣的音量要敲大力一點
            const amp = loud * Math.sqrt(1 - keep * keep);
            let a = (amp * Math.sin(phase - step)) / keep;
            let b = amp * Math.sin(phase);
            const turn = 2 * keep * Math.cos(step);
            const drop = keep * keep;
            // 小到聽不見就不用再算
            const till = Math.min(out.length, Math.ceil(long * 8));
            for (let n = 0; n < till; n++) {
                out[n]! += b;
                const next = turn * b - drop * a;
                a = b;
                b = next;
            }
        }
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
    const roof = off.createBuffer(2, Math.round(KERNEL_S * RATE), RATE);
    for (let c = 0; c < 2; c++) {
        const d = drops.getChannelData(c);
        for (let i = each * secs; i > 0; i--) {
            // 大部分是小滴，偶爾一大滴
            const size = Math.random() ** 2.5 + 0.08;
            d[Math.floor(Math.random() * d.length)]! += Math.random() < 0.5 ? size : -size;
        }
        await breath();
        roof.copyToChannel(knock(decay), c);
        await breath();
    }
    // 有些滴剛好在頭頂，兩邊都聽得到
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
    ring.buffer = roof;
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

/** 雨多大的時候兩層各開多少：先聽到一滴一滴，大了才連成一片 */
export const blend = (rain: number): Record<Layer, number> => ({ patter: Math.min(1, rain * 2.5), roar: rain ** 1.6 });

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
        this.playing = { level, gains: { patter: play('patter'), roar: play('roar') }, srcs };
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
