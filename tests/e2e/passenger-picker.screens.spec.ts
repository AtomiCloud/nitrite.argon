import { devices, expect, type APIRequestContext } from '@playwright/test';
import { test } from './coverage';
import { sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/** Phone + desktop screenshots of the saved-passengers dropdown: docs/screens/passenger-picker/. `pnpm screens`. */
const BUY = `/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;
const USER = 'mock-user-0001';
const DIR = 'docs/screens/passenger-picker';

async function add(request: APIRequestContext) {
  const ids: string[] = [];
  for (const [fullName, gender, passportNumber] of [
    ['NG BEE LIAN', 'F', 'P1000001A'],
    ['RAJ KUMAR', 'M', 'P1000002B'],
    ['SITI AMINAH', 'F', 'P1000003C'],
  ]) {
    const r = await request.post(`${ZINC_URL}/api/v1/Passenger/${USER}`, {
      data: { fullName, gender, passportNumber, passportExpiry: '14-08-2031' },
    });
    ids.push((await r.json()).id);
  }
  return ids;
}

for (const [name, device] of [
  ['phone', devices['Pixel 7']],
  ['desktop', devices['Desktop Chrome']],
] as const) {
  test.describe(name, () => {
    // everything but defaultBrowserType (it forces a new worker)
    test.use({
      viewport: device.viewport,
      userAgent: device.userAgent,
      deviceScaleFactor: device.deviceScaleFactor,
      isMobile: device.isMobile,
      hasTouch: device.hasTouch,
    });
    test.describe.configure({ mode: 'serial' });
    let ids: string[] = [];
    test.beforeAll(async ({ request }) => {
      ids = await add(request);
    });
    test.afterAll(async ({ request }) => {
      for (const id of ids) await request.delete(`${ZINC_URL}/api/v1/Passenger/${id}?userId=${USER}`);
    });

    test('closed, open, searching', async ({ page }) => {
      await page.goto(BUY);
      const picker = page.getByTestId('passenger-picker');
      await expect(picker).toBeVisible();
      await picker.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${DIR}/${name}-closed.png` });
      await expect(async () => {
        if (!(await page.getByTestId('passenger-list').isVisible())) await picker.click();
        await expect(page.getByTestId('passenger-list')).toBeVisible({ timeout: 1500 });
      }).toPass({ timeout: 15_000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${DIR}/${name}-open.png` });
      await page.getByTestId('passenger-search').fill('tan');
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${DIR}/${name}-search.png` });
    });
  });
}
