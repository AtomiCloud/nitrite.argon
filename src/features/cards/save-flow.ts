import { localProblem, type ApiResult } from '@/lib/api/problem';
import type { CardApi } from './api';
import type { SavedCard } from './model';

export interface FinishMessages {
  complete: string;
  poll: string;
  /** The save went through zinc but the card did not become usable. */
  notActive: string;
  /** zinc is still confirming after the last poll. */
  timeout: string;
}

export interface FinishOptions {
  /** Poll count after the complete call. */
  attempts?: number;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/**
 * The last step of saving a card, after the browser created its consent (metadata setup_ref):
 * `POST Card/setup/{id}/complete {consentId}`, then poll `GET Card` until it is Active.
 * zinc only activates a VERIFIED consent, so Pending means "still confirming", not "failed".
 */
export async function finishSetup(
  api: CardApi,
  setupId: string,
  consentId: string,
  m: FinishMessages,
  { attempts = 10, delayMs = 1000, sleep = wait }: FinishOptions = {},
): Promise<ApiResult<SavedCard>> {
  const done = await api.complete(setupId, consentId, m.complete);
  if (!done.ok) return done;
  let card: SavedCard | null = done.data;
  for (let i = 0; ; i++) {
    if (card?.status === 'Active') return { ok: true, data: card };
    if (card && (card.status === 'Invalid' || card.status === 'Removed')) {
      return { ok: false, problem: localProblem(card.invalidReason ?? m.notActive) };
    }
    if (i >= attempts) return { ok: false, problem: localProblem(m.timeout) };
    await sleep(delayMs);
    const next = await api.current(m.poll);
    if (!next.ok) return next;
    card = next.data;
  }
}
