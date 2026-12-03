-- 표 사용 권한 — 이 프로젝트는 새 표를 API(공개 키)에 저절로 열어 주지 않는다 (0001 만 돌리면 42501 permission denied).
-- 여기서 «표를 쓸 수 있다» 를 열고, «어느 줄을 쓸 수 있나» 는 0001 의 RLS 정책이 그대로 막는다.
-- SQL Editor 에 붙여 넣고 Run. 여러 번 돌려도 된다.

grant usage on schema public to anon, authenticated;

-- 게임: 누구나 읽기 · 쓰기는 로그인한 사람에게 열되 RLS(can_author)가 owner·dev 만 통과시킨다
grant select on public.games to anon, authenticated;
grant insert, update, delete on public.games to authenticated;

-- 사람: 로그인한 사람만, 자기 줄만(RLS) · role 은 트리거가 막는다
grant select, update on public.profiles to authenticated;

grant execute on function public.can_author() to anon, authenticated;
