import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/opt/hatch/skills/spaces/ts-runtime/dist/node_modules/playwright-core');
const ROOT = '/home/hatch/workspace/kebun-raka-baru/aset-hewan/dist';
const OUT = '/home/hatch/workspace/kebun-raka-baru/aset-hewan/preview';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const policyPath = '/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt';
const policy = fs.readFileSync(policyPath);
const browser = await chromium.launch({
  executablePath: '/opt/meta-chromium/chrome',
  args: [
    '--enable-unsafe-swiftshader',
    '--no-sandbox',
    `--hatch-webgl-allowed-domains-file=${policyPath}`,
    `--hatch-webgl-allowed-domains-sha256=${crypto.createHash('sha256').update(policy).digest('hex')}`,
  ],
});
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
});
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.route('https://asethewan.local/**', async (route) => {
  const u = new URL(route.request().url());
  let p = u.pathname;
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (fs.existsSync(f) && !fs.statSync(f).isDirectory()) {
    await route.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  } else {
    await route.fulfill({ status: 404, body: 'nf' });
  }
});
await page.goto('https://asethewan.local/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.card canvas', { timeout: 30000 });
await page.waitForTimeout(6000);
const info = await page.evaluate(() => ({
  cards: document.querySelectorAll('.card').length,
  canvases: document.querySelectorAll('canvas').length,
  names: [...document.querySelectorAll('.label h2')].map((e) => e.textContent),
  height: document.documentElement.scrollHeight,
}));
console.log(JSON.stringify({ info, errors }, null, 2));
await page.screenshot({ path: `${OUT}/katalog-hewan-hp.png`, fullPage: true, timeout: 180000, animations: 'disabled' });
await page.screenshot({ path: `${OUT}/katalog-hewan-hp-atas.png` });
await browser.close();
