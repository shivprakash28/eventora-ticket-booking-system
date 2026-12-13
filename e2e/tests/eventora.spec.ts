import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const screenshotsDir = path.resolve(__dirname, '../../docs/screenshots');
fs.mkdirSync(screenshotsDir, { recursive: true });

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > window.innerWidth + 1;
  });
  expect(overflow).toBe(false);
}

test.describe('Eventora Full-Stack E2E & Responsive Verification', () => {
  test('complete user journey, admin journey, responsive viewports, and screenshots', async ({
    page
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedUrls: string[] = [];

    page.on('response', (res) => {
      if (res.status() >= 400 && !res.url().includes('/api/')) {
        failedUrls.push(`${res.status()} ${res.url()}`);
      }
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // 1. Login page screenshots (Desktop 1440px & Mobile 390px)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '01-login-desktop.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '01-login-mobile.png') });

    // 2. Register a fresh user
    await page.setViewportSize({ width: 1440, height: 900 });
    const uniqueEmail = `e2e.${Date.now()}@eventora.test`;
    await page.goto('/register', { waitUntil: 'domcontentloaded' });
    await page.getByLabel(/full name/i).fill('E2E Craftsperson');
    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByLabel(/^confirm password$/i).fill('Password123!');
    await page.getByRole('button', { name: /create account/i }).click();

    // 3. Discovery Homepage (Desktop 1440px & Mobile 390px & 360px & 768px & 1024px)
    await expect(
      page.getByRole('heading', { name: /your next unforgettable experience starts here/i })
    ).toBeVisible();
    await expect(page.getByText('Indiranagar Indie & Synthwave Live').first()).toBeVisible();

    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await assertNoHorizontalOverflow(page);
      if (width === 390) {
        await page.screenshot({
          path: path.join(screenshotsDir, '02-home-discovery-mobile.png')
        });
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({
      path: path.join(screenshotsDir, '02-home-discovery-desktop.png')
    });

    // 4. Search & Category Filter
    await page.getByRole('button', { name: /^Comedy$/i }).click();
    await expect(page.getByText('Late Night Stand-Up Showcase: Koramangala Edition').first()).toBeVisible();
    await page.getByRole('button', { name: /clear all filters/i }).click();

    // 5. Open Event Details, verify seat count, select 2 tickets, and book
    const targetCardLink = page
      .locator('a', { hasText: 'Bengaluru Midnight 10K & Track Invitational' })
      .first();
    await targetCardLink.click();

    await expect(
      page.getByRole('heading', { name: 'Bengaluru Midnight 10K & Track Invitational' })
    ).toBeVisible();
    const bookedEventUrl = page.url();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '03-event-details-desktop.png') });

    const seatsMatchBefore = await page.locator('aside').textContent();
    const matchBefore = seatsMatchBefore?.match(/(\d+)\s*\/\s*(\d+)/);
    const seatsBefore = matchBefore ? Number(matchBefore[1]) : 0;
    expect(seatsBefore).toBeGreaterThanOrEqual(2);

    await page.getByRole('button', { name: /increase ticket quantity/i }).click();
    await page.getByRole('button', { name: /book 2 tickets/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /confirm booking/i }).click();

    await expect(page.getByText(/booking confirmed/i).first()).toBeVisible();
    await page.screenshot({
      path: path.join(screenshotsDir, '04-booking-confirmed-desktop.png')
    });

    // 6. View Digital Ticket & Print layout
    await page.getByRole('button', { name: /view ticket/i }).click();
    await expect(page.getByText(/display reference only/i)).toBeVisible();
    await page.screenshot({ path: path.join(screenshotsDir, '06-digital-ticket-desktop.png') });
    await page.getByRole('button', { name: /close dialog/i }).click();

    // 7. Open My Bookings, screenshot desktop & mobile, cancel booking, verify seat restoration
    await page.goto('/bookings', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /my bookings/i })).toBeVisible();
    await expect(
      page.getByText('Bengaluru Midnight 10K & Track Invitational')
    ).toBeVisible();
    await page.screenshot({ path: path.join(screenshotsDir, '05-my-bookings-desktop.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '05-my-bookings-mobile.png') });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /cancel booking/i }).first().click();
    await page.getByRole('button', { name: /yes, cancel booking/i }).click();
    await expect(page.getByText('CANCELLED').first()).toBeVisible();

    // Verify restored seat availability on the event details page
    await page.goto(bookedEventUrl, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('aside')).toContainText(`${seatsBefore} /`);

    // Verify normal user cannot access /admin
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL('/');

    // 8. Logout, verify Admin Login navigation & normal USER rejection, then login as Admin
    await page.getByRole('button', { name: /e2e craftsperson/i }).click();
    await page.getByRole('banner').getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL('/login');
    await page.screenshot({ path: path.join(screenshotsDir, '01-login-desktop.png') });

    await page.getByRole('link', { name: /admin login/i }).click();
    await expect(page).toHaveURL('/admin/login');
    await expect(page.getByRole('heading', { name: /admin login/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '09-admin-login-desktop.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '09-admin-login-mobile.png') });
    await page.setViewportSize({ width: 1440, height: 900 });

    // Normal USER must be rejected on /admin/login
    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password$/i).fill('Password123!');
    await page.getByRole('button', { name: /sign in as admin/i }).click();
    await expect(page.getByRole('alert')).toContainText(/administrator privileges/i);

    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@Eventora2026';
    await page.getByLabel(/email address/i).fill('admin@eventora.local');
    await page.getByLabel(/^password$/i).fill(adminPassword);
    await page.getByRole('button', { name: /sign in as admin/i }).click();
    await expect(page).toHaveURL('/admin');

    // 9. Admin Dashboard Overview & Event Management (Desktop, Tablet & Mobile)
    await expect(page.getByRole('heading', { name: /admin overview/i })).toBeVisible();
    await expect(page.getByText('Total Booking Value')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '07-admin-overview-desktop.png') });

    await page.setViewportSize({ width: 768, height: 900 });
    await assertNoHorizontalOverflow(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '07-admin-overview-mobile.png') });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/admin/events', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /event management/i })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '08-admin-events-desktop.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '08-admin-events-mobile.png') });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 10. Create, Edit, Add Seats, and Delete an eligible event (with live preview screenshot)
    const e2eCode = `EVT-E2E-${Date.now().toString().slice(-5)}`;
    await page.goto('/admin/events/new', { waitUntil: 'domcontentloaded' });
    await page.getByLabel(/event code/i).fill(e2eCode);
    await page.getByLabel(/event name/i).fill('E2E Verification Showcase');
    await page.getByLabel(/description/i).fill('Created and verified via Playwright E2E.');
    await page.getByLabel(/venue/i).fill('Koramangala Studio, Bengaluru');

    const nextWeekLocal = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16);
    await page.getByLabel(/date and time/i).fill(nextWeekLocal);
    await page.getByLabel(/ticket price/i).fill('999');
    await page.getByLabel(/total seats/i).fill('50');

    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '10-admin-create-event-desktop.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await assertNoHorizontalOverflow(page);
    await page.screenshot({ path: path.join(screenshotsDir, '10-admin-create-event-mobile.png') });
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.getByRole('button', { name: /create event/i }).click();

    await expect(page).toHaveURL('/admin/events');
    await expect(page.getByText(e2eCode).first()).toBeVisible();

    // Edit the created event
    const row = page.locator('tr', { hasText: e2eCode });
    await row.getByRole('link', { name: /edit/i }).click();
    await page.getByLabel(/event name/i).fill('E2E Showcase Updated');
    await page.getByRole('button', { name: /save changes/i }).click();
    await expect(page).toHaveURL('/admin/events');
    await expect(page.getByText('E2E Showcase Updated').first()).toBeVisible();

    // Add 25 seats
    const updatedRow = page.locator('tr', { hasText: e2eCode });
    await updatedRow.getByRole('button', { name: /add seats/i }).click();
    await page.getByRole('button', { name: /confirm add seats/i }).click();
    await expect(updatedRow.getByText('75', { exact: true })).toBeVisible();

    // Delete the eligible event
    await updatedRow.getByRole('button', { name: /delete/i }).click();
    await page.getByRole('button', { name: /confirm delete/i }).click();
    await expect(page.getByText(e2eCode)).toHaveCount(0);

    expect(failedUrls).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
