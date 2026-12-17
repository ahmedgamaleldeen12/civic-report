// وضع التجربة: كل البيانات في localStorage على نفس الجهاز.
import { AUTO_CONFIRM_THRESHOLD, DEFAULT_CENTER } from '../constants';
import { blobToDataUrl } from '../image';
import type {
  Credentials, HistoryEntry, SignUpResult, NewReport, Report, ReportType, Status, Store, User,
} from '../models';
import { startOfToday } from '../utils';

const KEY = 'shar3na:v1';

interface DemoDb {
  users: Record<string, User>;
  session: string | null;
  reports: Report[];
  confirmations: { reportId: string; userId: string; createdAt: number }[];
  history: HistoryEntry[];
}

function seed(): DemoDb {
  const now = Date.now();
  const [lat, lng] = DEFAULT_CENTER;
  const mk = (
    id: string, type: ReportType, status: Status, dLat: number, dLng: number,
    desc: string, conf: number, hoursAgo: number,
  ): Report => ({
    id, userId: 'seed', type, status, description: desc, imageUrl: null,
    lat: lat + dLat, lng: lng + dLng, confirmations: conf, hidden: false,
    createdAt: now - hoursAgo * 3600e3,
    updatedAt: now - hoursAgo * 3600e3,
    resolvedAt: status === 'resolved' ? now - (hoursAgo - 72) * 3600e3 : null,
  });
  return {
    users: { seed: { uid: 'seed', name: 'مستخدم تجريبي', role: 'resident' } },
    session: null,
    reports: [
      mk('demo1', 'pothole', 'confirmed', 0.004, 0.006, 'حفرة كبيرة قدام المدرسة', 4, 50),
      mk('demo2', 'garbage', 'new', -0.006, 0.002, 'زبالة متراكمة جنب الجامع', 1, 20),
      mk('demo3', 'lighting', 'in_progress', 0.002, -0.008, 'عمود نور واقع', 3, 80),
      mk('demo4', 'water', 'resolved', -0.003, -0.004, 'تسريب مية في الشارع', 5, 200),
    ],
    confirmations: [],
    history: [],
  };
}

function save(db: DemoDb): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error('مساحة التخزين خلصت. امسح بيانات التجربة من صفحة المشرف.');
  }
}

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    /* بيانات تالفة أو التخزين مقفول */
  }
  const db = seed();
  save(db);
  return db;
}

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const copyReports = (db: DemoDb) => db.reports.map((r) => ({ ...r }));

export class LocalStore implements Store {
  readonly mode = 'demo' as const;
  private listeners = new Set<(r: Report[]) => void>();
  private authCallback: (u: User | null) => void = () => {};

  private notify(): void {
    const reports = copyReports(load());
    this.listeners.forEach((fn) => fn(reports));
  }

  private requireUser(db: DemoDb): User {
    const user = db.session ? db.users[db.session] : undefined;
    if (!user) throw new Error('لازم تسجّل دخول الأول.');
    return user;
  }

  init(onAuth: (u: User | null) => void): void {
    this.authCallback = onAuth;
    const db = load();
    onAuth(db.session ? { ...db.users[db.session] } : null);
    window.addEventListener('storage', (e) => e.key === KEY && this.notify());
  }

  async signIn({ name, admin }: Credentials): Promise<void> {
    const db = load();
    const clean = String(name || '').trim();
    if (!clean) throw new Error('اكتب اسمك.');
    let user = Object.values(db.users).find((u) => u.name === clean && u.uid !== 'seed');
    if (!user) {
      user = { uid: newId(), name: clean, role: 'resident' };
      db.users[user.uid] = user;
    }
    user.role = admin ? 'admin' : 'resident';
    db.session = user.uid;
    save(db);
    this.authCallback({ ...user });
  }

  async signUp(data: Credentials): Promise<SignUpResult> {
    await this.signIn(data);
    return { confirmEmail: false };
  }

  async signOut(): Promise<void> {
    const db = load();
    db.session = null;
    save(db);
    this.authCallback(null);
  }

  subscribeReports(_opts: { admin: boolean }, cb: (r: Report[]) => void): () => void {
    this.listeners.add(cb);
    cb(copyReports(load()));
    return () => this.listeners.delete(cb);
  }

  async getReport(id: string): Promise<Report | null> {
    const r = load().reports.find((x) => x.id === id);
    return r ? { ...r } : null;
  }

  async listMyReports(): Promise<Report[]> {
    const db = load();
    const user = this.requireUser(db);
    return db.reports
      .filter((r) => r.userId === user.uid)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((r) => ({ ...r }));
  }

  async countMyReportsToday(): Promise<number> {
    const db = load();
    const user = this.requireUser(db);
    const since = startOfToday();
    return db.reports.filter((r) => r.userId === user.uid && r.createdAt >= since).length;
  }

  async createReport({ type, description, lat, lng, imageBlob }: NewReport): Promise<string> {
    const db = load();
    const user = this.requireUser(db);
    const now = Date.now();
    const report: Report = {
      id: newId(), userId: user.uid, type, description, lat, lng,
      imageUrl: imageBlob ? await blobToDataUrl(imageBlob) : null,
      status: 'new', confirmations: 0, hidden: false, createdAt: now, updatedAt: now,
    };
    db.reports.push(report);
    save(db);
    this.notify();
    return report.id;
  }

  async hasConfirmed(reportId: string): Promise<boolean> {
    const db = load();
    const user = db.session ? db.users[db.session] : undefined;
    if (!user) return false;
    return db.confirmations.some((c) => c.reportId === reportId && c.userId === user.uid);
  }

  async confirmReport(reportId: string): Promise<void> {
    const db = load();
    const user = this.requireUser(db);
    const r = db.reports.find((x) => x.id === reportId);
    if (!r) throw new Error('البلاغ مش موجود.');
    if (r.userId === user.uid) throw new Error('مش ممكن تأكّد على بلاغك أنت.');
    if (db.confirmations.some((c) => c.reportId === reportId && c.userId === user.uid)) {
      throw new Error('أكّدت على البلاغ ده قبل كده.');
    }
    db.confirmations.push({ reportId, userId: user.uid, createdAt: Date.now() });
    r.confirmations += 1;
    if (r.status === 'new' && r.confirmations >= AUTO_CONFIRM_THRESHOLD) r.status = 'confirmed';
    r.updatedAt = Date.now();
    save(db);
    this.notify();
  }

  async setStatus(reportId: string, status: Status): Promise<void> {
    const db = load();
    const user = this.requireUser(db);
    if (user.role !== 'admin') throw new Error('المشرف بس اللي يغيّر الحالة.');
    const r = db.reports.find((x) => x.id === reportId);
    if (!r || r.status === status) return;
    db.history.push({ reportId, from: r.status, to: status, by: user.name, at: Date.now() });
    r.status = status;
    r.resolvedAt = status === 'resolved' ? Date.now() : null;
    r.updatedAt = Date.now();
    save(db);
    this.notify();
  }

  async setHidden(reportId: string, hidden: boolean): Promise<void> {
    const db = load();
    const user = this.requireUser(db);
    if (user.role !== 'admin') throw new Error('المشرف بس اللي يخفي البلاغات.');
    const r = db.reports.find((x) => x.id === reportId);
    if (!r) return;
    r.hidden = hidden;
    r.updatedAt = Date.now();
    save(db);
    this.notify();
  }

  async getHistory(reportId: string): Promise<HistoryEntry[]> {
    return load()
      .history.filter((h) => h.reportId === reportId)
      .sort((a, b) => b.at - a.at);
  }

  async resetDemo(): Promise<void> {
    localStorage.removeItem(KEY);
    const db = load();
    this.authCallback(db.session ? { ...db.users[db.session] } : null);
    this.notify();
  }
}
