// اختبارات للدوال البسيطة في src/app/core/utils.ts
// دي أسهل اختبارات تبدأ بيها: كل اختبار بيدّي الدالة مدخلات، ويتأكد إن الناتج هو اللي متوقعينه.
// التشغيل: npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// بنحوّل ملف TypeScript لـ JavaScript عشان Node يقدر يشغّله
const out = await build({
  entryPoints: [fileURLToPath(new URL('../src/app/core/utils.ts', import.meta.url))],
  bundle: true, write: false, format: 'esm', platform: 'neutral', logLevel: 'silent',
});
const { distanceMeters, findDuplicate, byPriority, escapeHtml } = await import(
  'data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64')
);

// بلاغ تجريبي: نغيّر بس الحاجات اللي محتاجينها في كل اختبار
const report = (changes) => ({
  id: 'r', userId: 'u', type: 'pothole', status: 'new', description: '', imageUrl: null,
  lat: 30, lng: 31, confirmations: 0, hidden: false, createdAt: 0, updatedAt: 0, ...changes,
});

// ---------- distanceMeters: المسافة بين نقطتين ----------
test('المسافة بين نفس النقطة = صفر', () => {
  assert.equal(distanceMeters(30, 31, 30, 31), 0);
});

test('درجة عرض واحدة حوالي 111 كيلومتر', () => {
  const d = distanceMeters(30, 31, 31, 31);
  assert.ok(d > 110_000 && d < 112_000, `طلعت ${d}`);
});

test('المسافة واحدة في الاتجاهين', () => {
  assert.equal(distanceMeters(30, 31, 30.01, 31.02), distanceMeters(30.01, 31.02, 30, 31));
});

// ---------- findDuplicate: هل فيه بلاغ مشابه قريب؟ ----------
const here = { type: 'pothole', lat: 30, lng: 31 };

test('بلاغ من نفس النوع على بُعد 20 متر = مكرر', () => {
  const near = report({ id: 'near', lat: 30.00018 }); // حوالي 20 متر شمال
  assert.equal(findDuplicate([near], here)?.report.id, 'near');
});

test('بلاغ على بُعد 100 متر = مش مكرر', () => {
  const far = report({ lat: 30.0009 }); // حوالي 100 متر
  assert.equal(findDuplicate([far], here), null);
});

test('نوع مختلف أو محلول أو مخفي = مش مكرر', () => {
  const list = [
    report({ type: 'garbage' }),
    report({ status: 'resolved' }),
    report({ hidden: true }),
  ];
  assert.equal(findDuplicate(list, here), null);
});

test('لو فيه أكتر من بلاغ قريب، بنختار الأقرب', () => {
  const list = [report({ id: 'farther', lat: 30.0003 }), report({ id: 'closer', lat: 30.0001 })];
  assert.equal(findDuplicate(list, here).report.id, 'closer');
});

// ---------- byPriority: ترتيب لوحة المشرف ----------
test('الأكتر تأكيدات الأول، ولو متساويين الأقدم الأول', () => {
  const list = [
    report({ id: 'few', confirmations: 1, createdAt: 1 }),
    report({ id: 'manyNew', confirmations: 5, createdAt: 9 }),
    report({ id: 'manyOld', confirmations: 5, createdAt: 2 }),
  ];
  assert.deepEqual(list.sort(byPriority).map((r) => r.id), ['manyOld', 'manyNew', 'few']);
});

// ---------- escapeHtml: حماية من إن حد يكتب كود جوّه النص ----------
test('escapeHtml بيحوّل علامات HTML لنص عادي', () => {
  assert.equal(escapeHtml('<b>"hi"</b>'), '&lt;b&gt;&quot;hi&quot;&lt;/b&gt;');
});
