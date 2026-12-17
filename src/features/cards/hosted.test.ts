import { describe, expect, it, vi } from 'vitest';
import {
  confirmFakeIntent,
  hostedRequest,
  hostedReturn,
  redirectToHostedPage,
  returnUrls,
  safeNext,
  type AirwallexSdk,
} from './hosted';
import type { CardSetup } from './model';

const setup: CardSetup = {
  setupId: 'sid-1',
  customerId: 'cus_1',
  intentId: 'int_1',
  clientSecret: 'secret',
  currency: 'SGD',
  countryCode: 'SG',
};
const ctx = { origin: 'https://staging.example.com', env: 'demo' as const, locale: 'en' as const };
const m = { sdk: 'sdk failed', create: 'create failed' };

describe('returnUrls', () => {
  it('returns to /payment-methods with the setup id, and marks the cancel one', () => {
    // Act
    const u = returnUrls('https://x.test', 'sid-1');
    // Assert
    expect(u.successUrl).toBe('https://x.test/payment-methods?setup=sid-1');
    expect(u.cancelUrl).toBe('https://x.test/payment-methods?setup=sid-1&cancelled=1');
  });

  it('carries a same-site next path, encoded', () => {
    // Act
    const u = returnUrls('https://x.test', 'sid-1', '/bookings/purchase?a=1&b=2');
    // Assert
    expect(u.successUrl).toBe('https://x.test/payment-methods?setup=sid-1&next=%2Fbookings%2Fpurchase%3Fa%3D1%26b%3D2');
  });
});

describe('safeNext', () => {
  it.each([
    ['/schedules', '/schedules'],
    ['/bookings/purchase?x=1', '/bookings/purchase?x=1'],
    ['https://evil.test', null],
    ['//evil.test', null],
    ['/\\evil.test', null],
    ['javascript:alert(1)', null],
    ['/payment-methods?setup=1', null],
    ['', null],
    [undefined, null],
    [`/${'a'.repeat(600)}`, null],
  ])('%s -> %s', (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});

describe('hostedReturn', () => {
  it('reads our setup id and ignores the id and type Airwallex appends', () => {
    // Act
    const r = hostedReturn({ setup: 'sid-1', id: 'int_9', type: 'SUCCESS_URL' });
    // Assert
    expect(r).toEqual({ setupId: 'sid-1', cancelled: false, next: null });
  });

  it('knows a cancelled return and a continue path', () => {
    expect(hostedReturn({ setup: 'sid-1', cancelled: '1', next: '/schedules' })).toEqual({
      setupId: 'sid-1',
      cancelled: true,
      next: '/schedules',
    });
  });

  it.each([{}, { setup: '' }, { setup: '../x' }, { setup: 'a'.repeat(80) }, { id: 'int_1' }])('is null for %j', q => {
    expect(hostedReturn(q)).toBeNull();
  });

  it('drops an unsafe next', () => {
    expect(hostedReturn({ setup: 's', next: 'https://evil.test' })?.next).toBeNull();
  });
});

describe('hostedRequest', () => {
  it('is the intent-driven hosted save: merchant-triggered, save mode, brand look, no mode: recurring', () => {
    // Act
    const req = hostedRequest(setup, ctx);
    // Assert
    expect(req).toEqual({
      intent_id: 'int_1',
      client_secret: 'secret',
      customer_id: 'cus_1',
      currency: 'SGD',
      country_code: 'SG',
      payment_consent: { next_triggered_by: 'merchant', merchant_trigger_reason: 'unscheduled' },
      submitType: 'save',
      successUrl: 'https://staging.example.com/payment-methods?setup=sid-1',
      cancelUrl: 'https://staging.example.com/payment-methods?setup=sid-1&cancelled=1',
      logoUrl: 'https://staging.example.com/brand/logo-512.png',
      appearance: {
        mode: 'light',
        variables: { colorBrand: '#15295A', colorBackground: '#FFFDF9', colorText: '#15295A' },
      },
      locale: 'en',
    });
    expect(req).not.toHaveProperty('mode');
  });
});

describe('redirectToHostedPage', () => {
  function sdk(redirectToCheckout = vi.fn()) {
    const init = vi.fn(async () => ({ payments: { redirectToCheckout } }));
    return { init, redirectToCheckout, load: async () => ({ init }) as unknown as AirwallexSdk };
  }

  it('initialises the payments element for the configured env and redirects', async () => {
    // Arrange
    const s = sdk();
    // Act
    const r = await redirectToHostedPage(setup, { ...ctx, env: 'prod', locale: 'zh' }, m, s.load);
    // Assert
    expect(r.ok).toBe(true);
    expect(s.init).toHaveBeenCalledWith({ env: 'prod', enabledElements: ['payments'] });
    expect(s.redirectToCheckout).toHaveBeenCalledWith(expect.objectContaining({ intent_id: 'int_1', locale: 'zh' }));
  });

  it('reports a failed SDK load', async () => {
    // Act
    const r = await redirectToHostedPage(setup, ctx, m, async () => {
      throw new Error('offline');
    });
    // Assert
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem.message).toContain('sdk failed');
  });

  it('reports an SDK with no payments element', async () => {
    // Arrange
    const load = async () => ({ init: async () => ({}) }) as unknown as AirwallexSdk;
    // Act
    const r = await redirectToHostedPage(setup, ctx, m, load);
    // Assert
    expect(r.ok).toBe(false);
  });
});

describe('confirmFakeIntent', () => {
  it('asks the dev route to confirm the setup’s intent with the chosen test card', async () => {
    // Arrange
    const fetcher = vi.fn(async () => Response.json({ consentId: 'cst_1' })) as unknown as typeof fetch;
    // Act
    const r = await confirmFakeIntent(setup, '4242', 'visa', m, fetcher);
    // Assert
    expect(r.ok).toBe(true);
    expect(fetcher).toHaveBeenCalledWith(
      '/api/dev/fake-airwallex/cards',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ customerId: 'cus_1', intentId: 'int_1', last4: '4242', brand: 'visa' }),
      }),
    );
  });

  it('fails when the dev route refuses', async () => {
    // Arrange
    const fetcher = vi.fn(async () => new Response('{}', { status: 502 })) as unknown as typeof fetch;
    // Act
    const r = await confirmFakeIntent(setup, '4242', 'visa', m, fetcher);
    // Assert
    expect(r.ok).toBe(false);
  });

  it('fails when the network does', async () => {
    // Arrange
    const fetcher = vi.fn(async () => {
      throw new Error('down');
    }) as unknown as typeof fetch;
    // Act
    const r = await confirmFakeIntent(setup, '4242', 'visa', m, fetcher);
    // Assert
    expect(r.ok).toBe(false);
  });
});
