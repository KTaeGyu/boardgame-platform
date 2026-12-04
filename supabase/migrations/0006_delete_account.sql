-- 탈퇴 — 화면의 [탈퇴] 가 부른다. 0005 다음에 SQL Editor 에서 Run. 여러 번 돌려도 된다.
--
-- 지우는 것: 내가 올린 게임 → 로그인 계정(auth.users). profiles 는 계정을 따라 저절로 지워진다(on delete cascade).
-- 남는 것: 다른 이용자가 이미 복제해 고친 콘텐츠(그 사람이 author) — 이용약관 3조와 같다.
-- 게스트(익명)는 부르지 않는다(지울 개인정보가 없다) — 불러도 지워질 뿐이다.

create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'NOT_SIGNED_IN'; end if;
  delete from public.games where author = me;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
