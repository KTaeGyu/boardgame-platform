-- 가입한 계정 하나의 역할을 바꾼다 — SQL Editor 에서 메일만 바꿔 Run.
-- admin 은 나 하나(시스템 오브젝트까지) · dev 는 게임 등록만 · player 는 되돌리기.
-- 화면에서는 역할을 못 바꾼다 (0001 의 profiles_keep_role 트리거). 바꾼 뒤 앱에서 로그아웃 → 다시 로그인하면 반영.
update public.profiles
set role = 'dev'   -- 'admin' · 'dev' · 'player'
where id = (select id from auth.users where email = '<가입한 이메일>');

-- 확인
select p.nickname, p.role, u.email from public.profiles p join auth.users u on u.id = p.id order by p.created_at;
