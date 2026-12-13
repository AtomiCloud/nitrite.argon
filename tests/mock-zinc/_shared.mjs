// Shared in-memory state for mock plugins that front the SAME zinc resource.
// Not a plugin itself (no `routes`/`makeRoutes`), so server.mjs skips it.
// Real zinc has one user table and one withdrawal-settings row; the page-group
// plugins used to keep private copies and whichever mounted last won every GET,
// so a write through one group's route was invisible to the other's reads.

export const DEFAULT_WITHDRAWAL_SETTINGS = { cardRefundEnabled: true, payNowMode: 'FallbackOnly', sweepEnabled: false };
/** GET/POST /api/v1.0/Withdrawal/settings (groups B money + C fees). Mutate in place. */
export const withdrawalSettings = { ...DEFAULT_WITHDRAWAL_SETTINGS };
export const resetWithdrawalSettings = next =>
  Object.assign(withdrawalSettings, DEFAULT_WITHDRAWAL_SETTINGS, next ?? {});

const seedBase = () =>
  [
    {
      id: 'u-0002-aaaa-bbbb-cccc',
      username: 'alice-tan',
      email: 'alice.tan@example.com',
      emailVerified: true,
      roles: [],
      extraRoles: ['frequent-traveller'],
      usable: 0,
    },
    {
      id: 'u-0003-aaaa-bbbb-cccc',
      username: 'bob-lim',
      email: 'bob.lim@example.com',
      emailVerified: false,
      roles: [],
      extraRoles: [],
      usable: 12.5,
    },
    {
      id: 'u-0004-aaaa-bbbb-cccc',
      username: 'staff-siti',
      email: 'siti@example.com',
      emailVerified: true,
      roles: ['admin'],
      extraRoles: ['partner', 'vip'],
      usable: 0,
    },
    {
      id: 'u-0005-aaaa-bbbb-cccc',
      username: 'owner-wei',
      email: 'wei@example.com',
      emailVerified: true,
      roles: ['admin', 'owner'],
      extraRoles: [],
      usable: 0,
    },
    {
      id: 'u-0006-aaaa-bbbb-cccc',
      username: 'deleted-a1b2c3d4',
      email: null,
      emailVerified: false,
      roles: [],
      extraRoles: [],
      usable: 0,
    },
    {
      id: 'u-0007-aaaa-bbbb-cccc',
      username: 'chen-jia-hui',
      email: 'jiahui@example.com',
      emailVerified: true,
      roles: [],
      extraRoles: [],
      usable: 0,
    },
  ].map(u => ({ ...u, extraRoles: [...u.extraRoles], withdrawing: u.username === 'chen-jia-hui' }));

// Group D (partners page) fixtures: one tagged partner and one untagged candidate.
const seed = () => [
  ...seedBase(),
  {
    id: 'partner-1',
    username: 'northstar',
    email: 'partner@example.test',
    emailVerified: true,
    roles: [],
    extraRoles: ['partner'],
    usable: 0,
    withdrawing: false,
  },
  {
    id: 'candidate-1',
    username: 'seaside',
    email: 'seaside@example.test',
    emailVerified: true,
    roles: [],
    extraRoles: [],
    usable: 0,
    withdrawing: false,
  },
];

/** The user directory (groups C /users and D /partners). Mutate in place. */
export const users = seed();
export const resetUsers = () => users.splice(0, users.length, ...seed());
