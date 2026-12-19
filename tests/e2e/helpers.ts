import { expect } from '@playwright/test';

/**
 * True when the fake viewer is an admin (AUTH_MOCK_ROLES=admin[,owner]). Admins keep the wallet screens, the assisted
 * wallet purchase and see other people's bookings without their own card, so customer-only checks skip in that run.
 */
export const ADMIN_RUN = (process.env.AUTH_MOCK_ROLES ?? '').split(',').includes('admin');

/** dd-MM-yyyy for the Singapore day `offset` days from today. */
export function sgtDate(offset: number): string {
  const s = new Date(Date.now() + 8 * 3600_000 + offset * 86_400_000);
  const dd = String(s.getUTCDate()).padStart(2, '0');
  const mm = String(s.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${s.getUTCFullYear()}`;
}

/** Scroll through the page so lazy images (landing step art, mascots) load before a full-page screenshot. */
export async function loadLazy(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 40));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

/**
 * Pick a day in the shared DatePicker: open the trigger, jump with the year/month dropdowns,
 * click the day. `zincDay` is dd-MM-yyyy.
 */
export async function pickDay(
  page: import('@playwright/test').Page,
  trigger: import('@playwright/test').Locator,
  zincDay: string,
) {
  const [d, m, y] = zincDay.split('-').map(Number);
  await trigger.click();
  const panel = page.locator('[data-slot=date-picker-panel]');
  await panel.getByRole('combobox', { name: /year/i }).selectOption(String(y));
  await panel.getByRole('combobox', { name: /month/i }).selectOption(String(m));
  await panel.locator('td:not([data-outside]) button').getByText(String(d), { exact: true }).click();
}

/** Choose a day inside an already-open picker panel (jump with the dropdowns first). `zincDay` is dd-MM-yyyy. */
export async function clickPanelDay(page: import('@playwright/test').Page, zincDay: string) {
  const [d, m, y] = zincDay.split('-').map(Number);
  const panel = page.locator('[data-slot=date-picker-panel]');
  await panel.getByRole('combobox', { name: /year/i }).selectOption(String(y));
  await panel.getByRole('combobox', { name: /month/i }).selectOption(String(m));
  await panel.locator('td:not([data-outside]) button').getByText(String(d), { exact: true }).click();
}

/** Pick From and To in the shared DateRangePicker: two clicks in one popover. */
export async function pickRange(
  page: import('@playwright/test').Page,
  trigger: import('@playwright/test').Locator,
  fromZincDay: string,
  toZincDay: string,
) {
  await trigger.click();
  await clickPanelDay(page, fromZincDay);
  await clickPanelDay(page, toZincDay);
}

/**
 * The app's own `role="alert"` elements. Next.js mounts a route announcer (`#__next-route-announcer__`, `role="alert"`,
 * `aria-live="assertive"`) inside a shadow root that Playwright pierces, so a bare `getByRole('alert')` matches it too
 * and trips strict mode as soon as a client navigation has filled it. Always use this instead of `getByRole('alert')`.
 */
export const appAlert = (page: import('@playwright/test').Page) =>
  page.locator('[role="alert"]:not(#__next-route-announcer__)');

/**
 * Type a username on /register and wait until the page has checked it. The form only reacts once React has hydrated; a
 * fill that lands before that is dropped, so the status never leaves its first state. Clear and refill until the check
 * answers, instead of racing hydration.
 */
export async function fillUsername(page: import('@playwright/test').Page, name: string, status: string) {
  const input = page.getByLabel('Username');
  await expect(async () => {
    await input.fill('');
    await input.fill(name);
    await expect(page.getByTestId('username-status')).toHaveText(status, { timeout: 4000 });
  }).toPass({ timeout: 30_000 });
}

/** Open the "Saved passengers" dropdown (a bottom sheet on a phone, a popover on desktop). Retried: a click only works once React has hydrated. */
export async function openPassengerPicker(page: import('@playwright/test').Page) {
  const list = page.getByTestId('passenger-list');
  await expect(async () => {
    if (!(await list.isVisible())) await page.getByTestId('passenger-picker').click();
    await expect(list).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
}

/** Fill the booking form from a saved passenger: open the dropdown and pick the row. */
export async function pickSavedPassenger(page: import('@playwright/test').Page, name: string) {
  await openPassengerPicker(page);
  await page.getByRole('option', { name: new RegExp(name) }).click();
  await expect(page.getByTestId('passenger-picker')).toContainText(name);
  // the popup is gone (a bottom sheet is still closing for a moment): the next open must not mistake it for open
  await expect(page.getByTestId('passenger-list')).toHaveCount(0);
}

/**
 * Choose a radio button of a control that only works once React has hydrated (the direction toggle, the date strip).
 * The page paints before React attaches, and a tap that lands before that is dropped, so keep tapping until the radio
 * is checked instead of racing hydration.
 */
export async function pickRadio(radio: import('@playwright/test').Locator): Promise<void> {
  await expect(async () => {
    await radio.click();
    await expect(radio).toBeChecked({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
}

/** True once React has attached to the element (the marker scripts/perf/measure.mjs waits for too): its keys now do something. */
export const isHydrated = (locator: import('@playwright/test').Locator) =>
  locator.evaluate(el =>
    Object.keys(el).some(key => key.startsWith('__reactFiber$') || key.startsWith('__reactProps$')),
  );
