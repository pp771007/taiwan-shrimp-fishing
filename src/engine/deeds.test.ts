import { describe, expect, it } from 'vitest';
import { HOUR_MS } from './balance.ts';
import { Game, newSave, type Save } from './game.ts';
import { HATS } from './look.ts';
import { SEATS } from './pool.ts';

function seated(change: Partial<Save> = {}): Game {
    const game = new Game({ ...newSave(), ticketMs: HOUR_MS, deeds: ['first'], ...change }, 3);
    game.sit(SEATS.find((s) => !game.npcs.some((n) => n.seat.id === s.id))!.id);
    return game;
}
/** 拉一隻普通的上岸、收進網子。下在不會跟隔壁纏線的地方：纏線自己就是一項成就 */
function land(game: Game): void {
    const f = game.fishing;
    const s = game.seat!;
    const [x, z] = [0, 0.45, -0.45].map((side) => [s.x - Math.sin(s.yaw) * 1.6 + Math.cos(s.yaw) * side, s.z - Math.cos(s.yaw) * 1.6 - Math.sin(s.yaw) * side] as const).find((p) => !game.snags(...p))!;
    for (let i = 0; i < 60_000 && f.phase !== 'landed'; i++) {
        if (f.phase === 'ready') game.cast(x, z, 1000);
        if (f.beat?.kind === 'take' && f.beatT > 700) f.strike();
        if (f.fight) f.setHold(!f.fight.red);
        game.tick(20);
    }
    f.catches = [{ species: 'female', g: 40 }];
    game.stow();
}

describe('成就', () => {
    it('做到了有一份獎可以領，領了才能換上，也換得回來', () => {
        const game = seated({ deeds: [] });
        land(game);
        expect(game.save.prizes).toEqual([{ kind: 'deeds', ids: ['first'] }]);
        expect(game.wear('float', 'classic')).toBe(false);
        game.claim();
        expect(game.wear('float', 'classic')).toBe(true);
        expect(game.wear('float', 'glow')).toBe(false);
        expect(game.save.flair.float).toBe('classic');
        expect(game.wear('float', 'plain')).toBe(true);
    });

    it('以前就做到的，一打開合成一份；再開一次不會重複給', () => {
        const old = newSave();
        Object.assign(old.stats, { caught: 80, bestStreak: 12, doubles: 6 });
        const game = new Game({ ...old, champion: true }, 1);
        expect(game.save.prizes).toEqual([{ kind: 'deeds', ids: ['first', 'streak', 'doubles', 'champion'] }]);
        game.claim();
        expect(new Game(game.save, 2).save.prizes).toEqual([]);
    });

    it('第一次拿冠軍：黃金竿跟獎金是同一份，領了才能換上', () => {
        const game = seated({ rank: 8 });
        game.startMatch();
        game.match!.count = 999;
        for (let i = 0; i < 20_000 && !game.match!.done; i++) game.tick(20);
        expect(game.save.prizes).toEqual([{ kind: 'match', first: true }]);
        expect(game.wear('paint', 'gold')).toBe(false);
        game.claim();
        expect(game.wear('paint', 'gold')).toBe(true);
    });

    it('贏來的衣服帽子沒領之前不能穿；換下會穿回原本那一件', () => {
        const game = new Game({ ...newSave(), rank: 1, deeds: ['first', 'feast'], prizes: [{ kind: 'rank', rank: 1 }, { kind: 'deeds', ids: ['feast'] }] }, 1);
        const mine = () => ['school', 'toque'].map((id) => game.hasWear('hat', HATS.find((h) => h.id === id)!));
        expect(mine()).toEqual([false, false]);
        game.claim();
        expect(mine()).toEqual([true, false]);
        game.claim();
        expect(mine()).toEqual([true, true]);
        const { look } = game.save.me;
        for (const hat of ['cap', 'toque', 'school'] as const) game.dress({ ...look, hat });
        expect(game.save.before).toEqual({ hat: 'cap' });
    });

    it('停電、半夜釣到的才算數', () => {
        const got = (setup: (game: Game) => void) => {
            const game = seated();
            setup(game);
            land(game);
            return game.save.deeds;
        };
        expect(got(() => {})).toEqual(['first']);
        expect(got((g) => (g.blackoutMs = 1e9))).toContain('dark');
        expect(got((g) => (g.late = true))).toContain('night');
    });
});
