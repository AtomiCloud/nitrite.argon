import { describe, expect, it, vi } from 'vitest';
import { airwallexEntry, consentRequest, fakeEntry, type AirwallexSdk } from './consent';
import type { CardSetup } from './model';

const setup: CardSetup = {
  setupId: 's1',
  customerId: 'cus_1',
  clientSecret: 'secret',
  currency: 'SGD',
  setupRef: 'ref-9',
};
const m = { sdk: 'sdk failed', create: 'create failed' };

describe('consentRequest', () => {
  it('is merchant-triggered, forces 3DS and tags the consent with setup_ref', () => {
    // Arrange
    const s = setup;
    // Act
    const req = consentRequest(s);
    // Assert
    expect(req).toEqual({
      client_secret: 'secret',
      customer_id: 'cus_1',
      currency: 'SGD',
      next_triggered_by: 'merchant',
      merchant_trigger_reason: 'unscheduled',
      three_ds_action: 'FORCE_3DS',
      metadata: { setup_ref: 'ref-9' },
    });
  });
});

describe('airwallexEntry', () => {
  function sdk(createPaymentConsent: () => Promise<{ payment_consent_id: string }>) {
    const element = {
      mount: vi.fn(),
      unmount: vi.fn(),
      destroy: vi.fn(),
      createPaymentConsent: vi.fn(createPaymentConsent),
    };
    const api: AirwallexSdk = { init: vi.fn(), createElement: vi.fn(() => element) };
    return { api, element };
  }

  it('initialises the SDK with the configured env and mounts the card element', () => {
    // Arrange
    const { api, element } = sdk(async () => ({ payment_consent_id: 'cst_1' }));
    // Act
    const r = airwallexEntry(api, 'prod', '#el', m);
    // Assert
    expect(r.ok).toBe(true);
    expect(api.init).toHaveBeenCalledWith({ env: 'prod' });
    expect(element.mount).toHaveBeenCalledWith('#el');
  });

  it('creates the consent and returns its id', async () => {
    // Arrange
    const { api, element } = sdk(async () => ({ payment_consent_id: 'cst_77' }));
    const r = airwallexEntry(api, 'demo', '#el', m);
    if (!r.ok) throw new Error('entry');
    // Act
    const consent = await r.data.createConsent(setup);
    // Assert
    expect(consent).toEqual({ ok: true, data: 'cst_77' });
    expect(element.createPaymentConsent).toHaveBeenCalledWith(
      expect.objectContaining({ three_ds_action: 'FORCE_3DS' }),
    );
  });

  it('turns an SDK rejection (3DS failed, bad card) into a failure with its message', async () => {
    // Arrange
    const { api } = sdk(async () => {
      throw { message: 'Card was declined' };
    });
    const r = airwallexEntry(api, 'demo', '#el', m);
    if (!r.ok) throw new Error('entry');
    // Act
    const consent = await r.data.createConsent(setup);
    // Assert
    expect(consent.ok).toBe(false);
    if (!consent.ok) expect(consent.problem.message).toContain('Card was declined');
  });

  it('fails when the SDK gives no card element', () => {
    // Arrange
    const api: AirwallexSdk = { init: vi.fn(), createElement: vi.fn(() => null) };
    // Act
    const r = airwallexEntry(api, 'demo', '#el', m);
    // Assert
    expect(r.ok).toBe(false);
  });

  it('unmounts and destroys the element', () => {
    // Arrange
    const { api, element } = sdk(async () => ({ payment_consent_id: 'x' }));
    const r = airwallexEntry(api, 'demo', '#el', m);
    if (!r.ok) throw new Error('entry');
    // Act
    r.data.destroy();
    // Assert
    expect(element.unmount).toHaveBeenCalled();
    expect(element.destroy).toHaveBeenCalled();
  });
});

describe('fakeEntry', () => {
  it('asks the dev route for a consent with the chosen card and setup_ref', async () => {
    // Arrange
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ consentId: 'cst_f' }), { status: 200 }));
    const entry = fakeEntry('0002', 'visa', m, fetcher as unknown as typeof fetch);
    // Act
    const r = await entry.createConsent(setup);
    // Assert
    expect(r).toEqual({ ok: true, data: 'cst_f' });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, { body: string }];
    expect(url).toBe('/api/dev/fake-airwallex/cards');
    expect(JSON.parse(init.body)).toEqual({ customerId: 'cus_1', setupRef: 'ref-9', last4: '0002', brand: 'visa' });
  });

  it('fails when the dev route refuses', async () => {
    // Arrange
    const fetcher = vi.fn(async () => new Response('{}', { status: 404 }));
    const entry = fakeEntry('4242', 'visa', m, fetcher as unknown as typeof fetch);
    // Act
    const r = await entry.createConsent(setup);
    // Assert
    expect(r.ok).toBe(false);
  });
});
