// كل البيانات بتتحفظ في localStorage على نفس الجهاز.
import { AUTO_CONFIRM_THRESHOLD, DAILY_LIMIT, MAX_DESC, STATUSES, TYPES } from '../constants';
import { blobToDataUrl } from '../image';
import type {
  Credentials, HistoryEntry, NewReport, Registration, Report, Status, Store, User,
} from '../models';
import { startOfToday } from '../utils';

const KEY = 'shar3na:v1';

/** المستخدم زي ما هو متخزّن: معاه الـ salt والـ hash بتاع كلمة السر */
interface StoredUser extends User {
  salt?: string;
  passwordHash?: string;
}

interface Db {
  users: Record<string, StoredUser>;
  session: string | null;
  reports: Report[];
  confirmations: { reportId: string; userId: string; createdAt: number }[];
  history: HistoryEntry[];
}

function empty(): Db {
  return { users: {}, session: null, reports: [], confirmations: [], history: [] };
}

function save(db: Db): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error('مساحة التخزين على الجهاز خلصت.');
  }
}

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return dropSeed(JSON.parse(raw) as Db);
  } catch {
    /* بيانات تالفة أو التخزين مقفول */
  }
  const db = empty();
  save(db);
  return db;
}

/** بيشيل البلاغات التجريبية القديمة من البيانات المتخزّنة قبل كده */
function dropSeed(db: Db): Db {
  if (!db.users['seed']) return db;
  const ids = new Set(db.reports.filter((r) => r.userId === 'seed').map((r) => r.id));
  delete db.users['seed'];
  db.reports = db.reports.filter((r) => !ids.has(r.id));
  db.confirmations = db.confirmations.filter((c) => !ids.has(c.reportId));
  db.history = db.history.filter((h) => !h.reportId || !ids.has(h.reportId));
  save(db);
  return db;
}

const MIN_PASSWORD = 6;
/** صاحب البلاغات اللي اتعملت من غير حساب */
const ANONYMOUS = 'anonymous';

const normalizeEmail = (email: string) => email.trim().toLowerCase();

const findByEmail = (db: Db, email: string) =>
  Object.values(db.users).find((u) => u.email && u.email === normalizeEmail(email));

const publicUser = ({ uid, name, email, role }: StoredUser): User => ({ uid, name, email, role });

/** SHA-256 لو متاح (HTTPS / localhost / التطبيق)، وإلا hash بسيط */
async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 0x01000193);
  return `fnv:${(h >>> 0).toString(16)}`;
}

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const copyReports = (db: Db) => db.reports.map((r) => ({ ...r }));

export class LocalStore implements Store {
  private listeners = new Set<(r: Report[]) => void>();
  private authCallback: (u: User | null) => void = () => {};
  /** المستخدم اللي التاب دي عارفاه، عشان نعرف لو تاب تانية غيّرته */
  private currentUid: string | null = null;

  private setAuth(user: StoredUser | null): void {
    this.currentUid = user?.uid ?? null;
    this.authCallback(user ? publicUser(user) : null);
  }

  /** تاب تانية سجّلت دخول أو خروج: نحدّث هنا كمان */
  private syncFromOtherTab(): void {
    const db = load();
    const user = db.session ? db.users[db.session] : undefined;
    const valid = user?.passwordHash ? user : null;
    if ((valid?.uid ?? null) !== this.currentUid) this.setAuth(valid);
    this.notify();
  }

  private notify(): void {
    const reports = copyReports(load());
    this.listeners.forEach((fn) => fn(reports));
  }

  private requireUser(db: Db): User {
    const user = db.session ? db.users[db.session] : undefined;
    if (!user) throw new Error('لازم تسجّل دخول الأول.');
    return user;
  }

  init(onAuth: (u: User | null) => void): void {
    this.authCallback = onAuth;
    const db = load();
    const user = db.session ? db.users[db.session] : undefined;
    // الحسابات القديمة (بالاسم بس) لازم تعمل حساب بإيميل وكلمة سر
    if (user && !user.passwordHash) {
      db.session = null;
      save(db);
    }
    this.setAuth(user?.passwordHash ? user : null);
    window.addEventListener('storage', (e) => (e.key === KEY || e.key === null) && this.syncFromOtherTab());
  }

  async signIn({ email, password }: Credentials): Promise<void> {
    const db = load();
    const user = findByEmail(db, email);
    if (!user?.passwordHash || !user.salt || (await hashPassword(password, user.salt)) !== user.passwordHash) {
      throw new Error('الإيميل أو كلمة السر غلط.');
    }
    db.session = user.uid;
    save(db);
    this.setAuth(user);
  }

  async signUp({ name, email, password }: Registration): Promise<void> {
    const db = load();
    const cleanName = String(name ?? '').trim().slice(0, 40);
    const cleanEmail = normalizeEmail(String(email ?? ''));
    password = String(password ?? '');
    if (!cleanName) throw new Error('اكتب اسمك.');
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) throw new Error('الإيميل مش صحيح.');
    if (password.length < MIN_PASSWORD) throw new Error(`كلمة السر لازم تبقى ${MIN_PASSWORD} حروف على الأقل.`);
    if (findByEmail(db, cleanEmail)) throw new Error('الإيميل ده عنده حساب بالفعل. سجّل دخول.');

    const salt = newId();
    // أول حساب على الجهاز بيبقى المشرف
    const isFirst = !Object.values(db.users).some((u) => u.passwordHash);
    const user: StoredUser = {
      uid: newId(),
      name: cleanName,
      email: cleanEmail,
      role: isFirst ? 'admin' : 'resident',
      salt,
      passwordHash: await hashPassword(password, salt),
    };
    db.users[user.uid] = user;
    db.session = user.uid;
    save(db);
    this.setAuth(user);
  }

  async signOut(): Promise<void> {
    const db = load();
    db.session = null;
    save(db);
    this.setAuth(null);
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
    // الزائر بيتحسب عليه كل البلاغات المجهولة على الجهاز ده
    const uid = db.session ? db.users[db.session]?.uid ?? ANONYMOUS : ANONYMOUS;
    const since = startOfToday();
    return db.reports.filter((r) => r.userId === uid && r.createdAt >= since).length;
  }

  async createReport({ type, description, lat, lng, imageBlob }: NewReport): Promise<string> {
    if (!(type in TYPES)) throw new Error('اختار نوع المشكلة.');
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new Error('مكان البلاغ مش صحيح.');
    }
    // نجهّز الصورة الأول، وبعدين نقرا البيانات، عشان منكتبش فوق تغييرات حصلت في النص
    const imageUrl = imageBlob ? await blobToDataUrl(imageBlob) : null;
    const db = load();
    const user = db.session ? db.users[db.session] : undefined;
    const uid = user?.uid ?? ANONYMOUS;
    const since = startOfToday();
    if (db.reports.filter((r) => r.userId === uid && r.createdAt >= since).length >= DAILY_LIMIT) {
      throw new Error(`وصلت للحد اليومي (${DAILY_LIMIT} بلاغات). جرّب بكرة.`);
    }
    const now = Date.now();
    const report: Report = {
      id: newId(), userId: uid, type, description: String(description ?? '').trim().slice(0, MAX_DESC), lat, lng,
      imageUrl,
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
    if (!r || (r.hidden && user.role !== 'admin')) throw new Error('البلاغ مش موجود.');
    if (r.userId === user.uid) throw new Error('مش ممكن تأكّد على بلاغك أنت.');
    if (r.status === 'resolved') throw new Error('البلاغ ده اتحلّ خلاص.');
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
    if (!(status in STATUSES)) throw new Error('حالة مش معروفة.');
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
}
