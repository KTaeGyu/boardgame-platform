-- 관리자(admin) 권한 · 탈퇴해도 올린 게임은 관리자에게 남긴다. SQL Editor 에서 Run. 여러 번 돌려도 된다.
-- 약관·처리방침 판도 함께 올린다(2026-12-05) — src/legal/texts.ts 와 같은 값.
-- 🔴 화면 배포(push)보다 먼저 돌린다.

-- ① 역할 owner → admin. admin 은 나 하나 — 시스템 오브젝트(editable: false · sys_ 이름)까지 만든다. dev 는 게임 등록만
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'admin' where role = 'owner';
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'dev', 'player'));

-- ② 등록 권한: admin·dev 이고, 게스트가 아니고, 지금 판에 동의한 사람만 (0004 와 같고 이름만)
create or replace function public.can_author()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     and exists (
       select 1 from public.profiles p, public.legal_current() c
       where p.id = auth.uid() and p.role in ('admin', 'dev')
         and p.terms_version = c.terms and p.privacy_version = c.privacy
     );
$$;
grant execute on function public.can_author() to anon, authenticated;

-- ③ 지금 판
create or replace function public.legal_current()
returns table (terms text, privacy text) language sql immutable set search_path = public as $$
  select '2026-12-05'::text, '2026-12-05'::text
$$;

-- ④ 올린 사람(author)은 화면(API)에서는 못 바꾼다. DB 소유자로 도는 것(탈퇴 함수 · SQL Editor)만 바꿀 수 있다
create or replace function public.games_set_author()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.author = auth.uid();
  elsif current_user not in ('postgres', 'supabase_admin') then
    new.author = old.author;
  end if;
  return new;
end $$;
revoke execute on function public.games_set_author() from public, anon, authenticated;

-- ⑤ 탈퇴 — 게임은 관리자(admin)에게. 관리자가 없으면 올린 사람 칸만 비운다
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  admin uuid;
begin
  if me is null then raise exception 'NOT_SIGNED_IN'; end if;
  select id into admin from public.profiles where role = 'admin' and id <> me order by created_at limit 1;
  update public.games set author = admin where author = me;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
