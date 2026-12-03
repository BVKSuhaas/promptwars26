// Run with Playwright installed: PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node tests/background-browser.mjs
// Local mocked endpoints only; no credentials, real account writes or provider calls.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.BACKGROUND_TEST_URL || 'http://localhost:3000';
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1366, height: 820 } });
context.setDefaultTimeout(5000);
await context.route('**/api/**', (route) => {
  const pathname = new URL(route.request().url()).pathname;
  return route.fulfill({ json: pathname === '/api/account/session' ? { user: null } : { entries: {}, revision: 0 } });
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const checks = [];
const check = (name, condition) => { assert.ok(condition, name); checks.push(name); };
const openPicker = async () => {
  await page.getByRole('button', { name: 'Background settings', exact: true }).click();
  return page.getByRole('dialog');
};
try {
  await page.goto(base);
  await page.locator('.setup-frame').waitFor();
  await page.locator('.cos-background--still').waitFor();
  check('Setup starts with blank static black without writing a preference', await page.locator('.cos-background').evaluate((el) => el.childElementCount === 0 && el.dataset.motion === 'paused' && getComputedStyle(el).backgroundColor === 'rgb(0, 0, 0)' && getComputedStyle(el).backgroundImage === 'none' && localStorage.getItem('careeros.background.v1') === null));
  await page.mouse.move(200, 200);
  check('No cursor overlay', await page.locator('.cos-dust-trail, .cos-dust-mote').count() === 0);
  const dialog = await openPicker();
  check('Five static selectable previews without Gold Dust', await dialog.locator('.cos-background-option').count() === 5 && await dialog.getByRole('button', { name: 'Gold Dust', exact: false }).count() === 0);
  check('Preview cards do not animate', await dialog.locator('.cos-background-preview').evaluateAll((els) => els.every((el) => el.getAnimations({ subtree: true }).length === 0)));
  for (const [name, kind, selector, count] of [
    ['Water', 'water', '.cos-water-ripple', 6],
    ['Snowfall', 'snow', '.cos-background-particle', 64],
    ['Starfield', 'starfield', '.cos-background-particle', 64],
    ['Aurora', 'aurora', '.cos-aurora-ribbon', 2],
  ]) {
    await dialog.getByRole('button', { name, exact: false }).click();
    await page.locator(`.cos-background--${kind}`).waitFor();
    check(`${name} renders expected effects`, await page.locator(selector).count() === count);
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator(`.cos-background--${kind}`).waitFor();
    check(`${name} explicit choice survives reload`, await page.evaluate((expected) => localStorage.getItem('careeros.background.v1') === expected, kind));
    await openPicker();
  }
  await dialog.getByRole('checkbox', { name: 'Pause background motion' }).check();
  await page.waitForFunction(() => document.querySelector('.cos-background').dataset.motion === 'paused');
  check('UI pause stops effects', await page.locator('.cos-background i').evaluateAll((els) => els.every((el) => getComputedStyle(el).animationPlayState === 'paused')));
  await dialog.getByRole('checkbox', { name: 'Pause background motion' }).uncheck();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.querySelector('.cos-background').dataset.motion === 'paused');
  check('Reduced motion disables animation', await page.locator('.cos-background i').evaluateAll((els) => els.every((el) => getComputedStyle(el).animationName === 'none')));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await dialog.getByRole('button', { name: 'Plain black', exact: false }).click();
  check('Plain black has no ambient children', await page.locator('.cos-background').evaluate((el) => el.childElementCount === 0 && el.dataset.motion === 'paused'));
  await page.keyboard.press('Escape');
  for (const legacy of ['gold-dust', 'invalid-fixture']) {
    await page.evaluate((value) => localStorage.setItem('careeros.background.v1', value), legacy);
    await page.reload();
    await page.locator('.cos-background--still').waitFor();
    check(`${legacy} falls back to blank black`, await page.locator('.cos-background').evaluate((el) => el.childElementCount === 0 && el.dataset.motion === 'paused'));
  }
  const other = await context.newPage();
  await other.goto(base);
  await other.evaluate(() => localStorage.setItem('careeros.background.v1', 'starfield'));
  await page.locator('.cos-background--starfield').waitFor();
  check('Other tabs synchronize explicit selections', true);
  await other.close();
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 });
    check(`Setup has no horizontal overflow at ${width}px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await openPicker();
    const box = await page.getByRole('dialog').boundingBox();
    check(`Picker fits at ${width}px`, box && box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= 844);
    await page.keyboard.press('Escape');
  }
  check('No uncaught browser errors', errors.length === 0);
  console.log(`PASS: ${checks.length} setup-entry background browser checks (no capture).`);
} finally { await browser.close(); }
