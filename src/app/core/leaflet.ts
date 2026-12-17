// أدوات مشتركة لخرائط Leaflet
import * as L from 'leaflet';
import { STATUSES, TYPES } from './constants';
import type { Report } from './models';
import { escapeHtml as esc } from './utils';

export function addTiles(map: L.Map): void {
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; مساهمو OpenStreetMap',
  }).addTo(map);
}

export const pinIcon = L.divIcon({
  className: 'pin',
  html: '<span></span>',
  iconSize: [30, 42],
  iconAnchor: [15, 42],
});

export function reportMarkerStyle(r: Report, radius: number): L.CircleMarkerOptions {
  return {
    radius,
    color: STATUSES[r.status]?.color,
    weight: 4,
    fillColor: TYPES[r.type]?.color,
    fillOpacity: 0.9,
  };
}

// الـ popup بتاع Leaflet بياخد HTML عادي، مش template
export function popupHtml(r: Report): string {
  const s = STATUSES[r.status];
  const t = TYPES[r.type];
  const photo = r.imageUrl
    ? `<img class="popup-photo" src="${esc(r.imageUrl)}" alt="صورة المشكلة" loading="lazy">`
    : `<div class="popup-photo no-photo">مفيش صورة</div>`;
  return `<div class="popup">${photo}
    <div><span class="chip"><i style="background:${t.color}"></i>${esc(t.label)}</span>
      <span class="badge" style="--c:${s.color}">${esc(s.label)}</span></div>
    <div>${r.confirmations} تأكيد</div>
    <a class="btn small" href="#/report/${esc(r.id)}">التفاصيل</a></div>`;
}
