import { DUPLICATE_RADIUS_M } from './constants';
import type { Report, ReportType } from './models';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// المسافة بين نقطتين بالمتر (Haversine)
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export interface Duplicate {
  report: Report;
  distance: number;
}

// بلاغ من نفس النوع، مش محلول، في نطاق 50 متر
export function findDuplicate(
  reports: Report[],
  { type, lat, lng }: { type: ReportType; lat: number; lng: number },
): Duplicate | null {
  let best: Duplicate | null = null;
  for (const r of reports) {
    if (r.hidden || r.type !== type || r.status === 'resolved') continue;
    const d = distanceMeters(lat, lng, r.lat, r.lng);
    if (d <= DUPLICATE_RADIUS_M && (!best || d < best.distance)) best = { report: r, distance: d };
  }
  return best;
}

export function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const dateFmt = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
export function formatDate(ms: number | null | undefined): string {
  return ms ? dateFmt.format(new Date(ms)) : '';
}

// ترتيب الأولوية: عدد التأكيدات، وبعده الأقدم
export function byPriority(a: Report, b: Report): number {
  return b.confirmations - a.confirmations || a.createdAt - b.createdAt;
}
