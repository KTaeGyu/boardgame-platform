/**
 * Supabase 연결 — 앱 전체가 이 `supabase` 하나를 쓴다.
 * 값은 `.env.local` 의 VITE_SUPABASE_URL · VITE_SUPABASE_ANON_KEY (공개용 키만).
 * 값이 없으면 null — 로그인·저장 없이 로컬 게임만 돈다.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/** 로그인은 탭마다 따로 기억한다(sessionStorage) — 창 둘로 두 사람을 시험할 수 있다. 브라우저를 닫으면 다시 로그인 */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key, { auth: { storage: sessionStorage, persistSession: true } }) : null

/** 연결 상태 */
export type DbStatus = { ok: true; tables: boolean } | { ok: false; reason: string }

/**
 * 연결을 잰다 — games 표를 한 줄 읽어 본다.
 * 표가 아직 없으면 연결은 된 것(tables: false). 키·주소가 틀리면 ok: false.
 */
export async function checkDb(): Promise<DbStatus> {
  if (!supabase) return { ok: false, reason: '.env.local 에 VITE_SUPABASE_URL · VITE_SUPABASE_ANON_KEY 가 없다' }
  try {
    const { error } = await supabase.from('games').select('id').limit(1)
    if (!error) return { ok: true, tables: true }
    if (error.code === 'PGRST205' || error.code === '42P01') return { ok: true, tables: false }
    return { ok: false, reason: `${error.code ?? ''} ${error.message}`.trim() }
  } catch (e) {
    return { ok: false, reason: String(e) }
  }
}
