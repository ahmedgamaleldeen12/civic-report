// Admin: status changes, history, hide/unhide, dashboard stats, filters, ordering.
export default async function (test, h) {
  const { go, waitHash, db, logout, login, users, seedReports, uid, expect } = h;

  await test('admin changes status: saved, history recorded, resolvedAt set and cleared', async (page) => {
    await users(page, 'admin');
    await seedReports(page, [{ id: 'r1', userId: 'someone' }]);
    await go(page, '/report/r1');
    const sel = page.locator('.admin-box select');
    await sel.selectOption('in_progress');
    await page.locator('.history li').first().waitFor({ timeout: 3000 });
    await sel.selectOption('resolved');
    await page.locator('.history li').nth(1).waitFor({ timeout: 3000 });
    let d = await db(page);
    expect(d.reports[0].status === 'resolved' && d.reports[0].resolvedAt, 'resolvedAt not set');
    expect(d.history.length === 2 && d.history.every((x) => x.by === 'Admin'), 'history wrong');
    await sel.selectOption('in_progress');
    await page.locator('.history li').nth(2).waitFor({ timeout: 3000 });
    d = await db(page);
    expect(d.reports[0].resolvedAt === null, 'resolvedAt not cleared on reopen');
  });

  await test('history: owner sees it without admin name; other residents do not see it', async (page) => {
    await users(page, 'admin');
    await logout(page);
    await login(page, 'r@x.com', 'secret1');
    await waitHash(page, /^#\/map/);
    const res = await uid(page, 'r@x.com');
    await seedReports(page, [{ id: 'r1', userId: res }, { id: 'r2', userId: 'someone', lat: 31 }]);
    await logout(page);
    await login(page, 'a@x.com', 'secret1');
    await waitHash(page, /^#\/map/);
    for (const id of ['r1', 'r2']) {
      await go(page, `/report/${id}`);
      await page.locator('.admin-box select').selectOption('in_progress');
      await page.locator('.history li').first().waitFor({ timeout: 3000 });
      expect((await page.locator('.history').textContent()).includes('Admin'), 'admin does not see who changed it');
    }
    await logout(page);
    await login(page, 'r@x.com', 'secret1');
    await waitHash(page, /^#\/map/);
    await go(page, '/report/r1');
    await page.locator('.history li').first().waitFor({ timeout: 3000 });
    expect(!(await page.locator('.history').textContent()).includes('Admin'), 'owner sees admin name');
    await go(page, '/report/r2');
    await page.locator('h1').waitFor();
    await page.waitForTimeout(300);
    expect((await page.locator('.history').count()) === 0, 'non-owner resident sees history');
  });

  await test('admin hides and unhides from the dashboard', async (page) => {
    await users(page, 'admin');
    await seedReports(page, [{ id: 'r1', userId: 'someone' }]);
    await go(page, '/admin');
    const row = page.locator('tr', { hasText: 'r1' });
    await row.getByRole('button', { name: 'إخفاء' }).click();
    await row.getByRole('button', { name: 'إظهار' }).waitFor({ timeout: 3000 });
    expect((await db(page)).reports[0].hidden === true, 'not hidden');
    await row.getByRole('button', { name: 'إظهار' }).click();
    await row.getByRole('button', { name: 'إخفاء' }).waitFor({ timeout: 3000 });
    expect((await db(page)).reports[0].hidden === false, 'not unhidden');
  });

  await test('dashboard: ordered by confirmations then oldest first', async (page) => {
    await users(page, 'admin');
    const t = Date.now();
    await seedReports(page, [
      { id: 'low', confirmations: 1, createdAt: t - 1000 },
      { id: 'highNew', confirmations: 5, createdAt: t },
      { id: 'highOld', confirmations: 5, createdAt: t - 5000 },
    ]);
    await go(page, '/admin');
    await page.locator('.admin-table tbody tr').nth(2).waitFor({ timeout: 3000 });
    const rows = await page.locator('.admin-table tbody tr').allTextContents();
    const order = rows.map((r) => ['highOld', 'highNew', 'low'].find((id) => r.includes(id)));
    expect(order.join() === 'highOld,highNew,low', `order: ${order.join()}`);
  });

  await test('dashboard: stats (total, resolved %, avg days, hidden)', async (page) => {
    await users(page, 'admin');
    const t = Date.now();
    await seedReports(page, [
      { id: 'a', status: 'resolved', createdAt: t - 4 * 86400e3, resolvedAt: t - 2 * 86400e3 },
      { id: 'b', status: 'new' },
      { id: 'c', status: 'new', hidden: true },
      { id: 'd', status: 'in_progress' },
    ]);
    await go(page, '/admin');
    const stats = (await page.locator('.stats').innerText()).replace(/\s+/g, ' ');
    for (const want of ['4 بلاغ', '25%', '2.0', '1 مخفي']) {
      expect(stats.includes(want), `stats "${stats}" missing "${want}"`);
    }
  });

  await test('dashboard: filter by status and hidden-only', async (page) => {
    await users(page, 'admin');
    await seedReports(page, [
      { id: 'n1', status: 'new' }, { id: 'n2', status: 'new', hidden: true }, { id: 'p1', status: 'in_progress' },
    ]);
    await go(page, '/admin');
    const rows = page.locator('.admin-table tbody tr');
    await rows.nth(2).waitFor({ timeout: 3000 });
    await page.locator('.filters select').selectOption('new');
    await page.waitForFunction(() => document.querySelectorAll('.admin-table tbody tr').length === 2);
    await page.locator('.filters input[type=checkbox]').check();
    await page.waitForFunction(() => document.querySelectorAll('.admin-table tbody tr').length === 1);
    expect((await rows.first().textContent()).includes('n2'), 'wrong hidden row');
  });

  await test('dashboard: empty state', async (page) => {
    await users(page, 'admin');
    await go(page, '/admin');
    await page.getByText('مفيش بلاغات').waitFor({ timeout: 3000 });
  });

  await test('admin status change from the dashboard table', async (page) => {
    await users(page, 'admin');
    await seedReports(page, [{ id: 'r1' }]);
    await go(page, '/admin');
    await page.locator('tr', { hasText: 'r1' }).locator('select').selectOption('resolved');
    await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).reports[0].status === 'resolved', h.KEY, { timeout: 3000 });
  });
}
