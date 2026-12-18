import { describe, expect, it } from 'vitest';
import { canPress, nextPhase, returnPhase, showsOpeningScreen, type SaveEvent, type SavePhase } from './save-phase';

const run = (start: SavePhase, ...events: SaveEvent[]) => events.reduce(nextPhase, start);

describe('save phase', () => {
  it('goes idle -> opening -> redirected on the real hosted-page flow', () => {
    // arrange / act
    const opening = run('idle', 'press');
    const redirected = run('idle', 'press', 'sent');
    // assert
    expect(opening).toBe('opening');
    expect(redirected).toBe('redirected');
  });

  it('shows the full-screen opening state from the press until the browser has left, and nowhere else', () => {
    const shown = (['idle', 'opening', 'redirected', 'entering', 'saving'] as const).filter(showsOpeningScreen);
    expect(shown).toEqual(['opening', 'redirected']);
  });

  it('ignores a second press while anything is under way (one setup per press)', () => {
    for (const busy of ['opening', 'redirected', 'entering', 'saving'] as const) {
      expect(canPress(busy)).toBe(false);
      expect(nextPhase(busy, 'press')).toBe(busy);
    }
    expect(canPress('idle')).toBe(true);
  });

  it('restores the page when the setup or the redirect fails, so the customer can try again', () => {
    expect(run('idle', 'press', 'failed')).toBe('idle');
    expect(run('idle', 'press', 'sent', 'restored')).toBe('idle');
    expect(run('idle', 'press', 'restored')).toBe('idle');
    expect(canPress(run('idle', 'press', 'failed'))).toBe(true);
  });

  it('restores the page when the hosted redirect never leaves (the watchdog fails a "redirected" page)', () => {
    // arrange: the hand-over was sent, so the page is on the full-screen "redirected" state
    const redirected = run('idle', 'press', 'sent');
    // act
    const after = nextPhase(redirected, 'failed');
    // assert: back to idle, with the opening screen gone and another press allowed
    expect(after).toBe('idle');
    expect(showsOpeningScreen(after)).toBe(false);
    expect(canPress(after)).toBe(true);
  });

  it('a late failure after the page was restored changes nothing', () => {
    expect(run('idle', 'press', 'restored', 'failed')).toBe('idle');
    expect(run('idle', 'press', 'restored', 'sent')).toBe('idle');
  });

  it('env=fake: opening -> entering (test form) -> saving, and back to entering when the form is rejected', () => {
    expect(run('idle', 'press', 'ready')).toBe('entering');
    expect(run('idle', 'press', 'ready', 'submit')).toBe('saving');
    expect(run('idle', 'press', 'ready', 'submit', 'rejected')).toBe('entering');
    expect(showsOpeningScreen(run('idle', 'press', 'ready'))).toBe(false);
  });

  it('reset always goes back to idle', () => {
    for (const p of ['opening', 'redirected', 'entering', 'saving'] as const)
      expect(nextPhase(p, 'reset')).toBe('idle');
  });

  it('does not take events that do not apply to the phase', () => {
    expect(nextPhase('idle', 'sent')).toBe('idle');
    expect(nextPhase('idle', 'submit')).toBe('idle');
    expect(nextPhase('entering', 'failed')).toBe('entering');
    expect(nextPhase('saving', 'failed')).toBe('saving');
    expect(nextPhase('redirected', 'ready')).toBe('redirected');
  });
});

describe('return phase', () => {
  it('is saving while complete runs, then a result', () => {
    expect(returnPhase({ kind: 'working' })).toBe('saving');
    for (const kind of ['saved', 'pending', 'failed', 'cancelled']) expect(returnPhase({ kind })).toBe('result');
  });
});
