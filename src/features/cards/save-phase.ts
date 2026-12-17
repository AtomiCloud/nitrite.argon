/**
 * Where "save a card" stands, as a tiny state machine (pure: <useCardSave/> drives it, <CardLoadingScreen/> reads it).
 *
 *   idle ──press──▶ opening ──sent──▶ redirected          (the browser is leaving for Airwallex)
 *     ▲                │  └──ready (env=fake)──▶ entering ◀──┐
 *     │                │                          └─save──▶ saving ─┘ (failed)
 *     └── failed / restored / reset ◀─────────────┴──────────┘
 *
 * `opening` and `redirected` are the two moments the WHOLE screen shows the loading state: from the press until the
 * browser has left. `restored` is the customer coming back (browser back / bfcache) to a page that still thinks it is
 * leaving. Only `press` from `idle` starts anything, so a second press while busy is ignored.
 */
export type SavePhase = 'idle' | 'opening' | 'redirected' | 'entering' | 'saving';

export type SaveEvent =
  /** the customer pressed "Add a card" */
  | 'press'
  /** Card/setup (or the SDK) failed, or the hosted-page redirect never left (the 30 s watchdog) */
  | 'failed'
  /** Card/setup answered and env=fake: show the test form */
  | 'ready'
  /** the hosted-page redirect was handed to the browser */
  | 'sent'
  /** env=fake: "Save card" pressed on the test form */
  | 'submit'
  /** env=fake: the test form could not confirm the card */
  | 'rejected'
  /** the page was shown again from the back/forward cache, or the redirect never left */
  | 'restored'
  /** the customer switched away (cancel, another payment method) */
  | 'reset';

export function nextPhase(phase: SavePhase, event: SaveEvent): SavePhase {
  switch (event) {
    case 'reset':
      return 'idle';
    case 'press':
      return phase === 'idle' ? 'opening' : phase;
    case 'failed':
      return phase === 'opening' || phase === 'redirected' ? 'idle' : phase;
    case 'ready':
      return phase === 'opening' ? 'entering' : phase;
    case 'sent':
      return phase === 'opening' ? 'redirected' : phase;
    case 'restored':
      return phase === 'opening' || phase === 'redirected' ? 'idle' : phase;
    case 'submit':
      return phase === 'entering' ? 'saving' : phase;
    case 'rejected':
      return phase === 'saving' ? 'entering' : phase;
  }
}

/** The full-screen "opening the secure card page" state: from the press until the browser has left. */
export const showsOpeningScreen = (phase: SavePhase) => phase === 'opening' || phase === 'redirected';

/** Another press is allowed only when nothing is under way. */
export const canPress = (phase: SavePhase) => phase === 'idle';

/** Coming back from Airwallex: `saving` while "complete" runs, then a `result` (saved / still confirming / try again). */
export type ReturnPhase = 'saving' | 'result';
export const returnPhase = (state: { kind: string }): ReturnPhase => (state.kind === 'working' ? 'saving' : 'result');
