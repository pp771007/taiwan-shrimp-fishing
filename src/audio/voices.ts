/** 人講話的錄音（出處見 voices/CREDITS.txt）。手上留的是壓縮檔，要講的時候才解開 */
const FILES = import.meta.glob<string>('./voices/*.mp3', { eager: true, query: '?url', import: 'default' });
const URLS = new Map(Object.entries(FILES).map(([path, url]) => [path.replace(/^.*\/|\.mp3$/g, ''), url]));
/** 人聲 12 kHz 以上沒東西，不用解到 44.1 kHz */
const RATE = 24000;

export class Voices {
    private readonly got = new Map<string, Promise<ArrayBuffer>>();

    private file(id: string, url: string): Promise<ArrayBuffer> {
        let file = this.got.get(id);
        if (!file) {
            file = fetch(url, { priority: 'low' }).then((r) => r.arrayBuffer());
            this.got.set(id, file);
            // 沒抓到就忘掉，下次開口再試
            file.catch(() => this.got.delete(id));
        }
        return file;
    }

    /** 這個人在場，等一下可能會開口：先抓回來 */
    expect(who: string): void {
        for (const [id, url] of URLS) if (id.startsWith(`${who}-`)) void this.file(id, url).catch(() => undefined);
    }

    /** 沒有錄這一句、或抓不到，回 null */
    async open(id: string): Promise<AudioBuffer | null> {
        const url = URLS.get(id);
        if (!url) return null;
        try {
            const file = await this.file(id, url);
            // 解碼會把資料拿走，給它一份複本
            return await new OfflineAudioContext(1, 1, RATE).decodeAudioData(file.slice(0));
        } catch {
            return null;
        }
    }
}
