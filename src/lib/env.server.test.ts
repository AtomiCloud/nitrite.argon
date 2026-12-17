import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const {
  parseServerEnv,
  parseAirwallexEnv,
  parseFlag,
  autoOnboardingEnv,
  signInStatus,
  signInEnabled,
  resetSignInNotice,
} = await import('./env.server');
const { sdkEnv } = await import('./env.shared');

const good = {
  APP_BASE_URL: 'http://localhost:3000',
  ZINC_API_URL: 'http://localhost:9002',
  LOGTO_ENDPOINT: 'http://localhost:3001',
  LOGTO_APP_ID: 'app',
  LOGTO_APP_SECRET: 'secret',
  LOGTO_API_RESOURCE: 'https://api.nitrite.local',
  LOGTO_COOKIE_SECRET: 'x'.repeat(32),
};

describe('parseServerEnv', () => {
  it('returns a frozen settings object with defaults applied', () => {
    // Arrange
    const source = { ...good };
    // Act
    const env = parseServerEnv(source);
    // Assert
    expect(env.LOGTO_API_SCOPES).toBe('');
    expect(Object.isFrozen(env)).toBe(true);
  });

  it('does not cache: each call sees the source it is given', () => {
    // Arrange
    const first = parseServerEnv(good);
    // Act
    const second = parseServerEnv({ ...good, LOGTO_APP_ID: 'other' });
    // Assert
    expect(first.LOGTO_APP_ID).toBe('app');
    expect(second.LOGTO_APP_ID).toBe('other');
  });

  it('names every invalid field and never echoes values', () => {
    // Arrange
    const source = { ...good, LOGTO_COOKIE_SECRET: 'short-secret-value', APP_BASE_URL: 'nope' };
    // Act
    const run = () => parseServerEnv(source);
    // Assert
    expect(run).toThrow(/LOGTO_COOKIE_SECRET/);
    expect(run).toThrow(/APP_BASE_URL/);
    expect(run).not.toThrow(/short-secret-value/);
  });
});

describe('parseAirwallexEnv', () => {
  it.each([
    [undefined, 'demo'],
    ['', 'demo'],
    ['demo', 'demo'],
    ['PROD', 'prod'],
    [' fake ', 'fake'],
  ])('reads %j as %s outside production', (value, expected) => {
    // Arrange: the table row is the arrangement
    // Act
    const env = parseAirwallexEnv(value, 'development');
    // Assert
    expect(env).toBe(expected);
  });

  it('refuses fake in a production build', () => {
    // Arrange
    const read = () => parseAirwallexEnv('fake', 'production');
    // Act and assert
    expect(read).toThrow(/not allowed in a production build/);
  });

  it('refuses an unknown value instead of guessing', () => {
    // Arrange
    const read = () => parseAirwallexEnv('live', 'development');
    // Act and assert
    expect(read).toThrow(/Invalid AIRWALLEX_ENV/);
  });

  it('maps fake to the sandbox for the SDK and keeps prod as prod', () => {
    // Arrange: the two inputs are the arrangement
    // Act
    const mapped = [sdkEnv('fake'), sdkEnv('demo'), sdkEnv('prod')];
    // Assert
    expect(mapped).toEqual(['demo', 'demo', 'prod']);
  });
});

describe('sign-in status (G13: the cluster may start before Logto exists)', () => {
  afterEach(() => {
    resetSignInNotice();
    vi.restoreAllMocks();
  });

  it('is enabled when the Logto app id and secret are present', () => {
    // Arrange
    const source = { ...good };
    // Act
    const status = signInStatus(source);
    // Assert
    expect(status).toEqual({ enabled: true });
  });

  it.each([
    ['an empty app id', { ...good, LOGTO_APP_ID: '' }, ['LOGTO_APP_ID']],
    ['an empty app secret', { ...good, LOGTO_APP_SECRET: '' }, ['LOGTO_APP_SECRET']],
    ['a blank app id', { ...good, LOGTO_APP_ID: '   ' }, ['LOGTO_APP_ID']],
    [
      'both empty (the cluster started before Logto)',
      { ...good, LOGTO_APP_ID: '', LOGTO_APP_SECRET: '' },
      ['LOGTO_APP_ID', 'LOGTO_APP_SECRET'],
    ],
    [
      'both unset and the rest empty',
      { APP_BASE_URL: good.APP_BASE_URL, ZINC_API_URL: good.ZINC_API_URL, LOGTO_ENDPOINT: '' },
      ['LOGTO_APP_ID', 'LOGTO_APP_SECRET'],
    ],
  ])('is disabled, naming the variable, for %s', (_n, source, missing) => {
    // Arrange: the table row
    // Act
    const status = signInStatus(source);
    // Assert
    expect(status).toEqual({ enabled: false, missing });
  });

  it('logs once that sign-in is disabled, naming variables and never values', () => {
    // Arrange
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const source = { ...good, LOGTO_APP_ID: '', LOGTO_APP_SECRET: '' };
    // Act
    const first = signInEnabled(source);
    const second = signInEnabled(source);
    const third = signInEnabled(source);
    // Assert
    expect([first, second, third]).toEqual([false, false, false]);
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0][0]);
    expect(line).toContain('LOGTO_APP_ID');
    expect(line).toContain('LOGTO_APP_SECRET');
    expect(line).not.toContain(good.LOGTO_COOKIE_SECRET);
  });

  it('does not log when sign-in is enabled', () => {
    // Arrange
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // Act
    const enabled = signInEnabled({ ...good });
    // Assert
    expect(enabled).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps a PRESENT but invalid Logto value an error (only empty id/secret switch sign-in off)', () => {
    // Arrange
    const source = { ...good, LOGTO_COOKIE_SECRET: 'short' };
    // Act
    const run = () => parseServerEnv(source);
    // Assert
    expect(signInStatus(source)).toEqual({ enabled: true });
    expect(run).toThrow(/LOGTO_COOKIE_SECRET/);
  });
});

describe('AUTO_ONBOARDING flag', () => {
  it.each(['1', 'true', 'TRUE', ' on ', 'yes'])('%s is on', v => {
    // Arrange / Act / Assert
    expect(parseFlag(v)).toBe(true);
    expect(autoOnboardingEnv({ AUTO_ONBOARDING: v })).toBe(true);
  });

  it.each([undefined, '', '0', 'false', 'off', 'no', 'maybe'])('%s is off (the default)', v => {
    // Arrange / Act / Assert
    expect(parseFlag(v)).toBe(false);
    expect(autoOnboardingEnv({ AUTO_ONBOARDING: v })).toBe(false);
  });

  it('is off when the variable is not there at all', () => {
    // Arrange / Act / Assert
    expect(autoOnboardingEnv({})).toBe(false);
  });
});
