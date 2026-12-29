/** 店裡放的音樂：三首歌各管一個場合，換場合就換一首 */
import type { Desk } from './desk.ts';
import lobby from './songs/lobby.mp3?url';
import match from './songs/match.mp3?url';
import pool from './songs/pool.mp3?url';

export type Mood = 'lobby' | 'pool' | 'match' | 'off';
type Song = Exclude<Mood, 'off'>;

/** `tone` 以上的高音收掉：坐在池邊，音樂是從天花板的喇叭傳過來的，也讓開浮標跟水聲 */
const SONGS: Record<Song, { url: string; gain: number; tone: number }> = {
    lobby: { url: lobby, gain: 0.8, tone: 16000 },
    pool: { url: pool, gain: 0.62, tone: 5200 },
    match: { url: match, gain: 0.8, tone: 16000 },
};
const FADE_S = 0.6;
/** 快到了：同一首放快一點，調子也跟著高一點 */
const HURRY = 1.18;
/** 一首解開來要佔幾十 MB；壓過的 mp3 本來就沒有 16 kHz 以上，用低一點的取樣率放 */
const RATE = 32000;

export class Jukebox {
    private readonly d: Desk;
    private readonly files: Partial<Record<Song, ArrayBuffer>> = {};
    /** 上次放到第幾秒 */
    private readonly at: Partial<Record<Song, number>> = {};
    /** 只留一首解開的 */
    private open: { song: Song; sound: AudioBuffer } | null = null;
    private playing: { song: Song; src: AudioBufferSourceNode; gain: GainNode; since: number } | null = null;
    private mood: Mood = 'off';
    private rate = 1;

    constructor(d: Desk) {
        this.d = d;
    }

    play(mood: Mood): void {
        if (mood === this.mood) return;
        this.mood = mood;
        this.stop();
        if (mood !== 'off') void this.start(mood);
    }

    hurry(on: boolean): void {
        const rate = on ? HURRY : 1;
        if (rate === this.rate) return;
        const p = this.playing;
        if (p) {
            // 前面那段是用原本的速度放的，換算完再改，停下來的時候才記得放到哪
            const t = this.d.now;
            p.since = t - ((t - p.since) * this.rate) / rate;
            p.src.playbackRate.setValueAtTime(rate, t);
        }
        this.rate = rate;
    }

    private stop(): void {
        const p = this.playing;
        if (!p) return;
        const t = this.d.now;
        // 每場比賽都從頭放
        this.at[p.song] = p.song === 'match' ? 0 : ((t - p.since) * this.rate) % p.src.buffer!.duration;
        p.gain.gain.setTargetAtTime(0, t, FADE_S / 4);
        p.src.stop(t + FADE_S);
        this.playing = null;
    }

    private async start(song: Song): Promise<void> {
        let sound: AudioBuffer;
        try {
            sound = await this.load(song);
        } catch {
            // 沒網路又還沒存過這首：安靜地玩
            return;
        }
        // 等的時候又換了場合，或同一首已經先開始了
        if (this.mood !== song || this.playing) return;
        const { ctx, speaker, now } = this.d;
        const src = ctx.createBufferSource();
        src.buffer = sound;
        src.loop = true;
        src.playbackRate.value = this.rate;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(SONGS[song].gain, now + FADE_S);
        speaker.frequency.setTargetAtTime(SONGS[song].tone, now, FADE_S / 4);
        src.connect(gain).connect(speaker);
        const at = this.at[song] ?? 0;
        src.start(now, at);
        this.playing = { song, src, gain, since: now - at / this.rate };
    }

    private async load(song: Song): Promise<AudioBuffer> {
        if (this.open?.song === song) return this.open.sound;
        this.open = null;
        const file = (this.files[song] ??= await (await fetch(SONGS[song].url)).arrayBuffer());
        // 解碼會把資料拿走，給它一份複本
        const sound = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(file.slice(0));
        this.open = { song, sound };
        return sound;
    }
}
