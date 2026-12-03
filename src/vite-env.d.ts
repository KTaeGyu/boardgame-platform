/// <reference types="vite/client" />

/** `.env.local` 에서 오는 값 — 공개용만 (VITE_ 로 시작하면 브라우저에 그대로 나간다) */
interface ImportMetaEnv {
  /** Supabase 프로젝트 주소 */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase 공개용 키 (publishable · anon). ⛔ secret · service_role 은 넣지 않는다 */
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Cloudflare Turnstile 사이트 키 (공개값). 없으면 사람 확인을 건너뛴다. ⛔ 비밀 키는 Supabase 대시보드에만 */
  readonly VITE_TURNSTILE_SITE_KEY?: string
}
