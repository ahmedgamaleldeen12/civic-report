export type ReportType = 'pothole' | 'garbage' | 'lighting' | 'water' | 'other';
export type Status = 'new' | 'confirmed' | 'in_progress' | 'resolved';
export type Role = 'resident' | 'admin';

export interface User {
  uid: string;
  name: string;
  role: Role;
}

export interface Report {
  id: string;
  userId: string;
  type: ReportType;
  description: string;
  imageUrl: string | null;
  lat: number;
  lng: number;
  status: Status;
  confirmations: number;
  hidden: boolean;
  createdAt: number;
  updatedAt: number;
  resolvedAt?: number | null;
}

export interface HistoryEntry {
  reportId?: string;
  from: Status;
  to: Status;
  by: string;
  at: number;
}

export interface NewReport {
  type: ReportType;
  description: string;
  lat: number;
  lng: number;
  imageBlob: Blob | null;
}

export interface Credentials {
  name?: string;
  email?: string;
  password?: string;
  admin?: boolean;
}

export interface SignUpResult {
  /** لو تأكيد الإيميل مفعّل، المستخدم لازم يفتح الإيميل الأول */
  confirmEmail: boolean;
}

/** الواجهة المشتركة بين وضع التجربة (localStorage) و Supabase */
export interface Store {
  readonly mode: 'demo' | 'supabase';
  init(onAuth: (user: User | null) => void): void;
  signIn(data: Credentials): Promise<void>;
  signUp(data: Credentials): Promise<SignUpResult>;
  signOut(): Promise<void>;
  subscribeReports(
    opts: { admin: boolean },
    cb: (reports: Report[]) => void,
    onError?: (err: Error) => void,
  ): () => void;
  getReport(id: string): Promise<Report | null>;
  listMyReports(): Promise<Report[]>;
  countMyReportsToday(): Promise<number>;
  createReport(data: NewReport): Promise<string>;
  hasConfirmed(reportId: string): Promise<boolean>;
  confirmReport(reportId: string): Promise<void>;
  setStatus(reportId: string, status: Status): Promise<void>;
  setHidden(reportId: string, hidden: boolean): Promise<void>;
  getHistory(reportId: string): Promise<HistoryEntry[]>;
  resetDemo?(): Promise<void>;
}
