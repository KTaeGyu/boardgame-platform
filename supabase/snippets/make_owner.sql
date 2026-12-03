-- 가입한 계정 하나를 owner(또는 dev)로 — SQL Editor 에서 메일만 바꿔 Run.
-- 화면에서는 역할을 못 바꾼다 (0001 의 profiles_keep_role 트리거). 바꾼 뒤 앱에서 로그아웃 → 다시 로그인하면 반영.
update public.profiles
set role = 'owner'   -- 'dev' 로 바꾸면 등록 권한만 주는 개발자
where id = (select id from auth.users where email = '<가입한 이메일>');

-- 확인
select p.nickname, p.role, u.email from public.profiles p join auth.users u on u.id = p.id order by p.created_at;
