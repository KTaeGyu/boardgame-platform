/**
 * 로그인 — Supabase Auth (이메일 + 비밀번호 · 게스트는 익명 로그인).
 * 화면은 `useSession`·`signIn`·`signUp`·`loginGuest`·`logout`·`setNickname`·`acceptLegal`·`canAuthor` 만 본다.
 *
 * - 가입은 약관·처리방침·만 14세 동의가 있어야 된다(DB 가 거절). 동의한 판이 지금 판과 다르면 `needsConsent` — 화면이 다시 묻는다
 *
 * - 역할(role)은 DB `profiles.role` 에서 읽는다. 바꾸는 것은 SQL Editor 에서만 (`supabase/snippets/make_admin.sql`)
 * - 기본 로그인은 탭(창)마다 따로이고, 2시간 동안 아무것도 안 하면 풀린다. «로그인 유지» 면 로그아웃할 때까지 (`lib/supabase.ts`)
 * - `.env.local` 이 없으면(Supabase 없음) 예전 더미로 돈다: 아무 값으로나 admin 으로 들어간다
 * - 나중에: 더 갱 계정(id + scrypt 해시)을 첫 로그인 때 대조해 새 계정으로 옮긴다
 */
import type { User } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { PRIVACY_VERSION, TERMS_VERSION } from '../legal/texts.ts'
import { authMode, setAuthMode, supabase } from '../lib/supabase.ts'

/**
 * 역할.
 * - `admin`: 관리자 — 나 하나. 게임 등록 + 시스템 오브젝트(`editable: false` · `sys_` 이름)
 * - `dev`: 개발권한을 받은 사람 — 게임 등록만
 * - `player`: 가입한 플레이어
 * - `guest`: 가입 없이 입장
 */
export type Role = 'admin' | 'dev' | 'player' | 'guest'

/** 지금 창의 로그인. needsConsent: 약관·처리방침이 바뀌어 다시 동의해야 한다 (게스트는 늘 false) */
export type Session = { id: string; nickname: string; role: Role; needsConsent: boolean }

/** 아직 모름(불러오는 중)이면 undefined */
let current: Session | null | undefined = undefined
const watchers = new Set<(s: Session | null | undefined) => void>()

function put(s: Session | null): void {
  current = s
  for (const w of watchers) w(s)
}

/** Supabase 사용자 → 화면의 Session (역할·별명은 profiles 에서) */
async function sync(user: User | null): Promise<void> {
  if (!user) return put(null)
  if (user.is_anonymous) return put({ id: user.id, nickname: `손님${user.id.slice(0, 4)}`, role: 'guest', needsConsent: false })
  const { data } = await supabase!.from('profiles').select('nickname, role, terms_version, privacy_version').eq('id', user.id).maybeSingle()
  put({
    id: user.id,
    nickname: data?.nickname || (user.email ?? '').split('@')[0],
    role: (data?.role as Role) ?? 'player',
    needsConsent: data?.terms_version !== TERMS_VERSION || data?.privacy_version !== PRIVACY_VERSION,
  })
}

/** «로그인 유지» 를 안 했을 때 — 이만큼 아무것도 안 하면 로그아웃 */
export const IDLE_MS = 2 * 60 * 60 * 1000
const ACTIVE = 'bgp:lastActive'
/** 오래 쉬어서 풀렸으면 로그인 화면이 한 번 알려 준다 */
export const EXPIRED = 'bgp:expired'

function idleTooLong(): boolean {
  const t = Number(sessionStorage.getItem(ACTIVE) ?? 0)
  return authMode() === 'session' && t > 0 && Date.now() - t > IDLE_MS
}

if (supabase) {
  // 쉰 시간 재기 — 누르거나 키를 칠 때마다(1분에 한 번만 적는다)
  let last = 0
  const touch = () => {
    const now = Date.now()
    if (now - last < 60_000) return
    last = now
    sessionStorage.setItem(ACTIVE, String(now))
  }
  addEventListener('pointerdown', touch, { passive: true })
  addEventListener('keydown', touch, { passive: true })
  setInterval(() => {
    if (current && idleTooLong()) {
      sessionStorage.setItem(EXPIRED, '1')
      void logout()
    }
  }, 60_000)
  // 콜백 안에서 바로 Supabase 를 부르면 막힐 수 있어 한 박자 미룬다 (공식 문서 권고)
  supabase.auth.onAuthStateChange(
    (_e, s) =>
      void setTimeout(() => {
        // 다시 열었는데 이미 오래 쉬었으면 들어가지 않고 로그아웃
        if (s?.user && idleTooLong()) {
          sessionStorage.setItem(EXPIRED, '1')
          return void logout()
        }
        if (s?.user) sessionStorage.setItem(ACTIVE, String(Date.now()))
        void sync(s?.user ?? null)
      }),
  )
} else {
  current = null
}

/** 등록(오브젝트·게임 만들기)을 할 수 있는 역할인가 */
export function canAuthor(role: Role): boolean {
  return role === 'admin' || role === 'dev'
}

/** Supabase 오류 글 → 사람이 읽는 글 */
function say(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return '이메일 또는 비밀번호가 맞지 않아요'
  if (/already registered|already exists/i.test(msg)) return '이미 가입된 이메일이에요'
  if (/password.*(at least|short)/i.test(msg)) return '비밀번호가 너무 짧아요 (8자 이상)'
  if (/email.*invalid|invalid.*email/i.test(msg)) return '이메일 형식이 맞지 않아요'
  if (/anonymous sign-ins are disabled/i.test(msg)) return '지금은 게스트 입장이 닫혀 있어요'
  if (/email not confirmed/i.test(msg)) return '메일함의 확인 링크를 먼저 눌러 주세요'
  if (/database error saving new user|consent_required/i.test(msg)) return '약관에 모두 동의해야 가입할 수 있어요'
  if (/captcha/i.test(msg)) return '사람 확인이 끝나지 않았어요. 잠시 뒤 다시 눌러 주세요'
  if (/rate limit/i.test(msg)) return '잠시 뒤에 다시 해 주세요'
  if (/weak|pwned|leaked/i.test(msg)) return '너무 흔한 비밀번호예요. 다른 것으로 해 주세요'
  return msg
}

/** 로그인. 실패하면 사람이 읽는 글을 돌려준다 */
export async function signIn(email: string, password: string, captchaToken?: string, remember = false): Promise<string | null> {
  setAuthMode(remember)
  if (!supabase) return put({ id: 'admin', nickname: '나', role: 'admin', needsConsent: false }), null
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken } })
  return error ? say(error.message) : null
}

/**
 * 가입 — 약관·처리방침(지금 판)·만 14세 이상에 동의한 뒤에만 부른다. DB 도 동의 없이는 거절한다.
 * 확인 메일을 끈 프로젝트면 바로 로그인된다. 별명이 비면 메일 앞부분. 실패하거나 안내할 것이 있으면 글을 돌려준다
 */
export async function signUp(email: string, password: string, nickname: string, captchaToken?: string, remember = false): Promise<string | null> {
  setAuthMode(remember)
  if (!supabase) return put({ id: 'admin', nickname: nickname || '나', role: 'admin', needsConsent: false }), null
  const meta: Record<string, unknown> = { terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION, age14: true }
  if (nickname.trim()) meta.nickname = nickname.trim()
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: meta, captchaToken } })
  if (error) return say(error.message)
  return data.session ? null : '메일함의 확인 링크를 누른 뒤 로그인해 주세요'
}

/** 게스트 입장 (익명 로그인) */
export async function loginGuest(captchaToken?: string, remember = false): Promise<string | null> {
  setAuthMode(remember)
  if (!supabase) {
    const n = Math.floor(1000 + Math.random() * 9000)
    return put({ id: `guest-${n}`, nickname: `손님${n}`, role: 'guest', needsConsent: false }), null
  }
  const { error } = await supabase.auth.signInAnonymously({ options: { captchaToken } })
  return error ? say(error.message) : null
}

/** 별명 바꾸기 (1~20자). 게스트는 못 바꾼다. 실패하면 글을 돌려준다 */
export async function setNickname(nickname: string): Promise<string | null> {
  const name = nickname.trim()
  const me = current
  if (!me || me.role === 'guest') return '게스트는 별명을 바꿀 수 없어요'
  if (!name || name.length > 20) return '별명은 1~20자로 해 주세요'
  if (supabase) {
    const { error } = await supabase.from('profiles').update({ nickname: name }).eq('id', me.id)
    if (error) return say(error.message)
  }
  put({ ...me, nickname: name })
  return null
}

/** 바뀐 약관·처리방침에 다시 동의 */
export async function acceptLegal(): Promise<string | null> {
  const me = current
  if (!me || me.role === 'guest') return null
  if (supabase) {
    const { error } = await supabase.rpc('accept_legal', { p_terms: TERMS_VERSION, p_privacy: PRIVACY_VERSION })
    if (error) return say(error.message)
  }
  put({ ...me, needsConsent: false })
  return null
}

/** 탈퇴 — 계정과 올린 게임을 지우고 로그아웃. 실패하면 글을 돌려준다 */
export async function deleteAccount(): Promise<string | null> {
  if (!supabase) return put(null), null
  const { error } = await supabase.rpc('delete_account')
  if (error) return /function .*does not exist|could not find the function/i.test(error.message) ? '탈퇴 기능이 아직 준비되지 않았어요' : say(error.message)
  await logout()
  return null
}

/** 로그아웃 — 이 브라우저만 (다른 기기의 로그인은 그대로) */
export async function logout(): Promise<void> {
  if (supabase) await supabase.auth.signOut({ scope: 'local' })
  put(null)
}

/** 화면이 로그인 상태를 따라가게 한다. 불러오는 중이면 undefined */
export function useSession(): Session | null | undefined {
  const [s, set] = useState(current)
  useEffect(() => {
    watchers.add(set)
    set(current)
    return () => {
      watchers.delete(set)
    }
  }, [])
  return s
}
