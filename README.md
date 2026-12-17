# شارعنا (Shar3na)

**بلّغ عن مشكلة في شارعك.**

تطبيق **Angular** بيشتغل كويب (PWA) وكتطبيق موبايل حقيقي على Android وiOS عن طريق **Capacitor**. المستخدم بيصوّر مشكلة في الشارع، زي حفرة أو زبالة أو عمود نور واقع، فتظهر على الخريطة، والجيران يأكّدوا عليها. اتبنى على حسب ملف تحليل الأعمال.

## المسابقة

- **المجال:** المدن الذكية والخدمات الرقمية (المجال 8)، وبيخدم كمان الاستدامة (5) والسلامة العامة (6).
- **التجربة من غير كلمة سر:** "بلّغ من غير حساب" على شاشة البداية. وصفحة **عن المشروع** (`#/about`) مفتوحة للكل.
- **ملفات التسليم** في [`docs/`](docs/): ملف التسليم [submission.md](docs/submission.md) (يتحوّل لـ Word أو PDF)، و[سكريبت الفيديو](docs/video-script.md)، و[شرح طريقة العمل](docs/how-it-works.md).
- **المصادر واستخدام الذكاء الاصطناعي:** [CREDITS.md](CREDITS.md).
- **اسمك وسنّك ودورك:** عدّلهم في `PROJECT` في `src/app/core/brand.ts`.
- **المشروع معمول لمتسابق عنده 12 سنة بمساعدة الذكاء الاصطناعي.** ابدأ بـ [docs/README.md](docs/README.md): فيه شرح بسيط، ومفاهيم البرمجة، و[مهام](docs/my-tasks.md) تعملها بإيدك، و[يومية الذكاء الاصطناعي](docs/ai-journal.md).

## التشغيل

```bash
npm install
npm start          # ng serve على http://localhost:4200
```

افتح الرابط اللي هيظهر. كل البيانات (المستخدمين والبلاغات والصور) بتتحفظ في **localStorage** على نفس الجهاز، ومفيش سيرفر. أول شاشة هي الدخول / الحساب الجديد (إيميل وكلمة سر). **أول حساب يتعمل على الجهاز بيبقى المشرف**، والباقي سكان عاديين. وممكن تضغط **"بلّغ من غير حساب"**: الزائر يشوف الخريطة ويبلّغ، والبلاغ بيتسجّل مجهول (من غير صاحب)، بس ميقدرش يأكّد على بلاغات ومعندوش "بلاغاتي".

> الكاميرا والـ GPS على الموبايل محتاجين HTTPS. للتجربة من متصفح الموبايل استخدم `npm start` على نفس الشبكة مع نفق HTTPS (زي `ngrok`)، أو ارفع نسخة الويب (شوف "نسخة الويب" تحت).

## الاختبارات

```bash
npm test            # الاتنين
npm run test:unit   # قواعد التخزين والصلاحيات (test/store.test.mjs)، سريعة ومن غير متصفح
npm run test:e2e    # build + اختبارات في Chrome بحجم موبايل (e2e/)
```

- محتاج Node بنفس النسخة اللي Angular CLI بيطلبها (22.22 أو أحدث)، و**Google Chrome** متسطّب.
- `ONLY="جزء من اسم الاختبار" node e2e/run.mjs` يشغّل اختبارات معيّنة، و`DEBUG=1` بيحفظ screenshot لأي اختبار فشل.
- الاختبارات بتغطي: الدخول والحساب الجديد والزائر وحماية الصفحات والتابات المتعددة، وإنشاء البلاغات والحد اليومي والتكرار والتأكيدات والبلاغات المخفية، ولوحة المشرف.

## تطبيق الموبايل (Capacitor)

المشاريع الأصلية موجودة في `android/` و`ios/`. على الموبايل التطبيق بيستخدم كاميرا الجهاز (`@capacitor/camera`) والـ GPS (`@capacitor/geolocation`)، وعلى الويب بيرجع لـ input الصور و`navigator.geolocation`.

```bash
npm run android    # build + cap sync + يفتح Android Studio
npm run ios        # build + cap sync + يفتح Xcode
npm run cap:sync   # build + نسخ الملفات للمشروعين من غير ما يفتحهم
```

- **Android:** محتاج Android Studio (فيه الـ SDK وJDK 21). الصلاحيات (الكاميرا والموقع) متضافة في `android/app/src/main/AndroidManifest.xml`.
- **iOS:** محتاج Xcode. المكتبات بتتحمّل بـ Swift Package Manager، فمش محتاج CocoaPods. رسايل طلب الصلاحيات في `ios/App/App/Info.plist`.
- بعد أي تعديل في الكود شغّل `npm run cap:sync` (أو `npm run android` / `ios`) عشان النسخة الجديدة توصل للتطبيق.
- اسم التطبيق (شارعنا) والـ `appId` (`com.shar3na.app`) في `capacitor.config.ts`. الأيقونة وشاشة البداية بتتولّد من `assets/` (شوف `DESIGN.md`).

### نسخة الويب

`npm run build` بيطلّع الموقع في `dist/shar3na/browser/`. ارفعه على أي استضافة static مجانية زي **Cloudflare Pages** أو **Netlify** أو **GitHub Pages**. الروابط بـ `#/` فمش محتاج أي إعدادات redirect.

**GitHub Pages (رابط مجاني من غير كلمة سر):** الملف `.github/workflows/deploy-pages.yml` بيبني وينشر مع كل push على `main`.
فعّله مرة واحدة من **Settings ← Pages ← Source: GitHub Actions**، وهيبقى الرابط `https://<user>.github.io/civic-report/`.
التطبيق بيستخدم مسارات نسبية (`<base href="./">`)، فبيشتغل من أي فولدر.

## اللي اتنفّذ من تحليل الأعمال

| المتطلب | مكانه في الكود |
| --- | --- |
| دخول وحساب جديد (إيميل وكلمة سر) | `pages/login-page.ts` + `core/store/local-store.ts`: `signIn` و`signUp` |
| بلاغ بصورة ونوع ووصف وموقع GPS، والدبوس يتحرك | `pages/new-report-page.ts` |
| تصوير بكاميرا الموبايل وتحديد الموقع | `core/native.ts` (Capacitor) |
| ضغط الصورة لأقل من 500 كيلوبايت | `core/image.ts` |
| الخريطة بألوان الأنواع وفلتر بالنوع والحالة | `pages/map-page.ts` (Leaflet + OpenStreetMap) |
| "أنا كمان شايفها": مرة واحدة، ومش على بلاغك | `confirmReport` في `local-store.ts` |
| يبقى "مؤكَّد" تلقائي عند 3 تأكيدات | `confirmReport` + `AUTO_CONFIRM_THRESHOLD` |
| اقتراح التأكيد لو فيه بلاغ مشابه في نطاق 50 متر | `core/utils.ts` ← `findDuplicate` |
| حد 5 بلاغات في اليوم | `countMyReportsToday` |
| بلاغاتي | `pages/mine-page.ts` |
| لوحة المشرف: ترتيب بالأولوية، تغيير الحالة، إخفاء، إحصائيات | `pages/admin-page.ts` + `setStatus` و`setHidden` |
| حماية الصفحات (لازم دخول / مشرف بس) | `core/guards.ts` |
| سجل تغييرات الحالة | `history` في localStorage |
| الخريطة بتتحدّث لوحدها | حدث `storage` بين التابات |
| الخصوصية: اسم المبلّغ مش ظاهر، وموقع المستخدم مش متخزّن | الواجهة بتعرض موقع المشكلة بس |
| عربي RTL، وأزرار كبيرة، ووضع غامق | `src/design/` (شوف `DESIGN.md`) |

الأرقام موجودة في `src/app/core/constants.ts`.

## هيكل الكود

- `src/app/core/`: الأنواع (`models.ts`) والثوابت والأدوات، و`app-state.ts` (المستخدم والبلاغات كـ signals)
- `src/app/core/store/local-store.ts`: التخزين في localStorage، وبيطبّق الواجهة `Store`
- `src/app/pages/`: صفحة لكل route (`#/login` و`#/register` و`#/map` و`#/new` و`#/report/:id` و`#/mine` و`#/admin`)
- `src/app/shared/ui.ts`: شارة الحالة وشارة النوع والصورة. و`shared/icon.ts`: الأيقونات واللوجو
- `src/design/`: نظام التصميم (tokens وlayout وcomponents). التفاصيل في [DESIGN.md](DESIGN.md)

## هيكل البيانات (localStorage)

كل البيانات في مفتاح واحد `shar3na:v1`:

- `users`: `uid` و`name` و`email` و`role` (resident / admin)، وكلمة السر متخزّنة كـ hash (SHA-256 مع salt)
- `session`: الـ id بتاع المستخدم اللي داخل
- `reports`: `userId` و`type` و`description` و`imageUrl` (الصورة كـ data URL) و`lat` و`lng` و`status` و`confirmations` و`hidden` و`createdAt` و`updatedAt` و`resolvedAt`
- `confirmations`: `reportId` و`userId`، فمينفعش تأكيد مرتين
- `history`: سجل تغييرات الحالة

## ملاحظات

- البيانات **مش متشاركة** بين الأجهزة، ولو المستخدم مسح بيانات المتصفح بتضيع. وlocalStorage حجمه حوالي 5 ميجا، يعني من 7 بلاغات بصورة كبيرة لحد عشرات البلاغات، على حسب حجم الصور (الصورة لحد 500 كيلوبايت).
- **الخريطة** بتحمّل لحد 2000 بلاغ. لو البلاغات زادت عن كده، فلتر بالمنطقة الظاهرة على الخريطة.
