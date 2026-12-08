-- 방 — 새로고침해도 남고, 같은 코드로 들어온 사람이 같은 테이블을 본다. SQL Editor 에서 Run. 여러 번 돌려도 된다.
-- 🔴 화면 배포(push)보다 먼저 돌린다 — 표가 없으면 방은 저장 없이 혼자 쓰는 방으로 돈다.
--
-- 실시간 전달은 Realtime Broadcast(채널 room:<코드>)로 하고, 이 표는 «마지막 모습» 을 들고 있다 —
-- 새로고침·늦게 들어온 사람이 여기서 이어 받는다.
-- 지금은 방 코드를 아는 로그인한 사람(게스트 포함)이면 누구나 읽고 고친다. 자리·관전자 권한은 다음 단계.

create table if not exists public.rooms (
  code       text primary key check (code ~ '^[A-Z0-9]{4,12}$'),
  host       uuid references auth.users (id) on delete set null default auth.uid(),
  -- 깔린 게임 정의(시스템 오브젝트 빼고) · 테이블 상태 — 둘 다 앱이 만든 JSON 그대로
  game       jsonb,
  state      jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rooms enable row level security;

drop policy if exists "rooms: 로그인하면 읽기" on public.rooms;
create policy "rooms: 로그인하면 읽기" on public.rooms
  for select to authenticated using (true);

drop policy if exists "rooms: 로그인하면 만들기" on public.rooms;
create policy "rooms: 로그인하면 만들기" on public.rooms
  for insert to authenticated with check (true);

drop policy if exists "rooms: 로그인하면 고치기" on public.rooms;
create policy "rooms: 로그인하면 고치기" on public.rooms
  for update to authenticated using (true) with check (true);

drop policy if exists "rooms: 방장만 지우기" on public.rooms;
create policy "rooms: 방장만 지우기" on public.rooms
  for delete to authenticated using (host = auth.uid());

grant select, insert, update, delete on public.rooms to authenticated;

-- 방장은 늘 «처음 만든 사람» — 화면에서 못 바꾼다
create or replace function public.rooms_keep_host()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.host = auth.uid();
  else
    new.host = old.host;
  end if;
  new.updated_at = now();
  return new;
end $$;
revoke execute on function public.rooms_keep_host() from public, anon, authenticated;

drop trigger if exists rooms_keep_host on public.rooms;
create trigger rooms_keep_host before insert or update on public.rooms
  for each row execute function public.rooms_keep_host();

-- 크기 상한 (게임 + 상태 2MB)
alter table public.rooms drop constraint if exists rooms_size;
alter table public.rooms add constraint rooms_size check (coalesce(pg_column_size(game), 0) + coalesce(pg_column_size(state), 0) <= 2097152);
