// "About the project" page: open to everyone (judges can read it without logging in).
export default async function (test, h) {
  const { go, waitHash, register, logout, asGuest, expect } = h;

  await test('about: opens without logging in, from the login screen', async (page) => {
    await go(page, '/login');
    await page.getByRole('link', { name: 'عن المشروع' }).click();
    await waitHash(page, /^#\/about/);
    for (const text of ['الفكرة', 'المشكلة', 'إزاي بيشتغل', 'مجال المسابقة', 'الأدوات ولغات البرمجة', 'المصادر وحقوق الملكية']) {
      await page.getByRole('heading', { name: text }).waitFor({ timeout: 3000 });
    }
  });

  await test('about: discloses AI assistance and map/library credits', async (page) => {
    await go(page, '/about');
    const body = await page.locator('article').innerText();
    for (const want of ['الذكاء الاصطناعي', 'OpenStreetMap', 'Leaflet', 'CREDITS.md']) {
      expect(body.includes(want), `missing "${want}"`);
    }
  });

  await test('about: "try the app" leads to the login screen when logged out', async (page) => {
    await go(page, '/about');
    await page.getByRole('link', { name: 'جرّب التطبيق' }).click();
    await waitHash(page, /^#\/login/);
  });

  await test('about: reachable from the header when signed in or as guest', async (page) => {
    await asGuest(page);
    await page.locator('a[aria-label="عن المشروع"]').click();
    await waitHash(page, /^#\/about/);
    await page.getByRole('link', { name: 'افتح الخريطة' }).click();
    await waitHash(page, /^#\/map/);
  });

  await test('about: logging out in another tab does not kick you off the about page', async (page, ctx) => {
    await register(page, { name: 'A', email: 'a@x.com', password: 'secret1' });
    await waitHash(page, /^#\/map/);
    await go(page, '/about');
    const p2 = await ctx.newPage();
    await p2.goto(h.BASE + '#/map');
    await logout(p2);
    await page.waitForTimeout(500);
    await waitHash(page, /^#\/about/, 'kicked off about page');
  });
}
