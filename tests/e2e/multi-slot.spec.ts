import { expect, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { ADMIN_RUN, pickSavedPassenger, sgtDate } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Several times for ONE trip (zinc plan docs/plans/multi-slot-booking.md, section 8), on top of the cart: "Other times
 * that work for you" (a bottom sheet on a phone, a dialog on a desktop), the one-ticket summary, "Keep us on the same
 * train" for 2+ passengers, the new line problems, and the bookings list/detail ("Watching ..." / "Bought ...", the
 * admin "8:30 am (+2)" and filters). Mock zinc: tests/mock-zinc/cart.mjs + trips.mjs (+ the flags in cards.mjs).
 * Screenshots: docs/screens/multi-slot/ (phone + desktop). Admin parts: AUTH_MOCK_ROLES=admin.
 */
const CARD_ONLY = { walletTopUp: false, walletWithdrawal: false, walletPurchase: false };
const CART_ON = { ...CARD_ONLY, multiTripSubmit: true, maxLinesPerSubmit: 5 };
const MULTI_ON = { ...CART_ON, multiSlot: true, partyTogether: true, maxSlotsPerLine: 3 };

type CartLog = {
  quotes: number;
  submissions: { bookingIds: string[]; submissionId?: string }[];
  replays: string[];
  requests: {
    key: string;
    names: string[];
    shape: { time: string; alternativeTimes?: string[]; together?: boolean; priority?: boolean }[];
  }[];
};

async function reset(request: APIRequestContext, features: object = MULTI_ON) {
  await request.post(`${ZINC_URL}/__mock/cards/reset`, { data: { features } });
  await request.post(`${ZINC_URL}/__mock/cart/reset`, { data: {} });
  await request.post(`${ZINC_URL}/__mock/purchase/reset`, { data: {} });
  await request.post(`${ZINC_URL}/__mock/trips/multislot`, { data: { on: false } });
}
const log = async (page: Page) => (await (await page.request.get(`${ZINC_URL}/__mock/cart`)).json()) as CartLog;

const day = sgtDate(3);
const trip = (time: string) => `/bookings/purchase?date=${day}&direction=WToJ&time=${time}&userId=mock-user-0001`;
const NOON = '12:00:00'; // S$12.00; 10:45, 14:00 and 08:30 cost the same, 09:30 (early bird) and 18:00 (peak) do not
const bid = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test.beforeEach(async ({ page, request }, info) => {
  await reset(request);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
  );
});
// back to the mock's own defaults (wallet on): the specs after this one expect them
test.afterAll(async ({ request }) => reset(request, {}));

async function shot(page: Page, info: TestInfo, name: string, fullPage = true) {
  await mkdir('docs/screens/multi-slot', { recursive: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `docs/screens/multi-slot/${name}-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
    fullPage,
    animations: 'disabled',
  });
}

async function noOverflow(page: Page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(wide).toBe(false);
}

/** Open the "other times" sheet and wait for its chips. */
async function openSheet(page: Page, scope = page.locator('body')) {
  await scope.getByTestId('other-times-open').first().click();
  await expect(page.getByTestId('time-sheet')).toBeVisible();
  await expect(page.getByTestId('time-chips')).toBeVisible();
}
const chip = (page: Page, time: string) => page.locator(`[data-testid=time-chip][data-time="${time}"]`);

/** Seed the cart in the browser, as the checkout would have left it. */
async function seedCart(page: Page, lines: object[]) {
  await page.goto('/cart');
  await page.evaluate(l => localStorage.setItem('cart:v1:mock-user-0001', JSON.stringify(l)), lines);
  await page.reload();
}
const pax = (name: string, passport: string, gender = 'M') => ({
  fullName: name,
  gender,
  passportNumber: passport,
  passportExpiry: '14-08-2031',
});
const line = (id: string, who: ReturnType<typeof pax>, extra: object = {}) => ({
  id,
  date: day,
  time: NOON,
  direction: 'WToJ',
  passenger: who,
  priority: false,
  canBoost: true,
  ...extra,
});
const TAN = pax('TAN AH KOW', 'K1234567A');
const LIM = pax('LIM MEI LING', 'E7654321B', 'F');

test('with several times off, nothing about them shows (the before picture)', async ({ page, request }, info) => {
  await reset(request, CART_ON);
  await page.goto(trip(NOON));
  await pickSavedPassenger(page, 'TAN AH KOW');
  await expect(page.getByTestId('cart-offer')).toBeVisible();
  await expect(page.getByTestId('other-times')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(/other times that work/i);
  await shot(page, info, 'before-checkout');
  await seedCart(page, [line('a', TAN)]);
  await expect(page.getByTestId('cart-line')).toHaveCount(1);
  await expect(page.getByTestId('cart-other-times')).toHaveCount(0);
  await shot(page, info, 'before-cart');
});

test('pick other times in the sheet: chips for the same day, a different price is disabled, at most 2 more', async ({
  page,
}, info) => {
  await page.goto(trip(NOON));
  await pickSavedPassenger(page, 'TAN AH KOW');
  await expect(page.getByTestId('other-times')).toContainText('Other times that work for you');
  await shot(page, info, 'after-checkout');
  await openSheet(page);

  // the trip's own time is not a chip; a different price is disabled and says so; priced like the trip is pickable
  await expect(chip(page, NOON)).toHaveCount(0);
  await expect(chip(page, '09:30:00')).toBeDisabled();
  await expect(chip(page, '09:30:00')).toContainText('Different price');
  await expect(chip(page, '18:00:00')).toBeDisabled();
  await expect(chip(page, '10:45:00')).toBeEnabled();
  await expect(chip(page, '10:45:00')).toContainText('$12.00');
  await expect(page.getByTestId('time-sheet-count')).toContainText('You can pick 2 more times');
  await shot(page, info, 'sheet', false);

  await chip(page, '10:45:00').click();
  await chip(page, '14:00:00').click();
  await expect(chip(page, '10:45:00')).toHaveAttribute('aria-checked', 'true');
  // the limit: 3 times in all, so every other time is off now
  await expect(chip(page, '16:15:00')).toBeDisabled();
  await expect(page.getByTestId('time-sheet-count')).toContainText('That is the most: 3 times in all');
  await shot(page, info, 'sheet-full', false);
  // give one back and the others open up again
  await chip(page, '14:00:00').click();
  await expect(chip(page, '16:15:00')).toBeEnabled();
  await chip(page, '14:00:00').click();
  await page.getByTestId('time-sheet-done').click();

  await expect(page.getByTestId('slots-summary')).toHaveText(
    '10:45 am · 12:00 pm · 2:00 pm — we buy the first one that frees up. You get one ticket.',
  );
  await expect(page.getByTestId('other-times-open')).toHaveText('Change times');
  await noOverflow(page);
  await shot(page, info, 'after-checkout-picked');
});

test('closing the sheet without Done changes nothing', async ({ page }) => {
  await page.goto(trip(NOON));
  await openSheet(page);
  await chip(page, '10:45:00').click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('time-sheet')).toHaveCount(0);
  await expect(page.getByTestId('slots-summary')).toHaveCount(0);
});

test('book one trip with three times: the boost is off, card only, one line with the other times', async ({
  page,
}, info) => {
  await page.goto(trip(NOON));
  await pickSavedPassenger(page, 'TAN AH KOW');
  await openSheet(page);
  await chip(page, '10:45:00').click();
  await chip(page, '14:00:00').click();
  await page.getByTestId('time-sheet-done').click();
  // a boost and several times do not go together
  await expect(page.getByTestId('slots-no-boost')).toBeVisible();

  await page.getByTestId('review').filter({ visible: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('cart-confirm-lines')).toContainText('10:45 am · 12:00 pm · 2:00 pm');
  await expect(dialog.getByTestId('slots-summary')).toContainText('You get one ticket');
  await expect(dialog.getByTestId('cart-confirm-total')).toHaveText(/12\.00/);
  await shot(page, info, 'confirm');
  await dialog.getByTestId('cart-pay').click();

  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  const l = await log(page);
  expect(l.submissions).toHaveLength(1);
  expect(l.submissions[0]?.bookingIds).toHaveLength(1);
  expect(l.requests[0]?.shape).toEqual([{ time: NOON, alternativeTimes: ['10:45:00', '14:00:00'], priority: false }]);
});

test('in the cart: other times per line, a group switch (pre-ticked) for 2+ passengers, together is sent', async ({
  page,
}, info) => {
  await seedCart(page, [line('a', TAN), line('b', LIM)]);
  await expect(page.getByTestId('party-switch')).toHaveCount(0);
  // each trip picks the same other times
  for (const n of [0, 1]) {
    await page.getByTestId('cart-other-times').nth(n).getByTestId('other-times-open').click();
    await chip(page, '10:45:00').click();
    await chip(page, '14:00:00').click();
    await page.getByTestId('time-sheet-done').click();
    await expect(page.getByTestId('time-sheet')).toHaveCount(0);
  }
  await expect(page.getByTestId('slots-summary')).toHaveCount(2);
  // two passengers, the same times: the switch is there and already on, with the plain limit text
  const party = page.getByTestId('party-switch');
  await expect(party).toBeVisible();
  await expect(party).toContainText('Keep us on the same train');
  await expect(party).toContainText('TAN AH KOW, LIM MEI LING');
  await expect(page.getByTestId('party-switch-input')).toBeChecked();
  await expect(page.getByTestId('party-limit')).toHaveText(
    'Everyone goes on the same train. If not everyone gets a seat, the ones without a seat are refunded.',
  );
  // a boost is not offered on a several-times trip
  await expect(page.getByTestId('cart-boost')).toHaveCount(0);
  await expect(page.getByTestId('cart-total')).toHaveText(/24\.00/);
  await noOverflow(page);
  await shot(page, info, 'cart');

  await page.getByTestId('cart-review').filter({ visible: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('cart-confirm-lines').getByRole('listitem')).toHaveCount(2);
  await dialog.getByTestId('cart-pay').click();
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  const l = await log(page);
  expect(l.requests[0]?.shape).toEqual([
    { time: NOON, alternativeTimes: ['10:45:00', '14:00:00'], together: true, priority: false },
    { time: NOON, alternativeTimes: ['10:45:00', '14:00:00'], together: true, priority: false },
  ]);
  // both were paid for, although the default-on switch was never stored: the cart is empty
  await page.goto('/cart');
  await expect(page.getByTestId('cart-empty')).toBeVisible();
});

test('two eligible groups: only the first stays together, the other says so', async ({ page }) => {
  const a = { alternativeTimes: ['10:45:00', '14:00:00'] };
  const b = { time: '10:45:00', alternativeTimes: ['14:00:00'] };
  const noon = pax('WONG KAI XIN', 'G5550123C');
  const other = pax('CHAN SIEW', 'X1111111X', 'F');
  await seedCart(page, [line('a', TAN, a), line('b', LIM, a), line('c', noon, b), line('d', other, b)]);
  await expect(page.getByTestId('party-switch')).toHaveCount(1);
  await expect(page.getByTestId('party-switch')).toContainText('TAN AH KOW, LIM MEI LING');
  await expect(page.getByTestId('party-one-group')).toContainText('Only one group can stay on the same train');
  await page.getByTestId('cart-review').filter({ visible: true }).click();
  await page.getByRole('dialog').getByTestId('cart-pay').click();
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  const l = await log(page);
  expect(l.requests[0]?.shape.map(x => x.together)).toEqual([true, true, undefined, undefined]);
});

test('switching the group off sends independent bookings (no together)', async ({ page }) => {
  const same = { alternativeTimes: ['10:45:00', '14:00:00'] };
  await seedCart(page, [line('a', TAN, same), line('b', LIM, same)]);
  await expect(page.getByTestId('party-switch-input')).toBeChecked();
  await page.getByTestId('party-switch-input').click();
  await expect(page.getByTestId('party-switch-input')).not.toBeChecked();
  await expect(page.getByTestId('party-limit')).toContainText('may end up on different trains');
  await page.getByTestId('cart-review').filter({ visible: true }).click();
  await page.getByRole('dialog').getByTestId('cart-pay').click();
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  const l = await log(page);
  expect(l.requests[0]?.shape.map(s => s.together)).toEqual([undefined, undefined]);
});

test('no group switch when the passengers are on different times, or zinc has the party off', async ({
  page,
  request,
}) => {
  await seedCart(page, [
    line('a', TAN, { alternativeTimes: ['10:45:00'] }),
    line('b', LIM, { alternativeTimes: ['14:00:00'] }),
  ]);
  await expect(page.getByTestId('party-switch')).toHaveCount(0);
  const same = { alternativeTimes: ['10:45:00'] };
  await reset(request, { ...MULTI_ON, partyTogether: false });
  await seedCart(page, [line('a', TAN, same), line('b', LIM, same)]);
  await expect(page.getByTestId('cart-other-times')).toHaveCount(2);
  await expect(page.getByTestId('party-switch')).toHaveCount(0);
});

test('a time that stops costing the same is explained on its line, and zinc has the last word', async ({ page }) => {
  // 09:30 has an early-bird price: zinc's slots_price_differs
  await seedCart(page, [line('a', TAN, { alternativeTimes: ['09:30:00'] })]);
  await expect(page.getByTestId('cart-line-problem')).toHaveText(
    'These times cost different prices. Keep only times with the same price.',
  );
  await expect(page.getByTestId('cart-fix-first')).toBeVisible();
  await expect(page.getByTestId('cart-review').filter({ visible: true })).toBeDisabled();
});

test('with several times switched off, a trip that still lists them says so and lets them go', async ({
  page,
  request,
}, info) => {
  await reset(request, CART_ON);
  await seedCart(page, [line('a', TAN, { alternativeTimes: ['10:45:00'] })]);
  await expect(page.getByTestId('cart-line-problem')).toHaveText(
    'Several times for one trip are not available now. Keep just one time.',
  );
  await expect(page.getByTestId('cart-other-times')).toHaveCount(0);
  // nothing is priced or paid while the extra times are still on the trip
  await expect(page.getByTestId('cart-review').filter({ visible: true })).toBeDisabled();
  expect((await log(page)).quotes).toBe(0);
  await shot(page, info, 'cart-off-with-extras');
  await page.getByTestId('cart-drop-extras').click();
  await expect(page.getByTestId('cart-line-problem')).toHaveCount(0);
  await expect(page.getByTestId('cart-total')).toHaveText(/12\.00/);
  expect((await log(page)).quotes).toBeGreaterThan(0);
  await expect(page.getByTestId('cart-other-times-off')).toHaveCount(0);
});

test('the sheet shows a clear error and can try again', async ({ page }) => {
  await page.goto(trip(NOON));
  let fail = true;
  await page.route('**/api/zinc/**/Cost/summary/batch**', route => {
    if (fail) return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' });
    return route.continue();
  });
  await page.getByTestId('other-times-open').click();
  await expect(page.getByTestId('time-sheet-error')).toBeVisible();
  fail = false;
  await page.getByTestId('time-sheet-error').getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('time-chips')).toBeVisible();
});

test('a quote that is still on its way never opens the confirmation for an older choice', async ({ page }) => {
  await page.goto(trip(NOON));
  await pickSavedPassenger(page, 'TAN AH KOW');
  await openSheet(page);
  await chip(page, '10:45:00').click();
  await page.getByTestId('time-sheet-done').click();
  // zinc is slow to answer the quote
  await page.route('**/api/zinc/**/quote-lines', async route => {
    await new Promise(r => setTimeout(r, 1500));
    await route.continue();
  });
  await page.getByTestId('review').filter({ visible: true }).click();
  // the passenger changes while it is on its way
  await pickSavedPassenger(page, 'LIM MEI LING');
  await page.waitForTimeout(2500);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByTestId('review').filter({ visible: true })).toBeEnabled();
  // asking again for the new choice works, and the confirmation names that passenger
  await page.unroute('**/api/zinc/**/quote-lines');
  await page.getByTestId('review').filter({ visible: true }).click();
  await expect(page.getByRole('dialog').getByTestId('cart-confirm-lines')).toContainText('LIM MEI LING');
});

test('the sheet gives focus back to its button, and the buttons are 44px', async ({ page }) => {
  await page.goto(trip(NOON));
  const opener = page.getByTestId('other-times-open');
  const box = await opener.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  await opener.click();
  await expect(page.getByTestId('time-chips')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('time-sheet')).toHaveCount(0);
  await expect(opener).toBeFocused();
  // Done gives it back too
  await opener.click();
  await chip(page, '10:45:00').click();
  await page.getByTestId('time-sheet-done').click();
  await expect(page.getByTestId('other-times-open')).toBeFocused();
});

test('the group switch has a 44px target', async ({ page }) => {
  const same = { alternativeTimes: ['10:45:00'] };
  await seedCart(page, [line('a', TAN, same), line('b', LIM, same)]);
  const box = await page.getByTestId('party-switch-input').evaluate(el => {
    const r = el.getBoundingClientRect();
    const after = getComputedStyle(el, '::after');
    return { h: r.height, pad: parseFloat(after.top) * -1 + parseFloat(after.bottom) * -1 };
  });
  expect(box.h + box.pad).toBeGreaterThanOrEqual(44);
});

test('"Save this passenger" is honoured after a several-times booking, once', async ({ page, request }) => {
  test.skip(ADMIN_RUN, 'customer view: staff see saved passengers masked');
  await page.goto(trip(NOON));
  // start from a saved passenger, then give the passport another number: a new passenger the box can save
  await pickSavedPassenger(page, 'LIM MEI LING');
  await page.getByLabel('Passport Number').fill('P9990001Z');
  await page.getByLabel('Save this passenger').click();
  await openSheet(page);
  await chip(page, '10:45:00').click();
  await page.getByTestId('time-sheet-done').click();
  await page.getByTestId('review').filter({ visible: true }).click();
  await page.getByRole('dialog').getByTestId('cart-pay').click();
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  const saved = (await (await request.get(`${ZINC_URL}/api/v1/Passenger`)).json()) as {
    id: string;
    userId: string;
    passportNumber: string;
  }[];
  const mine = saved.filter(p => p.passportNumber === 'P9990001Z');
  // forget it again, so no other spec sees an extra saved passenger
  for (const p of mine) await request.delete(`${ZINC_URL}/api/v1/Passenger/${p.id}?userId=${p.userId}`);
  expect(mine).toHaveLength(1);
});

test("an interrupted payment for one passenger is never retried under another one's save consent", async ({
  page,
  request,
}) => {
  test.skip(ADMIN_RUN, 'customer view');
  const forget = async () => {
    const all = (await (await request.get(`${ZINC_URL}/api/v1/Passenger`)).json()) as {
      id: string;
      userId: string;
      passportNumber: string;
    }[];
    for (const p of all.filter(x => ['P1110001A', 'P2220002B'].includes(x.passportNumber)))
      await request.delete(`${ZINC_URL}/api/v1/Passenger/${p.id}?userId=${p.userId}`);
  };
  await page.goto(trip(NOON));
  // passenger A, no save, the answer is lost
  await pickSavedPassenger(page, 'LIM MEI LING');
  await page.getByLabel('Full Name').fill('ALPHA ONE');
  await page.getByLabel('Passport Number').fill('P1110001A');
  await openSheet(page);
  await chip(page, '10:45:00').click();
  await page.getByTestId('time-sheet-done').click();
  await request.post(`${ZINC_URL}/__mock/cart/reset`, { data: { loseAnswer: true } });
  await page.getByTestId('review').filter({ visible: true }).click();
  await page.getByRole('dialog').getByTestId('cart-pay').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();
  await page.keyboard.press('Escape');

  // passenger B, with Save ticked, reviewed while A is still unresolved
  await page.getByLabel('Full Name').fill('BRAVO TWO');
  await page.getByLabel('Passport Number').fill('P2220002B');
  await page.getByLabel('Save this passenger').click();
  await page.getByTestId('review').filter({ visible: true }).click();
  const dialog = page.getByRole('dialog');
  // the dialog shows what Retry will really send: A
  await expect(dialog.getByTestId('cart-confirm-lines')).toContainText('ALPHA ONE');
  await expect(dialog.getByTestId('cart-confirm-lines')).not.toContainText('BRAVO TWO');
  // (the lost answer is one-shot: nothing is reset, so zinc still holds the first call's key and answer)
  await dialog.getByTestId('cart-retry').click();
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  // a REPLAY of the same call: one booking was made, the retry carried the same key and body and got the same ids
  const l = await log(page);
  expect(l.submissions).toHaveLength(1);
  expect(l.replays).toHaveLength(1);
  expect(l.requests).toHaveLength(2);
  expect(l.requests[1]?.key).toBe(l.requests[0]?.key);
  expect(l.requests.map(r => r.names)).toEqual([['ALPHA ONE'], ['ALPHA ONE']]);
  expect(l.requests[1]?.shape).toEqual(l.requests[0]?.shape);
  expect(new URL(page.url()).searchParams.get('ids')).toBe(l.submissions[0]?.bookingIds.join(','));
  const saved = (await (await request.get(`${ZINC_URL}/api/v1/Passenger`)).json()) as { passportNumber: string }[];
  const leaked = saved.filter(p => ['P1110001A', 'P2220002B'].includes(p.passportNumber));
  await forget();
  // nobody was saved: A never asked, and B's consent does not belong to A's booking
  expect(leaked).toEqual([]);
});

/** The checkout filled for one passenger and one extra time (10:45), the way a customer would. */
async function fillMulti(page: Page, name: string, passport: string) {
  await page.goto(trip(NOON));
  await pickSavedPassenger(page, 'LIM MEI LING');
  await page.getByLabel('Full Name').fill(name);
  await page.getByLabel('Passport Number').fill(passport);
  await openSheet(page);
  await chip(page, '10:45:00').click();
  await page.getByTestId('time-sheet-done').click();
}

test('unticking "Save this passenger" while the price is being asked never saves them', async ({ page, request }) => {
  test.skip(ADMIN_RUN, 'customer view');
  await fillMulti(page, 'CONSENT TEST', 'P3330003C');
  const consent = page.getByLabel('Save this passenger');
  await consent.check();
  let release!: () => void;
  let received!: () => void;
  const gate = new Promise<void>(ok => (release = ok));
  const seen = new Promise<void>(ok => (received = ok));
  await page.route('**/Booking/*/quote-lines', async route => {
    received();
    await gate;
    await route.continue();
  });
  await page.getByTestId('review').filter({ visible: true }).click();
  await seen;
  await consent.uncheck();
  release();
  // that answer was for the ticked choice: no confirmation opens for it
  await page.waitForTimeout(1500);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.unroute('**/Booking/*/quote-lines');
  // a new review is for the unticked choice, and books without saving
  await page.getByTestId('review').filter({ visible: true }).click();
  await page.getByRole('dialog').getByTestId('cart-pay').click();
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  const saved = (await (await request.get(`${ZINC_URL}/api/v1/Passenger`)).json()) as {
    id: string;
    userId: string;
    passportNumber: string;
  }[];
  for (const p of saved.filter(x => x.passportNumber === 'P3330003C'))
    await request.delete(`${ZINC_URL}/api/v1/Passenger/${p.id}?userId=${p.userId}`);
  expect(saved.filter(p => p.passportNumber === 'P3330003C')).toEqual([]);
});

test('a retry never sends an attempt another tab put in its place', async ({ page, context }) => {
  test.skip(ADMIN_RUN, 'customer view');
  const submit = '**/Booking/*/submit-lines';
  // tab A: ALPHA ONE, the answer never comes
  await fillMulti(page, 'ALPHA ONE', 'P4440004D');
  await page.getByTestId('review').filter({ visible: true }).click();
  await page.route(submit, route => route.abort(), { times: 1 });
  await page.getByRole('dialog').getByTestId('cart-pay').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();
  await expect(page.getByTestId('cart-confirm-lines')).toContainText('ALPHA ONE');

  // tab B: checks, starts over, and leaves BRAVO TWO unresolved
  const other = await context.newPage();
  await other.goto('/cart');
  await other.getByTestId('cart-resume').click();
  await other.getByTestId('cart-unconfirmed-reset').click();
  await fillMulti(other, 'BRAVO TWO', 'P5550005E');
  await other.getByTestId('review').filter({ visible: true }).click();
  await other.route(submit, route => route.abort(), { times: 1 });
  await other.getByRole('dialog').getByTestId('cart-pay').click();
  await expect(other.getByTestId('cart-unconfirmed')).toBeVisible();

  // tab A still shows ALPHA ONE; Retry must not send BRAVO TWO's body
  await expect(page.getByTestId('cart-confirm-lines')).toContainText('ALPHA ONE');
  await page.getByTestId('cart-retry').click();
  await expect(page.getByTestId('cart-confirm-lines')).toContainText('BRAVO TWO');
  expect((await log(page)).requests).toHaveLength(0);
  await expect(page).not.toHaveURL(/success/);

  // a new, deliberate click sends what is shown now
  await page.getByTestId('cart-retry').click();
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  const l = await log(page);
  expect(l.requests.map(r => r.names)).toEqual([['BRAVO TWO']]);
});

test("a second checkout tab never overwrites the first tab's unresolved attempt", async ({
  page,
  context,
  request,
}) => {
  test.skip(ADMIN_RUN, 'customer view');
  const slot = 'purchase-attempt:cart:mock-user-0001';
  // the first payment books and the answer is lost
  await request.post(`${ZINC_URL}/__mock/cart/reset`, { data: { loseAnswer: true } });
  await fillMulti(page, 'DUAL TAB', 'P6660006F');
  await page.getByTestId('review').filter({ visible: true }).click();
  await expect(page.getByTestId('cart-pay')).toBeEnabled();
  // the second tab reviews the same passenger and trip, and is still on a fresh confirmation
  const other = await context.newPage();
  await fillMulti(other, 'DUAL TAB', 'P6660006F');
  await other.getByTestId('review').filter({ visible: true }).click();
  await expect(other.getByTestId('cart-pay')).toBeEnabled();

  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();
  const first = await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).key as string, slot);

  // the second tab's stale Book: no second submit under a new key, and the record stays
  await other.getByTestId('cart-pay').click();
  await expect(other.getByTestId('cart-unconfirmed')).toBeVisible();
  expect((await log(page)).requests).toHaveLength(1);
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!).key as string, slot)).toBe(first);

  // the recovery it now shows is THAT attempt: retrying replays the first call
  await other.getByTestId('cart-retry').click();
  await expect(other).toHaveURL(/\/cart\/success\?ids=/);
  const l = await log(page);
  expect(l.submissions).toHaveLength(1);
  expect(l.replays).toHaveLength(1);
  expect(l.requests.map(r => r.key)).toEqual([first, first]);
});

test('a damaged unresolved record is never a dead end: say so, clear it, and book', async ({ page }) => {
  test.skip(ADMIN_RUN, 'customer view');
  const slot = 'purchase-attempt:cart:mock-user-0001';
  await fillMulti(page, 'DAMAGED REC', 'P7770007H');
  await page.evaluate(k => localStorage.setItem(k, '{not json'), slot);
  await page.getByTestId('review').filter({ visible: true }).click();
  // nothing can be recovered from it and nothing may start: the dialog says so and offers the way out
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('cart-unconfirmed')).toBeVisible();
  await expect(dialog.getByTestId('cart-pay')).toBeDisabled();
  await expect(dialog.getByTestId('cart-retry')).toHaveCount(0);
  expect((await log(page)).requests).toHaveLength(0);
  await dialog.getByTestId('cart-unconfirmed-reset').click();
  expect(await page.evaluate(k => localStorage.getItem(k), slot)).toBeNull();
  // a fresh review books normally
  await page.getByTestId('review').filter({ visible: true }).click();
  await page.getByRole('dialog').getByTestId('cart-pay').click();
  await expect(page).toHaveURL(/\/cart\/success\?ids=/);
  expect((await log(page)).submissions).toHaveLength(1);
});

test('a record damaged after the dialog opened shows the way out on Book, and sends nothing', async ({ page }) => {
  test.skip(ADMIN_RUN, 'customer view');
  const slot = 'purchase-attempt:cart:mock-user-0001';
  await fillMulti(page, 'LATE DAMAGE', 'P8880008J');
  await page.getByTestId('review').filter({ visible: true }).click();
  await expect(page.getByTestId('cart-pay')).toBeEnabled();
  await page.evaluate(k => localStorage.setItem(k, '{not json'), slot);
  await page.getByTestId('cart-pay').click();
  await expect(page.getByTestId('cart-unconfirmed')).toBeVisible();
  await expect(page.getByTestId('cart-unconfirmed-reset')).toBeVisible();
  expect((await log(page)).requests).toHaveLength(0);
  expect(await page.evaluate(k => localStorage.getItem(k), slot)).toBe('{not json');
});

test('a confirmation opened before several times were switched off cannot be paid', async ({ page, request }) => {
  const same = { alternativeTimes: ['10:45:00'] };
  await seedCart(page, [line('a', TAN, same)]);
  await page.getByTestId('cart-review').filter({ visible: true }).click();
  await expect(page.getByRole('dialog').getByTestId('cart-pay')).toBeEnabled();
  // zinc turns several times off; the page learns it on its next refresh
  await reset(request, CART_ON);
  await page.evaluate(() => (window as unknown as { next: { router: { refresh: () => void } } }).next.router.refresh());
  await expect(page.getByRole('dialog').getByTestId('cart-pay')).toBeDisabled();
  expect((await log(page)).submissions).toHaveLength(0);
});

test('a picked time whose price moved can be taken off, and Done waits until it is', async ({ page }) => {
  await page.goto(trip(NOON));
  await openSheet(page);
  await chip(page, '10:45:00').click();
  await page.getByTestId('time-sheet-done').click();
  // the price of 10:45 moves while the sheet is closed
  await page.route('**/Cost/summary/batch**', async route => {
    const res = await route.fetch();
    const rows = (await res.json()) as { time?: string; final: number }[];
    await route.fulfill({
      response: res,
      json: rows.map(r => (r.time?.startsWith('10:45') ? { ...r, final: r.final + 5 } : r)),
    });
  });
  await openSheet(page);
  await expect(chip(page, '10:45:00')).toHaveAttribute('aria-checked', 'true');
  await expect(chip(page, '10:45:00')).toBeEnabled();
  await expect(page.getByTestId('time-sheet-stale')).toBeVisible();
  await expect(page.getByTestId('time-sheet-done')).toBeDisabled();
  await chip(page, '10:45:00').click();
  await expect(page.getByTestId('time-sheet-stale')).toHaveCount(0);
  await page.getByTestId('time-sheet-done').click();
  await expect(page.getByTestId('slots-summary')).toHaveCount(0);
});

test('with several times the wallet cannot be picked, not even with the arrow keys', async ({ page, request }) => {
  await reset(request, {
    multiTripSubmit: true,
    maxLinesPerSubmit: 5,
    multiSlot: true,
    partyTogether: true,
    maxSlotsPerLine: 3,
  });
  await page.goto(trip(NOON));
  await openSheet(page);
  await chip(page, '10:45:00').click();
  await page.getByTestId('time-sheet-done').click();
  await expect(page.getByTestId('method-wallet')).toBeDisabled();
  await page.getByTestId('method-card').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('method-card')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('method-wallet')).toHaveAttribute('aria-checked', 'false');
});

test.describe('bookings', () => {
  test.beforeEach(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/trips/multislot`, { data: { on: true } });
  });
  test.afterEach(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/trips/multislot`, { data: { on: false } });
  });

  test('a waiting booking says what it watches, with the place at each time', async ({ page }, info) => {
    test.skip(ADMIN_RUN, 'customer view');
    await page.goto('/bookings');
    const card = page.locator(`[data-testid=booking-card][data-booking-id="${bid(40)}"]`);
    await expect(card.getByTestId('slots-watching')).toHaveText('Watching 8:30 am · 10:45 am · 12:00 pm');
    await expect(card.getByTestId('queue-slot')).toHaveCount(3);
    await expect(card.getByTestId('queue-slot').first()).toContainText('Place 4 of 9');
    await expect(card.getByTestId('queue-slot').nth(1)).toContainText('Next in line');
    // a party member pinned to one time watches just that one
    const pinned = page.locator(`[data-testid=booking-card][data-booking-id="${bid(44)}"]`);
    await expect(pinned.getByTestId('slots-watching')).toHaveText('Watching 10:45 am');
    await expect(pinned.getByTestId('queue-slot')).toHaveCount(1);
    // an ordinary booking is untouched
    const plain = page.locator(`[data-testid=booking-card][data-booking-id="${bid(1)}"]`);
    await expect(plain.getByTestId('slots-watching')).toHaveCount(0);
    await expect(plain.getByTestId('queue-slot')).toHaveCount(0);
    await noOverflow(page);
    await shot(page, info, 'bookings');

    await page.goto(`/bookings/${bid(40)}`);
    await expect(page.getByTestId('slots-watching')).toBeVisible();
    await expect(page.getByTestId('queue-slots')).toBeVisible();
    await noOverflow(page);
    await shot(page, info, 'booking-detail-waiting');
  });

  test('once bought it says which time, the others are greyed as no longer watched', async ({ page }, info) => {
    test.skip(ADMIN_RUN, 'customer view');
    await page.goto(`/bookings/${bid(41)}`);
    const bought = page.getByTestId('slots-bought');
    await expect(bought).toContainText('Bought 10:45 am');
    await expect(bought.locator('[data-testid=slot-time][data-bought=true]')).toHaveText('10:45 am');
    await expect(bought.locator('[data-testid=slot-time][data-bought=false]')).toHaveCount(2);
    await expect(bought).toContainText('no longer watched');
    await noOverflow(page);
    await shot(page, info, 'booking-detail-bought');
  });

  test('admin: "8:30 am (+2)" in the table, all the times, the attempt, pay and party on the detail, two filters', async ({
    page,
  }, info) => {
    test.skip(!ADMIN_RUN, 'admin view (AUTH_MOCK_ROLES=admin)');
    await page.goto('/bookings?multiSlot=true');
    const row = page.locator(`[data-testid=booking-card][data-booking-id="${bid(42)}"]`);
    await expect(row.getByTestId('admin-times')).toContainText('8:30 am (+2)');
    await expect(row.getByTestId('admin-times')).toHaveAttribute('title', /8:30 am · 10:45 am · 12:00 pm/);
    await expect(page.getByTestId('booking-card')).toHaveCount(5);
    await shot(page, info, 'admin-list');

    await page.goto(`/bookings/${bid(43)}`);
    const card = page.getByTestId('admin-slots');
    await expect(card.getByTestId('admin-slots-requested')).toHaveText('8:30 am · 10:45 am · 12:00 pm');
    await expect(card.getByTestId('admin-slots-accepted')).toContainText('10:45 am');
    await expect(card.getByTestId('admin-slots-accepted')).toContainText('Pinned');
    await expect(card.getByTestId('admin-slots-attempt')).toHaveText('10:45 am');
    await expect(card.getByTestId('admin-slots-pay')).not.toHaveText('Not started');
    await expect(card.getByTestId('admin-slots-party')).toBeVisible();
    await expect(card.getByTestId('admin-slots-fence')).toBeVisible();
    await shot(page, info, 'admin-detail');

    // the party link lists the party's two bookings
    await card.getByTestId('admin-slots-party').getByRole('link').click();
    await expect(page).toHaveURL(/partyId=/);
    await expect(page.getByTestId('booking-card')).toHaveCount(2);
  });

  test('admin: a pay-started booking in manual intervention can only be completed or refunded anyway, never re-opened', async ({
    page,
    request,
  }, info) => {
    test.skip(!ADMIN_RUN, 'admin view (AUTH_MOCK_ROLES=admin)');
    test.skip(info.project.name !== 'desktop', 'changes mock data: desktop project only');
    await page.goto(`/bookings/${bid(43)}`);
    const actions = page.getByTestId('booking-actions');
    await expect(actions.getByRole('button', { name: 'Complete booking' })).toBeVisible();
    await expect(actions.getByRole('button', { name: 'Move back to queue' })).toHaveCount(0);
    await expect(actions.getByRole('button', { name: /Cancel \(Refund\)/ })).toHaveCount(0);
    await actions.getByTestId('refund-anyway').click();
    const dialog = page.getByTestId('refund-anyway-dialog');
    await expect(dialog.getByTestId('refund-anyway-ack')).toHaveText(
      'A KTMB ticket for 10:45 am may still exist; we keep this passenger blocked from other times until 12:00 pm.',
    );
    await shot(page, info, 'admin-refund-anyway', false);
    await dialog.getByTestId('refund-anyway-confirm').click();
    await expect(page.getByTestId('status-on')).toBeVisible();
    const sent = (await (await request.get(`${ZINC_URL}/__mock/trips/cancels`)).json()) as { acceptLoss: boolean }[];
    expect(sent.at(-1)?.acceptLoss).toBe(true);
    await request.post(`${ZINC_URL}/__mock/trips/booking/${bid(43)}`, {
      data: { status: 'RequireManualIntervention', completedAt: null },
    });
  });

  test('admin: the several-times filter is a button and the party id a field', async ({ page }) => {
    test.skip(!ADMIN_RUN, 'admin view (AUTH_MOCK_ROLES=admin)');
    await page.goto('/bookings');
    const toggle = page.getByTestId('filters-toggle');
    if (await toggle.isVisible()) await toggle.click();
    await page.getByTestId('filter-multi-slot').click();
    await expect(page).toHaveURL(/multiSlot=true/);
    await expect(page.getByTestId('filter-multi-slot')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('booking-card')).toHaveCount(5);
  });
});

for (const [lang, title, done] of [
  ['ms', 'Waktu lain yang sesuai untuk anda', 'Siap'],
  ['zh', '其他合适的时间', '完成'],
] as const) {
  test(`the sheet and the summary speak ${lang}`, async ({ page, context }, info) => {
    await context.addCookies([{ name: 'locale', value: lang, domain: 'localhost', path: '/' }]);
    await page.goto(trip(NOON));
    await expect(page.getByTestId('other-times')).toContainText(title);
    await openSheet(page);
    await chip(page, '10:45:00').click();
    await shot(page, info, `sheet-${lang}`, false);
    await page.getByRole('button', { name: done }).click();
    await expect(page.getByTestId('slots-summary')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/MISSING_MESSAGE/);
    await noOverflow(page);
  });
}
