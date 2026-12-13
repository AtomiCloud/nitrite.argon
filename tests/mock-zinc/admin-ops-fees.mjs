/**
 * Mock zinc routes for /fees (stateful, in-memory). Auto-mounted by server.mjs.
 * Endpoints (all version 1.0):
 *   GET    /api/v1.0/Fee/{type}                  -> FeeRes {percentage, flatAmount, cap}
 *   POST   /api/v1.0/Fee/{type}                  -> FeeChangeRes (immediate when effectiveAt null/past, else queued)
 *   GET    /api/v1.0/Fee/{type}/upcoming         -> FeeChangeRes[] (soonest first)
 *   DELETE /api/v1.0/Fee/{id}                    -> 204 (404 when not queued)
 *   GET    /api/v1.0/Withdrawal/settings/current -> {cardRefundEnabled, payNowMode, sweepEnabled}
 *   POST   /api/v1.0/Withdrawal/settings         -> same shape
 *   POST   /api/v1.0/Announcement/fee            -> {sent, failed, failedUserIds}
 *   POST   /api/v1.0/Announcement/fee/{userId}   -> {userId, email}
 */
import { withdrawalSettings } from './_shared.mjs';

const TYPES = ['Withdrawal', 'Deposit', 'Termination'];
let seq = 1;
const id = () => `fee00000-0000-4000-8000-${String(seq++).padStart(12, '0')}`;
const inDays = d => new Date(Date.now() + d * 86400_000).toISOString();

const current = {
  Withdrawal: { percentage: 4, flatAmount: 2, cap: null },
  Deposit: { percentage: 2.5, flatAmount: 0, cap: 20 },
  Termination: { percentage: 0, flatAmount: 0, cap: null },
};
const queue = {
  Withdrawal: [
    { id: id(), type: 'Withdrawal', percentage: 3, flatAmount: 1.5, cap: 50, effectiveAt: inDays(7) },
    { id: id(), type: 'Withdrawal', percentage: 2, flatAmount: 1, cap: null, effectiveAt: inDays(30) },
  ],
  Deposit: [],
  Termination: [],
};
// withdrawal settings are shared with the money plugin (one zinc row)
const settings = withdrawalSettings;

export function makeRoutes({ json, problem, body }) {
  const known = t => TYPES.includes(t);
  return [
    [
      'GET',
      /^\/api\/v1\.0\/Fee\/([^/]+)\/upcoming$/,
      (res, [t]) =>
        known(t)
          ? json(
              res,
              200,
              [...queue[t]].sort((a, b) => a.effectiveAt.localeCompare(b.effectiveAt)),
            )
          : problem(res, 400, 'Bad Request', 'unknown fee type'),
    ],
    [
      'GET',
      /^\/api\/v1\.0\/Fee\/([^/]+)$/,
      (res, [t]) => (known(t) ? json(res, 200, current[t]) : problem(res, 404, 'Not Found', 'unknown fee type')),
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Fee\/([^/]+)$/,
      async (res, [t], _sp, req) => {
        if (!known(t)) return problem(res, 400, 'Bad Request', 'unknown fee type');
        const b = await body(req);
        const effectiveAt = b.effectiveAt ?? new Date().toISOString();
        const change = {
          id: id(),
          type: t,
          percentage: b.percentage,
          flatAmount: b.flatAmount,
          cap: b.cap ?? null,
          effectiveAt,
        };
        if (new Date(effectiveAt).getTime() > Date.now() + 1000) queue[t].push(change);
        else current[t] = { percentage: change.percentage, flatAmount: change.flatAmount, cap: change.cap };
        return json(res, 200, change);
      },
    ],
    [
      'DELETE',
      /^\/api\/v1\.0\/Fee\/([^/]+)$/,
      (res, [feeId]) => {
        for (const t of TYPES) {
          const i = queue[t].findIndex(c => c.id === feeId);
          if (i >= 0) {
            queue[t].splice(i, 1);
            res.writeHead(204);
            return res.end();
          }
        }
        return problem(res, 404, 'Not Found', 'fee change not found');
      },
    ],
    ['GET', /^\/api\/v1\.0\/Withdrawal\/settings\/current$/, res => json(res, 200, settings)],
    [
      'POST',
      /^\/api\/v1\.0\/Withdrawal\/settings$/,
      async (res, _p, _sp, req) => {
        const b = await body(req);
        if (!['Enabled', 'Disabled', 'FallbackOnly'].includes(b.payNowMode))
          return problem(res, 400, 'Bad Request', 'invalid payNowMode');
        Object.assign(settings, {
          cardRefundEnabled: !!b.cardRefundEnabled,
          payNowMode: b.payNowMode,
          sweepEnabled: !!b.sweepEnabled,
        });
        return json(res, 200, settings);
      },
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Announcement\/fee\/([^/]+)$/,
      (res, [userId]) =>
        userId === 'missing'
          ? problem(res, 404, 'Not Found', 'user not found')
          : json(res, 200, { userId, email: `${userId}@example.com` }),
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Announcement\/fee$/,
      res => json(res, 200, { sent: 12, failed: 1, failedUserIds: ['u-x'] }),
    ],
  ];
}
