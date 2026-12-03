-- 첫 표 — 사람(권한)과 게임 정의.
-- Supabase 대시보드 → SQL Editor 에 통째로 붙여 넣고 Run. 여러 번 돌려도 되게 if not exists 로 썼다.
--
-- 권한(role): owner 나 · dev 내가 등록 권한을 준 사람 · player 그 밖
-- 등록(쓰기)은 owner·dev 만, 읽기는 누구나(로그인 안 해도). role 은 화면에서 못 바꾸고 이 SQL Editor 에서만 바꾼다.

-- ── 사람 ───────────────────────────────────────────────
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nickname   text not null default '',
  role       text not null default 'player' check (role in ('owner', 'dev', 'player')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles: 자기 것 읽기" on public.profiles;
create policy "profiles: 자기 것 읽기" on public.profiles
  for select using (auth.uid() = id);

-- 별명만 고칠 수 있다 — role 은 아래 트리거가 막는다
drop policy if exists "profiles: 자기 것 고치기" on public.profiles;
create policy "profiles: 자기 것 고치기" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.profiles_keep_role()
returns trigger language plpgsql as $$
begin
  -- SQL Editor(서비스 권한)에서 바꾸는 것만 허용
  if new.role is distinct from old.role and auth.role() <> 'service_role' and auth.uid() is not null then
    raise exception 'role 은 바꿀 수 없다';
  end if;
  return new;
end $$;

drop trigger if exists profiles_keep_role on public.profiles;
create trigger profiles_keep_role before update on public.profiles
  for each row execute function public.profiles_keep_role();

-- 가입하면 profiles 한 줄을 만든다
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'nickname', split_part(coalesce(new.email, ''), '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 쓰기 권한이 있나 (owner·dev)
create or replace function public.can_author()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('owner', 'dev'));
$$;

-- ── 게임 정의 ───────────────────────────────────────────
-- def 는 games/*.json 과 같은 JSON 그대로. 검사는 앱(parseGame)이 올리기 전에 한다
create table if not exists public.games (
  id         text primary key check (id ~ '^[a-z][a-z0-9_]{0,39}$'),
  name       text not null,
  def        jsonb not null,
  author     uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.games enable row level security;

drop policy if exists "games: 누구나 읽기" on public.games;
create policy "games: 누구나 읽기" on public.games
  for select using (true);

drop policy if exists "games: 등록 권한자만 쓰기" on public.games;
create policy "games: 등록 권한자만 쓰기" on public.games
  for all using (public.can_author()) with check (public.can_author());

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists games_touch on public.games;
create trigger games_touch before update on public.games
  for each row execute function public.touch_updated_at();
