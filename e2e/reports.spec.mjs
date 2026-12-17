// Reports: create, validate, duplicates, limits, confirmations, visibility, my reports, map.
export default async function (test, h) {
  const {
    go, waitHash, toast, db, register, logout, login, asGuest, users, fillReport, createReport, seedReports, uid,
    expect,
  } = h;
  const here = { lat: 30.0444, lng: 31.2357 }; // map default centre = where the pin starts

  // ---------- Create & validate ----------
  await test('create report: saved with photo, type, description; shows on its page', async (page) => {
    await register(page, { name: 'A', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    const id = await createReport(page, { desc: 'حفرة قدام البيت', type: 0 });
    const r = (await db(page)).reports.find((x) => x.id === id);
    expect(r.type === 'pothole' && r.status === 'new' && r.confirmations === 0, 'wrong initial state');
    expect(r.imageUrl?.startsWith('data:image/jpeg'), 'photo not stored as JPEG');
    expect(r.userId === (await uid(page, 'a@x.com')), 'wrong owner');
    await page.getByText('حفرة قدام البيت').waitFor({ timeout: 3000 });
    await page.getByText('ده بلاغك').waitFor({ timeout: 3000 });
  });

  await test('create report: photo is required', async (page) => {
    await asGuest(page);
    await fillReport(page, { photo: null });
    expect((await toast(page)).includes('صوّر'), 'no photo error');
    expect((await db(page)).reports.length === 0, 'report saved without photo');
  });

  await test('create report: type is required', async (page) => {
    await asGuest(page);
    await fillReport(page, { type: null });
    expect((await toast(page)).includes('نوع'), 'no type error');
    expect((await db(page)).reports.length === 0, 'report saved without type');
  });

  await test('create report: non-image file rejected', async (page) => {
    await asGuest(page);
    await go(page, '/new');
    await page.locator('input[type=file]').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
    expect((await toast(page)).includes('صورة'), 'text file accepted as photo');
  });

  await test('create report: broken image rejected with a clear message', async (page) => {
    await asGuest(page);
    await go(page, '/new');
    await page.locator('input[type=file]').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nope') });
    expect((await toast(page)).includes('الصورة'), 'corrupt image accepted');
  });

  await test('create report: description capped at 200 chars even if the form limit is bypassed', async (page) => {
    await asGuest(page);
    await go(page, '/new');
    await page.locator('.leaflet-marker-icon').waitFor({ timeout: 8000 });
    await page.evaluate(() => document.querySelector('textarea').removeAttribute('maxlength'));
    const id = await createReport(page, { desc: 'x'.repeat(500) });
    const r = (await db(page)).reports.find((x) => x.id === id);
    expect(r.description.length === 200, `description length ${r.description.length}`);
  });

  await test('create report: description shown as text, not HTML (XSS)', async (page) => {
    await asGuest(page);
    let dialog = false;
    page.on('dialog', (d) => { dialog = true; d.dismiss(); });
    const payload = '<img src=x onerror="alert(1)"><b id="pwn">bold</b>';
    await createReport(page, { desc: payload });
    await page.getByText(payload).waitFor({ timeout: 3000 });
    expect((await page.locator('#pwn').count()) === 0, 'HTML injected into page');
    expect(!dialog, 'script executed');
  });

  await test('user name with HTML is rendered as text', async (page) => {
    let dialog = false;
    page.on('dialog', (d) => { dialog = true; d.dismiss(); });
    await register(page, { name: '<img src=x onerror=alert(1)>', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    const id = await createReport(page);
    await page.locator('.admin-box select').selectOption('in_progress');
    await page.locator('.history').waitFor({ timeout: 3000 });
    expect(!dialog, 'script executed from user name');
    expect(id, 'no report');
  });

  // ---------- Daily limit ----------
  await test('daily limit: 6th report today is refused for a user', async (page) => {
    await register(page, { name: 'A', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    const me = await uid(page, 'a@x.com');
    await seedReports(page, [1, 2, 3, 4, 5].map((i) => ({ id: `t${i}`, userId: me, lat: 31 + i, lng: 30 })));
    await fillReport(page);
    expect((await toast(page)).includes('للحد اليومي'), 'limit not enforced');
    expect((await db(page)).reports.length === 5, 'sixth report saved');
  });

  await test('daily limit: reports from yesterday do not count', async (page) => {
    await register(page, { name: 'A', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    const me = await uid(page, 'a@x.com');
    const yesterday = Date.now() - 26 * 3600e3;
    await seedReports(page, [1, 2, 3, 4, 5].map((i) => ({ id: `y${i}`, userId: me, createdAt: yesterday, lat: 31 + i })));
    await createReport(page);
  });

  await test('daily limit: other users\' reports do not count against me', async (page) => {
    await register(page, { name: 'A', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await seedReports(page, [1, 2, 3, 4, 5].map((i) => ({ id: `o${i}`, userId: 'someone', lat: 31 + i })));
    await createReport(page);
  });

  await test('daily limit applies to guests too', async (page) => {
    await asGuest(page);
    await seedReports(page, [1, 2, 3, 4, 5].map((i) => ({ id: `g${i}`, userId: 'anonymous', lat: 31 + i })));
    await fillReport(page);
    { const t = await toast(page); expect(t.includes('للحد اليومي'), 'guest limit not enforced: ' + t); }
  });

  // ---------- Duplicates ----------
  await test('duplicate nearby (same type): offers to confirm instead, and confirming works', async (page) => {
    await users(page);
    await seedReports(page, [{ id: 'near', type: 'pothole', ...here, userId: 'someone' }]);
    await fillReport(page, { type: 0 });
    await page.getByText('فيه بلاغ مشابه').waitFor({ timeout: 4000 });
    await page.getByRole('button', { name: 'تأكّد عليه بدل بلاغ جديد' }).click();
    await waitHash(page, /^#\/report\/near/);
    const d = await db(page);
    expect(d.reports.find((r) => r.id === 'near').confirmations === 1, 'not confirmed');
    expect(d.reports.length === 1, 'new report created anyway');
  });

  await test('duplicate: "different report" files a new one', async (page) => {
    await users(page);
    await seedReports(page, [{ id: 'near', type: 'pothole', ...here }]);
    await createReport(page, { type: 0 });
    expect((await db(page)).reports.length === 2, 'second report not saved');
  });

  await test('duplicate: different type nearby is not a duplicate', async (page) => {
    await users(page);
    await seedReports(page, [{ id: 'near', type: 'garbage', ...here }]);
    await fillReport(page, { type: 0 });
    await waitHash(page, /^#\/report\//, 'flagged a different type as duplicate');
  });

  await test('duplicate: resolved and hidden reports are ignored', async (page) => {
    await users(page);
    await seedReports(page, [
      { id: 'done', type: 'pothole', status: 'resolved', ...here },
      { id: 'gone', type: 'pothole', hidden: true, ...here },
    ]);
    await fillReport(page, { type: 0 });
    await waitHash(page, /^#\/report\//, 'resolved/hidden report flagged as duplicate');
  });

  await test('duplicate of my own report: offers to open it, not confirm', async (page) => {
    await users(page);
    const me = await uid(page, 'r@x.com');
    await seedReports(page, [{ id: 'mine', type: 'pothole', userId: me, ...here }]);
    await fillReport(page, { type: 0 });
    await page.getByRole('link', { name: 'ده بلاغك، افتحه' }).waitFor({ timeout: 4000 });
    expect((await page.getByRole('button', { name: 'تأكّد عليه بدل بلاغ جديد' }).count()) === 0, 'offered self-confirm');
  });

  await test('duplicate as guest: offers to open it, not confirm', async (page) => {
    await asGuest(page);
    await seedReports(page, [{ id: 'near', type: 'pothole', ...here }]);
    await fillReport(page, { type: 0 });
    await page.getByRole('link', { name: 'افتح البلاغ ده' }).waitFor({ timeout: 4000 });
  });

  // ---------- Confirmations ----------
  await test('confirm: once per user, persisted, count goes up', async (page) => {
    await users(page);
    await seedReports(page, [{ id: 'r1', userId: 'someone' }]);
    await go(page, '/report/r1');
    await page.getByRole('button', { name: 'أنا كمان شايفها' }).click();
    await page.getByRole('button', { name: 'أكّدت عليه' }).waitFor({ timeout: 3000 });
    await page.reload();
    await page.getByRole('button', { name: 'أكّدت عليه' }).waitFor({ timeout: 3000 });
    const d = await db(page);
    expect(d.reports[0].confirmations === 1 && d.confirmations.length === 1, 'count wrong');
  });

  await test('confirm: 3rd confirmation auto-promotes new -> confirmed', async (page) => {
    await users(page);
    await seedReports(page, [{ id: 'r1', userId: 'someone', confirmations: 2 }]);
    await go(page, '/report/r1');
    await page.getByRole('button', { name: 'أنا كمان شايفها' }).click();
    await page.getByRole('button', { name: 'أكّدت عليه' }).waitFor({ timeout: 3000 });
    const r = (await db(page)).reports[0];
    expect(r.confirmations === 3 && r.status === 'confirmed', `status=${r.status} confirmations=${r.confirmations}`);
  });

  await test('confirm: in-progress report stays in progress after more confirmations', async (page) => {
    await users(page);
    await seedReports(page, [{ id: 'r1', userId: 'someone', status: 'in_progress', confirmations: 5 }]);
    await go(page, '/report/r1');
    await page.getByRole('button', { name: 'أنا كمان شايفها' }).click();
    await page.getByRole('button', { name: 'أكّدت عليه' }).waitFor({ timeout: 3000 });
    expect((await db(page)).reports[0].status === 'in_progress', 'status regressed');
  });

  await test('confirm: not offered on resolved reports', async (page) => {
    await users(page);
    await seedReports(page, [{ id: 'r1', userId: 'someone', status: 'resolved' }]);
    await go(page, '/report/r1');
    await page.locator('h1').waitFor();
    expect((await page.getByRole('button', { name: 'أنا كمان شايفها' }).count()) === 0, 'confirm on resolved');
  });

  await test('confirm: two users each count once', async (page) => {
    await users(page, 'admin');
    await seedReports(page, [{ id: 'r1', userId: 'someone' }]);
    await go(page, '/report/r1');
    await page.getByRole('button', { name: 'أنا كمان شايفها' }).click();
    await page.getByRole('button', { name: 'أكّدت عليه' }).waitFor({ timeout: 3000 });
    await logout(page);
    await login(page, 'r@x.com', 'secret1');
    await waitHash(page, /^#\/map/);
    await go(page, '/report/r1');
    await page.getByRole('button', { name: 'أنا كمان شايفها' }).click();
    await page.getByRole('button', { name: 'أكّدت عليه' }).waitFor({ timeout: 3000 });
    expect((await db(page)).reports[0].confirmations === 2, 'count wrong');
  });

  // ---------- Viewing ----------
  await test('unknown report id shows "not available"', async (page) => {
    await users(page);
    await go(page, '/report/nope');
    await page.getByText('البلاغ ده مش متاح').waitFor({ timeout: 3000 });
  });

  await test('hidden report: invisible to residents and guests, visible to admin', async (page) => {
    await users(page, 'admin');
    await seedReports(page, [{ id: 'hid', userId: 'someone', hidden: true, description: 'secret text' }]);
    await go(page, '/report/hid');
    await page.getByText('secret text').waitFor({ timeout: 3000 });
    await logout(page);
    await login(page, 'r@x.com', 'secret1');
    await waitHash(page, /^#\/map/);
    await go(page, '/report/hid');
    await page.getByText('البلاغ ده مش متاح').waitFor({ timeout: 3000 });
    await logout(page);
    await page.getByRole('button', { name: 'بلّغ من غير حساب' }).click();
    await go(page, '/report/hid');
    await page.getByText('البلاغ ده مش متاح').waitFor({ timeout: 3000 });
  });

  await test('hidden report: owner can still open it and sees it in "my reports"', async (page) => {
    await users(page);
    const me = await uid(page, 'r@x.com');
    await seedReports(page, [{ id: 'hid', userId: me, hidden: true, description: 'mine hidden' }]);
    await go(page, '/report/hid');
    await page.getByText('mine hidden').waitFor({ timeout: 3000 });
    await go(page, '/mine');
    await page.getByText('mine hidden').waitFor({ timeout: 3000 });
  });

  await test('my reports: lists only my reports, newest first', async (page) => {
    await users(page);
    const me = await uid(page, 'r@x.com');
    const t = Date.now();
    await seedReports(page, [
      { id: 'old', userId: me, description: 'mine old', createdAt: t - 3600e3 },
      { id: 'new', userId: me, description: 'mine new', createdAt: t },
      { id: 'theirs', userId: 'someone', description: 'not mine' },
      { id: 'anon', userId: 'anonymous', description: 'anon' },
    ]);
    await go(page, '/mine');
    await page.getByText('mine new').waitFor({ timeout: 3000 });
    const rows = await page.locator('.report-row').allTextContents();
    expect(rows.length === 2, `expected 2 rows, got ${rows.length}`);
    expect(rows[0].includes('mine new') && rows[1].includes('mine old'), 'wrong order');
  });

  await test('my reports: empty state', async (page) => {
    await users(page);
    await go(page, '/mine');
    await page.getByText('لسه ما بلّغتش').waitFor({ timeout: 3000 });
  });

  await test('map: counts public reports and filters by type/status', async (page) => {
    await users(page);
    await seedReports(page, [
      { id: 'a', type: 'pothole', status: 'new' },
      { id: 'b', type: 'garbage', status: 'new', lat: 30.05 },
      { id: 'c', type: 'garbage', status: 'resolved', lat: 30.06 },
      { id: 'd', type: 'pothole', hidden: true, lat: 30.07 },
    ]);
    await go(page, '/map');
    const pill = page.locator('.count-pill');
    await pill.filter({ hasText: '3' }).waitFor({ timeout: 3000 }).catch(async () => {
      throw new Error(`count shows "${await pill.textContent()}", hidden report counted?`);
    });
    await page.locator('select[aria-label="النوع"]').selectOption('garbage');
    await pill.filter({ hasText: '2' }).waitFor({ timeout: 2000 });
    await page.locator('.filters select[aria-label="الحالة"]').selectOption('resolved');
    await pill.filter({ hasText: '1' }).waitFor({ timeout: 2000 });
    expect((await page.locator('path.leaflet-interactive').count()) === 1, 'markers do not match filter');
  });

  await test('map updates live when a report is added in another tab', async (page, ctx) => {
    await users(page);
    await go(page, '/map');
    const pill = page.locator('.count-pill');
    await pill.filter({ hasText: '0' }).waitFor({ timeout: 3000 });
    const p2 = await ctx.newPage();
    await p2.goto(h.BASE + '#/map');
    await createReport(p2);
    await pill.filter({ hasText: '1' }).waitFor({ timeout: 3000 })
      .catch(() => { throw new Error('map did not update from other tab'); });
  });

  await test('storage full: friendly error, nothing half-saved', async (page) => {
    await users(page);
    await page.evaluate(() => {
      // fill the rest of localStorage so the next write fails
      // fill every last byte: big chunks first, then smaller ones
      let i = 0;
      for (let size = 1 << 20; size >= 1; size >>= 1) {
        const chunk = 'x'.repeat(size);
        while (true) {
          try { localStorage.setItem('filler' + i++, chunk); } catch { break; }
        }
      }
    });
    await fillReport(page);
    { const t = await toast(page); expect(t.includes('مساحة التخزين'), 'no storage-full message: ' + t); }
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('filler')).forEach((k) => localStorage.removeItem(k)));
    expect((await db(page)).reports.length === 0, 'report half-saved');
  });
}
