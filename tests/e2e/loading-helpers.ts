import { ZINC_URL } from './ports';

/**
 * Hold every mock-zinc response whose path starts with `match` (default: all of them) for `ms`; `0` clears it.
 * `match` is a path prefix such as `/api/v1/Card`; several joined by `|` (the mock's own /__mock/delay hook).
 */
export async function slowZinc(ms: number, match = '/'): Promise<void> {
  const res = await fetch(`${ZINC_URL}/__mock/delay`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ms, match }),
  });
  if (!res.ok) throw new Error(`mock zinc delay hook failed: ${res.status}`);
}
