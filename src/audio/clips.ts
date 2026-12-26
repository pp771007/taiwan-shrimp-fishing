/** 真的錄下來的短音效（出處見 clips/CREDITS.txt）。檔名尾巴有編號的是同一種聲音的不同錄音，每次隨便挑一個 */
export type ClipName =
    | 'tap' | 'page' | 'slide' | 'knock' | 'tear' | 'coin' | 'coins' | 'peg' | 'cloth'
    | 'splash' | 'plop' | 'snap' | 'brush' | 'switch' | 'sizzle';

export interface Clip {
    sound: AudioBuffer;
    /** mp3 開頭會多一小段空白，各瀏覽器切掉的長度不一樣；從真的有聲音的地方開始放，按鈕才不會慢半拍 */
    lead: number;
}

const FILES = import.meta.glob<string>('./clips/*.mp3', { eager: true, query: '?url', import: 'default' });
/** 比最大聲小到這個比例以下，算還沒開始 */
const SILENT = 0.02;

const leadOf = (sound: AudioBuffer): number => {
    const x = sound.getChannelData(0);
    const max = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    return Math.max(0, x.findIndex((v) => Math.abs(v) > max * SILENT) / sound.sampleRate - 0.001);
};

export class Clips {
    private readonly got = new Map<string, Clip[]>();
    /** 全部載完（少了哪個就少哪個聲音，不擋遊戲） */
    readonly ready: Promise<void>;

    constructor() {
        this.ready = Promise.all(Object.entries(FILES).map(([path, url]) => this.load(path, url))).then(() => undefined);
    }

    private async load(path: string, url: string): Promise<void> {
        const name = path.replace(/^.*\/|\d*\.mp3$/g, '');
        try {
            const file = await (await fetch(url)).arrayBuffer();
            // 玩家還沒碰畫面就先解好，第一下按鈕才有聲音
            const sound = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(file);
            this.got.set(name, [...(this.got.get(name) ?? []), { sound, lead: leadOf(sound) }]);
        } catch {
            console.warn('音效載不到', path);
        }
    }

    pick(name: ClipName): Clip | undefined {
        const all = this.got.get(name);
        return all?.[Math.floor(Math.random() * all.length)];
    }
}
