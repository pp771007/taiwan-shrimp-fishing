import { clamp } from '../engine/rng.ts';

/** 一般的母蝦、小公蝦手上沒什麼感覺；大哥蝦、龍蝦就到頂了 */
const LIGHT_G = 70;
const HEAVY_G = 280;

/** 中鉤那一下手上有多沉：0 輕輕的 … 1 整支往下墜。只看幾克，是哪一種要等出水 */
export const heftOf = (g: number): number => clamp((g - LIGHT_G) / (HEAVY_G - LIGHT_G), 0, 1);

/** 彈一下有多兇：小的是 1，大哥蝦、龍蝦到頂。只拿來放大畫面上的動作，拉起來難不難不看這個 */
export const mightOf = (heft: number): number => 1 + heft * 1.2;
