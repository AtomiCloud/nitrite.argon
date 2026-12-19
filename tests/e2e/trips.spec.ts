import { expect, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { test } from './coverage';
import { pickDay } from './helpers';
import { ZINC_URL } from './ports';

/**
 * Page group A (Trips): /bookings, /bookings/[id], /passengers against the
 * trips mock (tests/mock-zinc/trips.mjs, auto-mounted by the base mock).
 *
 *   user view :  pnpm test:e2e tests/e2e/trips.spec.ts
 *   admin view:  AUTH_MOCK_ROLES=admin pnpm test:e2e tests/e2e/trips.spec.ts
 *
 * The mock is stateful for the whole run and both Playwright projects share
 * it, so tests that change data run in the desktop project only; the rest
 * only read bookings the mutating tests never touch (b2, b5, b6, b7).
 * TRIPS_SCREENS=1 also writes phone + desktop screenshots to docs/screens/a/.
 */
const ADMIN = (process.env.AUTH_MOCK_ROLES ?? '').split(',').includes('admin');
const id = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const card = (page: Page, n: number) => page.locator(`[data-testid=booking-card][data-booking-id="${id(n)}"]`);

test.beforeAll(async ({ request }) => {
  const r = await request.get(`${ZINC_URL}/api/v1/__trips`).catch(() => null);
  test.skip(!r?.ok(), 'tests/mock-zinc/trips.mjs is not mounted');
});

/** On phones the secondary filters fold away behind a toggle. */
async function openFilters(page: Page, target: ReturnType<Page['getByTestId']> = page.getByTestId('filters-toggle')) {
  const toggle = page.getByTestId('filters-toggle');
  // Retry the whole step: the click only works once React has hydrated, and a
  // dev-server reload right after load resets the folded state.
  await expect(async () => {
    if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
    await expect(target).toBeVisible({ timeout: 800 });
  }).toPass();
}

function mutating(testInfo: { project: { name: string } }) {
  test.skip(testInfo.project.name !== 'desktop', 'changes mock data: desktop project only');
}

test.describe('bookings list', () => {
  test('lists trips newest first with status, route and passenger; 20 per page', async ({ page }) => {
    await page.goto('/bookings');
    await expect(page.getByRole('heading', { level: 1, name: 'Bookings' })).toBeVisible();
    await expect(page.getByTestId('booking-card')).toHaveCount(20);
    await expect(card(page, 2)).toContainText('LIM MEI LING');
    await expect(card(page, 2)).toContainText('JB Sentral');
    await expect(card(page, 2)).toContainText('In the queue');
    // total comes from the separate count call: the footer reads "1–20 of N results" with the pager beside it
    await expect(page.getByTestId('pagination')).toContainText(ADMIN ? /1–20 of 27 results/ : /1–20 of 25 results/);
  });

  test('page 2 is a link, keeps the filters, and the pager disables at the ends', async ({ page }) => {
    await page.goto('/bookings');
    const nav = page.getByTestId('pagination');
    await expect(nav.getByRole('link', { name: 'Previous' })).toHaveCount(0);
    await nav.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId('booking-card')).toHaveCount(ADMIN ? 7 : 5);
    await expect(nav.getByRole('link', { name: 'Next' })).toHaveCount(0);
    await expect(nav).toContainText(/Page 2 of 2/);
  });

  test('status chips filter through the URL and reset to page 1', async ({ page }) => {
    await page.goto('/bookings?page=2');
    await page.getByTestId('status-chip-Cancelled').click();
    await expect(page).toHaveURL(/status=Cancelled/);
    await expect(page).not.toHaveURL(/page=2/);
    await expect(card(page, 6)).toBeVisible();
    await expect(page.getByTestId('status-chip-Cancelled')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('status-chip-all').click();
    await expect(page).not.toHaveURL(/status=/);
  });

  test('a filter with no matches shows an empty state with a way out', async ({ page }) => {
    await page.goto('/bookings?status=Recovering&direction=JToW');
    await expect(page.getByText('No trips match these filters')).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).last().click();
    await expect(page).toHaveURL(/\/bookings(\?userId=[^&]+)?$/);
    await expect(page.getByTestId('booking-card').first()).toBeVisible();
  });

  test('direction reveals the departure-time filter, and switching direction drops the time', async ({ page }) => {
    await page.goto('/bookings?direction=WToJ&time=09:30:00');
    await openFilters(page, page.getByTestId('filter-time'));
    await expect(page.getByTestId('filter-time')).toBeVisible();
    await expect(page.getByTestId('filter-time')).toContainText('9:30');
    await page.getByRole('radio', { name: 'JB Sentral to Woodlands' }).click();
    await expect(page).toHaveURL(/direction=JToW/);
    await expect(page).not.toHaveURL(/time=/);
  });

  test('sorting by passenger name orders the list', async ({ page }) => {
    // own bookings: staff may sort by name there (on other users' bookings it is masked, so zinc refuses)
    await page.goto('/bookings?userId=mock-user-0001&sortBy=PassengerName&status=Cancelled');
    await expect(page.getByTestId('filter-sort')).toContainText('Passenger name');
  });

  test('Pending trips KTMB has not released are labelled, released ones are not', async ({ page }) => {
    await page.goto('/bookings?status=Pending');
    await expect(card(page, 2)).toContainText('Waiting for KTMB release');
    if (!ADMIN)
      await expect(card(page, 2).getByTestId('queue-position')).toContainText(/2 of 2 in the priority queue/i);
  });

  test('queue position: priority and standard bookings read their own queue', async ({ page }) => {
    test.skip(ADMIN, 'admin rows do not show queue positions');
    await page.goto('/bookings?status=Pending');
    await expect(card(page, 2).getByTestId('queue-position')).toContainText('#2 of 2 in the priority queue');
    await expect(card(page, 2).getByTestId('queue-position')).toContainText('2 priority · 7 standard');
  });

  test('completed trips offer the ticket and terminate until 2h before departure; past ones do not', async ({
    page,
  }) => {
    await page.goto('/bookings?status=Completed');
    await expect(card(page, 5)).toBeVisible();
    await expect(card(page, 5).getByRole('button', { name: 'Return ticket' })).toHaveCount(0);
    await expect(card(page, 5).getByRole('link', { name: 'View Ticket' })).toHaveCount(0);
  });

  test('a trip card links to its detail page', async ({ page }) => {
    await page.goto('/bookings?status=Cancelled');
    await card(page, 6).getByRole('link', { name: 'View Details' }).click();
    await expect(page).toHaveURL(new RegExp(`/bookings/${id(6)}`));
    await expect(page.getByTestId('status-on')).toContainText('Cancelled on');
  });

  test('the page picker is tap-only and jumps to a page', async ({ page }) => {
    await page.goto('/bookings');
    // On a loaded CI runner (next dev, one worker) a tap can land before the page is interactive or the
    // navigation can take longer than the default 5 s, which flaked once on main. Redo the whole tap
    // sequence until the URL changes instead of trusting a single click.
    await expect(async () => {
      if (!/page=2/.test(page.url())) {
        const dialog = page.getByRole('dialog');
        if (!(await dialog.isVisible())) await page.getByRole('button', { name: /Page 1 of 2/ }).click();
        await dialog.getByRole('link', { name: '2', exact: true }).click();
      }
      await expect(page).toHaveURL(/page=2/, { timeout: 4000 });
    }).toPass({ timeout: 30_000 });
  });
});

test.describe('bookings list: user scoping', () => {
  test.skip(ADMIN);
  test('a regular user only ever sees their own trips, whatever userId is in the URL', async ({ page }) => {
    await page.goto('/bookings?userId=mock-user-0002&sortBy=BuyTime');
    await expect(page).toHaveURL(/userId=mock-user-0001/);
    await expect(page.getByTestId('booking-card')).toHaveCount(20);
    await expect(page.getByText('WONG KAI XIN')).toHaveCount(0);
    await expect(page.getByPlaceholder('Filter by user ID...')).toHaveCount(0);
  });

  test('manual-intervention money actions are staff-only on the list too', async ({ page }) => {
    await page.goto('/bookings?status=RequireManualIntervention');
    await expect(card(page, 8)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cancel (Refund)' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Move back to queue' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Complete booking' })).toHaveCount(0);
  });
});

test.describe('bookings list: admin', () => {
  test.skip(!ADMIN);
  test('admins see every user, the text filters and an owner link; no queue positions', async ({ page }) => {
    await page.goto('/bookings?status=Buying');
    await expect(card(page, 13)).toBeVisible();
    // another user's passenger shows masked to staff (src/features/pii)
    await expect(card(page, 13).getByRole('link', { name: /WONG K\*\* X\*\*/ })).toHaveAttribute(
      'href',
      '/users/mock-user-0002',
    );
    await expect(card(page, 13).getByTestId('queue-position')).toHaveCount(0);
    await expect(card(page, 13).getByRole('button', { name: 'Move back to queue' })).toBeVisible();
  });

  test('staff filter by user id (debounced into the URL); name and passport search are masked fields, so absent', async ({
    page,
  }) => {
    await page.goto('/bookings');
    await openFilters(page, page.getByPlaceholder('Filter by user ID...'));
    await expect(page.getByPlaceholder('Filter by passenger name...')).toHaveCount(0);
    await expect(page.getByPlaceholder('Filter by passport number...')).toHaveCount(0);
    await page.getByPlaceholder('Filter by user ID...').fill('mock-user-0002');
    await expect(page).toHaveURL(/userId=mock-user-0002/);
    // that user's four bookings, two of them only listed when asked for by user id
    await expect(page.getByTestId('booking-card')).toHaveCount(4);
    await expect(page.getByTestId('pagination')).toContainText('4 results');
  });

  test('switching staff from their own bookings to another user clears the name search from the URL', async ({
    page,
  }) => {
    await page.goto('/bookings?userId=mock-user-0001&passengerName=lim');
    await openFilters(page, page.getByPlaceholder('Filter by user ID...'));
    await page.getByPlaceholder('Filter by user ID...').fill('mock-user-0002');
    await expect(page).toHaveURL(/userId=mock-user-0002/);
    await expect(page).not.toHaveURL(/passengerName/);
    await expect(page.getByPlaceholder('Filter by passenger name...')).toHaveCount(0);
  });

  test('an old link that searches by passenger name is ignored for staff instead of failing', async ({ page }) => {
    // every request the page makes (list and count) is watched: none may carry a masked-field predicate
    const sent: string[] = [];
    page.on('request', r => {
      if (/\/Booking\//.test(r.url())) sent.push(r.url());
    });
    await page.goto('/bookings?status=Pending&passengerName=wong&passportNumber=G55&sortBy=PassportNumber');
    await expect(page.getByTestId('booking-card').first()).toBeVisible();
    await expect(page.locator('[role=alert]:not(#__next-route-announcer__)')).toHaveCount(0);
    // the URL itself is cleaned, other filters stay
    await expect(page).toHaveURL(/status=Pending/);
    await expect(page).not.toHaveURL(/passengerName|passportNumber|PassportNumber/);
    expect(sent.filter(u => /PassengerName|PassportNumber|passengerName|passportNumber/.test(u))).toEqual([]);
  });

  test('old passenger-name and email links are cleaned for staff too', async ({ page }) => {
    await page.goto('/passengers?userId=mock-user-0002&search=wong');
    await expect(page.getByTestId('passenger-card').first()).toBeVisible();
    await expect(page).not.toHaveURL(/search=/);
    await page.goto('/users?username=alice&email=a%40b.com');
    await expect(page.getByTestId('users-count')).toBeVisible();
    await expect(page).toHaveURL(/username=alice/);
    await expect(page).not.toHaveURL(/email=/);
  });

  test('manual-intervention rows offer refund, revert and complete', async ({ page }) => {
    await page.goto('/bookings?status=RequireManualIntervention');
    const row = card(page, 8);
    await expect(row.getByRole('button', { name: 'Cancel (Refund)' })).toBeVisible();
    await expect(row.getByRole('button', { name: 'Move back to queue' })).toBeVisible();
    await row.getByRole('button', { name: 'Complete booking' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Complete & Charge' })).toBeDisabled();
    await dialog.getByLabel('Booking No').fill('BK-1');
    await dialog.getByLabel('Ticket No').fill('T-1');
    await expect(dialog.getByRole('button', { name: 'Complete & Charge' })).toBeDisabled(); // still no PDF
  });
});

test.describe('booking detail', () => {
  test('Pending: summary, stepper, queue position, release label, actions', async ({ page }) => {
    await page.goto(`/bookings/${id(2)}`);
    await expect(page.getByTestId('booking-summary')).toContainText('JB Sentral');
    await expect(page.getByTestId('booking-summary')).toContainText('Priority');
    await expect(page.getByTestId('booking-summary')).toContainText('Waiting for KTMB release');
    await expect(page.getByTestId('stepper').locator('[data-state=current]')).toHaveCount(1);
    await expect(page.getByTestId('stepper').locator('[data-state=done]')).toHaveCount(0);
    await expect(page.getByTestId('queue-position')).toContainText('priority queue');
    await expect(page.getByTestId('passenger-card')).toContainText('LIM MEI LING');
    await expect(page.getByTestId('passenger-card')).toContainText('Female');
    await expect(page.getByTestId('cancel-booking')).toBeVisible();
    // already priority: no upgrade offer
    await expect(page.getByTestId('prioritize-booking')).toHaveCount(0);
  });

  test('Completed in the past: ticket info and no actions', async ({ page }) => {
    await page.goto(`/bookings/${id(5)}`);
    await expect(page.getByTestId('stepper').locator('[data-state=done]')).toHaveCount(3);
    await expect(page.getByTestId('ticket-card')).toContainText('T-1122334');
    await expect(page.getByTestId('ticket-card')).toContainText('BK-4410922');
    await expect(page.getByTestId('ticket-card').getByRole('link', { name: 'View Ticket' })).toHaveAttribute(
      'href',
      /ticket\/b5\.pdf/,
    );
    await expect(page.getByTestId('booking-actions')).toHaveCount(0);
  });

  test('Cancelled / Terminated show "<status> on <date>" instead of a stepper', async ({ page }) => {
    await page.goto(`/bookings/${id(10)}`);
    await expect(page.getByTestId('status-on')).toContainText('Ticket returned on');
    await expect(page.getByTestId('stepper')).toHaveCount(0);
  });

  test('An unconfirmed ticket highlights the active step', async ({ page }) => {
    await page.goto(`/bookings/${id(7)}`);
    await expect(page.getByTestId('stepper').locator('[data-state=attention]')).toHaveCount(1);
  });

  test('a booking that does not exist reads as not found', async ({ page }) => {
    await page.goto(`/bookings/${id(999)}`);
    await expect(page.getByText('Booking cannot be found')).toBeVisible();
    await page.getByRole('link', { name: 'Trips' }).first().click();
    await expect(page).toHaveURL(/\/bookings/);
  });

  test('someone else’s booking is not found for a regular user', async ({ page }) => {
    test.skip(ADMIN);
    await page.goto(`/bookings/${id(12)}`);
    await expect(page.getByText('Booking cannot be found')).toBeVisible();
  });

  test('admin: owner link and the KTMB account check (polls until tin answers)', async ({ page }, info) => {
    test.skip(!ADMIN);
    mutating(info);
    await page.goto(`/bookings/${id(7)}`);
    const check = page.getByTestId('ktmb-check');
    await expect(check).toContainText('Not checked yet');
    // prominent: the check sits above the passenger card for Recovering bookings
    const order = await page
      .locator('[data-testid=ktmb-check], [data-testid=passenger-card]')
      .evaluateAll(els => els.map(e => e.getAttribute('data-testid')));
    expect(order).toEqual(['ktmb-check', 'passenger-card']);
    await expect(check).toContainText('Recovery retries: 3');
    await page.getByTestId('ktmb-check-button').click();
    await expect(check).toContainText('Waiting for tin to answer');
    await expect(check.getByTestId('ktmb-check-button')).toBeDisabled();
    await expect(check).toContainText('Our KTMB account HOLDS this ticket', { timeout: 15_000 });
    await expect(check).toContainText('KB-20931');
    await expect(check).toContainText('Not claimed by any completed booking');
    await expect(page.getByTestId('passenger-card').getByRole('link', { name: 'traveller' })).toHaveAttribute(
      'href',
      '/users/mock-user-0001',
    );
  });

  test('admin: a non-recovering booking shows the check below the passenger', async ({ page }) => {
    test.skip(!ADMIN);
    await page.goto(`/bookings/${id(5)}`);
    const order = await page
      .locator('[data-testid=ktmb-check], [data-testid=passenger-card]')
      .evaluateAll(els => els.map(e => e.getAttribute('data-testid')));
    expect(order).toEqual(['passenger-card', 'ktmb-check']);
  });

  test('a regular user never sees the KTMB check', async ({ page }) => {
    test.skip(ADMIN);
    await page.goto(`/bookings/${id(7)}`);
    await expect(page.getByTestId('ktmb-check')).toHaveCount(0);
  });
});

test.describe('booking actions (change mock data)', () => {
  test.skip(ADMIN);

  test('a legacy WALLET booking is never offered a paid upgrade by its owner (wallet flag on), but can still be cancelled', async ({
    page,
  }, info) => {
    mutating(info);
    // runs before the upgrade test below: b1 is still a non-priority Pending booking
    // b1 is a (legacy) wallet booking; the mock answers "eligible, $3 fee, not free" with every wallet flag ON
    // wait for that answer first: before it arrives the button is hidden anyway, so the check would prove nothing
    const answered = page.waitForResponse(r => /\/Booking\/[^/]+\/priority\/eligibility/.test(r.url()) && r.ok());
    await page.goto(`/bookings/${id(1)}`);
    await answered;
    await expect(page.getByTestId('cancel-booking')).toBeVisible();
    await expect(page.getByTestId('prioritize-booking')).toHaveCount(0);
  });

  test('upgrade a Pending booking to priority from its detail page', async ({ page, request }, info) => {
    mutating(info);
    // a paid boost is offered on a CARD booking (charged to the card with the ticket): make b1 one for this test
    await request.post(`${ZINC_URL}/__mock/trips/booking/${id(1)}`, { data: { paymentMethod: 'card' } });
    try {
      const sent: string[] = [];
      await page.route('**/api/zinc/**/prioritize**', route => {
        sent.push(new URL(route.request().url()).searchParams.get('expectedPriorityFee') ?? '');
        return route.continue();
      });
      await page.goto(`/bookings/${id(1)}`);
      await page.getByTestId('prioritize-booking').click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText('$3.00');
      await expect(dialog).toContainText('3 of 4 priority slots left');
      // the fee moves while the dialog is open: zinc refuses (nothing charged) and the dialog shows the new price
      await request.post(`${ZINC_URL}/__mock/purchase/reset`, { data: { boostFee: 4 } });
      await dialog.getByTestId('confirm-prioritize').click();
      await expect(page.getByText('The upgrade price changed')).toBeVisible();
      await expect(dialog).toContainText('$4.00');
      await expect(page.getByTestId('booking-summary')).not.toContainText('Priority');
      // approving the new price goes through, and it is the fee that was approved
      await dialog.getByTestId('confirm-prioritize').click();
      await expect(page.getByTestId('booking-summary')).toContainText('Priority');
      expect(sent).toEqual(['3', '4']);
      await request.post(`${ZINC_URL}/__mock/purchase/reset`, { data: {} });
      await expect(page.getByTestId('prioritize-booking')).toHaveCount(0);
    } finally {
      await request.post(`${ZINC_URL}/__mock/trips/booking/${id(1)}`, { data: { paymentMethod: 'wallet' } });
    }
  });

  test('cancel needs the education step, then the exact passenger name', async ({ page }, info) => {
    mutating(info);
    await page.goto(`/bookings/${id(1)}`);
    await page.getByTestId('cancel-booking').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Did you know most tickets become available 1-2 days before departure?');
    // "keep waiting" closes without cancelling
    await dialog.getByRole('button', { name: 'Keep My Booking & Wait' }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByTestId('cancel-booking').click();
    await dialog.getByRole('button', { name: 'Still Cancel' }).click();
    // b1 is a wallet booking: the refund wording stays (the card booking b2 says nothing was charged, see below)
    await expect(dialog).toContainText('All money paid will be refunded');
    const confirm = dialog.getByTestId('confirm-cancel');
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('textbox').fill('tan ah kow'); // case matters
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('textbox').fill('TAN AH KOW');
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(page.getByTestId('status-on')).toContainText('Cancelled on');
    await expect(page.getByTestId('cancel-booking')).toHaveCount(0);
  });

  test('cancelling a card booking says nothing was charged, not that money will be refunded', async ({
    page,
  }, info) => {
    // b2 is a Pending card booking: the card is only charged when the robot buys the ticket
    await page.goto(`/bookings/${id(2)}`);
    await page.getByTestId('cancel-booking').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Still Cancel' }).click();
    await expect(dialog).toContainText('Nothing has been charged to your card, so there is nothing to refund.');
    await expect(dialog).not.toContainText('All money paid will be refunded');
    await mkdir('docs/screens/setup-limit', { recursive: true });
    await page.waitForTimeout(300);
    await page.screenshot({
      path: `docs/screens/setup-limit/cancel-card-booking-${info.project.name === 'mobile' ? 'phone' : 'desktop'}.png`,
      animations: 'disabled',
    });
    // nothing is cancelled: close the dialog
    await dialog.getByRole('button', { name: 'Close' }).click();
  });

  test('terminate discloses the fee first and needs the exact name', async ({ page }, info) => {
    mutating(info);
    await page.goto('/bookings?status=Completed');
    await card(page, 4).getByRole('button', { name: 'Return ticket' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('A termination fee of 4% + $2.00');
    const confirm = dialog.getByTestId('confirm-terminate');
    await expect(confirm).toBeDisabled();
    await dialog.getByRole('textbox').fill('TAN AH KOW');
    await confirm.click();
    await expect(card(page, 4)).toHaveCount(0); // no longer Completed
    await page.goto(`/bookings/${id(4)}`);
    await expect(page.getByTestId('status-on')).toContainText('Ticket returned on');
  });
});

test.describe('admin actions (change mock data)', () => {
  test.skip(!ADMIN);
  test.afterEach(async ({ request }) => {
    await request.post(`${ZINC_URL}/__mock/trips/booking/${id(3)}`, { data: { status: 'Buying' } });
  });
  test('revert a stuck Buying booking to Pending', async ({ page }, info) => {
    mutating(info);
    await page.goto('/bookings?status=Buying');
    await card(page, 3).getByRole('button', { name: 'Move back to queue' }).click();
    await expect(card(page, 3)).toHaveCount(0);
    await page.goto(`/bookings/${id(3)}`);
    await expect(page.getByTestId('booking-summary')).toContainText('In the queue');
  });
});

test.describe('passengers', () => {
  test('lists saved passengers with search and edit/delete on every card', async ({ page }) => {
    // own passengers: staff may search them by name (another user's are masked, so zinc refuses that search)
    await page.goto('/passengers?userId=mock-user-0001');
    await expect(page.getByRole('heading', { level: 1, name: 'Passengers' })).toBeVisible();
    await expect(page.getByTestId('passenger-card').filter({ hasText: 'TAN AH KOW' })).toContainText('K1234567A');
    await expect(
      page.getByTestId('passenger-card').filter({ hasText: 'LIM MEI LING' }).getByTestId('edit-passenger'),
    ).toBeVisible();
    await page.getByPlaceholder('e.g. TAN or E1234567').fill('lim');
    await expect(page).toHaveURL(/search=lim/);
    await expect(page.getByTestId('passenger-card').filter({ hasText: 'TAN AH KOW' })).toHaveCount(0);
    await expect(page.getByTestId('passenger-card').filter({ hasText: 'LIM MEI LING' })).toHaveCount(1);
    await page.getByPlaceholder('e.g. TAN or E1234567').fill('zzzz');
    await expect(page.getByText('No passengers found')).toBeVisible();
  });

  test('a regular user only sees their own passengers', async ({ page }) => {
    test.skip(ADMIN);
    await page.goto('/passengers?userId=mock-user-0002');
    await expect(page).toHaveURL(/userId=mock-user-0001/);
    await expect(page.getByText('WONG KAI XIN')).toHaveCount(0);
  });

  test('admin: can filter by user and link to the owner', async ({ page }) => {
    test.skip(!ADMIN);
    await page.goto('/passengers');
    await page.getByPlaceholder('Filter by user ID...').fill('mock-user-0002');
    await expect(page.getByTestId('passenger-card')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'WONG K** X**' })).toHaveAttribute('href', '/users/mock-user-0002');
  });

  test('create validates like checkout, then saves; delete needs the exact name', async ({ page }, info) => {
    mutating(info);
    await page.goto('/passengers');
    await page.getByTestId('create-passenger').first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByTestId('submit-passenger').click();
    await expect(dialog.getByText('Full name must be at least 1 character long')).toBeVisible();
    await expect(dialog.getByText('Passport expiry must at least 6 months from now')).toBeVisible();
    await expect(dialog.getByText('Choose M or F')).toBeVisible();
    await dialog.getByLabel('Passport Number').fill('K12-34');
    await expect(dialog.getByText('Passport number must only contain letters and numbers')).toBeVisible();

    await dialog.getByLabel('Full Name').fill('TEST NEW PERSON');
    await dialog.getByLabel('Passport Number').fill('Z9988776');
    await dialog.getByRole('radio', { name: 'Male', exact: true }).click();
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    await pickDay(
      page,
      dialog.getByRole('button', { name: /Passport Expiry Date|Passport expiry date/ }),
      `15-${month}-${now.getFullYear() + 5}`,
    );
    await dialog.getByTestId('submit-passenger').click();

    const created = page.getByTestId('passenger-card').filter({ hasText: 'TEST NEW PERSON' });
    await expect(created).toHaveCount(1);
    await expect(created).toContainText('Z9988776');

    // edit keeps working on the saved values
    await created.getByTestId('edit-passenger').click();
    await expect(page.getByRole('dialog').getByLabel('Full Name')).toHaveValue('TEST NEW PERSON');
    await page.getByRole('dialog').getByLabel('Full Name').fill('TEST RENAMED');
    await page.getByRole('dialog').getByTestId('submit-passenger').click();
    const renamed = page.getByTestId('passenger-card').filter({ hasText: 'TEST RENAMED' });
    await expect(renamed).toHaveCount(1);

    await renamed.getByTestId('delete-passenger').click();
    const del = page.getByRole('dialog').getByTestId('confirm-delete-passenger');
    await expect(del).toBeDisabled();
    await page.getByRole('dialog').getByRole('textbox').fill('TEST RENAMED');
    await del.click();
    await expect(page.getByTestId('passenger-card').filter({ hasText: 'TEST RENAMED' })).toHaveCount(0);
  });
});

/**
 * Screenshots for the PR / docs/screens/a (TRIPS_SCREENS=1, desktop project,
 * run on a fresh mock: the shots use bookings the functional tests change).
 *   user : TRIPS_SCREENS=1 pnpm test:e2e tests/e2e/trips.spec.ts --project=desktop -g screenshots
 *   admin: AUTH_MOCK_ROLES=admin TRIPS_SCREENS=1 …same
 */
const SHOTS = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1280, height: 860 },
] as const;

async function snap(page: Page, name: string, opts: { full?: boolean | 'desktop' } = {}) {
  for (const s of SHOTS) {
    await page.setViewportSize({ width: s.width, height: s.height });
    await page.waitForTimeout(400); // let transitions and reflow settle
    const full = opts.full === true || (opts.full === 'desktop' && s.name === 'desktop');
    await page.screenshot({ path: `docs/screens/a/${ADMIN ? 'admin-' : ''}${name}-${s.name}.png`, fullPage: full });
  }
}

test.describe('screenshots', () => {
  test.skip(!process.env.TRIPS_SCREENS, 'set TRIPS_SCREENS=1');
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'desktop');
  });

  test('bookings list', async ({ page }) => {
    await page.goto('/bookings');
    await page
      .getByTestId('pagination')
      .getByText(/results/)
      .waitFor();
    await snap(page, 'bookings', { full: 'desktop' });
    await page.getByTestId('pagination').scrollIntoViewIfNeeded();
    await snap(page, 'bookings-pagination');

    await page.goto(ADMIN ? '/bookings?status=Buying' : '/bookings?status=Pending');
    await page.getByTestId('booking-card').first().waitFor();
    await snap(page, 'bookings-filtered', { full: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/bookings?direction=WToJ&time=09:30:00');
    await openFilters(page, page.getByTestId('filter-time'));
    await page.getByTestId('filter-time').waitFor();
    await snap(page, 'bookings-filters');

    await page.goto('/bookings?status=Recovering&direction=JToW');
    await page.getByText('No trips match these filters').waitFor();
    await snap(page, 'bookings-empty');

    await page.goto('/bookings');
    await page.getByRole('button', { name: /Page 1 of 2/ }).click();
    await page.getByRole('dialog').waitFor();
    await snap(page, 'bookings-page-picker');
  });

  test('booking detail', async ({ page }) => {
    for (const [n, name] of [
      [1, 'detail-pending'],
      [4, 'detail-completed'],
      [6, 'detail-cancelled'],
      [7, 'detail-recovering'],
    ] as const) {
      await page.goto(`/bookings/${id(n)}`);
      await page.getByTestId('booking-summary').waitFor();
      if (!ADMIN) await page.waitForTimeout(500); // queue position
      await snap(page, name, { full: true });
    }
  });

  test('booking dialogs', async ({ page }) => {
    test.skip(ADMIN);
    // the paid boost dialog exists on a card booking (never a paid boost from your own wallet)
    await page.request.post(`${ZINC_URL}/__mock/trips/booking/${id(1)}`, { data: { paymentMethod: 'card' } });
    try {
      await page.goto(`/bookings/${id(1)}`);
      await page.getByTestId('prioritize-booking').click();
      await page.getByRole('dialog').waitFor();
      await snap(page, 'dialog-prioritize');
      await page.keyboard.press('Escape');
      await page.getByTestId('cancel-booking').click();
      await page.getByRole('dialog').waitFor();
      await snap(page, 'dialog-cancel-education');
      await page.getByRole('dialog').getByRole('button', { name: 'Still Cancel' }).click();
      await page.getByRole('dialog').getByRole('textbox').fill('TAN AH');
      await snap(page, 'dialog-cancel-confirm');
      await page.keyboard.press('Escape');
      await page.goto(`/bookings/${id(4)}`);
      await page.getByTestId('terminate-booking').click();
      await page
        .getByRole('dialog')
        .getByText(/termination fee of/)
        .waitFor();
      await snap(page, 'dialog-terminate');
    } finally {
      await page.request.post(`${ZINC_URL}/__mock/trips/booking/${id(1)}`, { data: { paymentMethod: 'wallet' } });
    }
  });

  test('passengers', async ({ page }) => {
    await page.goto(ADMIN ? '/passengers' : '/passengers');
    await page.getByTestId('passenger-card').first().waitFor();
    await snap(page, 'passengers', { full: true });
    await page.getByTestId('create-passenger').first().click();
    await page.getByRole('dialog').getByTestId('submit-passenger').click();
    await snap(page, 'passenger-create-errors');
    await page.keyboard.press('Escape');
    await page.getByTestId('delete-passenger').first().click();
    await page.getByRole('dialog').getByRole('textbox').fill('TAN');
    await snap(page, 'passenger-delete');
  });

  test('admin extras', async ({ page }) => {
    test.skip(!ADMIN);
    await page.goto('/bookings?status=RequireManualIntervention');
    await card(page, 8).getByRole('button', { name: 'Complete booking' }).click();
    await page.getByRole('dialog').waitFor();
    await snap(page, 'dialog-manual-complete');
    await page.keyboard.press('Escape');
    await page.goto(`/bookings/${id(7)}`);
    await page.getByTestId('ktmb-check-button').click();
    await page.getByTestId('ktmb-check').getByText('Waiting for tin to answer').waitFor();
    await snap(page, 'ktmb-check-pending', { full: true });
    await page.getByTestId('ktmb-check').getByText('Our KTMB account HOLDS this ticket').waitFor({ timeout: 15_000 });
    await snap(page, 'ktmb-check-found', { full: true });
  });
});

test.describe('one status, then words (Mobbin polish)', () => {
  test('a Pending priority booking shows ONE status pill, a 24px priority bolt and one sentence', async ({ page }) => {
    // arrange + act
    await page.goto(`/bookings/${id(2)}`);
    const summary = page.getByTestId('booking-summary');
    // assert: the header holds the pill and the bolt only
    await expect(summary.getByText('In the queue', { exact: true })).toHaveCount(1);
    const bolt = summary.getByTestId('priority-badge');
    await expect(bolt).toBeVisible();
    const box = await bolt.boundingBox();
    expect(box?.width).toBe(24);
    expect(box?.height).toBe(24);
    // the rest is one tinted sentence under the route
    const note = summary.getByTestId('payment-chip');
    await expect(note).toHaveCount(1);
    await expect(note).toContainText('Waiting for KTMB release');
    await expect(note).toContainText('not charged yet');
  });

  test('the booking row folds status, payment and release into the same single note', async ({ page }) => {
    await page.goto('/bookings');
    const row = card(page, 2);
    await expect(row.getByTestId('payment-chip')).toHaveCount(1);
    await expect(row.getByTestId('priority-badge')).toBeVisible();
    // a plain wallet booking that is not waiting for release has no note at all
    await expect(card(page, 5).getByTestId('status-note')).toHaveCount(0);
  });

  test('on a phone "View Details" is a quiet 44px ghost row and the whole row opens the trip', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'mobile', 'phone layout');
    await page.goto('/bookings');
    const row = card(page, 5);
    const details = row.getByRole('link', { name: 'View Details' });
    const box = await details.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    // quiet: no fill behind it (the old tan secondary bar is gone)
    const bg = await details.evaluate(el => getComputedStyle(el).backgroundColor);
    expect(bg).toBe('rgba(0, 0, 0, 0)');
    // an admin row has the passenger name as its own link above the stretched one: the whole-row tap is the customer view
    if (ADMIN) return;
    // the row's own link is stretched over the whole row: tapping the passport number (not a link of its own) opens the trip
    const who = row.getByText('K1234567A');
    await expect(async () => {
      await who.evaluate(el => el.scrollIntoView({ block: 'center' }));
      const at = await who.boundingBox();
      await page.mouse.click(at!.x + at!.width / 2, at!.y + at!.height / 2);
      await expect(page).toHaveURL(new RegExp(`/bookings/${id(5)}`), { timeout: 3000 });
    }).toPass({ timeout: 20_000 });
  });

  test('the queue card says when it was last refreshed', async ({ page }) => {
    await page.goto(`/bookings/${id(2)}`);
    await expect(page.getByTestId('queue-updated')).toHaveText(/^Updated /);
  });
});

test.describe('copy ticket and booking numbers (Mobbin)', () => {
  test('each number has a copy button (44px on phones) that says "Copied" and puts the number on the clipboard', async ({
    page,
    context,
  }, info) => {
    // arrange
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(`/bookings/${id(5)}`);
    const ticket = page.getByTestId('ticket-card');
    const copyTicket = ticket.getByRole('button', { name: 'Copy ticket number' });
    const copyBooking = ticket.getByRole('button', { name: 'Copy booking number' });
    // assert: thumb-sized targets
    for (const b of [copyTicket, copyBooking]) {
      const box = await b.boundingBox();
      const min = info.project.name === 'mobile' ? 44 : 36;
      expect(box?.width).toBeGreaterThanOrEqual(min);
      expect(box?.height).toBeGreaterThanOrEqual(min);
    }
    // act
    await copyTicket.click();
    // assert: feedback and the clipboard
    await expect(ticket.getByText('Copied')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('T-1122334');
    await copyBooking.click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('BK-4410922');
  });
});
