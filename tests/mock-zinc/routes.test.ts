import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * server.mjs mounts every plugin; a later plugin shadows an earlier one on the
 * same [method, regex]. Page groups were built in isolation, so two groups
 * mocking the same zinc route silently hid each other's data. Any duplicate
 * must be listed here AND read/write one shared store (`_shared.mjs`).
 */
const SHARED_STORE_DUPLICATES = new Set(['GET ^\\/api\\/v1\\.0\\/Withdrawal\\/settings\\/current$']);

const here = fileURLToPath(new URL('.', import.meta.url));
const stubs = { json() {}, problem() {}, body: async () => ({}), USER_ID: 'mock-user-0001' };

type Route = { method: string; re: RegExp; file: string };

/** Routes in the order server.mjs matches them (each later file is unshifted in front). */
async function mountOrder(): Promise<Route[]> {
  const out: Route[] = [];
  for (const f of readdirSync(here)
    .filter(n => n.endsWith('.mjs') && n !== 'server.mjs')
    .sort()) {
    const m = await import(pathToFileURL(join(here, f)).href);
    const rs = typeof m.makeRoutes === 'function' ? m.makeRoutes(stubs) : m.routes;
    if (!Array.isArray(rs)) continue;
    out.unshift(...(rs as [string, RegExp][]).map(([method, re]) => ({ method, re, file: f })));
  }
  return out;
}

async function load() {
  const seen = new Map<string, string[]>();
  for (const f of readdirSync(here)
    .filter(n => n.endsWith('.mjs') && n !== 'server.mjs')
    .sort()) {
    const m = await import(pathToFileURL(join(here, f)).href);
    const rs = typeof m.makeRoutes === 'function' ? m.makeRoutes(stubs) : m.routes;
    if (!Array.isArray(rs)) continue;
    for (const [method, re] of rs as [string, RegExp][]) {
      const k = `${method} ${re.source}`;
      seen.set(k, [...(seen.get(k) ?? []), f]);
    }
  }
  return seen;
}

describe('mock zinc plugins', () => {
  it('only duplicate a route when both read one shared store', async () => {
    // Arrange: the plugins in this directory are the input
    // Act
    const dups = [...(await load())].filter(([, files]) => files.length > 1).map(([k]) => k);
    const unlisted = dups.filter(k => !SHARED_STORE_DUPLICATES.has(k));
    // Assert
    expect(unlisted).toEqual([]);
  });

  it("never lets a wildcard route in a later-mounted plugin shadow another plugin's literal route", async () => {
    // Arrange: the plugins in this directory are the input
    // Act
    const order = await mountOrder();
    const shadowed: string[] = [];
    for (const r of order) {
      // literal routes only: ^\/api\/v1\.0\/Withdrawal\/settings$
      if (/[()[\]*+?|{}]/.test(r.re.source.replace(/\\./g, ''))) continue;
      const path = r.re.source.replace(/^\^|\$/g, '').replace(/\\(.)/g, '$1');
      const first = order.find(o => o.method === r.method && o.re.test(path));
      if (first && first.re.source !== r.re.source) {
        shadowed.push(`${r.method} ${path} (${r.file}) is answered by ${first.re.source} (${first.file})`);
      }
    }
    // Assert
    expect(shadowed).toEqual([]);
  });

  it('keeps the withdrawal-settings store shared between money and fees', async () => {
    // Arrange
    const { withdrawalSettings, resetWithdrawalSettings } = await import('./_shared.mjs');
    // Act
    resetWithdrawalSettings({ sweepEnabled: true });
    const enabled = withdrawalSettings.sweepEnabled;
    // Assert
    expect(enabled).toBe(true);
    // Act
    resetWithdrawalSettings();
    const reset = withdrawalSettings.sweepEnabled;
    // Assert
    expect(reset).toBe(false);
  });

  it('serves the group C directory and group D partners from the same users', async () => {
    // Arrange
    const { users, resetUsers } = await import('./_shared.mjs');
    // Act
    resetUsers();
    const partners = users.filter(u => u.extraRoles.includes('partner')).map(u => u.username);
    // Assert
    expect(users).toHaveLength(8);
    expect(partners).toEqual(['staff-siti', 'northstar']);
  });
});
