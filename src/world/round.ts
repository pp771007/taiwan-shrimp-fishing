/**
 * 繞一圈的形狀：身體、帽子。貼在上面的東西（花、扣子、背帶、帽帶）都問這裡表面在哪，不自己寫座標：
 * 身體是圓的、胸口又比腰窄，寫死的座標一定有一段浮起來、有一段陷進去。
 * 位置寫的是「哪一邊、多高」：哪一邊是弧度，0 在正前面（+z）、往自己的左手邊（+x）越來越大
 */
import * as THREE from 'three';
import { lathe, lerp } from './kit.ts';

export type Spot = readonly [side: number, y: number];
type Outline = readonly (readonly [r: number, y: number])[];

/** 布的邊緣往裡面塞多少，才看不到縫 */
const TUCK = 0.003;
/** 布邊修圓的那一段多寬 */
const EDGE = 0.007;
/** 布邊從塞進去到整片的厚度 */
const RISE = [0, 0.72, 1] as const;

/** 一片布在一個方向上切在哪些地方：兩邊多切兩刀，邊才會圓 */
function cuts(n: number, size: number): number[] {
    const e = Math.min(0.3, EDGE / size);
    return [0, e * 0.3, ...Array.from({ length: n + 1 }, (_, i) => lerp(e, 1 - e, i / n)), 1 - e * 0.3, 1];
}
const rise = (i: number, last: number) => RISE[Math.min(i, last - i, 2)]!;

export class Round {
    private readonly line: Outline;
    private readonly flat: number;
    /** 上一次問的高度：一圈的點都一樣高，不用每個點重找 */
    private seen = { y: NaN, r: 0, lean: 0 };

    /** `outline` 從下往上寫，中間會修順；`flat`：前後比左右扁多少 */
    constructor(outline: Outline, flat = 1) {
        const curve = new THREE.SplineCurve(outline.map(([r, y]) => new THREE.Vector2(r, y)));
        this.line = curve.getPoints((outline.length - 1) * 4).map((p) => [Math.max(0, p.x), p.y] as const);
        this.flat = flat;
    }

    /** 這個高度的半徑，和往上一點會寬多少 */
    private slice(y: number): { y: number; r: number; lean: number } {
        if (y === this.seen.y) return this.seen;
        const { line } = this;
        const i = Math.min(line.length - 1, Math.max(1, line.findIndex(([, h]) => h >= y) + (y > line.at(-1)![1] ? line.length : 0)));
        const [r0, y0] = line[i - 1]!;
        const [r1, y1] = line[i]!;
        return this.seen = { y, r: lerp(r0, r1, Math.min(1, Math.max(0, (y - y0) / (y1 - y0)))), lean: (r1 - r0) / (y1 - y0) };
    }
    private normal(side: number, lean: number): THREE.Vector3 {
        return new THREE.Vector3(Math.sin(side), -lean, Math.cos(side) / this.flat).normalize();
    }
    /** 表面上的一點，`out`：再往外多少 */
    at(side: number, y: number, out = 0): THREE.Vector3 {
        const { r, lean } = this.slice(y);
        return new THREE.Vector3(r * Math.sin(side), y, r * this.flat * Math.cos(side)).addScaledVector(this.normal(side, lean), out);
    }
    /** 站在表面上：z 朝外、y 朝上 */
    on(side: number, y: number, out = 0): THREE.Matrix4 {
        const z = this.normal(side, this.slice(y).lean);
        const x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
        return new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z).setPosition(this.at(side, y, out));
    }
    /** 離正中間 `x` 那麼遠的地方在哪一邊 */
    side(x: number, y: number): number {
        return Math.asin(Math.max(-1, Math.min(1, x / this.slice(y).r)));
    }

    /** 整個外殼。下緣往裡面捲，不會看到薄薄一片 */
    shell(seg = 36): THREE.BufferGeometry {
        const [r, y] = this.line[0]!;
        const top = this.line.at(-1)!;
        return lathe([[r - 0.014, y + 0.005], [r - 0.006, y - 0.0015], [r - 0.0012, y], ...this.line.slice(1), ...(top[0] > 0 ? [[0, top[1] + 0.003] as const] : [])], seg).scale(1, 1, this.flat);
    }
    /** 繞一圈的布條。`tuck`：上下兩邊往裡面收多少，底下是空的（額頭、頭髮）就要收多一點才不會透光 */
    belt(from: number, to: number, thick: number, seg = 36, tuck = TUCK): THREE.BufferGeometry {
        const rows = cuts(Math.max(1, Math.ceil((to - from) / 0.02)), to - from);
        const flat = rows.map((t, i) => {
            const y = lerp(from, to, t);
            const { r, lean } = this.slice(y);
            const k = rise(i, rows.length - 1);
            const out = (k ? thick * k : -tuck) / Math.hypot(1, lean);
            return [r + out, y - lean * out] as const;
        });
        return lathe(flat, seg).scale(1, 1, this.flat);
    }
    /** 順著表面走的一條線：滾邊、項鍊、拉鍊。沒有接成一圈的話，兩頭塞進布裡 */
    cord(points: readonly Spot[], r: number, { loop = false, out = r * 0.4, seg = 48 } = {}): THREE.BufferGeometry {
        const path = this.walk(points, loop);
        const n = path.length - (loop ? 1 : 0);
        const spots = path.slice(0, n).map(([a, y], i) => this.at(a, y, !loop && (i === 0 || i === n - 1) ? -r * 1.2 : out));
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spots, loop), seg, r, 7, loop);
    }
    /** 把幾個點連成順的，每一段走一樣遠 */
    private walk(points: readonly Spot[], loop = false, steps = 28): Spot[] {
        const curve = new THREE.SplineCurve(points.map(([a, y]) => new THREE.Vector2(a, y)));
        const fine = curve.getPoints(points.length * 10);
        const far = [0];
        for (let i = 1; i < fine.length; i++) far.push(far[i - 1]! + this.at(fine[i]!.x, fine[i]!.y).distanceTo(this.at(fine[i - 1]!.x, fine[i - 1]!.y)));
        const all = far.at(-1)!;
        let k = 1;
        return Array.from({ length: steps + 1 }, (_, i) => {
            const want = (all * i) / steps;
            while (k < far.length - 1 && far[k]! < want) k++;
            const t = (want - far[k - 1]!) / (far[k]! - far[k - 1]! || 1);
            const [a, b] = [fine[k - 1]!, fine[k]!];
            return i === steps && loop ? points.at(-1)! : [lerp(a.x, b.x, t), lerp(a.y, b.y, t)];
        });
    }

    /**
     * 縫在上面的一片布：四邊塞進去、中間鼓起來 `thick`，順著表面彎。
     * `where(u, v)`：布上的這一點（兩個方向都是 0 到 1）在哪一邊、多高。`lift`：底下還墊著別的東西，多墊高一點
     */
    sewn(where: (u: number, v: number) => Spot, thick: number, { cols = 10, rows = 8, lift = 0 } = {}): THREE.BufferGeometry {
        const long = (f: (t: number) => Spot) => {
            let sum = 0;
            for (let i = 0; i < 6; i++) sum += this.at(...f(i / 6)).distanceTo(this.at(...f((i + 1) / 6)));
            return sum;
        };
        const us = cuts(cols, long((t) => where(t, 0.5)));
        const vs = cuts(rows, long((t) => where(0.5, t)));
        const pos: number[] = [];
        const index: number[] = [];
        for (const [j, v] of vs.entries()) {
            for (const [i, u] of us.entries()) {
                const k = Math.min(rise(i, us.length - 1), rise(j, vs.length - 1));
                pos.push(...this.at(...where(u, v), k ? lift + thick * k : -TUCK).toArray());
                if (!i || !j) continue;
                const p = j * us.length + i;
                index.push(p - us.length - 1, p - us.length, p, p - us.length - 1, p, p - 1);
            }
        }
        // 寫的人不用管從左到右還是從右到左：朝裡面的話翻過來
        const [c, du, dv] = [this.at(...where(0.5, 0.5)), this.at(...where(0.52, 0.5)), this.at(...where(0.5, 0.52))];
        const [side, y] = where(0.5, 0.5);
        if (du.sub(c).cross(dv.sub(c)).dot(this.normal(side, this.slice(y).lean)) < 0) index.reverse();
        const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index);
        geo.computeVertexNormals();
        return geo;
    }
    /** 方方的一塊，中心離正中間 `x` */
    patch(x: number, y: number, w: number, h: number, thick: number, lift = 0): THREE.BufferGeometry {
        return this.sewn((u, v) => {
            const at = y + (v - 0.5) * h;
            return [this.side(x + (u - 0.5) * w, at), at];
        }, thick, { cols: 5, rows: 4, lift });
    }
    /** 一樣寬的帶子，沿著 `points` 走 */
    ribbon(points: readonly Spot[], w: number, thick: number, lift = 0): THREE.BufferGeometry {
        const path = this.walk(points);
        const e = 0.001;
        return this.sewn((u, v) => {
            const i = Math.min(path.length - 2, Math.floor(v * (path.length - 1)));
            const t = v * (path.length - 1) - i;
            const [[a0, y0], [a1, y1]] = [path[i]!, path[i + 1]!];
            const [a, y] = [lerp(a0, a1, t), lerp(y0, y1, t)];
            // 往左右走一弧度、往上走一公尺，實際上各走多遠
            const c = this.at(a, y);
            const [ka, ky] = [this.at(a + e, y).distanceTo(c) / e, this.at(a, y - e).distanceTo(c) / e];
            const [before, after] = [path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 2)]!];
            const [da, dy] = [(after[0] - before[0]) * ka, (after[1] - before[1]) * ky];
            const k = ((u - 0.5) * w) / Math.hypot(da, dy);
            return [a - (dy * k) / ka, y + (da * k) / ky];
        }, thick, { cols: 3, rows: 22, lift });
    }
    /** 從胸前翻過肩膀到背後：離正中間 `x`，前後各垂到多低 */
    over(x: number, front: number, back: number): Spot[] {
        const from = this.side(Math.abs(x), front);
        const to = Math.PI - this.side(Math.abs(x), back);
        const n = 26;
        return Array.from({ length: n + 1 }, (_, i) => {
            const a = lerp(from, to, i / n);
            return [Math.sign(x) * a, this.height(Math.abs(x) / Math.sin(a))];
        });
    }
    /** 從上面往下找，哪個高度有這麼寬 */
    private height(r: number): number {
        const { line } = this;
        for (let i = line.length - 1; i > 0; i--) {
            const [r0, y0] = line[i - 1]!;
            const [r1, y1] = line[i]!;
            if (r <= r1) return y1;
            if (r <= r0) return lerp(y1, y0, (r - r1) / (r0 - r1));
        }
        return line[0]![1];
    }
}
