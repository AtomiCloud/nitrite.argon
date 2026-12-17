import type { MascotMood } from '@/components/brand/mascot';

/**
 * One small seal per FAQ group, each a different pose from the brand set.
 * Kept different from the neighbours on the page: the "why" block above uses
 * `idle`, the hero waves, the closing CTA cheers (see landing-sections.tsx).
 */
export const faqSealMood = {
  /** "About the service": the doubts people bring (refunds, changes, data), a seal with a sweat drop, answered below */
  general: 'worried',
  /** "Riding the KTMB shuttle": we do the waiting, you can nap on the ride */
  ktmb: 'sleepy',
} as const satisfies Record<string, MascotMood>;

export type FaqGroup = keyof typeof faqSealMood;
