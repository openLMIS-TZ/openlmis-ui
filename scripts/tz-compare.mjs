// Tanzania: open the same pages in TanzaniaUI and this UI; usage in TZ_CHANGES.md.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const [pagesFile, outDir, username, password] = process.argv.slice(2);
if (!pagesFile || !outDir || !username || !password) {
  console.error('Usage: node scripts/tz-compare.mjs <pages.json> <out-dir> <username> <password>');
  process.exit(1);
}
const legacyUrl = (process.env.LEGACY_URL ?? 'https://test.elmis.or.tz').replace(/\/+$/, '');
const v2Url = (process.env.V2_URL ?? 'http://127.0.0.1:9000').replace(/\/+$/, '');
const pages = JSON.parse(await readFile(pagesFile, 'utf8'));
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--ignore-certificate-errors'],
});
const context = await browser.newContext({
  ignoreHTTPSErrors: true,
  viewport: { width: 1440, height: 900 },
});

function watch(page) {
  const errors = [];
  page.on('response', (response) => {
    const url = response.url();
    if (url.includes('/api/') && response.status() >= 400) {
      errors.push(
        `${response.status()} ${response.request().method()} ${url.replace(/^https?:\/\/[^/]+/, '')}`,
      );
    }
  });
  return errors;
}

async function loginLegacy(page) {
  await page.goto(`${legacyUrl}/#!/login`);
  await page.waitForSelector('input[type="password"]', { timeout: 120000 });
  await page.fill('input[name="username"], #login-username', username);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"], input[type="submit"]');
  await page.waitForFunction(() => !location.hash.includes('/login'), null, { timeout: 120000 });
}

async function loginV2(page) {
  await page.goto(`${v2Url}/home`);
  await page.waitForLoadState('networkidle').catch(() => {});
  if (!page.url().includes('/login')) return;
  await page.getByLabel(/username/i).fill(username);
  await page
    .getByLabel(/password/i)
    .first()
    .fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.endsWith('/login'), { timeout: 120000 });
}

const legacy = await context.newPage();
const v2 = await context.newPage();
const legacyErrors = watch(legacy);
const v2Errors = watch(v2);
await loginLegacy(legacy);
await loginV2(v2);

const results = [];
for (const { name, legacy: legacyPath, v2: v2Path, waitMs = 8000 } of pages) {
  const row = { name, legacy: legacyPath, v2: v2Path };
  for (const [side, page, base, path, errors] of [
    ['legacy', legacy, legacyUrl, legacyPath, legacyErrors],
    ['v2', v2, v2Url, v2Path, v2Errors],
  ]) {
    if (!path) continue;
    errors.length = 0;
    await page.goto(`${base}${path}`).catch((error) => errors.push(`navigation: ${error.message}`));
    await page.waitForTimeout(waitMs);
    await page.screenshot({ path: join(outDir, `${name}.${side}.png`), fullPage: true });
    row[`${side}Errors`] = [...errors];
  }
  results.push(row);
  console.log(
    `${name}: legacy ${row.legacyErrors?.length ?? '-'} errors, v2 ${row.v2Errors?.length ?? '-'} errors`,
  );
}
await writeFile(join(outDir, 'results.json'), JSON.stringify(results, null, 2));
await browser.close();
