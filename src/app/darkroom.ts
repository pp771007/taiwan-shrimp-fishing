/** 沖照片：捏一隻蝦要算十幾毫秒，慢的手機七十，所以沒人要看就不洗，要看的一次洗一張、分好幾格捏 */
import { shallowReactive } from 'vue';

/** 兩張照片隔多久洗；第一張等紙攤開的動畫跑完 */
const GAP_S = 0.04;
const WAIT_S = 0.24;
/** 一格最多花幾毫秒捏。快的電腦一格捏好幾塊，慢的手機一格一塊 */
const CARVE_MS = 3;

export class Darkroom {
    /** 洗好的。還沒好先空著，好了用到的畫面自己會換上 */
    readonly prints = shallowReactive(new Map<string, string>());
    private readonly jobs = new Map<string, Promise<string>>();
    /** 還在排隊的，輪到了就叫它開始 */
    private readonly queue = new Map<string, { carve: Iterator<void> | undefined; begin: () => void }>();
    private nextIn = 0;

    /**
     * `now`：不排隊。開店前畫面還沒開始動，沒有人會去叫排隊的，等下去就永遠打不開。
     * `carve`：拍之前要準備的，一次做一塊；沒做完就拍的話，`shoot` 自己要補完
     */
    wash(key: string, shoot: () => Promise<string>, { now = false, carve }: { now?: boolean; carve?: () => Iterator<void> } = {}): Promise<string> {
        const already = this.jobs.get(key);
        if (already) {
            if (now) this.start(key);
            return already;
        }
        if (!this.queue.size) this.nextIn = WAIT_S;
        const job = now ? shoot() : new Promise<void>((turn) => this.queue.set(key, { carve: carve?.(), begin: turn })).then(shoot);
        this.jobs.set(key, job);
        // 顯示卡半路被收走：下次用到再洗
        job.then((url) => this.prints.set(key, url), () => this.jobs.delete(key));
        return job;
    }

    tick(dt: number): void {
        const next = this.queue.entries().next();
        if (next.done || (this.nextIn -= dt) > 0) return;
        const [key, { carve }] = next.value;
        // 捏完的那一格不拍，兩件事不擠在一起
        if (carve) {
            const until = performance.now() + CARVE_MS;
            do {
                if (carve.next().done) {
                    this.queue.get(key)!.carve = undefined;
                    break;
                }
            } while (performance.now() < until);
            return;
        }
        this.nextIn = GAP_S;
        this.start(key);
    }

    private start(key: string): void {
        this.queue.get(key)?.begin();
        this.queue.delete(key);
    }
}
