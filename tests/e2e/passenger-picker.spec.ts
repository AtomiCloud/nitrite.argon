import { expect, type APIRequestContext } from '@playwright/test';
import { test } from './coverage';
import { ADMIN_RUN, openPassengerPicker, pickSavedPassenger, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * The booking form's "Saved passengers" dropdown: a bottom sheet on a phone, a popover on desktop (both projects run
 * this file). It lists only the booker's OWN saved passengers (never another user's, masked or not), has a
 * "+ New passenger" row that clears the form, selecting a row fills the form, a search box once the list is long,
 * and works from the keyboard.
 */
const BUY = () => `/bookings/purchase?date=${sgtDate(3)}&direction=WToJ&time=09:30:00&userId=mock-user-0001`;
const USER = 'mock-user-0001';

const extras = [
  ['NG BEE LIAN', 'F', 'P1000001A'],
  ['RAJ KUMAR', 'M', 'P1000002B'],
  ['SITI AMINAH', 'F', 'P1000003C'],
] as const;

async function addExtras(request: APIRequestContext) {
  const ids: string[] = [];
  for (const [fullName, gender, passportNumber] of extras) {
    const r = await request.post(`${ZINC_URL}/api/v1/Passenger/${USER}`, {
      data: { fullName, gender, passportNumber, passportExpiry: '14-08-2031' },
    });
    ids.push((await r.json()).id);
  }
  return ids;
}

test.describe('saved passengers dropdown', () => {
  test('lists "+ New passenger" and only my saved passengers, and picking one fills the form', async ({ page }) => {
    await page.goto(BUY());
    const picker = page.getByTestId('passenger-picker');
    await expect(picker).toBeVisible();
    // a labelled button that opens a named popup, not a row of chips
    await expect(page.getByRole('button', { name: /Saved passengers/ })).toBeVisible();
    await expect(picker).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(page.getByRole('radio', { name: 'TAN AH KOW' })).toHaveCount(0);

    await pickSavedPassenger(page, 'LIM MEI LING');
    await expect(page.getByLabel('Full Name')).toHaveValue('LIM MEI LING');
    await expect(page.getByLabel('Passport Number')).toHaveValue('E7654321B');

    // reopen: the list has the new-passenger row first, my two passengers, and nobody else's (not even masked)
    await openPassengerPicker(page);
    const list = page.getByTestId('passenger-list');
    await expect(page.getByRole('dialog', { name: 'Saved passengers' })).toBeVisible();
    await expect(picker).toHaveAttribute('aria-expanded', 'true');
    await expect(list.getByTestId('passenger-option-new')).toBeVisible();
    await expect(list.getByTestId('passenger-option')).toHaveCount(2);
    await expect(list).not.toContainText('WONG');
    await expect(list.getByRole('option', { name: /LIM MEI LING/ })).toHaveAttribute('aria-selected', 'true');
  });

  test('"+ New passenger" clears the form for a new one', async ({ page }) => {
    await page.goto(BUY());
    await pickSavedPassenger(page, 'TAN AH KOW');
    await expect(page.getByLabel('Full Name')).toHaveValue('TAN AH KOW');
    await openPassengerPicker(page);
    await page.getByTestId('passenger-option-new').click();
    await expect(page.getByLabel('Full Name')).toHaveValue('');
    await expect(page.getByLabel('Passport Number')).toHaveValue('');
    await expect(page.getByTestId('passenger-picker')).toContainText('Choose a saved passenger');
  });

  test('works from the keyboard: Enter opens, arrows move, Enter picks, Esc closes back to the field', async ({
    page,
  }) => {
    await page.goto(BUY());
    const picker = page.getByTestId('passenger-picker');
    await expect(async () => {
      await picker.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('passenger-list')).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    // focus has moved INTO the popup by itself (no programmatic focus here): arrows work straight away
    await expect(page.getByRole('listbox', { name: 'Saved passengers' })).toBeFocused();
    await expect(page.getByTestId('passenger-option-new')).toHaveAttribute('data-active', 'true');
    await page.keyboard.press('ArrowDown'); // first saved passenger
    await expect(page.getByTestId('passenger-option').first()).toHaveAttribute('data-active', 'true');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('passenger-list')).toHaveCount(0);
    await expect(page.getByLabel('Full Name')).not.toHaveValue('');

    await picker.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('passenger-list')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('passenger-list')).toHaveCount(0);
    await expect(picker).toBeFocused();
  });

  test("staff buying for another user are not offered that user's (masked) passengers", async ({ page }) => {
    test.skip(!ADMIN_RUN, 'needs AUTH_MOCK_ROLES=admin');
    await page.goto(BUY().replace(USER, 'mock-user-0002'));
    await expect(page.getByTestId('review').filter({ visible: true })).toBeVisible();
    await expect(page.getByTestId('passenger-picker')).toHaveCount(0);
    await expect(page.locator('body')).not.toContainText('WONG');
  });

  test.describe('a long list', () => {
    test.describe.configure({ mode: 'serial' });
    let ids: string[] = [];
    test.beforeAll(async ({ request }) => {
      ids = await addExtras(request);
    });
    test.afterAll(async ({ request }) => {
      for (const id of ids) await request.delete(`${ZINC_URL}/api/v1/Passenger/${id}?userId=${USER}`);
    });

    test('stays inside the screen however long the list is, and the search takes focus on desktop', async ({
      page,
    }, testInfo) => {
      await page.goto(BUY());
      await openPassengerPicker(page);
      const list = page.getByRole('listbox', { name: 'Saved passengers' });
      const box = await list.boundingBox();
      const vh = page.viewportSize()!.height;
      expect(box!.y + box!.height).toBeLessThanOrEqual(vh);
      if (testInfo.project.name === 'desktop') await expect(page.getByTestId('passenger-search')).toBeFocused();
      else await expect(list).toBeFocused();
    });

    test('Enter on a search with no match does nothing and keeps what was typed in the form', async ({ page }) => {
      await page.goto(BUY());
      await pickSavedPassenger(page, 'TAN AH KOW');
      await openPassengerPicker(page);
      const search = page.getByTestId('passenger-search');
      await expect(async () => {
        await search.fill('zzzz');
        await expect(page.getByText('No saved passenger matches')).toBeVisible({ timeout: 1000 });
      }).toPass();
      await page.keyboard.press('Enter');
      await expect(page.getByTestId('passenger-list')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByLabel('Full Name')).toHaveValue('TAN AH KOW');
    });

    test('has a search box that narrows the list, says so when nothing matches, and Enter picks', async ({ page }) => {
      await page.goto(BUY());
      await openPassengerPicker(page);
      const search = page.getByTestId('passenger-search');
      await expect(search).toBeVisible();
      await expect(page.getByTestId('passenger-option')).toHaveCount(5);

      await search.fill('siti');
      await expect(page.getByTestId('passenger-option')).toHaveCount(1);
      await expect(page.getByTestId('passenger-option')).toContainText('SITI AMINAH');

      await search.fill('zzzz');
      await expect(page.getByTestId('passenger-option')).toHaveCount(0);
      await expect(page.getByText('No saved passenger matches')).toBeVisible();

      await search.fill('raj');
      // the highlight is on the first match, never on "+ New passenger": Enter picks RAJ KUMAR
      await page.keyboard.press('Enter');
      await expect(page.getByLabel('Full Name')).toHaveValue('RAJ KUMAR');
    });
  });
});
