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
