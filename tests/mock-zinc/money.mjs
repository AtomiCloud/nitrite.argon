import { withdrawalSettings, resetWithdrawalSettings } from './_shared.mjs';
import { auditScoped, masksFor, maskPhone, SCOPE_TTL_MS, scopeProblem, viewerIsStaff } from './pii.mjs';

/** Local, deterministic sandbox fixtures. No network payment/ticket calls. */
export function makeRoutes({ json, problem, body, USER_ID }) {
  const wallet = { id: 'w-0001', userId: USER_ID, usable: 48.5, bookingReserve: 12, withdrawReserve: 10 };
  const user = { id: USER_ID, username: 'traveller' };
  const now = '2026-12-13T08:00:00Z';
  const fee = { percentage: 4, flatAmount: 0.5, cap: 5 };
  let requests = [];
  let next = 100;
  let pool = 35;
  const settings = withdrawalSettings;
  const row = (id, status = 'Pending', method = 'CardRefund', amount = 10) => ({
    id,
    createAt: now,
    record: { amount, method, payNowNumber: method === 'PayNow' ? '91234567' : null },
    status: { status },
    complete: { completedAt: now, note: status === 'Completed' ? 'Paid and confirmed' : null, receipt: null },
    payout: ['Processing', 'RequireManualIntervention', 'Completed'].includes(status)
      ? {
          confirmationNumber: method === 'PayNow' ? 'awx-confirmation-001' : null,
          fee: 0.9,
          reconcileAttempts: status === 'RequireManualIntervention' ? 12 : 1,
        }
      : null,
  });
  let withdrawals = [
    row('wd-pending'),
    row('wd-processing', 'Processing'),
    row('wd-completed', 'Completed'),
    row('wd-cancelled', 'Cancel'),
    row('wd-rejected', 'Rejected'),
    row('wd-rmi-card', 'RequireManualIntervention'),
    row('wd-rmi-paynow', 'RequireManualIntervention', 'PayNow'),
    ...Array.from({ length: 17 }, (_, i) => row(`wd-history-${i + 1}`, 'Completed', 'PayNow', i + 1)),
  ];
  const initialWithdrawals = JSON.stringify(withdrawals);
  // another user's PayNow withdrawal that needs a manual payout: only listed for ?UserId=mock-user-0002 so the
  // sandbox lists above keep their counts. Staff see its PayNow number masked.
  const OTHER = 'mock-user-0002';
  const otherWithdrawal = { ...row('wd-other-paynow', 'Pending', 'PayNow'), subject: OTHER };
  const asSeen = w => {
    const { subject, ...wire } = w;
    return subject && masksFor(subject) && wire.record.payNowNumber
      ? { ...wire, record: { ...wire.record, payNowNumber: maskPhone(wire.record.payNowNumber) } }
      : wire;
  };
  const transactions = [
    {
      id: 'tx-deposit',
      createdAt: now,
      name: 'Wallet top-up',
      description: 'Card deposit into your wallet',
      transactionType: 'Deposit',
      amount: 50,
      from: 'Card',
      to: 'Usable',
    },
    {
      id: 'tx-booking',
      createdAt: now,
      name: 'Train booking',
      description: 'Woodlands → JB Sentral',
      transactionType: 'BookingRequest',
      amount: 12,
      from: 'Usable',
      to: 'BookingReserve',
    },
  ];
  const refund = (id, status) => ({
    paymentIntentId: 'int_sandbox_0000000001',
    airwallexRefundId: 'ref_sandbox_0000000001',
    amount: 9.1,
    status: status === 'Completed' ? 'Settled' : 'Created',
    createdAt: now,
    settledAt: status === 'Completed' ? now : null,
    acquirerReferenceNumber: status === 'Processing' ? 'arn_123456789012345678901' : null,
    gatewayStatus: status === 'Processing' ? 'ACCEPTED' : null,
    gatewayCheckedAt: now,
    lastError: id === 'wd-rmi-card' ? 'Sandbox card refund rejected' : null,
  });
  const record = (req, q, data) =>
    requests.push({
      method: req.method,
      path: req.url,
      query: Object.fromEntries(q),
      body: data,
      contentType: req.headers['content-type'],
      authorized: !!req.headers.authorization,
    });
  const scoped = q => !q.get('userId') || q.get('userId') === USER_ID;
  return [
    ['GET', /^\/__money\/requests$/, res => json(res, 200, requests)],
    [
      'POST',
      /^\/__money\/reset$/,
      async (res, _p, _q, req) => {
        requests = [];
        withdrawals = JSON.parse(initialWithdrawals);
        const data = await body(req);
        if (typeof data?.balance === 'number') wallet.usable = data.balance;
        pool = data?.pool ?? 35;
        resetWithdrawalSettings(data?.settings);
        json(res, 200, {});
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Wallet$/,
      (res, _p, q, req) => {
        record(req, q);
        json(res, 200, !q.get('UserId') || q.get('UserId') === USER_ID ? [wallet] : []);
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Wallet\/([^/]+)$/,
      (res, [id], q, req) => {
        record(req, q);
        return id === wallet.id && scoped(q)
          ? json(res, 200, { principal: wallet, user })
          : problem(res, 404, 'Not Found', 'Wallet not found');
      },
    ],
    [
      'GET',
      /^\/api\/v1\.0\/Fee\/(Deposit|Withdrawal)$/,
      (res, [type]) => json(res, 200, type === 'Deposit' ? { percentage: 0, flatAmount: 0, cap: null } : fee),
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Admin\/(inflow|outflow|promo)\/([^/]+)$/,
      async (res, _p, q, req) => {
        const data = await body(req);
        record(req, q, data);
        json(res, 200, {});
      },
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Payment\/([^/]+)$/,
      async (res, _p, q, req) => {
        const data = await body(req);
        record(req, q, data);
        json(res, 200, {
          id: 'payment-sandbox',
          externalReference: 'int_sandbox',
          secret: 'sandbox-client-secret',
          currency: 'SGD',
          amount: data.amount,
        });
      },
    ],
    ['GET', /^\/api\/v1\.0\/Withdrawal\/settings\/current$/, res => json(res, 200, settings)],
    ['GET', /^\/api\/v1\.0\/Withdrawal\/refundable\/([^/]+)$/, res => json(res, 200, { pool, windowDays: 180 })],
    [
      'GET',
      /^\/api\/v1\.0\/Withdrawal\/export$/,
      (res, _p, q, req) => {
        record(req, q);
        res.writeHead(200, {
          'content-type': 'text/csv',
          'content-disposition': 'attachment; filename="withdrawals-sandbox.csv"',
        });
        res.end('id,amount,status\nwd-pending,10,Pending\n');
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Withdrawal$/,
      (res, _p, q, req) => {
        record(req, q);
        const rows = withdrawals.filter(
          w =>
            (!q.get('Status') || w.status.status === q.get('Status')) &&
            (!q.get('Id') || w.id === q.get('Id')) &&
            (!q.get('UserId') || q.get('UserId') === USER_ID),
        );
        const skip = Number(q.get('Skip') ?? 0),
          limit = Number(q.get('Limit') ?? 100);
        if (q.get('UserId') === OTHER) return json(res, 200, [asSeen(otherWithdrawal)]);
        json(res, 200, rows.slice(skip, skip + limit));
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Withdrawal\/([^/]+)$/,
      (res, [id], q, req) => {
        record(req, q);
        const w = withdrawals.find(w => w.id === id);
        if (id === otherWithdrawal.id)
          return json(res, 200, {
            principal: asSeen(otherWithdrawal),
            user: { id: OTHER, username: 'wong-kx' },
            completer: null,
            wallet,
            refunds: [],
          });
        return w && scoped(q)
          ? json(res, 200, {
              principal: w,
              user,
              completer: { id: USER_ID, username: 'sandbox-admin' },
              wallet,
              refunds: w.record.method === 'CardRefund' ? [refund(w.id, w.status.status)] : [],
            })
          : problem(res, 404, 'Not Found', 'Withdrawal not found');
      },
    ],
    [
      // scoped, audited: the real PayNow number of a withdrawal that still needs a manual payout
      'POST',
      /^\/api\/v1(?:\.0)?\/Withdrawal\/([^/]+)\/payout-details$/,
      (res, [id]) => {
        if (!viewerIsStaff()) return problem(res, 403, 'Forbidden', 'admin only');
        const w = id === otherWithdrawal.id ? otherWithdrawal : withdrawals.find(w => w.id === id);
        if (!w) return problem(res, 404, 'Not Found', 'Withdrawal not found');
        const subject = w.subject ?? USER_ID;
        const status = w.status.status;
        if (w.record.method !== 'PayNow' || !['Pending', 'RequireManualIntervention'].includes(status)) {
          auditScoped({
            kind: 'ManualPayout',
            subjectUserId: subject,
            reason: 'manual_payout',
            outcome: 'NotApplicable',
            withdrawalId: id,
          });
          return scopeProblem(json, res, 'manual_payout', status);
        }
        auditScoped({
          kind: 'ManualPayout',
          subjectUserId: subject,
          reason: 'manual_payout',
          outcome: 'Success',
          withdrawalId: id,
        });
        const now = Date.now();
        json(res, 200, {
          withdrawalId: id,
          userId: subject,
          payNowNumber: w.record.payNowNumber,
          status,
          revealedAt: new Date(now).toISOString(),
          expiresAt: new Date(now + SCOPE_TTL_MS).toISOString(),
        });
      },
    ],
    [
      'POST',
      // `settings` is the fees plugin's POST /Withdrawal/settings, not a user id
      /^\/api\/v1\.0\/Withdrawal\/(?!settings$)([^/]+)$/,
      async (res, [], q, req) => {
        const data = await body(req);
        record(req, q, data);
        if (data.method === 'CardRefund' && data.amount > pool)
          return problem(res, 409, 'Pool changed', 'Refundable pool changed');
        const created = row(`wd-created-${next++}`, 'Pending', data.method, data.amount);
        withdrawals.unshift(created);
        json(res, 200, created);
      },
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Withdrawal\/([^/]+)\/([^/]+)\/cancel$/,
      async (res, [, id], q, req) => {
        const data = await body(req);
        record(req, q, data);
        const w = withdrawals.find(w => w.id === id);
        if (w) w.status.status = 'Cancel';
        json(res, 200, w ?? {});
      },
    ],
    [
      'POST',
      /^\/api\/v1\.0\/Withdrawal\/([^/]+)\/(approve|reject|complete|complete-payout|reconcile|requeue)$/,
      async (res, [id, action], q, req) => {
        let data;
        if (action === 'complete') {
          const chunks = [];
          for await (const c of req) chunks.push(c);
          data = { multipart: Buffer.concat(chunks).toString() };
        } else data = await body(req);
        record(req, q, data);
        const w = withdrawals.find(w => w.id === id);
        if (w) {
          if (action === 'approve' || action === 'requeue') w.status.status = 'Processing';
          if (action === 'reject') w.status.status = 'Rejected';
          if (action === 'complete' || action === 'complete-payout') w.status.status = 'Completed';
        }
        json(res, 200, w ?? {});
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Transaction$/,
      (res, _p, q, req) => {
        record(req, q);
        json(
          res,
          200,
          transactions.filter(
            r =>
              (!q.get('TransactionType') || r.transactionType === q.get('TransactionType')) &&
              (!q.get('Search') || r.name.toLowerCase().includes(q.get('Search').toLowerCase())),
          ),
        );
      },
    ],
    [
      'GET',
      /^\/api\/v1\/Transaction\/([^/]+)$/,
      (res, [id], q, req) => {
        record(req, q);
        const r = transactions.find(r => r.id === id);
        return r && scoped(q)
          ? json(res, 200, { principal: r, wallet })
          : problem(res, 404, 'Not Found', 'Transaction not found');
      },
    ],
  ];
}
