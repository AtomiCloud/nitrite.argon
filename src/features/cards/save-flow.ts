import { localProblem, type ApiResult, type Failure } from '@/lib/api/problem';
import type { CardApi } from './api';
import type { SavedCard } from './model';

export interface FinishMessages {
  complete: string;
  poll: string;
  /** The save went through zinc but the card did not become usable. */
  notActive: string;
  /** zinc is still confirming after the last attempt. */
  timeout: string;
}

export interface FinishOptions {
  /** Bound on retries of the same setup/consent and on polls of the card. */
  attempts?: number;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** zinc's code for "the consent is recorded but the customer's 3DS/action is not finished". */
export const CONSENT_NOT_VERIFIED = 'consent_not_verified';

/** True only for zinc's typed card Problem "consent recorded, not verified yet" (HTTP 409). */
export function isConsentPending(p: Failure): boolean {
  return (
    p.status === 409 &&
    p.code === 'card_problem' &&
    p.payload?.type === 'cardRefusal' &&
    p.payload.code === CONSENT_NOT_VERIFIED
  );
}

/**
 * The last step of saving a card, after the browser created its consent (metadata setup_ref):
 * `POST Card/setup/{id}/complete {consentId}`.
 *
 * zinc answers 409 `consent_not_verified` while the consent is recorded but still pending: that is
 * not a failure, so the SAME setup and consent are retried within the bound. A pending card that
 * zinc returns is followed with `GET Card`, but only the card the complete call named counts: the
 * general GET can still show the previous card during a replacement, and that never ends the save.
 * Any other failure stops at once.
 */
export async function finishSetup(
  api: CardApi,
  setupId: string,
  consentId: string,
  m: FinishMessages,
  { attempts = 10, delayMs = 1000, sleep = wait }: FinishOptions = {},
): Promise<ApiResult<SavedCard>> {
  let requested: string | null = null;
  for (let i = 0; i <= attempts; i++) {
    if (i > 0) await sleep(delayMs);
    if (requested === null) {
      const done = await api.complete(setupId, consentId, m.complete);
      if (!done.ok) {
        if (isConsentPending(done.problem)) continue;
        return done;
      }
      const verdict = settle(done.data, m);
      if (verdict) return verdict;
      requested = done.data.id;
      continue;
    }
    const next = await api.current(m.poll);
    if (!next.ok) return next;
    // another card (the one being replaced) is not the requested setup's card
    if (next.data === null || next.data.id !== requested) continue;
    const verdict = settle(next.data, m);
    if (verdict) return verdict;
  }
  return { ok: false, problem: localProblem(m.timeout) };
}

function settle(card: SavedCard, m: FinishMessages): ApiResult<SavedCard> | null {
  if (card.status === 'Active') return { ok: true, data: card };
  if (card.status === 'Invalid' || card.status === 'Removed') {
    return { ok: false, problem: localProblem(card.invalidReason ?? m.notActive) };
  }
  return null;
}
