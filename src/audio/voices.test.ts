import { expect, it } from 'vitest';
import { takes } from '../../tools/voice-lines.ts';

// 改了台詞沒重錄：檔案還在、沒有人會放，那個人那一句會突然變回咿呀聲
it('有錄音的人，每一句都有錄，也沒有多出來的', () => {
    const files = Object.keys(import.meta.glob('./voices/*.mp3')).map((path) => path.replace(/^.*\/|\.mp3$/g, ''));
    const recorded = new Set(files.map((id) => id.split('-')[0]));
    const wanted = takes.filter((t) => recorded.has(t.who)).map((t) => t.id);
    expect(files.toSorted(), '跑 npm run voice 看少了哪幾句').toEqual(wanted.toSorted());
});
