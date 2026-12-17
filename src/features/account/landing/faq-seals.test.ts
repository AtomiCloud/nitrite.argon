import { describe, expect, it } from 'vitest';
import { faqSealMood } from './faq-seals';

describe('faqSealMood', () => {
  it('gives every FAQ group its own pose (no repeats)', () => {
    // arrange
    const moods = Object.values(faqSealMood);
    // act
    const unique = new Set(moods);
    // assert
    expect(unique.size).toBe(moods.length);
  });

  it('avoids the pose of the neighbouring sections (why = idle, closing CTA = cheer)', () => {
    // arrange
    const neighbours = ['idle', 'cheer'];
    // act
    const clashes = Object.values(faqSealMood).filter(m => neighbours.includes(m));
    // assert
    expect(clashes).toEqual([]);
  });
});
