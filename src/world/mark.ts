/**
 * 店徽：招牌、海報、網站圖示上的同一隻泰國蝦。
 * 認得出是蝦子靠五樣：往前伸的額劍、往後甩的長鬚、一片壓一片的殼、底下的腳、扇子一樣的尾巴；再加兩支長藍螯才是泰國蝦。
 */
export interface Part {
    d: string;
    fill?: string;
    /** 線條：沒有 `fill` 就只畫線 */
    line?: string;
    width?: number;
}
export interface MarkColors {
    shell: string;
    /** 每片殼後緣的亮邊、肚子 */
    pale: string;
    claw: string;
    ink: string;
}

export const MARK: MarkColors = { shell: '#ff8a3c', pale: '#ffe9b8', claw: '#3f8cff', ink: '#6d0806' };

type V = readonly [number, number];
const n = (v: number) => Math.round(v * 10) / 10;
const at = (p: V) => `${n(p[0])} ${n(p[1])}`;
/** 身體彎成的那個圈：角度 → 從圓心往外 `r` 的點 */
const polar = (deg: number, r: number): V => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r];

/** 肚子這一圈從脖子（右上）逆時針繞到尾巴（右下） */
const NECK = -58;
const TAIL = -288;
const PLATES = 6;
const MID_R = 84;

/** 圓心在 (0, 0)，畫出來大約落在 x −125…190、y −190…150 */
export function shrimpMark({ shell, pale, claw, ink }: MarkColors): Part[] {
    const parts: Part[] = [];
    const wide = (t: number) => 41 - t * 23;
    const step = (TAIL - NECK) / PLATES;

    // 遠的那支螯、鬚，都在身體後面
    for (const d of ['M128 -92C150 -160 60 -196 -58 -176', 'M134 -84C196 -150 120 -214 6 -204']) parts.push({ d, line: ink, width: 13 }, { d, line: pale, width: 6 });
    /** 從肩膀轉 `turn` 度 */
    const arm = (turn: number) => {
        const c = Math.cos((turn * Math.PI) / 180), s = Math.sin((turn * Math.PI) / 180);
        const p = (x: number, y: number): string => at([70 + (x - 70) * c - (y + 34) * s, -34 + (x - 70) * s + (y + 34) * c]);
        const bone = `M${p(70, -34)}L${p(112, 6)}L${p(158, -18)}`;
        parts.push({ d: bone, line: ink, width: 23 }, { d: bone, line: claw, width: 13 });
        parts.push({ d: `M${p(150, -8)}C${p(160, -34)} ${p(182, -52)} ${p(204, -78)}C${p(208, -58)} ${p(202, -40)} ${p(192, -28)}C${p(202, -34)} ${p(214, -38)} ${p(224, -52)}C${p(226, -28)} ${p(206, -4)} ${p(176, 6)}C${p(164, 10)} ${p(152, 4)} ${p(150, -8)}z`, fill: claw, line: ink, width: 7 });
    };
    arm(36);

    // 走路的腳：從頭胸底下往前彎
    for (const [x, y, k] of [[34, -30, 1], [52, -28, 1.05], [70, -30, 1]] as const) {
        const d = `M${x} ${y}l${n(-4 * k)} ${n(34 * k)}l${n(17 * k)} ${n(24 * k)}`;
        parts.push({ d, line: ink, width: 14 }, { d, line: shell, width: 6 });
    }

    // 尾扇：中間一根尖的，兩邊各兩片
    const [tx, ty] = polar(TAIL + 4, MID_R);
    for (const [turn, long, fat] of [[-62, 60, 15], [58, 60, 15], [-30, 70, 16], [28, 70, 16], [0, 62, 10]] as const) {
        const a = ((TAIL - 90 + turn) * Math.PI) / 180;
        const to = (u: number, v: number) => at([tx + Math.cos(a) * u - Math.sin(a) * v, ty + Math.sin(a) * u + Math.cos(a) * v]);
        parts.push({ d: `M${to(0, 0)}C${to(long * 0.35, -fat * 1.25)} ${to(long * 0.95, -fat)} ${to(long, 0)}C${to(long * 0.95, fat)} ${to(long * 0.35, fat * 1.25)} ${to(0, 0)}z`, fill: turn ? shell : pale, line: ink, width: 6 });
    }

    // 殼從尾巴往頭疊，前面的壓住後面的
    for (let i = PLATES - 1; i >= 0; i--) {
        const a = NECK + step * i, b = a + step * 1.22;
        const wa = wide(i / PLATES), wb = wide((i + 1) / PLATES);
        const mid = (a + b) / 2;
        const plate = (from: number, grow: number) => `M${at(polar(from, MID_R + wa))}Q${at(polar((from + b) / 2, MID_R + (wa + wb) / 2 + 7))} ${at(polar(b, MID_R + wb + grow))}L${at(polar(b, MID_R - wb * 0.7))}Q${at(polar(mid - 3, MID_R - wb * 1.75))} ${at(polar(from, MID_R - wa * 0.72))}z`;
        parts.push({ d: plate(a, 2), fill: shell, line: ink, width: 7 });
        const edge = b - step * 0.2;
        parts.push({ d: `M${at(polar(edge, MID_R + wb - 2))}L${at(polar(edge, MID_R - wb * 0.78))}`, line: pale, width: 7 });
    }

    // 頭胸：一整片大殼，前面收尖，上緣長出鋸齒的額劍
    parts.push({
        d: 'M34 -136C62 -140 92 -132 116 -118L196 -138L172 -120L178 -114L156 -110L160 -103L138 -101C146 -92 146 -80 136 -70C114 -48 78 -34 46 -38C28 -62 22 -104 34 -136z',
        fill: shell, line: ink, width: 7,
    });
    parts.push({ d: 'M48 -120C40 -98 44 -70 56 -52', line: pale, width: 7 });
    parts.push({ d: 'M70 -47C98 -52 118 -62 130 -76', line: pale, width: 7 });
    // 短鬚與眼睛
    for (const d of ['M138 -84C160 -84 176 -92 190 -106', 'M136 -76C160 -70 182 -76 198 -88']) parts.push({ d, line: ink, width: 9 }, { d, line: pale, width: 3.5 });
    parts.push({ d: 'M112 -112a14 14 0 1 0 .1 0z', fill: '#1d0f0c', line: ink, width: 5 }, { d: 'M116 -108a4.500 4.500 0 1 0 .1 0z', fill: '#fff' });

    arm(0);
    return parts;
}

/** 畫在畫布上 */
export function drawMark(g: CanvasRenderingContext2D, x: number, y: number, k: number, colors: MarkColors): void {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const { d, fill, line, width } of shrimpMark(colors)) {
        const path = new Path2D(d);
        if (line) {
            g.strokeStyle = line;
            g.lineWidth = width ?? 6;
            g.stroke(path);
        }
        if (fill) {
            g.fillStyle = fill;
            g.fill(path);
        }
    }
    g.restore();
}
