/**
 * 로그인 — 지금은 더미다. 버튼만 누르면 들어간다.
 *
 * 진짜 로그인(Supabase Auth)으로 바꿀 때 이 파일만 갈아 끼운다. 화면은 `useSession`·`login*`·`logout` 만 본다.
 * 그때 더 갱 계정(이메일 + scrypt 해시)을 첫 로그인 때 옮겨 오면 기존 id/pw 를 그대로 쓸 수 있다.
 *
 * 표는 sessionStorage 에 둔다 — 새로고침은 넘기되 새 창은 따라가지 않는다.
 * 창마다 다른 사람으로 붙어 멀티플레이를 한 PC 에서 시험할 수 있다.
 */
import { useEffect, useState } from 'react'

/**
 * 역할.
 * - `owner`: 오브젝트·게임 등록 가능 (지금은 나)
 * - `dev`: 개발권한을 받은 사람 — 등록 가능 (나중)
 * - `player`: 로그인한 플레이어
 * - `guest`: 로그인 없이 입장 — 기록이 남지 않는다
 */
export type Role = 'owner' | 'dev' | 'player' | 'guest'

/** 지금 창의 로그인 */
export type Session = { id: string; nickname: string; role: Role }

const KEY = 'bgp:session'

let current: Session | null = read()
const watchers = new Set<(s: Session | null) => void>()

function read(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Partial<Session>
    return typeof s.id === 'string' && typeof s.nickname === 'string' && typeof s.role === 'string' ? (s as Session) : null
  } catch {
    return null
  }
}

function put(s: Session | null): void {
  current = s
  try {
    if (s) sessionStorage.setItem(KEY, JSON.stringify(s))
    else sessionStorage.removeItem(KEY)
  } catch {
    /* 기억하지 못할 뿐이다 */
  }
  for (const w of watchers) w(s)
}

/** 등록(오브젝트·게임 만들기)을 할 수 있는 역할인가 */
export function canAuthor(role: Role): boolean {
  return role === 'owner' || role === 'dev'
}

/** 더미 로그인 — id/pw 없이 owner 로 들어간다 */
export function loginDummy(): void {
  put({ id: 'owner', nickname: '나', role: 'owner' })
}

/** 게스트 입장 — 창마다 다른 사람이 되도록 번호를 붙인다 */
export function loginGuest(): void {
  const n = Math.floor(1000 + Math.random() * 9000)
  put({ id: `guest-${n}`, nickname: `손님${n}`, role: 'guest' })
}

/** 로그아웃 */
export function logout(): void {
  put(null)
}

/** 화면이 로그인 상태를 따라가게 한다 */
export function useSession(): Session | null {
  const [s, set] = useState(current)
  useEffect(() => {
    watchers.add(set)
    return () => {
      watchers.delete(set)
    }
  }, [])
  return s
}
