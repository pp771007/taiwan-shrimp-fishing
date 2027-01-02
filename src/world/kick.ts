/** 幾成的蝦提起來會甩。真的蝦多半掛著不動，偶爾才猛甩一下（`docs/research.md`） */
const LIVELY = 0.6;
/** 提起來之後第幾秒甩第一下：不固定，才會嚇一跳 */
const FIRST_S = [0.5, 3.2] as const;
/** 甩完接著再甩一下的機會、隔多久 */
const AGAIN = 0.28;
const AGAIN_S = 0.7;
/** 一直拿著看，隔多久再甩 */
const NEXT_S = [5, 9] as const;
/** 捲起來很快，打直慢一點 */
const CURL_S = 0.1;
const OPEN_S = 0.17;

/** 一隻蝦拿在手上，什麼時候突然甩尾 */
export class Kick {
    private readonly rand: () => number;
    private wait: number;
    private t = Infinity;
    private twice = false;

    constructor(rand: () => number) {
        this.rand = rand;
        this.wait = rand() < LIVELY ? this.between(FIRST_S) : Infinity;
    }

    /** 這一格剛開始甩就回 `true` */
    tick(dt: number): boolean {
        this.t += dt;
        this.wait -= dt;
        if (this.wait > 0) return false;
        this.t = 0;
        this.twice = !this.twice && this.rand() < AGAIN;
        this.wait = this.twice ? AGAIN_S : this.between(NEXT_S);
        return true;
    }

    /** 尾巴捲多少：0 沒在甩 … 1 捲到底 */
    get curl(): number {
        return this.t < CURL_S ? this.t / CURL_S : Math.max(0, 1 - (this.t - CURL_S) / OPEN_S);
    }

    private between([from, to]: readonly [number, number]): number {
        return from + (to - from) * this.rand();
    }
}
