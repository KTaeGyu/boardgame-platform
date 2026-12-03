/**
 * 가입·로그인·게스트 입장 앞의 사람 확인 — Cloudflare Turnstile.
 * 사이트 키(공개값)가 `VITE_TURNSTILE_SITE_KEY` 에 있을 때만 뜬다. 없으면 아무것도 안 그리고 토큰은 늘 null.
 * 토큰은 한 번 쓰면 끝이다 — 로그인 시도마다 `reset()` 으로 새로 받는다.
 * 검사는 Supabase(Auth → Attack Protection → Captcha)가 비밀 키로 한다. 비밀 키는 앱에 들어오지 않는다.
 */
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'

export const CAPTCHA_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''

type Turnstile = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loading: Promise<Turnstile> | null = null
function load(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  loading ??= new Promise((ok, fail) => {
    const s = document.createElement('script')
    s.src = SRC
    s.async = true
    s.onload = () => (window.turnstile ? ok(window.turnstile) : fail(new Error('turnstile')))
    s.onerror = fail
    document.head.appendChild(s)
  })
  return loading
}

export type CaptchaHandle = { reset: () => void }

/** @param onToken 확인되면 토큰, 만료·실패면 null */
export const Captcha = forwardRef<CaptchaHandle, { onToken: (t: string | null) => void }>(function Captcha({ onToken }, ref) {
  const box = useRef<HTMLDivElement>(null)
  const id = useRef<string | null>(null)
  const cb = useRef(onToken)
  cb.current = onToken

  useImperativeHandle(ref, () => ({
    reset: () => {
      cb.current(null)
      if (id.current && window.turnstile) window.turnstile.reset(id.current)
    },
  }))

  useEffect(() => {
    if (!CAPTCHA_KEY) return
    let gone = false
    load()
      .then((t) => {
        if (gone || !box.current) return
        id.current = t.render(box.current, {
          sitekey: CAPTCHA_KEY,
          theme: 'dark',
          language: 'ko',
          size: 'flexible',
          callback: (tok: string) => cb.current(tok),
          'expired-callback': () => cb.current(null),
          'error-callback': () => cb.current(null),
        })
      })
      .catch(() => cb.current(null))
    return () => {
      gone = true
      if (id.current && window.turnstile) window.turnstile.remove(id.current)
      id.current = null
    }
  }, [])

  if (!CAPTCHA_KEY) return null
  return <div className="captcha" ref={box} />
})
