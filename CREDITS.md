# المصادر وحقوق الملكية

شروط المسابقة بتطلب الإشارة لأي أعمال أو أدوات اتستخدمت، ومنها الذكاء الاصطناعي. ده كل اللي المشروع معتمد عليه.

## المكتبات والخدمات

| المكوّن | الاستخدام | الترخيص |
| --- | --- | --- |
| [Angular](https://angular.dev) | إطار بناء الواجهة | MIT |
| [Capacitor](https://capacitorjs.com) (core, camera, geolocation, status-bar) | تطبيق Android وiOS من نفس الكود | MIT |
| [Leaflet](https://leafletjs.com) | عرض الخريطة | BSD-2-Clause |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | صور الخريطة (tiles)، والمصدر مكتوب على الخريطة نفسها | ODbL، © مساهمو OpenStreetMap |
| [IBM Plex Sans Arabic](https://github.com/IBM/plex) عن طريق `@fontsource` | الخط | SIL Open Font License 1.1 |
| [RxJS](https://rxjs.dev) و[tslib](https://github.com/microsoft/tslib) | مكتبات مساعدة لـ Angular | Apache-2.0 / 0BSD |
| [Playwright](https://playwright.dev) | اختبارات تلقائية في المتصفح (أداة تطوير بس) | Apache-2.0 |

اللوجو والأيقونات ونظام التصميم (`src/design/` و`src/app/shared/icon.ts`) معمولين للمشروع ده.

## استخدام الذكاء الاصطناعي

اتستخدم **Claude** (من شركة Anthropic) كمساعد برمجة جوّه محرّر الكود. ساعد في:

- كتابة ومراجعة أجزاء من الكود، زي التخزين على الجهاز، وتسجيل الدخول والحساب الجديد، ووضع الزائر.
- البحث عن الأخطاء وإصلاحها، زي مشاكل تسجيل الخروج بين أكتر من تاب، والبلاغات المخفية.
- كتابة الاختبارات التلقائية (`test/` و`e2e/`).
- صياغة النصوص وملفات الشرح (`docs/`).

**دور المتسابق (12 سنة):** املا الجزء ده بصدق، من [docs/ai-journal.md](docs/ai-journal.md) و[docs/my-tasks.md](docs/my-tasks.md).

| الجزء | مين عمله |
| --- | --- |
| الفكرة واختيار المشكلة والمجال | [المتسابق] |
| القرارات (مين يعمل إيه، شكل التطبيق، إيه يتضاف) | [المتسابق، والذكاء الاصطناعي بيقترح] |
| كتابة أغلب الكود والاختبارات | الذكاء الاصطناعي، بطلب ومراجعة المتسابق |
| التعديلات في `docs/my-tasks.md` | [المتسابق بنفسه: اكتب أرقام المهام] |
| تجربة التطبيق على الموبايل والكمبيوتر | [المتسابق] |
| الفيديو وملف التسليم | [المتسابق] |

الشروط بتطلب إنك تكون قادر تشرح كل جزء. ذاكر [docs/how-it-works.md](docs/how-it-works.md) و[docs/programming-concepts.md](docs/programming-concepts.md).
