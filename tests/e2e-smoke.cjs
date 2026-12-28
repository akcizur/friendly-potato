const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const baseUrl = (process.env.E2E_BASE_URL || 'http://127.0.0.1:4173/friendly-potato/').replace(/\/$/, '');
const origin = new URL(baseUrl).origin;
const browserErrors = [];
const httpErrors = [];
const pageErrors = [];

async function run() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--enable-webgl',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--disable-dev-shm-usage',
    ],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') browserErrors.push(message.text());
    });
    page.on('response', (response) => {
      if (response.url().startsWith(origin) && response.status() >= 400) {
        httpErrors.push(`${response.status()} ${response.url()}`);
      }
    });
    page.on('requestfailed', (request) => {
      if (request.url().startsWith(origin)) {
        httpErrors.push(`REQUEST FAILED ${request.url()} :: ${request.failure()?.errorText || 'unknown'}`);
      }
    });

    // Production app: base path, entry chunk, WebGL2 renderer and main navigation.
    const appResponse = await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
    assert.equal(appResponse?.status(), 200, 'The production app route must return HTTP 200.');

    await page.waitForSelector('nav[aria-label="Hlavní menu"]', {
      state: 'visible',
      timeout: 20000,
    });
    await page.waitForFunction(
      () => Array.from(document.querySelectorAll('canvas')).some((canvas) => {
        try {
          return Boolean(canvas.getContext('webgl2'));
        } catch {
          return false;
        }
      }),
      null,
      { timeout: 15000 }
    );

    // Open and close a real studio drawer.
    await page.locator('button[data-menu-tab="settings"]').first().click();
    const settingsDialog = page.getByRole('dialog', {
      name: 'Nastavení a nástroje hlavního menu',
    });
    await settingsDialog.waitFor({ state: 'visible' });
    await page.getByRole('button', {
      name: 'Zavřít panel a vrátit se do hlavního menu',
    }).click();
    await settingsDialog.waitFor({ state: 'hidden' });

    // Command palette: open, filter a command, and close with Escape.
    await page.getByRole('button', { name: 'Otevřít paletu příkazů' }).click();
    const palette = page.getByRole('dialog', { name: 'Paleta příkazů' });
    await palette.waitFor({ state: 'visible' });
    const commandSearch = page.getByRole('textbox', { name: 'Hledat v paletě příkazů' });
    await commandSearch.fill('Třetí osoba');
    await page.getByRole('option').filter({ hasText: 'Třetí osoba (3RD)' }).waitFor({ state: 'visible' });
    await commandSearch.press('Escape');
    await palette.waitFor({ state: 'hidden' });

    // Enter gameplay and verify the keyboard pause/resume path.
    await page.locator('button[data-start="true"]').click();
    await page.waitForFunction(
      () => document.querySelector('[data-game-mode="playing"]') !== null,
      null,
      { timeout: 15000 }
    );
    await page.keyboard.press('p');
    await page.waitForFunction(
      () => document.querySelector('[data-game-mode="paused"]') !== null,
      null,
      { timeout: 5000 }
    );
    // The app intentionally debounces duplicate pause inputs for 220 ms.
    await page.waitForTimeout(250);
    const pauseDialog = page.getByRole('dialog', { name: 'Pauza' });
    await pauseDialog.locator('button').first().click();
    await page.waitForFunction(
      () => document.querySelector('[data-game-mode="playing"]') !== null,
      null,
      { timeout: 5000 }
    );

    // Documentation route, search interaction, and a narrow mobile viewport.
    const docsResponse = await page.goto(`${baseUrl}/docs/`, { waitUntil: 'domcontentloaded' });
    assert.equal(docsResponse?.status(), 200, 'The documentation route must return HTTP 200.');
    await page.getByRole('heading', { level: 1 }).waitFor({ state: 'visible' });
    assert.match(await page.title(), /Dokumentace.*Movement Animset Clone/);

    const docsSearch = page.getByRole('searchbox', { name: 'Hledat v dokumentaci' });
    await docsSearch.fill('Universal Render Pipeline');
    await page.locator('nav[aria-label="Obsah dokumentace"] a[href="#unity"]').waitFor({ state: 'visible' });
    assert.equal(
      await page.locator('nav[aria-label="Obsah dokumentace"] a[href="#controls"]').isVisible(),
      false,
      'Documentation search should hide non-matching navigation entries.'
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await docsSearch.fill('');
    const horizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    assert.equal(horizontalOverflow, false, 'Documentation should not overflow horizontally on a mobile viewport.');

    assert.deepEqual(httpErrors, [], 'The production build must not request missing or failing same-origin assets.');
    assert.deepEqual(pageErrors, [], 'The application must not raise uncaught browser exceptions.');
    assert.deepEqual(browserErrors, [], 'The application must not emit browser console errors.');

    console.log('E2E PASS: app route, WebGL2, studio drawer, command palette, gameplay, pause/resume, docs search, mobile layout, and same-origin assets.');
  } catch (error) {
    try {
      const fs = require('node:fs');
      fs.mkdirSync('/tmp/friendly-potato-e2e', { recursive: true });
      // Keep a diagnostic screenshot even when an earlier assertion fails.
      const pages = browser.contexts().flatMap((context) => context.pages());
      if (pages[0]) {
        await pages[0].screenshot({ path: '/tmp/friendly-potato-e2e/failure.png', fullPage: true }).catch(() => {});
      }
      fs.writeFileSync(
        '/tmp/friendly-potato-e2e/diagnostics.json',
        JSON.stringify({ error: error.stack || String(error), browserErrors, pageErrors, httpErrors }, null, 2)
      );
    } catch {
      // Preserve the original test failure.
    }
    throw error;
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
