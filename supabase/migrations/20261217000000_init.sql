-- ============================================================
-- شارعنا: قاعدة البيانات والصلاحيات
-- كل قواعد العمل المهمة متطبّقة هنا على السيرفر، مش في التطبيق بس:
--   * المستخدم ميقدرش يخلّي نفسه مشرف
--   * حد 5 بلاغات في اليوم (بتوقيت القاهرة)
--   * التأكيد مرة واحدة، ومش على بلاغك، و"مؤكَّد" تلقائي عند 3
--   * تغيير الحالة والإخفاء للمشرف بس، مع سجل
-- ============================================================

-- ---------- الإعدادات ----------
create or replace function public.app_setting(key text) returns int
language sql immutable as $$
  select case key
    when 'daily_limit' then 5
    when 'auto_confirm_threshold' then 3
    when 'max_desc' then 200
  end
$$;

-- ---------- المستخدمين ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  role text not null default 'resident' check (role in ('resident', 'admin')),
  created_at timestamptz not null default now()
);

-- لما حد يعمل حساب، نعمله profile كساكن عادي (الاسم من بيانات التسجيل)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)), 40)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- ---------- البلاغات ----------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('pothole', 'garbage', 'lighting', 'water', 'other')),
  description text not null default '' check (char_length(description) <= 200),
  image_url text,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  status text not null default 'new' check (status in ('new', 'confirmed', 'in_progress', 'resolved')),
  confirmations int not null default 0,
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index reports_user_created_idx on public.reports (user_id, created_at desc);
create index reports_hidden_idx on public.reports (hidden);

-- البلاغ الجديد: السيرفر هو اللي يحدد الحالة والعدادات، ويطبّق الحد اليومي
create or replace function public.before_report_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today_start timestamptz := date_trunc('day', now() at time zone 'Africa/Cairo') at time zone 'Africa/Cairo';
  today_count int;
begin
  new.user_id := auth.uid();
  new.status := 'new';
  new.confirmations := 0;
  new.hidden := false;
  new.created_at := now();
  new.updated_at := now();
  new.resolved_at := null;

  -- نقفل على المستخدم عشان طلبين في نفس اللحظة ميعدّوش الحد
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  select count(*) into today_count
    from public.reports where user_id = new.user_id and created_at >= today_start;
  if today_count >= public.app_setting('daily_limit') then
    raise exception 'وصلت للحد اليومي (% بلاغات). جرّب بكرة.', public.app_setting('daily_limit');
  end if;
  return new;
end;
$$;

create trigger reports_before_insert
  before insert on public.reports
  for each row execute function public.before_report_insert();

-- ---------- التأكيدات ----------
create table public.confirmations (
  report_id uuid not null references public.reports (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id) -- بيمنع التأكيد مرتين
);

-- ---------- سجل الحالة ----------
create table public.report_history (
  id bigint generated always as identity primary key,
  report_id uuid not null references public.reports (id) on delete cascade,
  from_status text not null,
  to_status text not null,
  by_name text not null,
  at timestamptz not null default now()
);
create index report_history_report_idx on public.report_history (report_id, at desc);

-- ---------- العمليات (RPC) ----------
-- "أنا كمان شايفها"
create or replace function public.confirm_report(p_report_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.reports;
begin
  if auth.uid() is null then raise exception 'لازم تسجّل دخول الأول.'; end if;
  select * into r from public.reports where id = p_report_id for update;
  if not found or (r.hidden and not public.is_admin()) then raise exception 'البلاغ مش موجود.'; end if;
  if r.user_id = auth.uid() then raise exception 'مش ممكن تأكّد على بلاغك أنت.'; end if;
  if r.status = 'resolved' then raise exception 'البلاغ ده اتحلّ خلاص.'; end if;

  insert into public.confirmations (report_id, user_id) values (p_report_id, auth.uid())
    on conflict do nothing;
  if not found then raise exception 'أكّدت على البلاغ ده قبل كده.'; end if;

  update public.reports set
    confirmations = confirmations + 1,
    status = case
      when status = 'new' and confirmations + 1 >= public.app_setting('auto_confirm_threshold') then 'confirmed'
      else status end,
    updated_at = now()
  where id = p_report_id;
end;
$$;

-- المشرف: تغيير الحالة + السجل
create or replace function public.set_report_status(p_report_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  old_status text;
  admin_name text;
begin
  if not public.is_admin() then raise exception 'المشرف بس اللي يغيّر الحالة.'; end if;
  if p_status not in ('new', 'confirmed', 'in_progress', 'resolved') then raise exception 'حالة مش معروفة.'; end if;
  select status into old_status from public.reports where id = p_report_id for update;
  if not found then raise exception 'البلاغ مش موجود.'; end if;
  if old_status = p_status then return; end if;

  update public.reports set
    status = p_status,
    resolved_at = case when p_status = 'resolved' then now() else null end,
    updated_at = now()
  where id = p_report_id;

  select name into admin_name from public.profiles where id = auth.uid();
  insert into public.report_history (report_id, from_status, to_status, by_name)
  values (p_report_id, old_status, p_status, coalesce(admin_name, 'مشرف'));
end;
$$;

-- المشرف: إخفاء / إظهار
create or replace function public.set_report_hidden(p_report_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'المشرف بس اللي يخفي البلاغات.'; end if;
  update public.reports set hidden = p_hidden, updated_at = now() where id = p_report_id;
  if not found then raise exception 'البلاغ مش موجود.'; end if;
end;
$$;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.reports enable row level security;
alter table public.confirmations enable row level security;
alter table public.report_history enable row level security;

-- profiles: كل واحد يشوف نفسه، والمشرف يشوف الكل. مفيش تعديل من التطبيق (عشان الـ role)
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

-- reports: الكل يشوف الظاهر، وصاحب البلاغ والمشرف يشوفوا المخفي
create policy "reports: read visible" on public.reports
  for select to anon, authenticated
  using (not hidden or user_id = auth.uid() or public.is_admin());
create policy "reports: insert own" on public.reports
  for insert to authenticated with check (user_id = auth.uid());
-- مفيش update/delete مباشر: التعديل من خلال الـ RPC بس

-- confirmations: تشوف تأكيداتك بس. الإضافة من خلال confirm_report
create policy "confirmations: read own" on public.confirmations
  for select to authenticated using (user_id = auth.uid());

-- السجل: للمشرف ولصاحب البلاغ
create policy "history: admin or owner" on public.report_history
  for select to authenticated using (
    public.is_admin()
    or exists (select 1 from public.reports r where r.id = report_id and r.user_id = auth.uid())
  );

-- الصلاحيات على مستوى الجداول (فوق الـ RLS)
revoke all on public.profiles, public.reports, public.confirmations, public.report_history from anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.reports to anon, authenticated;
grant insert (type, description, image_url, lat, lng) on public.reports to authenticated;
grant select on public.confirmations to authenticated;
grant select on public.report_history to authenticated;

revoke execute on function public.confirm_report(uuid), public.set_report_status(uuid, text),
  public.set_report_hidden(uuid, boolean) from public, anon;
grant execute on function public.confirm_report(uuid), public.set_report_status(uuid, text),
  public.set_report_hidden(uuid, boolean) to authenticated;
revoke execute on function public.handle_new_user(), public.before_report_insert() from public, anon, authenticated;

-- ---------- Realtime: الخريطة بتتحدّث لوحدها ----------
alter publication supabase_realtime add table public.reports;

-- ---------- صور البلاغات ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-photos', 'report-photos', true, 600 * 1024, array['image/jpeg'])
on conflict (id) do nothing;

-- الرفع في فولدر المستخدم بس: report-photos/<user_id>/<file>.jpg
create policy "photos: upload to own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'report-photos' and (storage.foldername(name))[1] = auth.uid()::text);
