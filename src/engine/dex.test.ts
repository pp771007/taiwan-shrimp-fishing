import { describe, expect, it } from 'vitest';
import { cleanSave } from '../app/save.ts';
import { COLORFUL, COLORS, HOUR_MS, SPECIES, baitOf, speciesOf, type BaitId, type DrinkId, type SpeciesId } from './balance.ts';
import { deedOf } from './deeds.ts';
import type { Catch, FishingEnv } from './fishing.ts';
import { Game, gateOf, newSave, type Save, type Snap } from './game.ts';
import { SEATS } from './pool.ts';

function seated(change: Partial<Save> = {}, seed = 5): Game {
    const game = new Game({ ...newSave(), ticketMs: HOUR_MS, deeds: ['first'], ...change }, seed);
    game.sit(SEATS.find((s) => !game.npcs.some((n) => n.seat.id === s.id))!.id);
    return game;
}
function keep(game: Game, ...catches: Catch[]): void {
    Object.assign(game.fishing, { phase: 'landed', catches });
    game.stow();
}
/** 直接抽很多隻，看各來幾隻、幾隻變色 */
function draw(game: Game, n: number, set: { bait?: BaitId; drink?: DrinkId } = {}) {
    const inside = game.fishing as unknown as { env: FishingEnv; getEnv: () => FishingEnv; choose(lure: null): { id: SpeciesId }; dye(id: SpeciesId): string | null };
    inside.env = { ...inside.getEnv(), bait: baitOf(set.bait ?? 'dry'), drink: () => set.drink ?? null };
    const came: Partial<Record<SpeciesId, number>> = {};
    const dyed: string[] = [];
    for (let i = 0; i < n; i++) {
        const { id } = inside.choose(null);
        came[id] = (came[id] ?? 0) + 1;
        const color = inside.dye('male');
        if (color) dyed.push(color);
    }
    return { came, dyed };
}

describe('圖鑑', () => {
    it('有來歷的蝦，做到那件事之前不會來，做到了就會來', () => {
        for (const { id, deed } of SPECIES) {
            if (!deed) continue;
            expect(gateOf(speciesOf(id), newSave())).toBe('deed');
            expect(draw(seated({ rank: 8 }), 3000).came[id]).toBeUndefined();
            const game = seated({ rank: 8, deeds: ['first', deed] });
            expect(gateOf(speciesOf(id), game.save)).toBeNull();
            expect(draw(game, 3000).came[id]).toBeGreaterThan(0);
        }
    });

    it('用牠愛吃的餌比較常來，而且那種餌買得到', () => {
        for (const s of SPECIES) if (s.loves) {
            const bait = baitOf(s.loves);
            expect(bait.price).toBeGreaterThan(0);
            const deeds = s.deed ? [s.deed] : [];
            const of = (b: BaitId) => draw(seated({ rank: 8, deeds: ['first', ...deeds] }), 12_000, { bait: b }).came[s.id]!;
            expect(of(s.loves), s.name).toBeGreaterThan(of('dry') * 1.5);
        }
    });

    it('七彩汽水：變色的常來，而且先來沒釣過的', () => {
        const game = seated({ dex: { male: { count: 9, bestG: 90, colors: ['white', 'pink', 'black'] } } });
        const plain = draw(game, 8000).dyed;
        const fizzy = draw(game, 8000, { drink: 'rainbow' }).dyed;
        expect(fizzy.length / plain.length).toBeGreaterThan(6);
        expect(new Set(plain).size).toBe(COLORS.length);
        expect(new Set(fizzy)).toEqual(new Set(['gold']));
    });

    it('第一隻變色的送七彩汽水；之後比贏隔壁也是送這個', () => {
        const game = seated();
        keep(game, { species: 'male', g: 90, color: 'pink' });
        expect(game.save.prizes).toContainEqual({ kind: 'color', drink: 'rainbow' });
        const had = game.save.prizes.length;
        keep(game, { species: 'male', g: 91, color: 'gold' });
        expect(game.save.prizes).toHaveLength(had);
        const closet = ['socks:prawn'];
        const duel = (save: Partial<Save>) => {
            const g = seated({ closet, ...save });
            g.duel = { id: 'kid', on: true, extra: false, leftMs: 1, mine: 3, theirs: 0 };
            for (let i = 0; i < 200 && g.duel; i++) g.tick(20);
            return g.save.prizes.find((p) => p.kind === 'duel');
        };
        expect(duel({ dex: game.save.dex })).toEqual({ kind: 'duel', drink: 'rainbow' });
        expect(duel({})).not.toEqual({ kind: 'duel', drink: 'rainbow' });
    });

    it('雙弓跟彩帶蝦不送七彩汽水', () => {
        const game = seated({ dex: { male: { count: 1, bestG: 90, colors: ['pink'] } } });
        for (let i = 0; i < 100; i++) {
            keep(game, { species: 'ribbon', g: 90 });
            keep(game, { species: 'male', g: 90 }, { species: 'male', g: 90 });
        }
        const got = game.save.prizes.flatMap((p) => (p.kind === 'double' || p.kind === 'ribbon' ? [p.drink] : []));
        expect(got).toHaveLength(200);
        expect(got).not.toContain('rainbow');
    });

    it('扯斷線的那隻帶著鉤子跑了，會再回來，釣到就兩清', () => {
        const game = seated({ stats: { ...newSave().stats, caught: 40 } });
        const lured = () => {
            const inside = game as unknown as { lure(): SpeciesId | null };
            return Array.from({ length: 400 }, () => inside.lure()).filter((id) => id === 'grudge').length;
        };
        expect([lured(), gateOf(speciesOf('grudge'), game.save)]).toEqual([0, 'snap']);
        game.fishing.events.push({ type: 'lose', why: 'burst', species: 'male' });
        game.tick(20);
        expect([game.save.grudge, gateOf(speciesOf('grudge'), game.save)]).toEqual([true, null]);
        expect(lured()).toBeGreaterThan(10);
        keep(game, { species: 'grudge', g: 100 });
        expect([game.save.grudge, lured()]).toEqual([false, 0]);
    });

    it('躲雨蝦：外面下雨才來，一場雨多半碰得到一次；雨停了就不來，蝦王賽也不來', () => {
        const game = seated({ stats: { ...newSave().stats, caught: 40 } });
        const share = () => {
            const inside = game as unknown as { lure(): SpeciesId | null };
            return Array.from({ length: 2000 }, () => inside.lure()).filter((id) => id === 'leaf').length / 2000;
        };
        expect([share(), gateOf(speciesOf('leaf'), game.save)]).toEqual([0, 'rain']);
        game.raining = true;
        const first = share();
        // 一場雨大概夠下四十竿
        expect(1 - (1 - first) ** 40).toBeGreaterThan(0.8);
        keep(game, { species: 'leaf', g: 70 });
        expect(gateOf(speciesOf('leaf'), game.save)).toBeNull();
        expect(share()).toBeLessThan(first / 2);
        game.raining = false;
        expect(share()).toBe(0);
    });

    it('舊的存檔：以前斷過線的，那隻也在；沒有新的那幾種也讀得進來', () => {
        const old: Record<string, unknown> = { ...newSave(), dex: { male: { count: 3, bestG: 90 } }, stats: { ...newSave().stats, caught: 90, snaps: 4 } };
        delete old.grudge;
        expect(cleanSave(old)).toMatchObject({ grudge: true, dex: { male: { count: 3, bestG: 90 } } });
        expect(cleanSave({ ...old, stats: newSave().stats })!.grudge).toBe(false);
    });

    it('第一次釣到的、最重的各留一張照片，當時穿什麼就是什麼', () => {
        const game = seated();
        const catchAt = (now: number, g: number) => {
            game.now = now;
            keep(game, { species: 'male', g });
        };
        const shirt = (snap?: Snap) => game.save.looks[snap!.look]!.topColor;
        game.save.me.look.topColor = 1;
        catchAt(1000, 80);
        expect(game.save.dex.male).toMatchObject({ first: { g: 80, at: 1000 } });
        expect(game.save.dex.male!.best).toBeUndefined();
        game.save.me.look.topColor = 2;
        catchAt(2000, 70);
        expect(game.save.dex.male!.best).toBeUndefined();
        catchAt(3000, 90);
        game.save.me.look.topColor = 3;
        catchAt(4000, 100);
        const { first, best } = game.save.dex.male!;
        expect([first!.g, first!.at, shirt(first), best!.g, best!.at, shirt(best)]).toEqual([80, 1000, 1, 100, 4000, 3]);
        // 被蓋掉的那張穿的不用留
        catchAt(5000, 101);
        expect(game.save.looks).toHaveLength(2);
        expect(cleanSave(JSON.parse(JSON.stringify(game.save)))).toMatchObject({ dex: game.save.dex, looks: game.save.looks });
    });

    it('有照片以前就釣到的：破紀錄才有照片，不會冒充第一次；照片壞掉不影響進度', () => {
        const game = seated({ dex: { male: { count: 3, bestG: 90 } } });
        keep(game, { species: 'male', g: 80 });
        expect(game.save.dex.male).toEqual({ count: 4, bestG: 90 });
        keep(game, { species: 'male', g: 95 });
        expect(game.save.dex.male!.first).toBeUndefined();
        expect(game.save.dex.male!.best!.g).toBe(95);
        expect(cleanSave({ ...game.save, looks: 'x' })!.dex.male).toEqual({ count: 5, bestG: 95 });
    });

    it('會變色的身上都沒有別的東西；藏起來的成就名稱不會寫在蝦子的說明裡', () => {
        for (const id of COLORFUL) expect(speciesOf(id).deed).toBeUndefined();
        for (const { deed, note } of SPECIES) if (deed && deedOf(deed).hidden) expect(note).not.toContain(deedOf(deed).how);
    });
});
