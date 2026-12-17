import { describe, expect, it } from 'vitest';
import { buildStepBands, stepBands } from './step-bands';

describe('stepBands (BunnyBooker row rhythm)', () => {
  it('runs navy, paper, paper, navy, paper for steps 1–5', () => {
    // arrange / act
    const tones = stepBands.map(b => `${b.step}:${b.tone}`);
    // assert
    expect(tones).toEqual(['1:block', '2:paper', '3:paper', '4:block', '5:paper']);
  });

  it('swaps the art side on every row', () => {
    // arrange / act
    const sides = stepBands.map(b => b.artFirst);
    // assert
    expect(sides).toEqual([false, true, false, true, false]);
  });

  it('puts wavy edges on navy bands only, and a dashed rule between two paper bands', () => {
    // arrange / act
    const waves = stepBands.filter(b => b.waveIn || b.waveOut).map(b => b.step);
    const rules = stepBands.filter(b => b.ruleAbove).map(b => b.step);
    // assert
    expect(waves).toEqual([1, 4]);
    expect(rules).toEqual([3]);
  });

  it('never rules the first band, whatever the tones', () => {
    // arrange
    const tones = ['paper', 'paper', 'block'] as const;
    // act
    const bands = buildStepBands(tones);
    // assert
    expect(bands.map(b => b.ruleAbove)).toEqual([false, true, false]);
  });
});
