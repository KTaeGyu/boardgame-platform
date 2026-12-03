-- 기본 보안 조이기 — 0001·0002 다음에 SQL Editor 에서 Run. 여러 번 돌려도 된다.
--
-- 비밀번호는 이 표들에 없다. Supabase Auth 가 auth.users 에 bcrypt 해시로만 두고, 앱은 비밀번호를 저장하지 않는다.

-- ① profiles: 화면(로그인한 사람)이 고칠 수 있는 칸은 별명 하나뿐 — 역할·id·만든 때는 칸 단위로 막는다
revoke update on public.profiles from authenticated;
grant update (nickname) on public.profiles to authenticated;

-- ② 별명 길이 (긴 글·빈 글 막기). 가입 때 넘어온 별명도 20자로 자른다
update public.profiles set nickname = left(btrim(nickname), 20) where char_length(nickname) > 20 or nickname <> btrim(nickname);
alter table public.profiles drop constraint if exists profiles_nickname_len;
alter table public.profiles add constraint profiles_nickname_len check (char_length(nickname) <= 20);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, left(btrim(coalesce(new.raw_user_meta_data ->> 'nickname', split_part(coalesce(new.email, ''), '@', 1))), 20))
  on conflict (id) do nothing;
  return new;
end $$;

-- ③ 게임: 올린 사람(author)은 늘 «지금 로그인한 사람» — 남의 이름으로 못 올린다. 고칠 때도 바꾸지 못한다
create or replace function public.games_set_author()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.author = auth.uid();
  else
    new.author = old.author;
  end if;
  return new;
end $$;

drop trigger if exists games_set_author on public.games;
create trigger games_set_author before insert or update on public.games
  for each row execute function public.games_set_author();

-- 게임 정의 크기 상한 (1MB) — 거대한 JSON 으로 DB 를 채우지 못하게
alter table public.games drop constraint if exists games_def_size;
alter table public.games add constraint games_def_size check (pg_column_size(def) <= 1048576);

-- ④ 함수 검색 경로 고정 (Supabase 보안 점검 «function_search_path_mutable» 경고 해소)
alter function public.profiles_keep_role() set search_path = public;
alter function public.touch_updated_at() set search_path = public;

-- ⑤ 함수 실행 권한 — 트리거용 함수는 API 로 직접 부를 수 없게
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.profiles_keep_role() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.games_set_author() from public, anon, authenticated;
