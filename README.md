# شارعنا (Shar3na)

**بلّغ عن مشكلة في شارعك.**

تطبيق **Angular** بيشتغل كويب (PWA) وكتطبيق موبايل حقيقي على Android وiOS عن طريق **Capacitor**. المستخدم بيصوّر مشكلة في الشارع، زي حفرة أو زبالة أو عمود نور واقع، فتظهر على الخريطة، والجيران يأكّدوا عليها. اتبنى على حسب ملف تحليل الأعمال.

## التشغيل بسرعة (وضع التجربة)

```bash
npm install
npm start          # ng serve على http://localhost:4200
```

افتح الرابط اللي هيظهر. لو `src/app/core/config.ts` فاضي، التطبيق بيشتغل في **وضع التجربة**: البيانات بتتحفظ في المتصفح بس، وفيه 4 بلاغات تجريبية حوالين القاهرة. عشان تجرّب لوحة المشرف، علّم على "ادخل كمشرف" وإنت بتسجّل دخول.

> الكاميرا والـ GPS على الموبايل محتاجين HTTPS. للتجربة من متصفح الموبايل استخدم `npm start` على نفس الشبكة مع نفق HTTPS (زي `ngrok`)، أو ارفع نسخة الويب (شوف "نسخة الويب" تحت).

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

## التشغيل بجد على Supabase (مجاني)

الباك إند **Supabase**: تسجيل دخول، وقاعدة بيانات Postgres، وتخزين الصور، وتحديث لايف. الخطة المجانية كفاية من غير كارت: 500 ميجا داتا، و1 جيجا صور (حوالي 2000 بلاغ بصورة)، و50 ألف مستخدم في الشهر.

1. اعمل حساب ومشروع على [supabase.com](https://supabase.com/dashboard). اختار منطقة قريبة (زي Frankfurt).
2. اربط المشروع وارفع قاعدة البيانات (الجداول والصلاحيات وbucket الصور كلهم في migration واحد):
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>   # من رابط المشروع
   npx supabase db push                            # بيطبّق supabase/migrations/
   ```
   أو من غير CLI: افتح **SQL Editor** في الداشبورد، والزق محتوى `supabase/migrations/20261217000000_init.sql`، واضغط Run.
3. من **Project Settings ← API** انسخ الـ **Project URL** والـ **anon / publishable key** في `src/app/core/config.ts`. نفس الإعدادات بتشتغل على الويب وعلى الموبايل.
4. **تأكيد الإيميل:** Supabase بيطلب تأكيد الإيميل افتراضيًا. التطبيق بيقول للمستخدم يفتح الإيميل وبعدين يسجّل دخول.
   - لو عندك نسخة ويب، حط رابطها في `siteUrl` في `config.ts`، وفي **Authentication ← URL Configuration**.
   - للتجربة السريعة ممكن تقفل **Confirm email** من **Authentication ← Sign In / Providers ← Email**.
5. **تعيين مشرف:** بعد ما الشخص يعمل حساب، افتح **SQL Editor** وشغّل:
   ```sql
   update profiles set role = 'admin'
   where id = (select id from auth.users where email = 'admin@example.com');
   ```
   والمشرف يخرج ويدخل تاني.

> **مهم في الخطة المجانية:** المشروع **بيتوقف لو مفيش أي نشاط لمدة 7 أيام**، وبترجّعه من الداشبورد بضغطة (الداتا مبتتمسحش). ومفيش نسخ احتياطي تلقائي، فاعمل `npx supabase db dump` كل فترة.

### التجربة على جهازك (Supabase محلي)

محتاج Docker:
```bash
npx supabase start     # بيشغّل Supabase كامل على جهازك ويطبّق الـ migration
```
حط الـ `API_URL` والـ `PUBLISHABLE_KEY` اللي بيطبعهم في `config.ts`. و`npx supabase stop` لما تخلّص.

### نسخة الويب

`npm run build` بيطلّع الموقع في `dist/shar3na/browser/`. ارفعه على أي استضافة static مجانية زي **Cloudflare Pages** أو **Netlify** أو **GitHub Pages**. الروابط بـ `#/` فمش محتاج أي إعدادات redirect.

## اللي اتنفّذ من تحليل الأعمال

| المتطلب | مكانه في الكود |
| --- | --- |
| تسجيل دخول (إيميل) | `core/store/supabase-store.ts`: `signIn` و`signUp` |
| بلاغ بصورة ونوع ووصف وموقع GPS، والدبوس يتحرك | `pages/new-report-page.ts` |
| تصوير بكاميرا الموبايل وتحديد الموقع | `core/native.ts` (Capacitor) |
| ضغط الصورة لأقل من 500 كيلوبايت | `core/image.ts` |
| الخريطة بألوان الأنواع وفلتر بالنوع والحالة | `pages/map-page.ts` (Leaflet + OpenStreetMap) |
| "أنا كمان شايفها": مرة واحدة، ومش على بلاغك | دالة `confirm_report` في قاعدة البيانات |
| يبقى "مؤكَّد" تلقائي عند 3 تأكيدات | `confirm_report` + `app_setting('auto_confirm_threshold')` |
| اقتراح التأكيد لو فيه بلاغ مشابه في نطاق 50 متر | `core/utils.ts` ← `findDuplicate` |
| حد 5 بلاغات في اليوم (متطبّق على السيرفر) | الـ trigger `before_report_insert` + `countMyReportsToday` |
| بلاغاتي | `pages/mine-page.ts` |
| لوحة المشرف: ترتيب بالأولوية، تغيير الحالة، إخفاء، إحصائيات | `pages/admin-page.ts` + `set_report_status` و`set_report_hidden` |
| حماية الصفحات (لازم دخول / مشرف بس) | `core/guards.ts` |
| سجل تغييرات الحالة | جدول `report_history` |
| الخريطة بتتحدّث لوحدها | Supabase Realtime على جدول `reports` |
| الخصوصية: اسم المبلّغ مش ظاهر، وموقع المستخدم مش متخزّن | الواجهة بتعرض موقع المشكلة بس |
| عربي RTL، وأزرار كبيرة، ووضع غامق | `src/design/` (شوف `DESIGN.md`) |

الأرقام في الواجهة موجودة في `src/app/core/constants.ts`، وعلى السيرفر في `app_setting()` في الـ migration. لو غيّرت رقم، غيّره في المكانين.

## هيكل الكود

- `src/app/core/`: الأنواع (`models.ts`) والثوابت والأدوات، و`app-state.ts` (المستخدم والبلاغات كـ signals)
- `src/app/core/store/`: `local-store.ts` (وضع التجربة) و`supabase-store.ts`، والاتنين بيطبّقوا نفس الـ `Store`
- `src/app/pages/`: صفحة لكل route (`#/map` و`#/login` و`#/new` و`#/report/:id` و`#/mine` و`#/admin`)
- `src/app/shared/ui.ts`: شارة الحالة وشارة النوع والصورة. و`shared/icon.ts`: الأيقونات واللوجو
- `supabase/`: إعدادات Supabase والـ migration (الجداول والصلاحيات والدوال)
- `src/design/`: نظام التصميم (tokens وlayout وcomponents). التفاصيل في [DESIGN.md](DESIGN.md)

## هيكل البيانات (Postgres)

- `profiles`: `id` (نفس id المستخدم) و`name` و`role` (resident / admin). بيتعمل تلقائي مع الحساب، والمستخدم ميقدرش يعدّله.
- `reports`: `user_id` و`type` و`description` و`image_url` و`lat` و`lng` و`status` و`confirmations` و`hidden` و`created_at` و`updated_at` و`resolved_at`
- `confirmations`: `(report_id, user_id)` مفتاح، فمينفعش تأكيد مرتين
- `report_history`: `report_id` و`from_status` و`to_status` و`by_name` و`at`
- Storage bucket `report-photos`: كل مستخدم بيرفع في فولدر باسم الـ id بتاعه، والصورة أقصاها 600 كيلوبايت وJPEG بس.

**الصلاحيات (RLS):** أي حد يشوف البلاغات الظاهرة. صاحب البلاغ والمشرف يشوفوا المخفي. مفيش حد يعدّل بلاغ مباشرة: التأكيد وتغيير الحالة والإخفاء بيعدّوا على دوال في قاعدة البيانات بتتأكد من الصلاحية.

## ملاحظات

- **صور البلاغات المخفية** لسه ممكن تتفتح لو حد معاه الرابط المباشر (الـ bucket عام). لو ده مهم، خلّي الـ bucket خاص واستخدم signed URLs.
- **التسجيل برقم الموبايل** ينفع يتضاف بـ `signInWithOtp({ phone })`، بس محتاج مزوّد SMS (زي Twilio) وده مش مجاني.
- **الخريطة** بتحمّل لحد 2000 بلاغ. لو البلاغات زادت عن كده، فلتر بالمنطقة الظاهرة على الخريطة.
