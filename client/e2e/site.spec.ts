import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const unique = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

// Each test is its own visitor, so one test's sign-ups don't use up another's sign-in limit.
test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ 'X-Forwarded-For': `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
});

async function openMenu(page: Page) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible() && await menu.getAttribute('aria-expanded') === 'false') await menu.click();
}
const nav = async (page: Page, name: string | RegExp) => { await openMenu(page); await page.getByRole('navigation').getByRole('link', { name }).click(); };

async function signUp(page: Page, name: string, email = `${unique()}@example.com`) {
  await openMenu(page);
  await page.getByRole('button', { name: 'Join free' }).click();
  await fillSignUp(page, name, email);
  return email;
}
async function fillSignUp(page: Page, name: string, email: string) {
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Password/).fill('long enough');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

test('browse, search and filter', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText(/^\d+ events$/);
  await expect(page.getByText('Sample event').first()).toBeVisible();
  await expect(page.getByText(/\$25/)).toBeVisible();

  await page.getByLabel('Search events').fill('capitol hill vinyl');
  await expect(page.getByRole('status')).toHaveText('1 event');
  await page.getByLabel('Search events').fill('zebra');
  await page.getByRole('button', { name: 'Clear search and filters' }).click();

  await page.getByRole('button', { name: 'Filters' }).click();
  await page.getByLabel(/^Price/).selectOption('Free');
  await page.getByRole('button', { name: 'Learning' }).click();
  await expect(page.getByRole('main').getByRole('heading', { level: 3 })).toHaveText(['First Drafts Writing Salon']);
});

test('times are Seattle times for a visitor in New York', async ({ page }) => {
  await page.goto('/events/sample-synth');
  await expect(page.getByText('8:00 PM to 12:00 AM')).toBeVisible();
});

test('save before signing in, then say you are going', async ({ page }) => {
  await page.goto('/events/sample-indie');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved to My events.')).toBeVisible();

  await page.getByRole('button', { name: "I'm going" }).click();
  const email = `${unique()}@example.com`;
  await fillSignUp(page, 'Robin', email);
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible();

  await page.getByLabel('Spots').selectOption('2');
  await page.getByRole('button', { name: "I'm going" }).click();
  await expect(page.getByText("You're going with 2 spots. Bring $24 for the organizer.")).toBeVisible();

  await nav(page, 'My events');
  await expect(page.getByRole('heading', { name: 'Going' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add all to my calendar' }).click();
  expect((await download).suggestedFilename()).toBe('seattlesocial.ics');

  await nav(page, /Notifications/);
  await expect(page.getByText("You're on the list")).toBeVisible();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.getByRole('button', { name: 'Mark all read' })).toBeHidden();

  // The account, not the browser, holds it all.
  await nav(page, 'Profile');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('long enough');
  await page.getByRole('dialog').getByRole('button', { name: 'Sign in' }).click();
  await nav(page, 'My events');
  page.on('dialog', d => void d.accept());
  await page.getByRole('button', { name: "Can't make it to Basement Indie Showcase" }).click();
  await expect(page.getByRole('heading', { name: 'Going' })).toBeHidden();
});

test('an organizer lists an event, a guest joins, and calling it off tells the guest', async ({ page, browser }) => {
  const title = `Kite Day ${unique()}`;
  await page.goto('/');
  await signUp(page, 'Olive');
  await nav(page, 'List an event');
  await page.getByRole('button', { name: 'New event' }).click();
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Description').fill('Bring your own kite.');
  await page.getByLabel(/^Starts/).fill('2099-06-06T11:00');
  await page.getByLabel('Ends').fill('2099-06-06T10:00');
  await page.getByLabel('Venue').fill('Gas Works Park');
  await page.getByLabel('Ends').fill('2099-06-06T14:00');
  await page.getByLabel(/^Capacity/).fill('4');
  await page.getByRole('button', { name: 'Publish event' }).click();
  await expect(page.getByText('0 of 4 going')).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  await guest.goto('/');
  await signUp(guest, 'Gus');
  await guest.getByLabel('Search events').fill(title);
  await guest.getByRole('link', { name: new RegExp(title) }).click();
  await guest.getByLabel('Spots').selectOption('3');
  await guest.getByRole('button', { name: "I'm going" }).click();
  await expect(guest.getByText('1 of 4 spots left')).toBeVisible();
  await expect(guest.getByRole('heading', { name: 'FOMO score: 61 of 100' })).toBeVisible();

  await page.reload();
  await expect(page.getByText('3 of 4 going')).toBeVisible();
  await page.getByRole('button', { name: `Edit ${title}` }).click();
  await expect(page.getByLabel('Description')).toHaveValue('Bring your own kite.');
  await page.getByLabel('Venue').fill('Magnuson Park');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  page.on('dialog', d => void d.accept());
  await page.getByRole('button', { name: `Delete ${title}` }).click();
  await expect(page.getByText('No listings yet')).toBeVisible();

  await nav(guest, /Notifications/);
  await expect(guest.getByText(`${title} is off`)).toBeVisible();
  await expect(guest.getByText(/Magnuson Park/)).toBeVisible();
});

test('a full event has a waitlist, and the host checks people in at the door', async ({ page, browser }) => {
  const title = `Supper ${unique()}`;
  await page.goto('/');
  await signUp(page, 'Hana');
  await nav(page, 'List an event');
  await page.getByRole('button', { name: 'New event' }).click();
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Description').fill('Two seats only.');
  await page.getByLabel(/^Starts/).fill('2099-06-06T18:00');
  await page.getByLabel('Ends').fill('2099-06-06T21:00');
  await page.getByLabel('Venue').fill('My kitchen');
  await page.getByLabel(/^Capacity/).fill('2');
  await page.getByRole('button', { name: 'Publish event' }).click();
  await expect(page.getByText('0 of 2 going')).toBeVisible();

  const visitor = async (name: string) => {
    const p = await (await browser.newContext()).newPage();
    await p.goto('/');
    await signUp(p, name);
    await p.getByLabel('Search events').fill(title);
    await p.getByRole('link', { name: new RegExp(title) }).click();
    return p;
  };
  const gus = await visitor('Gus');
  await gus.getByLabel('Spots').selectOption('2');
  await gus.getByRole('button', { name: "I'm going" }).click();
  await expect(gus.getByText("You're going with 2 spots.")).toBeVisible();

  const wren = await visitor('Wren');
  await wren.getByLabel('Spots').selectOption('2');
  await wren.getByRole('button', { name: 'Join the waitlist' }).click();
  await expect(wren.getByText("You're number 1 in line for 2 spots.")).toBeVisible();

  await gus.getByRole('button', { name: "Can't make it" }).click();
  await expect(gus.getByText('0 of 2 spots left')).toBeVisible();
  await wren.reload();
  await expect(wren.getByText("You're going with 2 spots.")).toBeVisible();

  await page.getByRole('link', { name: `Guest list for ${title}` }).click();
  await expect(page.getByRole('status')).toHaveText('0 of 2 here');
  await page.getByRole('button', { name: 'Check in 1 with Wren' }).click();
  await expect(page.getByRole('status')).toHaveText('1 of 2 here');
  await page.getByRole('button', { name: 'One more with Wren' }).click();
  await expect(page.getByRole('status')).toHaveText('2 of 2 here');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await nav(wren, 'My events');
  await wren.getByRole('button', { name: 'Get my calendar address' }).click();
  const address = await wren.getByLabel('Your calendar address').inputValue();
  expect(await (await wren.request.get(address)).text()).toContain(title);
  expect((await new AxeBuilder({ page: wren }).analyze()).violations).toEqual([]);
});

test('profile edits stick', async ({ page }) => {
  await page.goto('/');
  await signUp(page, 'Pat');
  await nav(page, 'Profile');
  await page.getByRole('button', { name: 'Edit profile' }).click();
  await page.getByLabel('About you').fill('Here for the free shows.');
  await page.getByRole('button', { name: 'Music' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.reload();
  await expect(page.getByText('Here for the free shows.')).toBeVisible();
  await expect(page.getByLabel('Interests').getByText('Music')).toBeVisible();
  await expect(page.getByText('Membership')).toBeHidden();
});

test('problems are explained', async ({ page }) => {
  await page.goto('/events/not-real');
  await expect(page.getByRole('heading', { name: 'Event not found' })).toBeVisible();
  await page.goto('/nowhere');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();

  await page.route('**/api/events', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toHaveText('The SeattleSocial server is not answering.');
  await page.unroute('**/api/events');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('status')).toHaveText(/events$/);
});

test('pages fit the screen and pass accessibility checks', async ({ page }) => {
  await page.goto('/');
  await signUp(page, 'Ada');
  for (const path of ['/', '/events/sample-tacos', '/calendar', '/organizer', '/notifications', '/profile']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(violations.map(v => `${path}: ${v.id} ${v.nodes[0]?.target}`)).toEqual([]);
  }
});
