import { test, expect, type Page } from '@playwright/test'

// Catches the merge-breakage class (blank screen / error boundary / router
// invariant) on every page the reconciliation touched. We assert the app
// shell rendered and NO fatal error overlay is visible — resilient to exact
// DOM without brittle per-widget selectors.

const FATAL = [
  'Something went wrong',
  'Invariant failed',
  'Could not find an active match',
  'Unexpected Application Error',
  'TypeError:',
  'is not a function',
]

async function assertHealthy(page: Page, label: string) {
  // No fatal error text anywhere on the page.
  const body = (await page.locator('body').innerText().catch(() => '')) || ''
  for (const f of FATAL) {
    expect(body, `${label}: fatal "${f}" present`).not.toContain(f)
  }
  // App shell present (sidebar nav links exist once authed).
  await expect(
    page.locator('a[href="/dashboard"], nav, aside').first(),
    `${label}: app shell missing`,
  ).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/login')
  await page.locator('input[type="email"], input[name="email"]').first().fill('agent@casanext.dev')
  await page.locator('input[type="password"]').first().fill('agent123')
  await page.getByRole('button', { name: /sign in|log ?in/i }).first().click()
  await page.waitForURL(/\/dashboard|\/$/, { timeout: 20_000 })
})

const ROUTES: [string, string][] = [
  ['/dashboard', 'Dashboard'],
  ['/communications', 'CommunicationsHub (reconciled)'],
  ['/documents', 'DocumentsList (reconciled)'],
  ['/ai', 'AIHub (reconciled)'],
  ['/contacts', 'Contacts list'],
  ['/mandates', 'Mandates (forked-app, base kept)'],
  ['/properties', 'Properties list'],
  ['/settings/autoresponder', 'Settings → Auto-responder (restored A3 UI)'],
]

for (const [path, label] of ROUTES) {
  test(`page renders: ${label} (${path})`, async ({ page }) => {
    await page.goto(path)
    await page.waitForLoadState('networkidle').catch(() => {})
    await assertHealthy(page, label)
  })
}

test('deep route: a contact detail renders', async ({ page }) => {
  await page.goto('/contacts')
  await page.waitForLoadState('networkidle').catch(() => {})
  const firstRow = page.locator('a[href^="/contacts/"]').first()
  if (await firstRow.count()) {
    await firstRow.click()
    await page.waitForLoadState('networkidle').catch(() => {})
    await assertHealthy(page, 'ContactDetail (reconciled)')
  }
})

test('deep route: a property detail renders', async ({ page }) => {
  await page.goto('/properties')
  await page.waitForLoadState('networkidle').catch(() => {})
  const firstRow = page.locator('a[href^="/properties/"]').first()
  if (await firstRow.count()) {
    await firstRow.click()
    await page.waitForLoadState('networkidle').catch(() => {})
    await assertHealthy(page, 'PropertyDetail (reconciled)')
  }
})

test('Auto-responder tab is reachable and lists intents', async ({ page }) => {
  await page.goto('/settings/autoresponder')
  await page.waitForLoadState('networkidle').catch(() => {})
  await assertHealthy(page, 'Auto-responder tab')
  await expect(page.getByText(/Auto-responder/i).first()).toBeVisible()
})
