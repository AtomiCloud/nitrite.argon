import type { StepNo } from './step-scenes/scenes';

export type BandTone = 'block' | 'paper';

export type StepBand = {
  step: StepNo;
  tone: BandTone;
  /** desktop: art on the left, words on the right (words always lean towards the art) */
  artFirst: boolean;
  /** a wavy top edge biting into the band above (navy bands only) */
  waveIn: boolean;
  /** a wavy bottom edge biting into the band below (navy bands only) */
  waveOut: boolean;
  /** a dashed rule between two paper bands (BunnyBooker's <hr>) */
  ruleAbove: boolean;
};

/**
 * BunnyBooker's step rhythm: colour, white, white, colour, white, each step its
 * own full-width row, the art swapping sides every row. SnatcherSeal's colour
 * is the navy block.
 */
const TONES: readonly BandTone[] = ['block', 'paper', 'paper', 'block', 'paper'];

export function buildStepBands(tones: readonly BandTone[] = TONES): StepBand[] {
  return tones.map((tone, i) => {
    const prev = tones[i - 1];
    return {
      step: (i + 1) as StepNo,
      tone,
      artFirst: i % 2 === 1,
      waveIn: tone === 'block',
      waveOut: tone === 'block',
      ruleAbove: tone === 'paper' && prev === 'paper',
    };
  });
}

export const stepBands = buildStepBands();
