import { describe, expect, it } from 'vitest';
import { cancelOutcome, ticketStates } from './refund-model';

describe('cancelOutcome', () => {
  it('refunds a ticket that is not secured yet in full', () => {
    // arrange
    const state = 'unsecured';
    // act
    const outcome = cancelOutcome(state);
    // assert
    expect(outcome).toEqual({ canCancel: true, refund: 'full' });
  });

  it('cancels a secured ticket but does not refund it', () => {
    // arrange
    const state = 'secured';
    // act
    const outcome = cancelOutcome(state);
    // assert
    expect(outcome).toEqual({ canCancel: true, refund: 'none' });
  });

  it('lets every state be cancelled at any time', () => {
    // arrange
    const states = ticketStates;
    // act
    const outcomes = states.map(s => cancelOutcome(s));
    // assert
    expect(outcomes.every(o => o.canCancel)).toBe(true);
  });

  it('knows exactly the two states the FAQ talks about', () => {
    // arrange / act
    const states = [...ticketStates];
    // assert
    expect(states).toEqual(['unsecured', 'secured']);
  });
});
