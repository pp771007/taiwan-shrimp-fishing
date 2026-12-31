/** 玩家自己的造型 → 一套衣服。店裡其他人的在 people.ts */
import { AS_MADE, coverOf, DYES, HAIR_COLORS, PALE_SHIRTS, SHIRTS, SKINS, WARM_SHIRTS, type BeardId, type HatId, type Look } from '../engine/look.ts';
import { apron, BODY, belt, dots, fishingVest, highCollar, hood, jersey, neckband, overalls, placket, shirtCollar, shrimpPrint, tankNeck, varsity, waders, zip } from './clothes.ts';
import { biker, hanbok, lanshan, mix, poncho, puffer, sukajan, TAU, wrap, glow, yukata, type Worn } from './costumes.ts';
import { aodai, prawnHood, prawnsuit, qipao, suit, tang } from './finery.ts';
import { bearHood, bearsuit, bunnyHat, dinoHood, dinosuit, duckHat, frogHat, sharkJacket, TUCKED } from './critters.ts';
import { hair, hidesEars, lock } from './hair.ts';
import { bambooHat, beanie, beret, bucketHat, cap, crown, gat, headcloth, helmet, lionHat, noHat, pomeloHat, prawnHat, schoolHat, sombrero, toque, winBand, zongziHat, type Hat } from './hats.ts';
import { Batch, lerp, rush, smooth01, type Work } from './kit.ts';
import { blossom, bottomOf, socksOf, tartan } from './legs.ts';
import { glasses, type Bodies, type Cut, type Half, type Lower, type Outfit } from './outfit.ts';
import { Skull } from './skull.ts';

const shade = (c: string) => mix(c, '#000000', 0.3);
/** 帽子照選的顏色做；沒選就是它原本的 */
const HAT: Record<HatId, (c?: string) => Hat> = {
    none: () => noHat, cap: (c = '#d43f34') => cap(c, c === '#d43f34' ? '#a3261f' : shade(c), false, '#fff6dc'), back: (c = '#2f6fd0') => cap(c, '#f4efe2', true), bucket: (c) => (c ? bucketHat(c, shade(c)) : bucketHat()),
    bamboo: () => bambooHat, towel: (c) => (c ? headcloth(c, mix(c, '#000000', 0.12)) : headcloth()), school: () => schoolHat, band: (c) => (c ? winBand(c, c === '#d8362c' ? '#ffffff' : '#e02a1c') : winBand()),
    helmet: (c = '#f4efe2') => helmet(c, c === '#d8362c' ? '#fffaf0' : '#d43f34'), beanie: (c = '#b3202a') => beanie(c, '#fbf3df'), beret: (c = '#b3202a') => beret(c),
    crown: () => crown, prawn: () => prawnHat, toque: () => toque, gat: () => gat, sombrero: () => sombrero, lion: () => lionHat, zongzi: () => zongziHat, pomelo: () => pomeloHat, frog: () => frogHat, duck: () => duckHat, bunny: () => bunnyHat,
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

/** 花布的短袖：花樣從身體接到袖子上 */
const printed = (dye: NonNullable<Cut['dye']>, lining: string, fine: Cut['fine'] = [64, 44], to = 0.42): Cut => ({ to, r: (t) => 0.0465 + 0.006 * t, dye, lining, joint: 0.0545, cap: lining, ...(fine && { fine }) });
/** 迷彩：幾層波浪疊起來切成一塊一塊 */
const blotch = (x: number, y: number) => Math.sin(x * 2.1 + Math.sin(y * 1.7) * 1.4) + Math.sin(y * 2.6 + Math.sin(x * 1.3 + 2) * 1.7) + 0.5 * Math.sin((x + y) * 4.3 + 1);
/** 青蛙裝的褲管：寬寬的、膝蓋補一塊 */
const waderLegs = (c: string): Cut => ({ to: 0.97, r: (t) => lerp(0.071, 0.074, t) + 0.002 * Math.sin(t * 40) * smooth01((t - 0.6) * 4), dye: (t, a) => (t > 0.44 && t < 0.62 && Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.8 ? mix(c, '#000000', 0.16) : c), lining: '#2a2b32', kind: 'plastic', fine: [36, 40] });
/** 吊帶褲的褲管：褲腳反摺 */
const overallLegs = (c: string): Cut => ({ to: 0.98, r: (t) => (t > 0.9 ? 0.072 : lerp(0.07, 0.066, t)), dye: (t) => (t > 0.9 ? mix(c, '#ffffff', 0.3) : c), lining: mix(c, '#ffffff', 0.3) });

function clothes(b: Batch, look: Look, c: string): Worn {
    const pale = PALE_SHIRTS.includes(look.topColor);
    const trim = pale ? '#20407e' : '#fffaf0';
    /** 圍裙、青蛙裝裡面那件：跟外面的顏色分得開 */
    const under = look.topColor === 0 ? '#3b8bdb' : '#fbf8ee';
    const stripes = look.topColor === 0 ? '#ffffff' : '#d8362c';
    switch (look.top) {
        case 'stripe':
            // 海軍衫：細的、密的，袖子也有
            for (let y = 0.045; y < 0.33; y += 0.032) belt(b, y, 0.014, trim);
            neckband(b, trim);
            return { top: c, sleeve: 'short', cut: printed((t) => ((t * 11.5) % 1 < 0.42 ? trim : c), c, [28, 60]) };
        case 'vest':
            tankNeck(b, SKINS[look.skin]!, trim);
            return { top: c, sleeve: 'none' };
        case 'flower': {
            // 夏威夷衫：大朵的扶桑花跟葉子，花樣一直印到袖口
            const [petals, leaf, heart] = [pale ? ['#e0483a', '#ff8a5c'] : ['#fffaf0', '#ffd9a8', '#ff9db4'], pale ? '#1f8f6a' : mix(c, '#0f3a2a', 0.6), '#ffc93c'] as const;
            b.add(wrap(0.386, 0.012, () => 0.004, (a, y) => blossom((a / TAU) * 10, y * 11, c, petals, leaf, heart), 230, 86), c, {}, 'matte', glow);
            placket(b, c, '#fff6dc', 0.02, 0.33, 4);
            shirtCollar(b, c);
            return { top: c, sleeve: 'short', cut: printed((t, a) => blossom((a / TAU) * 3, t * 7 + 0.4, c, petals, leaf, heart), c) };
        }
        case 'jacket':
            zip(b, '#cfd4d6');
            highCollar(b, c);
            // 復古運動外套：胸前一條寬的撞色，袖子兩條邊
            b.add(() => BODY.sewn((u, v) => [u * TAU, lerp(0.196, 0.256, v)], 0.0032, { cols: 48, rows: 4 }), trim);
            belt(b, 0.174, 0.009, trim);
            belt(b, 0.014, 0.03, mix(c, '#000000', 0.22), 'matte', 0.005);
            return { top: c, sleeve: 'long', cut: { to: 0.94, r: (t) => (t > 0.88 ? 0.0405 : 0.047), dye: (t, a) => (t > 0.88 ? mix(c, '#000000', 0.22) : Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.2 || Math.abs(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) - 0.42) < 0.09 ? trim : c), lining: c, cap: c, joint: 0.056, fine: [60, 40] } };
        case 'team':
            jersey(b, trim);
            return { top: c, sleeve: 'short' };
        case 'apron':
            apron(b, c);
            neckband(b, under);
            return { top: under, sleeve: 'short' };
        case 'waders':
            waders(b, c);
            neckband(b, under);
            return { top: under, sleeve: 'short', pants: waderLegs(c), shoes: { id: 'rain', color: '#2a2b32' } };
        case 'print':
            if (WARM_SHIRTS.includes(look.topColor)) shrimpPrint(b, '#fff3d6', '#ffd9a0');
            else shrimpPrint(b, '#ff6a3c', '#ffa07a');
            neckband(b, c);
            return { top: c, sleeve: 'short' };
        case 'dots':
            dots(b, trim);
            neckband(b, trim);
            return { top: c, sleeve: 'short', cuff: trim };
        case 'polo':
            shirtCollar(b, trim, 0.034);
            placket(b, c, trim, 0.262, 0.366, 2);
            belt(b, 0.13, 0.016, trim);
            return { top: c, sleeve: 'short', rings: { color: trim, at: [0.36] } };
        case 'camo': {
            const toward = (to: string, k: number) => mix(c, to, k);
            const tones = [toward('#1d2418', 0.5), toward('#f3ecd0', 0.38), toward('#3d2c1c', 0.72)] as const;
            const patch = (x: number, y: number) => { const k = blotch(x, y); return k > 1.15 ? tones[0] : k < -1.05 ? tones[1] : Math.abs(k - 0.25) < 0.3 ? tones[2] : c; };
            b.add(wrap(0.386, 0.012, () => 0.004, (a, y) => patch(Math.sin(a) * 2.6 + 4, y * 22 + Math.cos(a) * 2.6), 190, 74), c, {}, 'matte', glow);
            neckband(b, tones[0]);
            return { top: c, sleeve: 'short', cut: printed((t, a) => patch(Math.sin(a) * 1.4 + 9, t * 7 + Math.cos(a) * 1.4), c) };
        }
        case 'plaid': {
            const [dark, thin] = [pale ? '#7a4a3a' : mix(c, '#101218', 0.8), pale ? '#ffffff' : '#ffe9b8'];
            // 法蘭絨格子：直橫交叉的地方更深，袖子接著織
            b.add(wrap(0.386, 0.012, () => 0.004, (a, y) => tartan((a / TAU) * 11, y * 10.5, c, dark, thin), 220, 86), c, {}, 'matte', glow);
            shirtCollar(b, c);
            placket(b, c, '#ffffff', 0.03, 0.362, 5);
            for (const s of [-1, 1]) b.add(() => BODY.patch(s * 0.072, 0.262, 0.052, 0.056, 0.004, 0.003), mix(c, dark, 0.35));
            return { top: c, sleeve: 'long', cut: { ...printed((t, a) => (t > 0.86 ? mix(c, dark, 0.35) : tartan((a / TAU) * 3.4, t * 7.2, c, dark, thin)), c, [60, 80], 0.92), r: (t) => (t > 0.86 ? 0.0415 : 0.047) } };
        }
        case 'hoodie':
            hood(b, c, trim);
            return { top: c, sleeve: 'long' };
        case 'pockets':
            fishingVest(b, c, pale ? '#7d705a' : '#23262c');
            neckband(b, under);
            return { top: under, sleeve: 'short' };
        case 'overalls':
            for (const y of [0.2, 0.25, 0.3]) belt(b, y, 0.02, stripes);
            overalls(b, c, trim);
            neckband(b, under);
            return { top: under, sleeve: 'short', pants: overallLegs(c), rings: { color: stripes, at: [0.2, 0.32] } };
        case 'varsity':
            varsity(b, c, trim);
            shrimpPrint(b, trim, trim, [0.07, 0.262, 0.42]);
            return { top: c, sleeve: 'long', sleeveColor: pale ? '#5a4636' : '#f4ead2', cuff: c, rings: { color: c, at: [0.88] } };
        case 'yukata': return yukata(b, look, c);
        case 'hanbok': return hanbok(b, look, c);
        case 'lanshan': return lanshan(b, look, c);
        case 'poncho': return poncho(b, look, c);
        case 'sukajan': return sukajan(b, look, c);
        case 'puffer': return puffer(b, look, c);
        case 'biker': return biker(b, look, c);
        case 'suit': return suit(b, look, c);
        case 'qipao': return qipao(b, look, c);
        case 'aodai': return aodai(b, look, c);
        case 'tang': return tang(b, look, c);
        case 'prawnsuit': return prawnsuit(b);
        case 'bearsuit': return bearsuit(b);
        case 'dinosuit': return dinosuit(b);
        case 'shark': return sharkJacket(b, look, c);
        default:
            neckband(b, trim);
            return { top: c, sleeve: 'short' };
    }
}

/** 最後做的那一份留著。自己、照片裡的自己穿的常常一樣，花的、迷彩的一件要貼上百片，不要重做 */
function kept<T>(keyOf: (look: Look) => string, make: (look: Look) => Work<T>) {
    let last: { key: string; made: T } | null = null;
    return function* (look: Look): Work<T> {
        const key = keyOf(look);
        if (last?.key === key) return last.made;
        const made = yield* make(look);
        last = { key, made };
        yield;
        return made;
    };
}
const clothesFor = kept((l) => [l.top, l.topColor, l.skin].join(), function* (look) {
    const cloth = new Batch();
    const wear = clothes(cloth, look, SHIRTS[look.topColor]!);
    yield* cloth.bake();
    return { cloth, wear };
});
/** 布偶裝連在一起的帽子，蝦子的另外趴一隻在頭上 */
const HOODS: Partial<Record<Look['top'], (b: Batch) => void>> = { prawnsuit: (b) => { prawnHood(b); prawnHat.put(b, new Skull('round')); }, bearsuit: bearHood, dinosuit: dinoHood };
/** 頭髮、帽子、鬍子、眼鏡。眼鏡跟著眼睛的位置走 */
const headwearFor = kept((l) => [l.shape, l.skin, l.hair, l.hairColor, l.hat, l.hatColor, coverOf(l, 'hat')?.item.id, l.beard, l.glasses, l.glassesColor, l.eyeGap, l.eyeY].join(), function* (look) {
    // 布偶裝連帽子一起
    const hooded = coverOf(look, 'hat') && HOODS[look.top];
    const [b, skull, c, hat]: [Batch, Skull, string, Hat] = [new Batch(), new Skull(look.shape), HAIR_COLORS[look.hairColor]!, HAT[hooded ? 'prawn' : look.hat](look.hatColor === AS_MADE ? undefined : DYES[look.hatColor])];
    hair(b, skull, hooded && look.hair !== 'none' ? 'short' : look.hair, c, hooded ? TUCKED : hat.press, SKINS[look.skin]!);
    yield* b.bake();
    if (hooded) hooded(b);
    else hat.put(b, skull);
    yield;
    beard(b, skull, look.beard, c);
    if (look.glasses !== 'none') glasses(b, skull, look, { ...SPECS[look.glasses], ...(look.glassesColor !== AS_MADE && look.glasses !== 'flame' && { color: DYES[look.glassesColor]! }) });
    yield* b.bake();
    return b;
});
const SPECS = { round: { color: '#8a5a2a' }, square: { color: '#20222a', square: true }, shades: { color: '#17181d', lens: '#17181d', square: true }, pilot: { color: '#c9a24a', lens: '#2f3a34', shape: 'pilot' }, heart: { color: '#ff4d7d', lens: '#7a1230', shape: 'heart' }, flame: { color: '#ff5a1c', lens: '#2b120c', square: true, flames: '#ffd23f' } } as const satisfies Record<string, Parameters<typeof glasses>[3]>;

export function* sew(look: Look): Work<Outfit> {
    const c = HAIR_COLORS[look.hairColor]!;
    const { cloth, wear } = yield* clothesFor(look);
    const headwear = yield* headwearFor(look);
    const { pants, shoes, gloves, skirts = [], ...top } = wear;
    const legs = pants === undefined ? bottomOf(look) : { pants };
    const below = 'skirts' in legs ? legs.skirts ?? [] : [];
    const mine: Lower = {
        pants: legs.pants, trim: 'trim' in legs ? legs.trim : undefined, socks: coverOf(look, 'socks') ? null : socksOf(look),
        shoes: shoes ?? { id: look.shoes, color: DYES[look.shoesColor]! }, gloves: gloves ?? { id: look.gloves, color: DYES[look.glovesColor]! },
    };
    // 長衫底下又穿裙子：外面那件撐開一點，裡面的才不會穿出來
    const over = below.length ? skirts.map((s) => ({ ...s, line: s.line.map(([r, y]) => [r + 0.03 * smooth01((0.06 - y) * 8), y] as const) })) : skirts;
    return {
        skin: SKINS[look.skin]!, tall: 1, wide: 1, shoes: null, mine, skirts: [...below, ...over], trousers: mix(legs.pants?.dye?.(0.02, 0.6) ?? below[0]?.dye(0, 0) ?? skirts[0]?.dye(0.5, 0.2) ?? DYES[look.bottomColor]!, '#000000', 0), brow: c, earless: hidesEars(look.hair),
        ...top,
        face: look,
        dress({ head, body }: Bodies, only?: Half) {
            if (only !== 'head') body.take(cloth);
            if (only !== 'body') head.take(headwear);
        },
    };
}
/** 釣蝦的時候看得到的那隻手：手套、袖子跟身上這一套一樣 */
export function grasp(look: Look): { skin: string; glove: Lower['gloves']; sleeve: { from: number; color: string } | null } {
    const o = rush(sew(look));
    const to = o.cut?.to ?? (o.sleeve === 'long' ? 0.94 : 0);
    const color = o.cut?.dye ? mix(o.cut.dye(to - 0.01, 0.4), '#000000', 0) : o.cuff ?? o.sleeveColor ?? o.top;
    return { skin: o.skin, glove: o.mine!.gloves, sleeve: to > 0.6 ? { from: 0.028 + (0.94 - to) * 0.3, color } : null };
}
