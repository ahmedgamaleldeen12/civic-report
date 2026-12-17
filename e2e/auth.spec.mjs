// Authentication & authorization (login, register, guest, guards, cross-tab).
export default async function (test, h) {
  const { go, hash, waitHash, toast, db, setDb, register, login, logout, asGuest, users, createReport, expect } = h;

  // ---------- Landing & guards ----------
  await test('root lands on login screen with no app shell', async (page) => {
    await go(page, '/');
    await waitHash(page, /^#\/login/);
    expect(await page.locator('.segmented').isVisible(), 'login/register toggle missing');
    expect((await page.locator('.tabbar').count()) === 0, 'tabbar shown while logged out');
    expect((await page.locator('.appbar').count()) === 0, 'appbar shown while logged out');
  });

  await test('unknown route goes to login', async (page) => {
    await go(page, '/does-not-exist');
    await waitHash(page, /^#\/login/);
  });

  for (const path of ['/map', '/new', '/mine', '/admin', '/report/xyz']) {
    await test(`logged out: ${path} redirects to login with returnUrl`, async (page) => {
      await go(page, path);
      await waitHash(page, /^#\/login\?returnUrl=/);
      expect(decodeURIComponent(hash(page)).includes(path), `returnUrl lost: ${hash(page)}`);
    });
  }

  // ---------- Register ----------
  await test('register: mismatched passwords rejected', async (page) => {
    await register(page, { name: 'Ali', email: 'a@x.com', password: 'secret1', confirm: 'secret2' });
    expect((await toast(page)).includes('مش زي بعض'), 'no mismatch error');
    expect(!(await db(page))?.users || Object.keys((await db(page)).users).length === 0, 'user created anyway');
  });

  await test('register: store-side validation (short password / bad email / blank name)', async (page) => {
    await go(page, '/register');
    await page.evaluate(() => (document.querySelector('form').noValidate = true));
    const attempt = async (n, e, p) => {
      await page.locator('input[name=name]').fill(n);
      await page.locator('input[name=email]').fill(e);
      await page.locator('input[name=password]').fill(p);
      await page.locator('input[name=confirm]').fill(p);
      await page.getByRole('button', { name: 'اعمل الحساب' }).click();
      return toast(page);
    };
    expect((await attempt('Ali', 'a@x.com', '123')).includes('6'), 'short password accepted');
    expect((await attempt('Ali', 'not-an-email', 'secret1')).includes('الإيميل'), 'bad email accepted');
    expect((await attempt('   ', 'a@x.com', 'secret1')).includes('اسمك'), 'blank name accepted');
    expect(hash(page).startsWith('#/register'), 'navigated away on error');
  });

  await test('register: very long name is capped at 40 chars', async (page) => {
    await go(page, '/register');
    await page.evaluate(() => document.querySelector('input[name=name]').removeAttribute('maxlength'));
    await page.locator('input[name=name]').fill('ن'.repeat(200));
    await page.locator('input[name=email]').fill('a@x.com');
    await page.locator('input[name=password]').fill('secret1');
    await page.locator('input[name=confirm]').fill('secret1');
    await page.getByRole('button', { name: 'اعمل الحساب' }).click();
    await waitHash(page, /^#\/map/);
    expect(Object.values((await db(page)).users)[0].name.length === 40, 'name not capped');
  });

  await test('first account becomes admin; password not stored in clear', async (page) => {
    await register(page, { name: 'Admin', email: 'Admin@Example.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await page.locator('.tabbar a[href="#/admin"]').waitFor({ timeout: 3000 });
    const d = await db(page);
    const u = Object.values(d.users)[0];
    expect(u.role === 'admin', 'first user not admin');
    expect(u.email === 'admin@example.com', 'email not normalised');
    expect(!JSON.stringify(d).includes('secret1'), 'plaintext password in storage');
    expect(/^[0-9a-f]{64}$/.test(u.passwordHash), 'password not SHA-256 hashed');
  });

  await test('same password for two users gives different hashes (salted)', async (page) => {
    await users(page);
    const [a, b] = Object.values((await db(page)).users);
    expect(a.passwordHash !== b.passwordHash, 'hashes identical: no salt');
  });

  await test('duplicate email registration rejected (case-insensitive)', async (page) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    await register(page, { name: 'Other', email: 'A@X.com', password: 'secret2' });
    expect((await toast(page)).includes('بالفعل'), 'duplicate email accepted');
    expect(Object.keys((await db(page)).users).length === 1, 'second user stored');
  });

  // ---------- Login / session ----------
  await test('session survives reload; login & register pages bounce to map', async (page) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await page.reload();
    await waitHash(page, /^#\/map/);
    await go(page, '/login');
    await waitHash(page, /^#\/map/, 'login page while signed in');
    await go(page, '/register');
    await waitHash(page, /^#\/map/, 'register page while signed in');
  });

  await test('logout ends session; protected pages locked again', async (page) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    expect((await db(page)).session === null, 'session not cleared');
    await go(page, '/map');
    await waitHash(page, /^#\/login/);
    await page.reload();
    await waitHash(page, /^#\/login/);
  });

  await test('login: wrong password / unknown email rejected; email trimmed & case-insensitive', async (page) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    await login(page, 'a@x.com', 'wrongpw');
    expect((await toast(page)).includes('غلط'), 'wrong password accepted');
    expect(hash(page).startsWith('#/login'), 'left login page on bad password');
    await login(page, 'nobody@x.com', 'secret1');
    expect((await toast(page)).includes('غلط'), 'unknown email accepted');
    await login(page, '  A@X.COM ', 'secret1');
    await waitHash(page, /^#\/map/, 'case-insensitive login');
  });

  await test('login: password is case-sensitive', async (page) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'Secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    await login(page, 'a@x.com', 'secret1');
    expect((await toast(page)).includes('غلط'), 'password matched with different case');
  });

  await test('login button is disabled while signing in (no double submit)', async (page) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    await page.locator('input[name=email]').fill('a@x.com');
    await page.locator('input[name=password]').fill('secret1');
    const btn = page.locator('form').getByRole('button', { name: 'دخول' });
    await btn.dblclick();
    await waitHash(page, /^#\/map/);
  });

  await test('returnUrl: after login user returns to requested page', async (page) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    await go(page, '/mine');
    await waitHash(page, /^#\/login\?returnUrl=/);
    await page.locator('input[name=email]').fill('a@x.com');
    await page.locator('input[name=password]').fill('secret1');
    await page.locator('form').getByRole('button', { name: 'دخول' }).click();
    await waitHash(page, /^#\/mine/, 'returnUrl not honoured');
  });

  await test('returnUrl kept when switching login -> register', async (page) => {
    await go(page, '/mine');
    await waitHash(page, /^#\/login\?returnUrl=/);
    await page.locator('.segmented a', { hasText: 'حساب جديد' }).click();
    await waitHash(page, /^#\/register\?returnUrl=/, 'returnUrl dropped on toggle');
  });

  await test('returnUrl pointing at an auth page does not trap the user', async (page) => {
    await go(page, '/register?returnUrl=%2Flogin');
    await page.locator('input[name=name]').fill('A');
    await page.locator('input[name=email]').fill('a@x.com');
    await page.locator('input[name=password]').fill('secret1');
    await page.locator('input[name=confirm]').fill('secret1');
    await page.getByRole('button', { name: 'اعمل الحساب' }).click();
    await waitHash(page, /^#\/map/, 'stuck on auth page after login');
  });

  await test('returnUrl to an external site is not followed', async (page) => {
    await go(page, '/login?returnUrl=https:%2F%2Fevil.example');
    await page.locator('.segmented a', { hasText: 'حساب جديد' }).click();
    await page.locator('input[name=name]').fill('A');
    await page.locator('input[name=email]').fill('a@x.com');
    await page.locator('input[name=password]').fill('secret1');
    await page.locator('input[name=confirm]').fill('secret1');
    await page.getByRole('button', { name: 'اعمل الحساب' }).click();
    await page.waitForTimeout(800);
    expect(page.url().startsWith(h.BASE), `left the app: ${page.url()}`);
  });

  await test('legacy name-only session is signed out on load', async (page) => {
    await go(page, '/');
    await setDb(page, {
      users: { old: { uid: 'old', name: 'Old', role: 'admin' } }, session: 'old',
      reports: [], confirmations: [], history: [],
    });
    await page.reload();
    await waitHash(page, /^#\/login/);
    expect((await db(page)).session === null, 'legacy session kept');
  });

  await test('corrupted storage does not crash the app', async (page) => {
    await go(page, '/');
    await page.evaluate((k) => localStorage.setItem(k, '{not json'), h.KEY);
    await page.reload();
    await waitHash(page, /^#\/login/);
    await register(page, { name: 'A', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
  });

  // ---------- Roles ----------
  await test('second account is resident; cannot open /admin; no admin UI', async (page) => {
    await users(page);
    expect((await page.locator('a[href="#/admin"]').count()) === 0, 'admin link visible to resident');
    await go(page, '/admin');
    await waitHash(page, /^#\/map/, 'resident reached /admin');
  });

  // ---------- Guest ----------
  await test('guest: continue without account -> /new, limited navigation', async (page) => {
    await asGuest(page);
    await page.locator('.tabbar').waitFor({ state: 'visible', timeout: 3000 });
    expect((await page.locator('a[href="#/mine"]').count()) === 0, 'mine link visible for guest');
    expect((await page.locator('button[aria-label="خروج"]').count()) === 0, 'logout shown for guest');
    expect((await page.locator('.tabbar a[href="#/login"]').count()) === 1, 'login tab missing for guest');
    await go(page, '/mine');
    await waitHash(page, /^#\/login/, 'guest reached /mine');
    await go(page, '/admin');
    await waitHash(page, /^#\/login/, 'guest reached /admin');
    await go(page, '/map');
    await waitHash(page, /^#\/map/, 'guest blocked from map');
  });

  await test('guest mode survives reload but not a new tab', async (page, ctx) => {
    await asGuest(page);
    await page.reload();
    await waitHash(page, /^#\/new/, 'guest lost on reload');
    const p2 = await ctx.newPage();
    await p2.goto(h.BASE + '#/map');
    await waitHash(p2, /^#\/login/, 'guest leaked to new tab');
  });

  await test('guest who registers loses guest mode', async (page) => {
    await asGuest(page);
    await page.locator('.tabbar a[href="#/login"]').click();
    await waitHash(page, /^#\/login/);
    await register(page, { name: 'A', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    expect((await page.evaluate(() => sessionStorage.getItem('shar3na:guest'))) === null, 'guest flag left set');
    await logout(page);
    await go(page, '/map');
    await waitHash(page, /^#\/login/, 'still guest after logout');
  });

  await test('guest files anonymous report; cannot confirm', async (page) => {
    await asGuest(page);
    const id = await createReport(page, { desc: 'guest report' });
    const r = (await db(page)).reports.find((x) => x.id === id);
    expect(r.userId === 'anonymous', `guest report owner = ${r.userId}`);
    expect(await page.getByRole('link', { name: 'سجّل دخول عشان تأكّد' }).isVisible(), 'login-to-confirm missing');
    expect((await page.getByRole('button', { name: 'أنا كمان شايفها' }).count()) === 0, 'guest sees confirm');
    expect((await page.locator('.history').count()) === 0, 'guest sees history');
  });

  await test('guest -> login from report returns to that report', async (page) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    await page.getByRole('button', { name: 'بلّغ من غير حساب' }).click();
    const id = await createReport(page, { desc: 'guest report' });
    await page.getByRole('link', { name: 'سجّل دخول عشان تأكّد' }).click();
    await waitHash(page, /^#\/login\?returnUrl=/);
    await page.locator('input[name=email]').fill('a@x.com');
    await page.locator('input[name=password]').fill('secret1');
    await page.locator('form').getByRole('button', { name: 'دخول' }).click();
    await waitHash(page, new RegExp(`^#/report/${id}`), 'not returned to report');
  });

  await test('anonymous reports do not show up in "my reports" after registering', async (page) => {
    await asGuest(page);
    await createReport(page, { desc: 'anon one' });
    await page.locator('.tabbar a[href="#/login"]').click();
    await register(page, { name: 'A', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await go(page, '/mine');
    await page.getByText('لسه ما بلّغتش').waitFor({ timeout: 4000 });
  });

  // ---------- Cross-tab ----------
  await test('cross-tab: logout in one tab signs out the other', async (page, ctx) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    const p2 = await ctx.newPage();
    await p2.goto(h.BASE + '#/map');
    await waitHash(p2, /^#\/map/);
    await logout(p2);
    await waitHash(page, /^#\/login/, 'other tab still signed in');
  });

  await test('cross-tab: switching user in another tab updates this tab', async (page, ctx) => {
    await users(page); // resident here
    const p2 = await ctx.newPage();
    await p2.goto(h.BASE + '#/map');
    await logout(p2);
    await login(p2, 'a@x.com', 'secret1');
    await waitHash(p2, /^#\/map/);
    await page.locator('.tabbar a[href="#/admin"]').waitFor({ timeout: 3000 })
      .catch(() => { throw new Error('tab 1 still shows the old user'); });
  });

  await test('cross-tab: tab on /admin is kicked out when another tab switches to a resident', async (page, ctx) => {
    await users(page, 'admin');
    await go(page, '/admin');
    await waitHash(page, /^#\/admin/);
    const p2 = await ctx.newPage();
    await p2.goto(h.BASE + '#/map');
    await logout(p2);
    await login(p2, 'r@x.com', 'secret1');
    await waitHash(p2, /^#\/map/);
    await waitHash(page, /^#\/map/, 'tab 1 stayed on /admin as resident');
  });

  await test('cross-tab: login in another tab moves a waiting login page into the app', async (page, ctx) => {
    await register(page, { name: 'Admin', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await logout(page);
    const p2 = await ctx.newPage();
    await login(p2, 'a@x.com', 'secret1');
    await waitHash(p2, /^#\/map/);
    await waitHash(page, /^#\/map/, 'tab 1 stuck on login');
  });
}
