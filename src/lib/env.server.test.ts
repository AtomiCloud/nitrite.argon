import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { parseServerEnv } = await import('./env.server');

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
