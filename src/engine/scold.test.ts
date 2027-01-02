import { describe, expect, it } from 'vitest';
import { HOUR_MS } from './balance.ts';
import { Game, newSave } from './game.ts';
import { SEATS, crosses } from './pool.ts';

const FREE = 4;
/** 玩家坐 6 號，小高坐轉角另一邊的 5 號；`spot` 從他的線上面跨過去 */
function corner() {
    const game = new Game({ ...newSave(), ticketMs: HOUR_MS * 3 }, 7);
    const me = SEATS[5]!;
    const others = SEATS.filter((s) => s.id !== 5 && s.id !== 4);
    game.npcs.forEach((n, i) => Object.assign(n, n.id === 'pro' ? { seat: SEATS[FREE]!, spot: { x: 3.2, z: 0.9 } } : { seat: others[i]!, spot: { x: others[i]!.x * 0.9, z: others[i]!.z * 0.7 } }));
    game.sit(5);
    return { game, me, pro: game.npcs.find((n) => n.id === 'pro')!, spot: { x: 2.9, z: 1.5 } };
}
/** 下竿再收回來 */
function across(game: Game, spot: { x: number; z: number }) {
    for (const n of game.npcs) Object.assign(n, { pullingMs: 0, nextMs: 1e9 });
    game.cast(spot.x, spot.z);
    const seen: string[] = [];
    for (let i = 0; i < 400 && (i < 3 || game.fishing.phase !== 'ready'); i++) {
        if (game.fishing.phase === 'soak') game.fishing.reel();
        game.tick(16);
        seen.push(...game.drain().map((e) => e.type));
    }
    return seen;
}

describe('跨到別人的線', () => {
    it('線段交叉才算，只是靠近不算', () => {
        expect(crosses({ x: 0, z: 0 }, { x: 2, z: 2 }, { x: 0, z: 2 }, { x: 2, z: 0 })).toBe(true);
        expect(crosses({ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 0, z: 0.1 }, { x: 2, z: 0.1 })).toBe(false);
    });

    it('第一次只叩叩，第二次才受不了；唸完搬到空位，一張單只有一次', () => {
        const { game, me, pro, spot } = corner();
        expect(crosses(me, spot, pro.seat, pro.spot)).toBe(true);
        expect(across(game, spot)).toContain('knock');
        expect(game.fedUp).toBeNull();
        across(game, spot);
        expect(game.fedUp).toBe('pro');
        const taken = game.npcs.map((n) => n.seat.id);
        const { nth, to } = game.scold('pro');
        expect([nth, game.save.scolds.pro]).toEqual([0, 1]);
        expect([...taken, me.id]).not.toContain(to!.id);
        expect(pro.seat).toBe(to);
        // 走路的時候線不在水裡，坐下了才又釣
        expect(game.snags(pro.spot.x, pro.spot.z)).toBe(false);
        game.settled('pro');
        expect(pro.upMs).toBe(0);
        expect(game.fedUp).toBeNull();
    });

    it('阿土伯不搬；比賽、有人下戰帖的時候不唸', () => {
        const { game, pro, spot } = corner();
        across(game, spot);
        across(game, spot);
        game.duel = { id: 'kid', on: false, extra: false, leftMs: 1, mine: 0, theirs: 0 };
        expect(game.fedUp).toBeNull();
        game.duel = null;
        expect(game.fedUp).toBe(pro.id);
        expect(game.scold('uncle')).toMatchObject({ to: null, out: true });
    });

    it('換一張單重新算', () => {
        const { game, spot } = corner();
        across(game, spot);
        across(game, spot);
        game.seatNpcs();
        expect(game.fedUp).toBeNull();
    });
});
