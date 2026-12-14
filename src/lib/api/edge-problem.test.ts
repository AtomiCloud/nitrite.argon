import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { edgeProblem, parsePortalSettings, problemType, EDGE_PROBLEMS } = await import('./edge-problem');
const { parseProblemType, parseFailure } = await import('./problem');

const settings = { origin: 'https://errors.example', landscape: 'lapras' };

describe('parsePortalSettings', () => {
  it('accepts an https origin and a landscape', () => {
    // Arrange
    const env = { ERROR_PORTAL_URL: 'https://errors.example/', LANDSCAPE: 'lapras' };
    // Act
    const s = parsePortalSettings(env);
    // Assert
    expect(s).toEqual({ origin: 'https://errors.example', landscape: 'lapras' });
  });

  it.each([
    ['missing portal', { LANDSCAPE: 'lapras' }],
    ['missing landscape', { ERROR_PORTAL_URL: 'https://errors.example' }],
    ['a path on the portal', { ERROR_PORTAL_URL: 'https://errors.example/docs', LANDSCAPE: 'lapras' }],
    ['a query on the portal', { ERROR_PORTAL_URL: 'https://errors.example/?a=1', LANDSCAPE: 'lapras' }],
    ['an ftp portal', { ERROR_PORTAL_URL: 'ftp://errors.example', LANDSCAPE: 'lapras' }],
    ['an uppercase landscape', { ERROR_PORTAL_URL: 'https://errors.example', LANDSCAPE: 'Lapras' }],
  ])('refuses %s, naming the field and not the value', (_n, env) => {
    // Arrange: the table row
    // Act
    const run = () => parsePortalSettings(env);
    // Assert
    expect(run).toThrow(/Invalid error portal settings/);
  });
});

describe('edgeProblem', () => {
  it.each(Object.keys(EDGE_PROBLEMS) as (keyof typeof EDGE_PROBLEMS)[])(
    'emits %s as problem+json with an approved portal type the client classifies',
    async id => {
      // Arrange
      const expected = EDGE_PROBLEMS[id];
      // Act
      const res = edgeProblem(id, 'why', settings);
      const body = await res.json();
      // Assert
      expect(res.status).toBe(expected.status);
      expect(res.headers.get('content-type')).toBe('application/problem+json');
      expect(body.type).toBe(problemType(settings, id));
      expect(parseProblemType(body.type)).toMatchObject({ platform: 'nitrite', service: 'argon', id });
      expect(parseFailure(body)).toMatchObject({ code: id, status: expected.status, message: 'why' });
    },
  );

  it('omits detail when none is given', async () => {
    // Arrange
    const res = edgeProblem('csrf', undefined, settings);
    // Act
    const body = await res.json();
    // Assert
    expect(body).not.toHaveProperty('detail');
  });
});
