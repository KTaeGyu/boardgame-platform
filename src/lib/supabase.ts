/**
 * Supabase 연결 — 앱 전체가 이 `supabase` 하나를 쓴다.
 * 값은 `.env.local` 의 VITE_SUPABASE_URL · VITE_SUPABASE_ANON_KEY (공개용 키만).
 * 값이 없으면 null — 로그인·저장 없이 로컬 게임만 돈다.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * 로그인을 어디에 기억하나 — 탭마다 정한다 (sessionStorage 의 MODE).
 * - `session`(기본): 이 탭에만. 탭을 닫거나 2시간 동안 아무것도 안 하면 로그아웃 (session.ts 가 잰다). 창 둘로 두 사람을 시험할 수 있다
 * - `local`(«로그인 유지»): 브라우저에 남겨 로그아웃할 때까지 유지. 새 탭에서도 그대로
 * 지우기는 이 탭의 자리에서만 — 다른 탭의 «유지» 로그인을 건드리지 않는다
 */
const MODE = 'bgp:authMode'
type Mode = 'session' | 'local'

export function authMode(): Mode {
  const m = sessionStorage.getItem(MODE)
  if (m === 'session' || m === 'local') return m
  // 새 탭: 브라우저에 «유지» 로그인이 남아 있으면 그것을 이어 쓴다
  const kept = Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
  const mode: Mode = kept ? 'local' : 'session'
  sessionStorage.setItem(MODE, mode)
  return mode
}

/** 로그인 직전에 부른다 — 이번 로그인을 어디에 기억할지 */
export function setAuthMode(remember: boolean): void {
  sessionStorage.setItem(MODE, remember ? 'local' : 'session')
}

const store = () => (authMode() === 'local' ? localStorage : sessionStorage)
const authStorage = {
  getItem: (k: string) => store().getItem(k),
  setItem: (k: string, v: string) => store().setItem(k, v),
  removeItem: (k: string) => store().removeItem(k),
}

export const supabase: SupabaseClient | null = url && key ? createClient(url, key, { auth: { storage: authStorage, persistSession: true } }) : null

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
