/** 一套打扮要寫哪些東西，還有眼鏡。帽子在 `hats.ts`、衣服在 `clothes.ts` */
import * as THREE from 'three';
import { eyeAt, type Features } from './face.ts';
import { box, cyl, ring, tube, type Batch } from './kit.ts';
import { R, type Skull } from './skull.ts';

export interface Outfit {
    skin: string;
    /** 身高、胖瘦 */
    tall: number;
    wide: number;
    top: string;
    sleeve: 'none' | 'short' | 'long';
    /** 袖子外側那一條的顏色 */
    piping?: string;
    trousers: string;
    /** 鞋子的顏色。`null`：光腳穿藍白拖，跟走路的聲音一樣 */
    shoes: string | null;
    /** 眉毛的顏色 */
    brow: string;
    /** 耳朵被頭髮蓋住，不用做 */
    earless?: boolean;
    /** 沒寫的就是最普通的那張臉 */
    face: Partial<Features>;
    dress: (b: Bodies) => void;
}
export interface Bodies {
    head: Batch;
    body: Batch;
    skull: Skull;
    f: Features;
}

/** 鏡腳：從鏡框外緣貼著臉繞到耳朵上。推到頭頂上的，尾端一樣勾在耳朵 */
const temples = (b: Batch, color: string, from: number, y: number, z: number, k: number) => {
    const ear = Math.min(y + 0.012, 0.035);
    for (const s of [-1, 1]) b.add(tube([[s * from, y + 0.006, z - 0.005], [s * 0.147 * k, (y + ear) / 2 + 0.006, 0.1], [s * 0.171 * k, ear, 0.012]], 0.005, 14, 6), color, {}, 'plastic');
};
/** 方框：四個角是圓的 */
const frame = (w: number, h: number, r: number) => {
    const [x, y] = [w / 2, h / 2];
    const at = [[-x + 0.014, y], [x - 0.014, y], [x - 0.002, y - 0.006], [x - 0.003, -y + 0.014], [x - 0.017, -y], [-x + 0.017, -y], [-x + 0.003, -y + 0.014], [-x + 0.002, y - 0.006]] as const;
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(at.map((p) => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.4), 40, r, 7, true);
};
/** 眼鏡跟著眼睛的位置走。`up`：推到頭頂上的多高 */
export function glasses(b: Batch, skull: Skull, f: Features, { color, lens, square = false, up }: { color: string; lens?: string; square?: boolean; up?: number }): void {
    const eye = eyeAt(f);
    const x = up === undefined ? Math.max(0.05, Math.min(0.064, eye.x / 1000)) : 0.058;
    const y = up ?? eye.y / 1000 + 0.003;
    const z = up === undefined ? skull.front(x, y) + 0.0095 : 0.158;
    temples(b, color, x + 0.038, y, z, up === undefined ? skull.half(y) / R : 1);
    for (const s of [-1, 1]) {
        const at = { x: s * x, y, z, ry: s * 0.24 };
        b.add(square ? frame(0.082, 0.062, 0.0058) : ring(0.041, 0.0056, 30), color, at, 'plastic');
        if (lens) b.add(square ? box(0.078, 0.057, 0.005, 0.0024) : cyl(0.04, 0.04, 0.005, 24), lens, square ? at : { ...at, rx: Math.PI / 2 }, 'plastic');
    }
    b.add(tube([[-x + 0.037, y + 0.007, z + 0.008], [0, y + 0.0115, z + 0.013], [x - 0.037, y + 0.007, z + 0.008]], 0.0048, 10, 6), color, {}, 'plastic');
}
