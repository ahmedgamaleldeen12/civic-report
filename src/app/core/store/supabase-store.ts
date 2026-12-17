// الوضع الحقيقي: Supabase (Auth + Postgres + Storage + Realtime).
// قواعد العمل (الحد اليومي، التأكيد، صلاحيات المشرف) متطبّقة في قاعدة البيانات:
// supabase/migrations/*_init.sql
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { supabaseConfig } from '../config';
import type {
  Credentials, HistoryEntry, NewReport, Report, SignUpResult, Status, Store, User,
} from '../models';
import { startOfToday } from '../utils';

const PHOTO_BUCKET = 'report-photos';
const REPORT_COLUMNS =
  'id,user_id,type,description,image_url,lat,lng,status,confirmations,hidden,created_at,updated_at,resolved_at';

interface ReportRow {
  id: string; user_id: string; type: Report['type']; description: string | null;
  image_url: string | null; lat: number; lng: number; status: Status;
  confirmations: number; hidden: boolean;
  created_at: string; updated_at: string; resolved_at: string | null;
}

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: 'الإيميل أو كلمة السر غلط.',
  user_already_exists: 'الإيميل ده عنده حساب بالفعل، سجّل دخول.',
  email_exists: 'الإيميل ده عنده حساب بالفعل، سجّل دخول.',
  weak_password: 'كلمة السر لازم تكون 6 حروف على الأقل.',
  email_address_invalid: 'الإيميل مش صحيح.',
  validation_failed: 'الإيميل أو كلمة السر مش مظبوطين.',
  email_not_confirmed: 'لسه ما أكّدتش الإيميل. افتح الرسالة اللي وصلتك واضغط على اللينك.',
  over_request_rate_limit: 'محاولات كتير، استنى شوية وجرّب تاني.',
  over_email_send_rate_limit: 'بعتنا إيميلات كتير، استنى شوية وجرّب تاني.',
};

/** أخطاء Supabase لرسالة مفهومة. رسايل الـ RPC والـ triggers أصلًا بالعربي. */
function friendly(e: unknown): Error {
  const err = e as { code?: string; message?: string; name?: string };
  if (err?.code && AUTH_ERRORS[err.code]) return new Error(AUTH_ERRORS[err.code]);
  if (err?.name === 'AuthRetryableFetchError' || /fetch|network/i.test(err?.message ?? '')) {
    return new Error('مفيش اتصال بالنت.');
  }
  return new Error(err?.message || 'حصل خطأ، جرّب تاني.');
}

function check<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw friendly(error);
  return data;
}

const ms = (v: string | null) => (v ? Date.parse(v) : null);

function toReport(r: ReportRow): Report {
  return {
    id: r.id, userId: r.user_id, type: r.type, description: r.description ?? '',
    imageUrl: r.image_url, lat: r.lat, lng: r.lng, status: r.status,
    confirmations: r.confirmations, hidden: r.hidden,
    createdAt: ms(r.created_at)!, updatedAt: ms(r.updated_at)!, resolvedAt: ms(r.resolved_at),
  };
}

function randomName(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export class SupabaseStore implements Store {
  readonly mode = 'supabase' as const;
  private sb!: SupabaseClient;
  private currentUser: User | null = null;
  private lastUid: string | null | undefined = undefined;

  private requireUser(): User {
    if (!this.currentUser) throw new Error('لازم تسجّل دخول الأول.');
    return this.currentUser;
  }

  init(onAuth: (u: User | null) => void): void {
    this.sb = createClient(supabaseConfig.url, supabaseConfig.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // PKCE بيرجّع ?code= بدل #access_token، فمش بيتلخبط مع روابط #/map
        flowType: 'pkce',
        detectSessionInUrl: true,
      },
    });

    this.sb.auth.onAuthStateChange((_event, session) => {
      // متعملش طلبات Supabase جوّه الـ callback نفسه (ممكن يعلّق)، فبنأجلها
      setTimeout(() => void this.handleSession(session, onAuth), 0);
    });
  }

  private async handleSession(session: Session | null, onAuth: (u: User | null) => void): Promise<void> {
    const uid = session?.user.id ?? null;
    if (uid === this.lastUid) return; // تجديد التوكن مش تغيير مستخدم
    this.lastUid = uid;
    if (!session) {
      this.currentUser = null;
      return onAuth(null);
    }
    const meta = session.user.user_metadata as { name?: string };
    let name = meta?.name || session.user.email || '';
    let role: User['role'] = 'resident';
    const { data } = await this.sb.from('profiles').select('name,role').eq('id', uid).maybeSingle();
    if (data) {
      name = data.name || name;
      role = data.role === 'admin' ? 'admin' : 'resident';
    }
    if (this.lastUid !== uid) return; // المستخدم اتغيّر وإحنا بنحمّل
    this.currentUser = { uid: uid!, name, role };
    onAuth({ ...this.currentUser });
  }

  async signIn({ email, password }: Credentials): Promise<void> {
    const { error } = await this.sb.auth.signInWithPassword({ email: email ?? '', password: password ?? '' });
    if (error) throw friendly(error);
  }

  async signUp({ name, email, password }: Credentials): Promise<SignUpResult> {
    const clean = String(name || '').trim();
    if (!clean) throw new Error('اكتب اسمك.');
    const { data, error } = await this.sb.auth.signUp({
      email: email ?? '',
      password: password ?? '',
      options: {
        data: { name: clean }, // الـ trigger بيعمل منه profile
        emailRedirectTo: supabaseConfig.siteUrl || undefined,
      },
    });
    if (error) throw friendly(error);
    return { confirmEmail: !data.session };
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut();
  }

  // أول تحميل + تحديث لايف. أي تغيير بيعيد التحميل (الـ RLS بيحدد مين يشوف إيه).
  subscribeReports(
    _opts: { admin: boolean },
    cb: (r: Report[]) => void,
    onError?: (err: Error) => void,
  ): () => void {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async () => {
      const { data, error } = await this.sb
        .from('reports')
        .select(REPORT_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(2000);
      if (!alive) return;
      if (error) onError?.(friendly(error));
      else cb((data as ReportRow[]).map(toReport));
    };
    const reload = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 300);
    };

    const channel = this.sb
      .channel(`reports-${randomName()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, reload)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') reload(); // بعد إعادة الاتصال نجيب اللي فاتنا
      });
    void load();

    return () => {
      alive = false;
      clearTimeout(timer);
      void this.sb.removeChannel(channel);
    };
  }

  async getReport(id: string): Promise<Report | null> {
    const { data } = await this.sb.from('reports').select(REPORT_COLUMNS).eq('id', id).maybeSingle();
    return data ? toReport(data as ReportRow) : null;
  }

  async listMyReports(): Promise<Report[]> {
    const user = this.requireUser();
    const rows = check(
      await this.sb.from('reports').select(REPORT_COLUMNS).eq('user_id', user.uid).order('created_at', { ascending: false }),
    );
    return (rows as ReportRow[]).map(toReport);
  }

  async countMyReportsToday(): Promise<number> {
    const user = this.requireUser();
    const { count, error } = await this.sb
      .from('reports')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.uid)
      .gte('created_at', new Date(startOfToday()).toISOString());
    if (error) throw friendly(error);
    return count ?? 0;
  }

  async createReport({ type, description, lat, lng, imageBlob }: NewReport): Promise<string> {
    const user = this.requireUser();
    let imageUrl: string | null = null;
    if (imageBlob) {
      const path = `${user.uid}/${randomName()}.jpg`;
      const { error } = await this.sb.storage
        .from(PHOTO_BUCKET)
        .upload(path, imageBlob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw friendly(error);
      imageUrl = this.sb.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
    }
    const row = check(
      await this.sb
        .from('reports')
        .insert({ type, description, lat, lng, image_url: imageUrl })
        .select('id')
        .single(),
    );
    return (row as { id: string }).id;
  }

  async hasConfirmed(reportId: string): Promise<boolean> {
    if (!this.currentUser) return false;
    const { data } = await this.sb
      .from('confirmations')
      .select('report_id')
      .eq('report_id', reportId)
      .eq('user_id', this.currentUser.uid)
      .maybeSingle();
    return !!data;
  }

  async confirmReport(reportId: string): Promise<void> {
    this.requireUser();
    check(await this.sb.rpc('confirm_report', { p_report_id: reportId }));
  }

  async setStatus(reportId: string, status: Status): Promise<void> {
    this.requireUser();
    check(await this.sb.rpc('set_report_status', { p_report_id: reportId, p_status: status }));
  }

  async setHidden(reportId: string, hidden: boolean): Promise<void> {
    this.requireUser();
    check(await this.sb.rpc('set_report_hidden', { p_report_id: reportId, p_hidden: hidden }));
  }

  async getHistory(reportId: string): Promise<HistoryEntry[]> {
    const { data, error } = await this.sb
      .from('report_history')
      .select('from_status,to_status,by_name,at')
      .eq('report_id', reportId)
      .order('at', { ascending: false });
    if (error || !data) return [];
    return data.map((h) => ({ from: h.from_status, to: h.to_status, by: h.by_name, at: Date.parse(h.at) }));
  }
}
