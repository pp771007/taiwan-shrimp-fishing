/** 玩家自己的造型 → 一套衣服。店裡其他人的在 people.ts */
import * as THREE from 'three';
import { HAIR_COLORS, PALE_SHIRTS, SHIRTS, SKINS, WARM_SHIRTS, type BeardId, type HatId, type Look } from '../engine/look.ts';
import { apron, belt, camo, checks, dots, fishingVest, flowers, highCollar, hood, jersey, neckband, overalls, placket, shirtCollar, shrimpPrint, tankNeck, varsity, waders, zip } from './clothes.ts';
import { biker, hanbok, lanshan, poncho, puffer, sukajan, yukata } from './costumes.ts';
import { hair, hidesEars, lock } from './hair.ts';
import { bambooHat, bucketHat, cap, crown, headcloth, helmet, noHat, prawnHat, schoolHat, toque, winBand, type Hat } from './hats.ts';
import { Batch, lerp, smooth01 } from './kit.ts';
import { glasses, type Bodies, type Half, type Outfit } from './outfit.ts';
import { Skull } from './skull.ts';

const HAT: Record<HatId, Hat> = {
    none: noHat, cap: cap('#d43f34', '#a3261f', false, '#fff6dc'), back: cap('#2f6fd0', '#f4efe2', true), bucket: bucketHat, bamboo: bambooHat, towel: headcloth,
    school: schoolHat, band: winBand, helmet: helmet('#f4efe2', '#d43f34'), crown, prawn: prawnHat, toque,
};

export function beard(b: Batch, skull: Skull, id: BeardId, c: string): void {
    const at = (x: number, y: number, out: number) => [x, y, skull.front(x, y) + out] as const;
    if (id === 'mustache' || id === 'full') for (const s of [-1, 1]) lock(b, [at(s * 0.002, -0.0455, 0.006), at(s * 0.022, -0.0505, 0.0075), at(s * 0.042, -0.0585, 0.006), at(s * 0.056, -0.0525, 0.007)], 0.0115, c, { root: 0.72, fat: 0.35, tip: 0.05, seg: 12 });
    if (id === 'goatee') for (const [x, k] of [[-0.017, 0.8], [0.017, 0.8], [0, 1]] as const) lock(b, [at(x, -0.102, 0), at(x * 0.95, -0.124, 0.009), [x * 0.6, -0.15 - k * 0.014, skull.front(0, -0.12) + 0.012], [x * 0.2, -0.17 - k * 0.026, skull.front(0, -0.12) + 0.014]], 0.0165 * k, c, { root: 0.6, fat: 0.4, tip: 0.06, seg: 12 });
    if (id !== 'full') return;
    // 下巴一整排往下長、兩邊接到鬢角，嘴巴露出來
    const top = (u: number) => lerp(-0.103, 0.024, smooth01((Math.abs(u) - 0.3) / 0.7) ** 1.5);
    const end = (u: number) => lerp(-0.166, -0.052, smooth01((Math.abs(u) - 0.25) / 0.75));
    b.add(skull.patch((s) => [top(s), Math.max(-0.15, end(s))], 0.2, 0.006, 40, 10), c, {}, 'hair', () => 0.84);
    const around = (u: number, y: number, out: number) => {
        const x = skull.half(Math.max(y, -0.145)) * Math.sin(u * 1.4);
        return at(x, y, 0).map((v, i) => (i === 2 ? skull.front(x, Math.max(y, -0.135)) + out : v * (i ? 1 : 1 + out * 3))) as unknown as readonly [number, number, number];
    };
    // 從鬢角往下巴梳：越旁邊的越往前斜
    const n = 9;
    for (let i = -n; i <= n; i++) {
        const u = i / n;
        const long = i % 2 ? 0.012 : 0;
        const lean = 1 - 0.3 * Math.abs(u);
        lock(b, [around(u, top(u) - 0.002, -0.004), around(u * (1 + lean) * 0.5, lerp(top(u), end(u), 0.55), 0.003), around(u * lean, lerp(end(u), end(u * lean), 0.7) - 0.004 - long, 0.004)], 0.021, c, { root: 0.6, fat: 0.5, tip: 0.05, seg: 12 });
    }
}

function clothes(b: Batch, look: Look, c: string): Pick<Outfit, 'top' | 'sleeve' | 'trousers'> & Partial<Pick<Outfit, 'cut' | 'skirt' | 'shoes' | 'piping' | 'sleeveColor' | 'rings' | 'cuff'>> {
    const pale = PALE_SHIRTS.includes(look.topColor);
    const trim = pale ? '#20407e' : '#fffaf0';
    const jeans = '#3f5478';
    /** 圍裙、青蛙裝裡面那件：跟外面的顏色分得開 */
    const under = look.topColor === 0 ? '#3b8bdb' : '#fbf8ee';
    const stripes = look.topColor === 0 ? '#ffffff' : '#d8362c';
    switch (look.top) {
        case 'stripe':
            for (const y of [0.07, 0.14, 0.21, 0.28]) belt(b, y, 0.032, trim);
            neckband(b, c);
            return { top: c, sleeve: 'short', trousers: jeans };
        case 'vest':
            tankNeck(b, SKINS[look.skin]!, trim);
            return { top: c, sleeve: 'none', trousers: jeans };
        case 'flower':
            flowers(b, [pale ? '#e0483a' : '#ff8a5c', pale ? '#1f8f6a' : '#ffd23f', pale ? '#2f6fd0' : '#ffffff']);
            shirtCollar(b, c);
            return { top: c, sleeve: 'short', trousers: '#ddd2b4' };
        case 'jacket':
            zip(b, '#cfd4d6');
            highCollar(b, c);
            return { top: c, sleeve: 'long', trousers: c, piping: trim };
        case 'team':
            jersey(b, trim);
            return { top: c, sleeve: 'short', trousers: '#23252d' };
        case 'apron':
            apron(b, c);
            neckband(b, under);
            return { top: under, sleeve: 'short', trousers: jeans };
        case 'waders':
            waders(b, c);
            neckband(b, under);
            return { top: under, sleeve: 'short', trousers: c, shoes: '#2a2b32' };
        case 'print':
            if (WARM_SHIRTS.includes(look.topColor)) shrimpPrint(b, '#fff3d6', '#ffd9a0');
            else shrimpPrint(b, '#ff6a3c', '#ffa07a');
            neckband(b, c);
            return { top: c, sleeve: 'short', trousers: jeans };
        case 'dots':
            dots(b, trim);
            neckband(b, trim);
            return { top: c, sleeve: 'short', trousers: jeans };
        case 'polo':
            shirtCollar(b, trim, 0.034);
            placket(b, c, trim, 0.262, 0.366, 2);
            belt(b, 0.13, 0.016, trim);
            return { top: c, sleeve: 'short', trousers: '#ddd2b4', rings: { color: trim, at: [0.36] } };
        case 'camo': {
            const mix = (to: string, k: number) => `#${new THREE.Color(c).lerp(new THREE.Color(to), k).getHexString()}`;
            camo(b, [mix('#1d2418', 0.45), mix('#f3ecd0', 0.35), mix('#3d2c1c', 0.7)]);
            neckband(b, mix('#1d2418', 0.45));
            return { top: c, sleeve: 'short', trousers: '#3a3f35' };
        }
        case 'plaid':
            checks(b, pale ? '#7a4a3a' : '#20222a', pale ? '#ffffff' : '#ffe9b8');
            shirtCollar(b, c);
            placket(b, c, '#ffffff', 0.03, 0.362, 5);
            return { top: c, sleeve: 'long', trousers: jeans, rings: { color: pale ? '#7a4a3a' : '#20222a', at: [0.2, 0.34, 0.48, 0.62, 0.76] } };
        case 'hoodie':
            hood(b, c, trim);
            return { top: c, sleeve: 'long', trousers: '#3c3f48' };
        case 'pockets':
            fishingVest(b, c, pale ? '#7d705a' : '#23262c');
            neckband(b, under);
            return { top: under, sleeve: 'short', trousers: '#8a8f63' };
        case 'overalls':
            for (const y of [0.2, 0.25, 0.3]) belt(b, y, 0.02, stripes);
            overalls(b, c, trim);
            neckband(b, under);
            return { top: under, sleeve: 'short', trousers: c, rings: { color: stripes, at: [0.2, 0.32] } };
        case 'varsity':
            varsity(b, c, trim);
            shrimpPrint(b, trim, trim, [0.07, 0.262, 0.42]);
            return { top: c, sleeve: 'long', trousers: jeans, sleeveColor: pale ? '#5a4636' : '#f4ead2', cuff: c, rings: { color: c, at: [0.88] } };
        case 'yukata': return yukata(b, look, c);
        case 'hanbok': return hanbok(b, look, c);
        case 'lanshan': return lanshan(b, look, c);
        case 'poncho': return poncho(b, look, c);
        case 'sukajan': return sukajan(b, look, c);
        case 'puffer': return puffer(b, look, c);
        case 'biker': return biker(b, look, c);
        default:
            neckband(b, trim);
            return { top: c, sleeve: 'short', trousers: jeans };
    }
}

/** 最後做的那一份留著。自己、照片裡的自己穿的常常一樣，花的、迷彩的一件要貼上百片，不要重做 */
function kept<T>(keyOf: (look: Look) => string, make: (look: Look) => T) {
    let last: { key: string; made: T } | null = null;
    const has = (look: Look) => last?.key === keyOf(look);
    return {
        has,
        of: (look: Look): T => (has(look) ? last! : (last = { key: keyOf(look), made: make(look) })).made,
    };
}
const CLOTHES = kept((l) => [l.top, l.topColor, l.skin].join(), (look) => {
    const cloth = new Batch();
    return { cloth, wear: clothes(cloth, look, SHIRTS[look.topColor]!) };
});
/** 頭髮、帽子、鬍子、眼鏡。眼鏡跟著眼睛的位置走 */
const HEADWEAR = kept((l) => [l.shape, l.hair, l.hairColor, l.hat, l.beard, l.glasses, l.eyeGap, l.eyeY].join(), (look) => {
    const [b, skull, c, hat] = [new Batch(), new Skull(look.shape), HAIR_COLORS[look.hairColor]!, HAT[look.hat]];
    hair(b, skull, look.hair, c, hat.press);
    hat.put(b, skull);
    beard(b, skull, look.beard, c);
    if (look.glasses !== 'none') glasses(b, skull, look, SPECS[look.glasses]);
    return b;
});
/** 身上、頭上的東西先做好，一次做一樣。都做好了回 `false` */
export function sew(look: Look): boolean {
    const due = [CLOTHES, HEADWEAR].find((x) => !x.has(look));
    due?.of(look);
    return due !== undefined;
}

const SPECS = { round: { color: '#8a5a2a' }, square: { color: '#20222a', square: true }, shades: { color: '#17181d', lens: '#17181d', square: true }, flame: { color: '#ff5a1c', lens: '#2b120c', square: true, flames: '#ffd23f' } } as const;

export function outfitOf(look: Look): Outfit {
    const c = HAIR_COLORS[look.hairColor]!;
    const { cloth, wear } = CLOTHES.of(look);
    return {
        skin: SKINS[look.skin]!, tall: 1, wide: 1, shoes: null, brow: c, earless: hidesEars(look.hair),
        ...wear,
        face: look,
        dress({ head, body }: Bodies, only?: Half) {
            if (only !== 'head') body.take(cloth);
            if (only !== 'body') head.take(HEADWEAR.of(look));
        },
    };
}
