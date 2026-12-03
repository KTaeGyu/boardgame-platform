-- 가입 동의 — 이용약관·개인정보 처리방침·만 14세 이상. 0003 다음에 SQL Editor 에서 Run. 여러 번 돌려도 된다.
--
-- - 동의 없이는 가입이 안 된다 (화면을 거치지 않고 API 로 가입해도 DB 가 거절한다)
-- - 동의한 판(날짜)을 profiles 에 남긴다. 판이 바뀌면 다시 동의할 때까지 등록 권한이 막히고, 화면은 로그인 때 다시 묻는다
-- - 게스트(익명)는 동의 없이 들어오지만 등록 권한은 절대 없다
--
-- 🔴 판을 올릴 때: src/legal/texts.ts 의 TERMS_VERSION·PRIVACY_VERSION 과 아래 legal_current() 를 같은 값으로 바꾸는 새 migration 을 더한다

alter table public.profiles add column if not exists terms_version text;
alter table public.profiles add column if not exists privacy_version text;
alter table public.profiles add column if not exists agreed_at timestamptz;

-- 지금 판
create or replace function public.legal_current()
returns table (terms text, privacy text) language sql immutable set search_path = public as $$
  select '2026-12-03'::text, '2026-12-03'::text
$$;
grant execute on function public.legal_current() to anon, authenticated;

-- 가입: 게스트가 아니면 지금 판 동의 + 만 14세 이상이 있어야 한 줄을 만든다. 없으면 가입 자체를 거절
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  c record;
begin
  if coalesce(new.is_anonymous, false) then
    insert into public.profiles (id, nickname) values (new.id, '') on conflict (id) do nothing;
    return new;
  end if;
  select * into c from public.legal_current();
  if m ->> 'terms_version' is distinct from c.terms
     or m ->> 'privacy_version' is distinct from c.privacy
     or coalesce((m ->> 'age14')::boolean, false) is not true then
    raise exception 'CONSENT_REQUIRED';
  end if;
  insert into public.profiles (id, nickname, terms_version, privacy_version, agreed_at)
  values (new.id, left(btrim(coalesce(m ->> 'nickname', split_part(coalesce(new.email, ''), '@', 1))), 20), c.terms, c.privacy, now())
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- 다시 동의 (판이 바뀌었을 때) — 지금 판과 같은 값만 받는다
create or replace function public.accept_legal(p_terms text, p_privacy text)
returns void language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  select * into c from public.legal_current();
  if p_terms is distinct from c.terms or p_privacy is distinct from c.privacy then raise exception 'VERSION_MISMATCH'; end if;
  update public.profiles set terms_version = c.terms, privacy_version = c.privacy, agreed_at = now() where id = auth.uid();
end $$;
revoke execute on function public.accept_legal(text, text) from public, anon;
grant execute on function public.accept_legal(text, text) to authenticated;

-- 등록 권한: owner·dev 이고, 게스트가 아니고, 지금 판에 동의한 사람만
create or replace function public.can_author()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     and exists (
       select 1 from public.profiles p, public.legal_current() c
       where p.id = auth.uid() and p.role in ('owner', 'dev')
         and p.terms_version = c.terms and p.privacy_version = c.privacy
     );
$$;
grant execute on function public.can_author() to anon, authenticated;
