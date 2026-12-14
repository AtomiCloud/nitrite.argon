import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { parseServerEnv, parseAirwallexEnv } = await import('./env.server');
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
