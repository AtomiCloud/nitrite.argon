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
