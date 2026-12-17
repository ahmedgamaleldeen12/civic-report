import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { type RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { BRAND } from './brand';

/** عنوان التاب: "الخريطة · شارعنا" */
@Injectable()
export class BrandTitleStrategy extends TitleStrategy {
  private title = inject(Title);
  override updateTitle(snapshot: RouterStateSnapshot): void {
    const page = this.buildTitle(snapshot);
    this.title.setTitle(page ? `${page} · ${BRAND.name}` : `${BRAND.name}: ${BRAND.tagline}`);
  }
}
