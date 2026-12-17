import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppState } from '../core/app-state';
import { BRAND, PROJECT } from '../core/brand';
import { AUTO_CONFIRM_THRESHOLD, DAILY_LIMIT, DUPLICATE_RADIUS_M } from '../core/constants';
import { Icon, Logo } from '../shared/icon';

/** عن المشروع: الفكرة والمشكلة وطريقة العمل والأدوات والمصادر (مفتوحة من غير دخول) */
@Component({
  selector: 'app-about-page',
  imports: [RouterLink, Icon, Logo],
  template: `
    <article class="card about" [class.narrow]="!app.canBrowse()">
      <div class="card-header">
        <app-logo />
        <div>
          <div class="eyebrow">عن المشروع</div>
          <h1>{{ brand.name }}: {{ brand.tagline }}</h1>
        </div>
      </div>

      <section>
        <h2>الفكرة</h2>
        <p>
          تطبيق ويب وموبايل بيخلّي أي حد يبلّغ عن مشكلة في شارعه في أقل من دقيقة: يصوّرها، ويختار نوعها، ويحدد
          مكانها على الخريطة. البلاغ بيظهر على خريطة الحي، والجيران يأكّدوا عليه، والمسؤول يتابعه لحد ما يتحل.
        </p>
      </section>

      <section>
        <h2>المشكلة</h2>
        <p>
          حفر في الطريق، وزبالة متراكمة، وأعمدة نور واقعة، وتسريب مية. المشاكل دي بتأذي الناس وبتسبب حوادث، وكتير
          منها بيفضل شهور لأن مفيش طريقة سهلة توصّلها للمسؤول، ولا حد يعرف إذا كان حد تاني بلّغ عنها قبل كده.
        </p>
      </section>

      <section>
        <h2>إزاي بيشتغل</h2>
        <ol class="steps">
          <li><b>صوّر المشكلة.</b> الصورة بتتضغط تلقائي لأقل من 500 كيلوبايت.</li>
          <li><b>اختار النوع وحدد المكان.</b> التطبيق بياخد موقعك من الـ GPS، وتقدر تحرّك الدبوس.</li>
          <li>
            <b>منع التكرار.</b> لو فيه بلاغ من نفس النوع على بُعد {{ dupRadius }} متر، التطبيق بيقترح تأكّد عليه بدل
            بلاغ جديد.
          </li>
          <li>
            <b>تأكيد الجيران.</b> كل ساكن يأكّد مرة واحدة. لما البلاغ يوصل {{ threshold }} تأكيدات يبقى "مؤكَّد"
            تلقائي.
          </li>
          <li>
            <b>لوحة المشرف.</b> البلاغات مرتّبة بالأولوية (الأكتر تأكيدًا الأول)، والمشرف يغيّر الحالة (جديد، مؤكَّد،
            جاري الحل، اتحلّت) أو يخفي البلاغات المسيئة. وكل تغيير بيتسجّل.
          </li>
        </ol>
        <p class="muted small">
          حماية من الإساءة: {{ dailyLimit }} بلاغات في اليوم بحد أقصى. ومن غير حساب تقدر تبلّغ بشكل مجهول، بس التأكيد
          محتاج حساب.
        </p>
      </section>

      <section>
        <h2>مجال المسابقة</h2>
        <p><b>{{ project.field }}</b>: خدمة رقمية بتسهّل التواصل بين الناس والجهات المسؤولة عن الشارع.</p>
        <p class="muted">وبيخدم كمان: {{ project.relatedFields.join('، ') }}.</p>
      </section>

      <section>
        <h2>الأدوات ولغات البرمجة</h2>
        <p class="muted small">مفاهيم برمجة اتطبّقت: تقسيم الكود لأجزاء صغيرة، وثوابت في مكان واحد، وواجهة (interface) بين الشاشات والبيانات، والصلاحيات، واختبارات تلقائية.</p>
        <ul class="tools">
          <li><b>TypeScript</b> و<b>HTML</b> و<b>CSS</b></li>
          <li><b>Angular</b>: إطار بناء الواجهة</li>
          <li><b>Capacitor</b>: تحويل نفس الكود لتطبيق Android وiOS (الكاميرا والـ GPS)</li>
          <li><b>Leaflet</b> + <b>OpenStreetMap</b>: الخريطة</li>
          <li><b>localStorage</b>: حفظ البيانات على الجهاز، وكلمات السر متخزّنة كـ hash (SHA-256)</li>
          <li><b>Playwright</b> و<b>node:test</b>: اختبارات تلقائية للتطبيق</li>
        </ul>
      </section>

      <section>
        <h2>{{ project.team.length > 1 ? 'الفريق' : 'المتسابق' }}</h2>
        <ul class="tools">
          @for (m of project.team; track m.name) {
            <li><b>{{ m.name }}</b> ({{ m.age }} سنة): {{ m.role }}</li>
          }
        </ul>
        <p class="muted small">
          المشروع اتعمل بمساعدة أدوات ذكاء اصطناعي ({{ project.aiTools }}). المتسابق فهم كل جزء وجرّبه وعدّل عليه،
          وسجّل إزاي استخدم الذكاء الاصطناعي في "يومية الذكاء الاصطناعي".
        </p>
        @if (project.mentor) {
          <p class="muted small">بتوجيه من: {{ project.mentor }}</p>
        }
      </section>

      <section>
        <h2>المصادر وحقوق الملكية</h2>
        <ul class="tools small">
          <li>الخرائط: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© مساهمو OpenStreetMap</a> (ODbL)</li>
          <li>مكتبة الخرائط: <a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a> (BSD-2-Clause)</li>
          <li>Angular وCapacitor (MIT)</li>
          <li>الخط: IBM Plex Sans Arabic (SIL Open Font License)</li>
          <li>
            <b>استخدام الذكاء الاصطناعي:</b> اتستخدم {{ project.aiTools }} في كتابة ومراجعة أجزاء كبيرة من الكود
            والاختبارات والنصوص. التفاصيل في ملف <code>CREDITS.md</code>.
          </li>
          <li>اللوجو والتصميم والأيقونات معمولين للمشروع ده.</li>
        </ul>
      </section>

      <div class="actions">
        @if (app.canBrowse()) {
          <a class="btn primary" routerLink="/map"><app-icon name="map" [size]="20" />افتح الخريطة</a>
        } @else {
          <a class="btn primary" routerLink="/login">جرّب التطبيق</a>
        }
      </div>
    </article>
  `,
})
export class AboutPage {
  protected app = inject(AppState);
  protected readonly brand = BRAND;
  protected readonly project = PROJECT;
  protected readonly threshold = AUTO_CONFIRM_THRESHOLD;
  protected readonly dailyLimit = DAILY_LIMIT;
  protected readonly dupRadius = DUPLICATE_RADIUS_M;
}
