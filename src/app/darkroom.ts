/** 沖照片：捏一隻蝦要算十幾毫秒，慢的手機七十，所以沒人要看就不洗，要看的一次洗一張 */
import { shallowReactive } from 'vue';
import { advance, rush, type Work } from '../world/kit.ts';

/** 兩張照片隔多久洗；第一張等紙攤開的動畫跑完 */
const GAP_S = 0.04;
const WAIT_S = 0.24;

/** 拍一張：馬上拍好的，或分好幾格慢慢拍的 */
export type Shoot = () => Promise<string> | Work<Promise<string>>;
interface Job {
    shoot: Shoot;
    done: (url: string | Promise<string>) => void;
    fail: (why: unknown) => void;
}

export class Darkroom {
    /** 洗好的。還沒好先空著，好了用到的畫面自己會換上 */
    readonly prints = shallowReactive(new Map<string, string>());
    private readonly jobs = new Map<string, Promise<string>>();
    /** 開店就要用的，洗好留著下次用 */
    private readonly lasting = new Set<string>();
    /** 還在排隊的 */
    private readonly queue = new Map<string, Job>();
    /** 拍到一半的那張 */
    private half: { key: string; job: Job; work: Work<Promise<string>> } | null = null;
    private nextIn = 0;

    /** `kept`：上次洗好留著的；`keep`：這張留著下次用 */
    constructor(private readonly kept: ReadonlyMap<string, string> = new Map(), private readonly keep: (key: string, url: string) => void = () => {}) {}

    /** `now`：不排隊。開店前畫面還沒開始動，沒有人會去叫排隊的，等下去就永遠打不開 */
    wash(key: string, shoot: Shoot, now = false): Promise<string> {
        if (now) this.lasting.add(key);
        let print = this.jobs.get(key);
        const kept = print ? undefined : this.kept.get(key);
        if (kept) {
            this.prints.set(key, kept);
            this.jobs.set(key, (print = Promise.resolve(kept)));
        }
        if (!print) {
            if (!this.queue.size) this.nextIn = WAIT_S;
            print = new Promise<string>((done, fail) => this.queue.set(key, { shoot, done, fail }));
            this.jobs.set(key, print);
            // 顯示卡半路被收走：下次用到再洗
            print.then((url) => {
                this.prints.set(key, url);
                if (this.lasting.has(key)) this.keep(key, url);
            }, () => this.jobs.delete(key));
        }
        if (now) {
            this.start(key);
            if (this.half?.key === key) this.go(rush);
        }
        return print;
    }

    tick(dt: number): void {
        this.nextIn -= dt;
        if (!this.half) {
            const next = this.queue.keys().next();
            if (next.done || this.nextIn > 0) return;
            this.start(next.value);
        }
        this.go((work) => advance(work)?.value);
    }

    private start(key: string): void {
        const job = this.queue.get(key);
        if (!job) return;
        // 急著要的來了，拍到一半的那張先拍完
        this.go(rush);
        this.queue.delete(key);
        try {
            const shot = job.shoot();
            if (shot instanceof Promise) this.finish(job, shot);
            else this.half = { key, job, work: shot };
        } catch (why) {
            job.fail(why);
        }
    }
    private go(step: (work: Work<Promise<string>>) => Promise<string> | undefined): void {
        if (!this.half) return;
        const { job, work } = this.half;
        try {
            const shot = step(work);
            if (!shot) return;
            this.half = null;
            this.finish(job, shot);
        } catch (why) {
            this.half = null;
            job.fail(why);
        }
    }
    private finish(job: Job, shot: Promise<string>): void {
        this.nextIn = GAP_S;
        job.done(shot);
    }
}
