/** 一套打扮要寫哪些東西，還有眼鏡。帽子在 `hats.ts`、衣服在 `clothes.ts` */
import * as THREE from 'three';
import { eyeAt, type Features } from './face.ts';
import { box, cyl, ring, tube, type Batch, type Finish } from './kit.ts';
import { R, type Skull } from './skull.ts';

export interface Outfit {
    skin: string;
    /** 身高、胖瘦 */
    tall: number;
    wide: number;
    top: string;
    sleeve: 'none' | 'short' | 'long';
    /** 袖子、袖口跟身體不同色才寫 */
    sleeveColor?: string;
    cuff?: string;
    /** 袖子上繞的線。`at`：在手臂的哪裡，跟 `SLEEVES` 一樣算 */
    rings?: { color: string; at: readonly number[] };
    /** 袖子外側那一條的顏色 */
    piping?: string;
    /** 袖子的剪裁跟一般的不一樣：寬的、垂下來的、一節一節鼓的 */
    cut?: Cut;
    /** 裙子、長袍的下半身，從腰往下 */
    skirt?: Skirt;
    trousers: string;
    /** 鞋子的顏色。`null`：光腳穿藍白拖，跟走路的聲音一樣 */
    shoes: string | null;
    /** 眉毛的顏色 */
    brow: string;
    /** 耳朵被頭髮蓋住，不用做 */
    earless?: boolean;
    /** 沒寫的就是最普通的那張臉 */
    face: Partial<Features>;
    /** `only`：換造型的時候只重做一半，另一半不用加 */
    dress: (b: Bodies, only?: Half) => void;
}
/** 袖子上的位置 `t`：肩膀 0、手 1 */
export interface Cut {
    to: number;
    r: (t: number) => number;
    /** 往下垂多少（和服的袋子袖） */
    hang?: (t: number) => number;
    /** 花樣。`a`：繞著袖子的哪一面 */
    dye?: (t: number, a: number) => string;
    lining: string;
    /** 肩膀那顆多大 */
    joint?: number;
    kind?: Finish;
}
export interface Skirt {
    /** 從腰到下襬：半徑、高度 */
    line: readonly (readonly [r: number, y: number])[];
    /** 幾道褶、多深 */
    pleats?: readonly [n: number, deep: number];
    /** 花樣。`a`：哪一邊（弧度，0 是正前面）；`v`：從腰 0 到下襬 1 */
    dye: (a: number, v: number) => string;
    /** 窄的裙子跨不開 */
    narrow?: boolean;
}
export type Half = 'head' | 'body';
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
/** 鏡框上緣燒起來的火：三撮，越外面越高 */
const flame = (k: number) => {
    const s = new THREE.Shape();
    s.moveTo(-0.039, 0).quadraticCurveTo(-0.043, 0.014, -0.031, 0.027 * k).quadraticCurveTo(-0.029, 0.012, -0.019, 0.007);
    s.quadraticCurveTo(-0.019, 0.022, -0.003, 0.038 * k).quadraticCurveTo(-0.006, 0.018, 0.008, 0.009);
    s.quadraticCurveTo(0.013, 0.03, 0.044, 0.053 * k).quadraticCurveTo(0.03, 0.026, 0.041, 0).closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 8 });
};
/** 眼鏡跟著眼睛的位置走。`up`：推到頭頂上的多高；`flames`：框上燒著火，火心什麼顏色 */
export function glasses(b: Batch, skull: Skull, f: Features, { color, lens, square = false, up, flames }: { color: string; lens?: string; square?: boolean; up?: number; flames?: string }): void {
    const eye = eyeAt(f);
    const x = up === undefined ? Math.max(0.05, Math.min(0.064, eye.x / 1000)) : 0.058;
    const y = up ?? eye.y / 1000 + 0.003;
    const z = up === undefined ? skull.front(x, y) + 0.0095 : 0.158;
    temples(b, color, x + 0.038, y, z, up === undefined ? skull.half(y) / R : 1);
    for (const s of [-1, 1]) {
        const at = { x: s * x, y, z, ry: s * 0.24 };
        b.add(square ? frame(0.082, 0.062, 0.0058) : ring(0.041, 0.0056, 30), color, at, 'plastic');
        if (flames) {
            // 往外面燒：左邊那片是右邊的鏡像，鏡像會把面翻到背後，所以改成轉半圈
            const fire = { x: s * x, y: y + 0.03, z: z - 0.002, ry: s * 0.24 + (s < 0 ? Math.PI : 0) };
            b.add(flame(1), color, fire, 'plastic');
            b.add(flame(0.72).scale(0.72, 0.62, 1.7).translate(0.001, 0.0005, -0.0018), flames, fire, 'plastic');
        }
        if (lens) b.add(square ? box(0.078, 0.057, 0.005, 0.0024) : cyl(0.04, 0.04, 0.005, 24), lens, square ? at : { ...at, rx: Math.PI / 2 }, 'plastic');
    }
    b.add(tube([[-x + 0.037, y + 0.007, z + 0.008], [0, y + 0.0115, z + 0.013], [x - 0.037, y + 0.007, z + 0.008]], 0.0048, 10, 6), color, {}, 'plastic');
}
