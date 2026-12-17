// أنواع المشاكل وحالات البلاغ وقواعد العمل (من ملف تحليل الأعمال)
import type { ReportType, Status } from './models';

export interface Labelled {
  label: string;
  color: string;
}

export const TYPES: Record<ReportType, Labelled> = {
  pothole: { label: 'حفرة', color: '#b45309' },
  garbage: { label: 'زبالة', color: '#15803d' },
  lighting: { label: 'إنارة', color: '#ca8a04' },
  water: { label: 'مية أو صرف', color: '#1d4ed8' },
  other: { label: 'تاني', color: '#4b5563' },
};

export const STATUSES: Record<Status, Labelled> = {
  new: { label: 'جديد', color: '#dc2626' },
  confirmed: { label: 'مؤكَّد', color: '#ea580c' },
  in_progress: { label: 'جاري الحل', color: '#2563eb' },
  resolved: { label: 'اتحلّت', color: '#16a34a' },
};

export const TYPE_KEYS = Object.keys(TYPES) as ReportType[];
export const STATUS_ORDER: Status[] = ['new', 'confirmed', 'in_progress', 'resolved'];

export const AUTO_CONFIRM_THRESHOLD = 3; // عدد التأكيدات اللي يخلّي البلاغ "مؤكَّد"
export const DUPLICATE_RADIUS_M = 50; // نطاق البحث عن بلاغ مكرر
export const DAILY_LIMIT = 5; // أقصى عدد بلاغات للمستخدم في اليوم
export const MAX_DESC = 200; // أقصى طول للوصف
export const MAX_IMAGE_BYTES = 500 * 1024; // أقصى حجم للصورة بعد الضغط

export const DEFAULT_CENTER: [number, number] = [30.0444, 31.2357]; // القاهرة
export const DEFAULT_ZOOM = 13;
