-- TRI.BE Race: 계정과 크루.
-- Supabase 대시보드 → SQL Editor 에 이 파일 전체를 붙여넣고 Run. 여러 번 실행해도 안전하게 썼다.
-- 로그인은 이메일 코드(OTP)로 시작한다. 애플·카카오 로그인은 나중에 대시보드의 Auth Providers 에서 켠다.

-- ---------- 프로필 ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null default '러너' check (char_length(nickname) between 1 and 16),
  skin text not null default 'base',
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles insert self" on public.profiles;
create policy "profiles insert self" on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles update self" on public.profiles;
create policy "profiles update self" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- 가입하면 프로필을 저절로 만든다
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- 크루 ----------
create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 20),
  logo_path text,
  owner_id uuid not null references public.profiles (id),
  invite_code text not null unique default upper(substr(md5(random()::text), 1, 6)),
  created_at timestamptz not null default now()
);
alter table public.crews enable row level security;

-- status: pending(가입 신청) / active(크루원). role: owner(크루장) / member
create table if not exists public.crew_members (
  crew_id uuid not null references public.crews (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'pending' check (status in ('pending', 'active')),
  created_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
-- 한 사람은 한 크루에만 들어가 있을 수 있다(신청은 여러 곳 가능)
create unique index if not exists crew_members_one_active on public.crew_members (user_id) where status = 'active';
alter table public.crew_members enable row level security;

-- 정책 안에서 쓰는 도우미. security definer 라서 정책끼리 서로 부르며 도는 일이 없다.
create or replace function public.is_crew_owner(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from crews where id = c and owner_id = auth.uid());
$$;
create or replace function public.is_crew_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from crew_members where crew_id = c and user_id = auth.uid() and status = 'active');
$$;

drop policy if exists "crews read" on public.crews;
create policy "crews read" on public.crews for select to authenticated using (true);
drop policy if exists "crews update owner" on public.crews;
create policy "crews update owner" on public.crews for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "crews delete owner" on public.crews;
create policy "crews delete owner" on public.crews for delete to authenticated using (owner_id = auth.uid());
-- 만들기는 create_crew() 로만 한다(크루장 등록까지 한 번에)

drop policy if exists "members read" on public.crew_members;
create policy "members read" on public.crew_members for select to authenticated
  using (user_id = auth.uid() or public.is_crew_member(crew_id) or public.is_crew_owner(crew_id));
-- 승인(pending → active)은 크루장만
drop policy if exists "members approve" on public.crew_members;
create policy "members approve" on public.crew_members for update to authenticated
  using (public.is_crew_owner(crew_id)) with check (public.is_crew_owner(crew_id));
-- 나가기(본인) 또는 거절·내보내기(크루장). 크루장 자신은 나갈 수 없다(넘기거나 크루를 지운다).
drop policy if exists "members leave or kick" on public.crew_members;
create policy "members leave or kick" on public.crew_members for delete to authenticated
  using ((user_id = auth.uid() and role <> 'owner') or (public.is_crew_owner(crew_id) and role <> 'owner'));

-- ---------- 함수 ----------
-- 크루 만들기: 만든 사람이 크루장으로 바로 들어간다
create or replace function public.create_crew(crew_name text) returns public.crews
language plpgsql security definer set search_path = public as $$
declare c crews;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다'; end if;
  if exists (select 1 from crew_members where user_id = auth.uid() and status = 'active') then
    raise exception '이미 크루에 들어가 있습니다';
  end if;
  insert into crews (name, owner_id) values (crew_name, auth.uid()) returning * into c;
  insert into crew_members (crew_id, user_id, role, status) values (c.id, auth.uid(), 'owner', 'active');
  delete from crew_members where user_id = auth.uid() and status = 'pending';
  return c;
end $$;

-- 초대 코드로 가입 신청
create or replace function public.request_join(code text) returns public.crews
language plpgsql security definer set search_path = public as $$
declare c crews;
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다'; end if;
  select * into c from crews where invite_code = upper(trim(code));
  if c.id is null then raise exception '초대 코드가 맞지 않습니다'; end if;
  if exists (select 1 from crew_members where user_id = auth.uid() and status = 'active') then
    raise exception '이미 크루에 들어가 있습니다';
  end if;
  insert into crew_members (crew_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return c;
end $$;

-- 크루장 넘기기
create or replace function public.transfer_owner(crew uuid, new_owner uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from crews where id = crew and owner_id = auth.uid()) then raise exception '크루장만 할 수 있습니다'; end if;
  if not exists (select 1 from crew_members where crew_id = crew and user_id = new_owner and status = 'active') then
    raise exception '크루원에게만 넘길 수 있습니다';
  end if;
  update crew_members set role = 'member' where crew_id = crew and user_id = auth.uid();
  update crew_members set role = 'owner' where crew_id = crew and user_id = new_owner;
  update crews set owner_id = new_owner where id = crew;
end $$;

-- 초대 코드 새로 만들기(유출됐을 때)
create or replace function public.renew_invite(crew uuid) returns text
language plpgsql security definer set search_path = public as $$
declare code text := upper(substr(md5(random()::text), 1, 6));
begin
  update crews set invite_code = code where id = crew and owner_id = auth.uid();
  if not found then raise exception '크루장만 할 수 있습니다'; end if;
  return code;
end $$;

grant execute on function public.create_crew(text), public.request_join(text), public.transfer_owner(uuid, uuid), public.renew_invite(uuid) to authenticated;

-- ---------- 크루 로고 (Storage) ----------
-- 공개 읽기 버킷. 경로는 <crew_id>/logo-<시각>.jpg, 쓰기는 그 크루의 크루장만.
insert into storage.buckets (id, name, public) values ('crew-logos', 'crew-logos', true) on conflict (id) do nothing;
drop policy if exists "crew logos write" on storage.objects;
create policy "crew logos write" on storage.objects for insert to authenticated
  with check (bucket_id = 'crew-logos' and public.is_crew_owner(((storage.foldername(name))[1])::uuid));
drop policy if exists "crew logos delete" on storage.objects;
create policy "crew logos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'crew-logos' and public.is_crew_owner(((storage.foldername(name))[1])::uuid));
