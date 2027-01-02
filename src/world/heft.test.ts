import { expect, test } from 'vitest';
import { SPECIES, speciesOf } from '../engine/balance.ts';
import { heftOf, mightOf } from './heft.ts';

test('越重越沉，母蝦沒感覺，大隻的最輕那隻也沉得出來', () => {
    expect(heftOf(speciesOf('female').grams[1])).toBe(0);
    for (const s of SPECIES.filter((x) => x.big && x.id !== 'remote')) expect(heftOf(s.grams[0]), s.name).toBeGreaterThan(0.25);
    expect(heftOf(speciesOf('bigbro').grams[0])).toBeGreaterThan(heftOf(speciesOf('male').grams[1]));
});

test('越大隻彈得越兇，小隻的跟以前一樣', () => {
    const might = (g: number) => mightOf(heftOf(g));
    expect(might(speciesOf('female').grams[1])).toBe(1);
    expect(might(speciesOf('bigbro').grams[1])).toBeGreaterThan(might(speciesOf('blue').grams[0]));
    expect(might(speciesOf('bigbro').grams[1])).toBeGreaterThan(2);
});
