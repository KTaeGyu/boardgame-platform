-- 약관·처리방침 판 올림 (2026-12-04) — 콘텐츠 이용 허락 범위를 넓혔다(홍보·예시·복제 수정·AI 학습).
-- src/legal/texts.ts 의 TERMS_VERSION·PRIVACY_VERSION 과 같은 값이어야 한다.
-- 🔴 화면 배포(push)보다 먼저 돌린다 — 화면이 먼저 나가면 판이 안 맞아 가입·다시 동의가 거절된다.
-- 돌리면 기존 가입자는 다음 로그인 때 다시 동의 창을 본다.

create or replace function public.legal_current()
returns table (terms text, privacy text) language sql immutable set search_path = public as $$
  select '2026-12-04'::text, '2026-12-04'::text
$$;
