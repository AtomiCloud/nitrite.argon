import { describe, expect, it } from 'vitest';
import { messagesFor } from './messages';
import { CUSTOMER_NAMESPACES, ROOT_CALLERS, STAFF_NAMESPACES, clientMessages, pickMessages } from './client-messages';
import { anyEntry, consumerNamespaces, customerEntry, scanClientUse, visitorEntry } from './client-namespaces.scan';

const covered = (ns: string, list: readonly string[]) => list.some(p => ns === p || ns.startsWith(`${p}.`));
const LOCALES = ['en', 'zh', 'ms'] as const;
/** In the visitor pages' import graph but only rendered for a signed-in viewer (providers.tsx: signedIn ? … : null). */
// cart: the count on the cart link, which only a registered viewer's nav carries; paynow: the cart badge's checkout (signed in)
const SIGNED_IN_ONLY = ['adminOps.pii.banner', 'cart', 'paynow'];

describe('client messages', () => {
  it('cover every namespace a browser component on a customer page uses', () => {
    // Arrange
    const use = scanClientUse(customerEntry);

    // Act
    const missing = [...use.namespaces].filter(ns => !covered(ns, CUSTOMER_NAMESPACES));

    // Assert
    expect(missing, 'add these to CUSTOMER_NAMESPACES in src/i18n/client-messages.ts').toEqual([]);
  });

  it('cover every namespace a browser component on a staff page uses, for staff', () => {
    // Arrange
    const use = scanClientUse(anyEntry);
    const all = [...CUSTOMER_NAMESPACES, ...STAFF_NAMESPACES];

    // Act
    const missing = [...use.namespaces].filter(ns => !covered(ns, all));

    // Assert
    expect(missing, 'add these to STAFF_NAMESPACES in src/i18n/client-messages.ts').toEqual([]);
  });

  it('give signed-out visitors every namespace a browser component on their pages uses', () => {
    // Arrange
    const use = scanClientUse(visitorEntry);
    const at = (tree: unknown, ns: string) =>
      ns.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], tree);

    for (const locale of LOCALES) {
      // Act
      const visitor = clientMessages(messagesFor(locale) as Record<string, unknown>, 'visitor');
      const missing = [...use.namespaces].filter(ns => !SIGNED_IN_ONLY.includes(ns) && at(visitor, ns) == null);

      // Assert
      expect(missing, `${locale}: add these to VISITOR_EXTRA in src/i18n/client-messages.ts`).toEqual([]);
    }
  });

  it('know every browser module that calls useTranslations() without a namespace', () => {
    // Arrange
    const customer = scanClientUse(customerEntry).rootCallers;
    const staff = scanClientUse(anyEntry).rootCallers;

    // Act
    const unknown = [...staff].filter(f => !(f in ROOT_CALLERS));
    const customerUncovered = [...customer].flatMap(f =>
      (ROOT_CALLERS[f] ?? []).filter(ns => !covered(ns, CUSTOMER_NAMESPACES)),
    );

    // Assert
    expect(unknown, 'list them in ROOT_CALLERS with the namespaces their keys use').toEqual([]);
    expect(customerUncovered).toEqual([]);
  });

  it('cover the keys each root caller and the modules it hands its translator to use', () => {
    // Arrange
    const top = new Set(Object.keys(messagesFor('en')));
    const { clientFiles } = scanClientUse(anyEntry);
    const customer = scanClientUse(customerEntry).rootCallers;
    const all = [...CUSTOMER_NAMESPACES, ...STAFF_NAMESPACES];

    // Act: a key whose first part is a top-level catalog namespace must sit under one the caller lists, and that
    // namespace must reach the browser (for customers too, when a customer page uses the caller)
    const bad = Object.entries(ROOT_CALLERS).flatMap(([file, nss]) =>
      [...consumerNamespaces(file, clientFiles)]
        .filter(ns => top.has(ns))
        .filter(ns => !nss.includes(ns) || !covered(ns, customer.has(file) ? CUSTOMER_NAMESPACES : all))
        .map(ns => `${file}: ${ns}`),
    );

    // Assert
    expect(bad).toEqual([]);
  });

  it('point at namespaces that exist in every locale', () => {
    for (const locale of LOCALES) {
      // Arrange
      const messages = messagesFor(locale) as Record<string, unknown>;

      // Act
      const absent = [...CUSTOMER_NAMESPACES, ...STAFF_NAMESPACES].filter(
        ns =>
          ns.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], messages) == null,
      );

      // Assert
      expect(absent, locale).toEqual([]);
    }
  });

  it('send customers far less than the whole catalog, and never the legal pages', () => {
    // Arrange
    const messages = messagesFor('en') as Record<string, unknown>;

    // Act
    const customer = clientMessages(messages, 'customer');
    const staff = clientMessages(messages, 'staff');
    const visitor = clientMessages(messages, 'visitor');

    // Assert
    expect(JSON.stringify(customer).length).toBeLessThan(JSON.stringify(messages).length * 0.5);
    expect(customer).not.toHaveProperty('legal');
    expect(customer).not.toHaveProperty('invoices');
    expect(staff).toHaveProperty('invoices');
    expect(staff).not.toHaveProperty('legal');
    // signed-out visitors: the public controls only (publicMessages)
    expect(JSON.stringify(visitor).length).toBeLessThan(JSON.stringify(customer).length);
    expect(visitor).not.toHaveProperty('trips');
  });
});

describe('pickMessages', () => {
  it('copies whole namespaces and nested paths without touching the source', () => {
    // Arrange
    const source = { a: { x: 1, y: { z: 2 } }, b: { c: { d: 3 }, e: 4 }, f: 5 };
    const before = JSON.stringify(source);

    // Act
    const out = pickMessages(source, ['b.c', 'a', 'a.y', 'missing.path']);

    // Assert
    expect(out).toEqual({ a: { x: 1, y: { z: 2 } }, b: { c: { d: 3 } } });
    expect(JSON.stringify(source)).toBe(before);
  });
});
