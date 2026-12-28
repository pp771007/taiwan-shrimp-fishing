/** 玩家自己的造型 → 一套衣服。店裡其他人的在 people.ts */
import { HAIR_COLORS, PALE_SHIRTS, SHIRTS, SKINS, type BeardId, type HatId, type Look } from '../engine/look.ts';
import { apron, belt, flowers, highCollar, jersey, neckband, shirtCollar, tankNeck, waders, zip } from './clothes.ts';
import { hair, hidesEars, lock } from './hair.ts';
import { bambooHat, bucketHat, cap, crown, headcloth, helmet, noHat, prawnHat, schoolHat, toque, winBand, type Hat } from './hats.ts';
import { Batch, lerp, smooth01 } from './kit.ts';
import { glasses, type Bodies, type Outfit } from './outfit.ts';
import type { Skull } from './skull.ts';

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

function clothes(b: Batch, look: Look, c: string): Pick<Outfit, 'top' | 'sleeve' | 'trousers'> & Partial<Pick<Outfit, 'shoes' | 'piping'>> {
    const pale = PALE_SHIRTS.includes(look.topColor);
    const trim = pale ? '#20407e' : '#fffaf0';
    const jeans = '#3f5478';
    /** 圍裙、青蛙裝裡面那件：跟外面的顏色分得開 */
    const under = look.topColor === 0 ? '#3b8bdb' : '#fbf8ee';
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
        default:
            neckband(b, trim);
            return { top: c, sleeve: 'short', trousers: jeans };
    }
}

const SPECS = { round: { color: '#8a5a2a' }, square: { color: '#20222a', square: true }, shades: { color: '#17181d', lens: '#17181d', square: true }, flame: { color: '#ff5a1c', lens: '#2b120c', square: true, flames: '#ffd23f' } } as const;

export function outfitOf(look: Look): Outfit {
    const c = HAIR_COLORS[look.hairColor]!;
    const wear = clothes(new Batch(), look, SHIRTS[look.topColor]!);
    return {
        skin: SKINS[look.skin]!, tall: 1, wide: 1, shoes: null, brow: c, earless: hidesEars(look.hair),
        ...wear,
        face: look,
        dress({ head, body, skull, f }: Bodies) {
            const hat = HAT[look.hat];
            hair(head, skull, look.hair, c, hat.press);
            hat.put(head, skull);
            beard(head, skull, look.beard, c);
            if (look.glasses !== 'none') glasses(head, skull, f, SPECS[look.glasses]);
            clothes(body, look, SHIRTS[look.topColor]!);
        },
    };
}
