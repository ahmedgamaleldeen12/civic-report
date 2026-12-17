// Tiny E2E harness: serves the production build and drives Chrome with Playwright.
// Each test gets a fresh browser context (empty localStorage / sessionStorage).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, crc32 } from 'node:zlib';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../dist/shar3na/browser/', import.meta.url));
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.woff': 'font/woff',
};

export const KEY = 'shar3na:v1';

function serve() {
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    try {
      const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  // OSM tiles are not needed for these tests; keep runs offline-friendly.
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/** A small solid-colour PNG, generated so the repo needs no binary fixture. */
export function pngFixture(w = 64, h = 64) {
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3, 0).fill(Buffer.from([200, 120, 40]))]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const t = Buffer.from(type);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])) >>> 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}
const PHOTO = { name: 'photo.png', mimeType: 'image/png', buffer: pngFixture() };

export class Expectation extends Error {}
export const expect = (cond, msg) => { if (!cond) throw new Expectation(msg); };

export async function runSuites(suites) {
  const server = await serve();
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
  const only = process.env.ONLY;
  const results = [];

  const h = makeHelpers(BASE);
  async function test(name, fn) {
    if (only && !name.includes(only)) return;
    const ctx = await browser.newContext({
      serviceWorkers: 'block', locale: 'ar-EG', viewport: { width: 390, height: 844 }, hasTouch: true,
    });
    // block map tiles: faster and works offline
    await ctx.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ status: 204 }));
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const started = Date.now();
    try {
      await fn(page, ctx);
      if (errors.length) throw new Error('uncaught page errors: ' + errors.join(' | '));
      results.push({ ok: true, name, ms: Date.now() - started });
    } catch (e) {
      results.push({ ok: false, name, err: e.message.split('\n')[0] });
      if (process.env.DEBUG) await page.screenshot({ path: `e2e-fail-${results.length}.png` }).catch(() => {});
    } finally {
      await ctx.close();
    }
  }

  try {
    for (const [title, suite] of suites) {
      const before = results.length;
      await suite(test, h);
      if (results.length > before) console.log(`\n${title}`);
      for (const r of results.slice(before)) {
        console.log(`  ${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : `\n      → ${r.err}`}`);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  return failed === 0;
}

function makeHelpers(BASE) {
  const go = (page, hash) => page.goto(BASE + '#' + hash);
  const hash = (page) => new URL(page.url()).hash;

  async function waitHash(page, re, msg) {
    try {
      await page.waitForFunction((src) => new RegExp(src).test(location.hash), re.source, { timeout: 5000 });
    } catch {
      throw new Expectation(`${msg ?? 'url'}: expected ${re}, got ${hash(page)}`);
    }
  }
  async function toast(page) {
    const t = page.locator('.toast.show');
    await t.waitFor({ timeout: 4000 });
    const text = (await t.textContent()).trim();
    // let it fade so the next toast is a fresh one
    await page.waitForFunction(() => !document.querySelector('.toast.show'), null, { timeout: 6000 }).catch(() => {});
    return text;
  }
  const db = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const setDb = (page, value) => page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, value]);

  async function register(page, { name, email, password, confirm = password }) {
    await go(page, '/register');
    await page.locator('input[name=name]').fill(name);
    await page.locator('input[name=email]').fill(email);
    await page.locator('input[name=password]').fill(password);
    await page.locator('input[name=confirm]').fill(confirm);
    await page.getByRole('button', { name: 'اعمل الحساب' }).click();
  }
  async function login(page, email, password) {
    await go(page, '/login');
    await page.locator('input[name=email]').fill(email);
    await page.locator('input[name=password]').fill(password);
    await page.locator('form').getByRole('button', { name: 'دخول' }).click();
  }
  async function logout(page) {
    await page.locator('button[aria-label="خروج"]').click();
    await waitHash(page, /^#\/login$/, 'after logout (clean /login)');
  }
  async function asGuest(page) {
    await go(page, '/login');
    await page.getByRole('button', { name: 'بلّغ من غير حساب' }).click();
    await waitHash(page, /^#\/new/);
  }
  /** Admin (first account) + resident; ends signed in as `as`. */
  async function users(page, as = 'resident') {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    await register(page, { name: 'Res', email: 'r@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    if (as === 'admin') { await logout(page); await login(page, 'a@x.com', 'secret1'); await waitHash(page, /^#\/map/); }
    if (as === 'none') await logout(page);
  }

  /** Fills and submits the new-report form. */
  async function fillReport(page, { desc = 'test', type = 0, photo = PHOTO } = {}) {
    await go(page, '/new');
    await page.locator('.leaflet-marker-icon').waitFor({ timeout: 8000 });
    if (photo) {
      await page.locator('input[type=file]').setInputFiles(photo);
      if (photo === PHOTO) await page.locator('img.photo').waitFor({ timeout: 5000 });
    }
    if (type !== null) await page.locator('.type-option').nth(type).click();
    if (desc) await page.locator('textarea').fill(desc);
    await page.getByRole('button', { name: 'إرسال البلاغ' }).click();
  }
  async function createReport(page, opts = {}) {
    await fillReport(page, opts);
    const diff = page.getByRole('button', { name: 'لأ، ده بلاغ مختلف' });
    await Promise.race([
      page.waitForFunction(() => /^#\/report\//.test(location.hash), null, { timeout: 8000 }),
      diff.waitFor({ timeout: 8000 }).then(() => diff.click()),
    ]).catch(() => {});
    await waitHash(page, /^#\/report\//, 'after create');
    return hash(page).split('/').pop();
  }

  /** Writes reports straight into storage (fast setup for limits/ordering). */
  async function seedReports(page, reports) {
    const d = await db(page);
    const now = Date.now();
    for (const r of reports) {
      d.reports.push({
        id: r.id, userId: r.userId ?? 'someone', type: r.type ?? 'pothole', status: r.status ?? 'new',
        description: r.description ?? r.id, imageUrl: null, lat: r.lat ?? 30.0444, lng: r.lng ?? 31.2357,
        confirmations: r.confirmations ?? 0, hidden: r.hidden ?? false,
        createdAt: r.createdAt ?? now, updatedAt: r.createdAt ?? now, resolvedAt: r.resolvedAt ?? null,
      });
    }
    await setDb(page, d);
    await page.reload();
  }
  const uid = async (page, email) => Object.values((await db(page)).users).find((u) => u.email === email)?.uid;

  return {
    BASE, KEY, PHOTO, go, hash, waitHash, toast, db, setDb, register, login, logout, asGuest, users,
    fillReport, createReport, seedReports, uid, expect,
  };
}
