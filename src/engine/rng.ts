/** 可指定種子的亂數（mulberry32）：收支模擬與測試要重現得出同一局 */
export class Rng {
    private s: number;
    constructor(seed: number) {
        this.s = seed >>> 0;
    }
    next(): number {
        this.s = (this.s + 0x6d2b79f5) >>> 0;
        let t = this.s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(min: number, max: number): number {
        return min + (max - min) * this.next();
    }
    int(min: number, max: number): number {
        return Math.floor(this.range(min, max + 1));
    }
    chance(p: number): boolean {
        return this.next() < p;
    }
    pick<T>(list: readonly T[]): T {
        return list[Math.floor(this.next() * list.length)]!;
    }
    weighted<T>(list: readonly T[], weight: (item: T) => number): T {
        const total = list.reduce((sum, item) => sum + weight(item), 0);
        let roll = this.next() * total;
        for (const item of list) {
            roll -= weight(item);
            if (roll < 0) return item;
        }
        return list[list.length - 1]!;
    }
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
