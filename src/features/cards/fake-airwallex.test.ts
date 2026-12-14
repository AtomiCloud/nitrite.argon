import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { fakeCard } = await import('./fake-airwallex');
const { parseFailure } = await import('@/lib/api/problem');

const settings = { origin: 'https://errors.example', landscape: 'lapras' };
const good = { customerId: 'cus_1', setupRef: 'ref-1', last4: '4242', brand: 'visa' };
const req = (b: unknown) =>
  new Request('http://localhost/api/dev/fake-airwallex/cards', { method: 'POST', body: JSON.stringify(b) });

function deps(over: Partial<Parameters<typeof fakeCard>[1]> = {}): Parameters<typeof fakeCard>[1] {
  return {
    nodeEnv: 'development',
    airwallexEnv: () => 'fake',
    authenticated: async () => true,
    upstreamUrl: () => 'http://fake',
    fetch: vi.fn(async () => Response.json({ id: 'cst_1' })) as never,
    settings,
    ...over,
  };
}

async function expectProblem(res: Response, id: string, status: number) {
  const json = await res.json();
  expect(res.status).toBe(status);
  expect(res.headers.get('content-type')).toBe('application/problem+json');
  expect(json.type).toBe(`https://errors.example/docs/lapras/nitrite/argon/proxy/v1/${id}`);
  // the client reads it as a known, classified Problem
  expect(parseFailure(json)).toMatchObject({ code: id, status });
}

describe('fake Airwallex card route (ARGON-R9-04)', () => {
  it('returns the consent id on success', async () => {
    // Arrange
    const d = deps();
    // Act
    const res = await fakeCard(req(good), d);
    // Assert
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ consentId: 'cst_1' });
  });

  it.each([
    ['production', { nodeEnv: 'production' }],
    ['a non-fake Airwallex env', { airwallexEnv: () => 'sandbox' }],
    ['an unconfigured Airwallex env', { airwallexEnv: () => null }],
  ])('is a not_found Problem when the fixture is disabled by %s', async (_n, over) => {
    // Arrange
    const d = deps(over);
    // Act
    const res = await fakeCard(req(good), d);
    // Assert
    await expectProblem(res, 'not_found', 404);
  });

  it('is a session_expired Problem when nobody is signed in', async () => {
    // Arrange
    const d = deps({ authenticated: async () => false });
    // Act
    const res = await fakeCard(req(good), d);
    // Assert
    await expectProblem(res, 'session_expired', 401);
  });

  it.each([
    ['no body', null],
    ['a bad last4', { ...good, last4: '42' }],
    ['a missing setupRef', { customerId: 'cus_1', last4: '4242' }],
  ])('is an invalid_request Problem for %s', async (_n, b) => {
    // Arrange
    const d = deps();
    // Act
    const res = await fakeCard(req(b), d);
    // Assert
    await expectProblem(res, 'invalid_request', 400);
  });

  it('is an upstream_unreachable Problem when the fake provider is down', async () => {
    // Arrange
    const d = deps({ fetch: vi.fn(async () => Promise.reject(new Error('down'))) as never });
    // Act
    const res = await fakeCard(req(good), d);
    // Assert
    await expectProblem(res, 'upstream_unreachable', 502);
  });

  it.each([
    ['a non-2xx answer', new Response('no', { status: 500 })],
    ['an answer without a consent id', Response.json({})],
  ])('is an upstream_refused Problem for %s', async (_n, answer) => {
    // Arrange
    const d = deps({ fetch: vi.fn(async () => answer) as never });
    // Act
    const res = await fakeCard(req(good), d);
    // Assert
    await expectProblem(res, 'upstream_refused', 502);
  });

  it('never leaks ad hoc { error } bodies', async () => {
    // Arrange
    const d = deps({ authenticated: async () => false });
    // Act
    const json = await (await fakeCard(req(good), d)).json();
    // Assert
    expect(json).not.toHaveProperty('error');
    expect(json).toHaveProperty('type');
  });
});
