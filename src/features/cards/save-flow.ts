import { localProblem, type Failure } from '@/lib/api/problem';
import type { CardApi } from './api';
import type { SavedCard } from './model';

export interface FinishMessages {
  complete: string;
  poll: string;
  /** The save went through zinc but the card did not become usable. */
  notActive: string;
}

export interface FinishOptions {
  /** Retries of `Card/setup/{id}/complete` while zinc says the card is not verified yet. */
  pendingAttempts?: number;
  pendingDelayMs?: number;
  /** Polls of `GET Card` while the card zinc returned is still Pending. */
  pollAttempts?: number;
  pollDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

/** How coming back from Airwallex's hosted page ended. */
export type SetupOutcome =
  | { kind: 'saved'; card: SavedCard }
  /** zinc is still confirming after the last attempt: offer to try again. */
  | { kind: 'pending' }
  /** The card could not be saved (not verified, 3DS failed, setup gone): offer to try again. */
  | { kind: 'failed'; problem: Failure };

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** zinc's code for "the customer has not finished on the hosted page (or 3DS) yet". */
export const CONSENT_NOT_VERIFIED = 'consent_not_verified';

/** True only for zinc's typed card Problem "not verified yet" (HTTP 409). The same code with 400 means it failed. */
export function isConsentPending(p: Failure): boolean {
  return (
    p.status === 409 &&
    p.code === 'card_problem' &&
    p.payload?.type === 'cardRefusal' &&
    p.payload.code === CONSENT_NOT_VERIFIED
  );
}

/**
 * The last step of saving a card, after the customer came back from the hosted page:
 * `POST Card/setup/{id}/complete` with no body (zinc reads the consent from the setup's own intent; the success URL
 * query is never trusted).
 *
 * 409 `consent_not_verified` is not a failure: the customer may still be finishing, so the SAME setup is retried a
 * few times. A pending card that zinc returns is followed with `GET Card`, but only the card the complete call named
 * counts. Any other refusal (400 not verified / mismatch, 409 not pending, 404) stops at once. Completing twice is safe.
 */
export async function completeSetup(
  api: CardApi,
  setupId: string,
  m: FinishMessages,
  {
    pendingAttempts = 3,
    pendingDelayMs = 2000,
    pollAttempts = 10,
    pollDelayMs = 1000,
    sleep = wait,
  }: FinishOptions = {},
): Promise<SetupOutcome> {
  let card: SavedCard | null = null;
  for (let i = 0; i <= pendingAttempts && card === null; i++) {
    if (i > 0) await sleep(pendingDelayMs);
    const done = await api.complete(setupId, m.complete);
    if (done.ok) {
      card = done.data;
    } else if (!isConsentPending(done.problem)) {
      return { kind: 'failed', problem: done.problem };
    }
  }
  if (card === null) return { kind: 'pending' };

  for (let i = 0; i <= pollAttempts; i++) {
    const verdict = settle(card, m);
    if (verdict) return verdict;
    if (i === pollAttempts) break;
    await sleep(pollDelayMs);
    const next = await api.current(m.poll);
    if (!next.ok) return { kind: 'failed', problem: next.problem };
    // another card (the one being replaced) is not the requested setup's card
    if (next.data !== null && next.data.id === card.id) card = next.data;
  }
  return { kind: 'pending' };
}

function settle(card: SavedCard, m: FinishMessages): SetupOutcome | null {
  if (card.status === 'Active') return { kind: 'saved', card };
  if (card.status === 'Invalid' || card.status === 'Removed') {
    return { kind: 'failed', problem: localProblem(card.invalidReason ?? m.notActive) };
  }
  return null;
}
