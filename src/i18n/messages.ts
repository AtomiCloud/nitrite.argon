import { brand } from '@/lib/brand';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
// Per page-group catalogs (docs/NEXTJS-PLAN.md "Page groups"). Each group owns
// ONLY its own files and adds keys under its own top-level namespace, so
// parallel implementers never edit the same catalog. The shared catalog above
// already holds every argon key; reuse those before adding new ones.
import accountEn from '@/features/account/messages/en.json';
import accountMs from '@/features/account/messages/ms.json';
import accountZh from '@/features/account/messages/zh.json';
import adminOpsEn from '@/features/admin-ops/messages/en.json';
import adminOpsMs from '@/features/admin-ops/messages/ms.json';
import adminOpsZh from '@/features/admin-ops/messages/zh.json';
import insightsEn from '@/features/insights/messages/en.json';
import insightsMs from '@/features/insights/messages/ms.json';
import insightsZh from '@/features/insights/messages/zh.json';
import cardsEn from '@/features/cards/messages/en.json';
import cardsMs from '@/features/cards/messages/ms.json';
import cardsZh from '@/features/cards/messages/zh.json';
import moneyEn from '@/features/money/messages/en.json';
import moneyMs from '@/features/money/messages/ms.json';
import moneyZh from '@/features/money/messages/zh.json';
import cartEn from '@/features/cart/messages/en.json';
import cartMs from '@/features/cart/messages/ms.json';
import cartZh from '@/features/cart/messages/zh.json';
import paynowEn from '@/features/paynow/messages/en.json';
import paynowMs from '@/features/paynow/messages/ms.json';
import paynowZh from '@/features/paynow/messages/zh.json';
import purchaseEn from '@/features/purchase/messages/en.json';
import purchaseMs from '@/features/purchase/messages/ms.json';
import purchaseZh from '@/features/purchase/messages/zh.json';
import tripsEn from '@/features/trips/messages/en.json';
import tripsMs from '@/features/trips/messages/ms.json';
import tripsZh from '@/features/trips/messages/zh.json';

/** Catalogs say __BRAND__ wherever the product name goes (see src/lib/brand.ts). */
export const BRAND_TOKEN = '__BRAND__';

export type Messages = typeof en;
type Catalog = Record<string, unknown>;

export const GROUP_CATALOGS: Record<SupportedLocale, Catalog[]> = {
  en: [tripsEn, moneyEn, adminOpsEn, insightsEn, accountEn, cardsEn, purchaseEn, cartEn, paynowEn],
  zh: [tripsZh, moneyZh, adminOpsZh, insightsZh, accountZh, cardsZh, purchaseZh, cartZh, paynowZh],
  ms: [tripsMs, moneyMs, adminOpsMs, insightsMs, accountMs, cardsMs, purchaseMs, cartMs, paynowMs],
};

const BASE: Record<SupportedLocale, Catalog> = { en, zh, ms };

function withBrand<T>(value: T): T {
  if (typeof value === 'string') return value.split(BRAND_TOKEN).join(brand.name) as T;
  if (Array.isArray(value)) return value.map(withBrand) as T;
  if (value != null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withBrand(v)])) as T;
  }
  return value;
}

/** Group catalogs may only ADD top-level namespaces; a clash is a bug. */
export function mergeCatalogs(base: Catalog, groups: Catalog[]): Catalog {
  const out: Catalog = { ...base };
  for (const g of groups) {
    for (const [ns, v] of Object.entries(g)) {
      if (ns in out) throw new Error(`i18n: namespace "${ns}" is defined twice`);
      out[ns] = v;
    }
  }
  return out;
}

const cache = new Map<SupportedLocale, Messages>();

export function messagesFor(locale: SupportedLocale): Messages {
  let m = cache.get(locale);
  if (m == null) {
    m = withBrand(mergeCatalogs(BASE[locale], GROUP_CATALOGS[locale])) as Messages;
    cache.set(locale, m);
  }
  return m;
}

// Only interactive public controls need translations in the anonymous
// browser payload. In particular, never serialize staff tools or the booking
// engine's vocabulary just to render a translated FAQ.
export function publicMessages(m: Messages) {
  const { account, actions, busy, calendar, common, errors, fields, flow, loader, nav, shell, system, ui } = m;
  return {
    account,
    actions,
    busy,
    calendar,
    common,
    errors,
    fields,
    flow,
    loader,
    nav,
    shell,
    system,
    ui,
    landing: { hero: m.landing.hero },
    bookingActions: { priority: { badge: m.bookingActions.priority.badge } },
    // the landing hero's travel-direction toggle. These are BunnyBooker's own keys of the `schedules` page (the
    // catalog says to reuse a key before adding one); visitors get only the four route names, not the whole page.
    schedules: {
      woodlandsToJb: m.schedules.woodlandsToJb,
      woodlandsToJbSentral: m.schedules.woodlandsToJbSentral,
      jbToWoodlands: m.schedules.jbToWoodlands,
      jbSentralToWoodlands: m.schedules.jbSentralToWoodlands,
    },
  };
}
