#!/usr/bin/env node
// Opens the Launcher and every built app in a headless browser.
// The check fails on any page error, console error, or failed request.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { startServer } from './lib/server.mjs';

const { values } = parseArgs({ options: { site: { type: 'string', default: '_site' } } });

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.error('Playwright is not installed. Run: npm install && npx playwright install chromium');
  process.exit(2);
}

const index = JSON.parse(readFileSync(join(values.site, 'apps.json'), 'utf8'));
const pages = [{ name: 'launcher', path: '/' }, ...index.apps.map((app) => ({ name: app.slug, path: `/${app.path}` }))];

const { server, port } = await startServer(values.site);
const browser = await chromium.launch();
const problems = [];

for (const { name, path } of pages) {
  const page = await browser.newPage();
  const report = (message) => problems.push(`${name}: ${message}`);
  page.on('pageerror', (error) => report(`page error: ${error.message}`));
  page.on('console', (message) => {
    // The Launcher calls GitHub. Those calls fail without a token and are expected.
    if (message.type() === 'error' && !(name === 'launcher' && /Failed to load resource|api\.github\.com/.test(message.text()))) {
      report(`console error: ${message.text()}`);
    }
  });
  page.on('requestfailed', (request) => {
    if (!(name === 'launcher' && request.url().includes('github'))) report(`request failed: ${request.url()}`);
  });
  const response = await page.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'load' });
  if (!response?.ok()) report(`HTTP ${response?.status()}`);
  await page.waitForTimeout(500);
  if (name !== 'launcher') {
    const empty = await page.evaluate(() => document.body.innerText.trim().length === 0 && document.body.children.length === 0);
    if (empty) report('the page is empty');
  }
  await page.close();
}

await browser.close();
server.close();

if (problems.length) {
  console.log('SMOKE FAIL');
  problems.forEach((problem) => console.log(`  - ${problem}`));
  process.exit(1);
}
console.log(`SMOKE OK: ${pages.length} page(s) loaded without errors`);
