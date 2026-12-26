/**
 * 畫面剛換掉時的點擊不算，連點才不會按到底下剛冒出來的鈕。
 * 比的是手指點下去的時間：手機忙起來，一下點擊會晚好幾百毫秒才輪到程式處理。
 */
export class TapGuard {
    private until = 0;
    private turn = 0;

    /** 新畫面真的畫出來之後，再擋 `ms` 毫秒 */
    hold(ms: number): void {
        const turn = ++this.turn;
        this.until = Infinity;
        requestAnimationFrame(() => {
            if (turn === this.turn) this.until = performance.now() + ms;
        });
    }

    /** `stamp` 是事件的 `timeStamp` */
    blocks(stamp: number): boolean {
        return stamp < this.until;
    }
}
