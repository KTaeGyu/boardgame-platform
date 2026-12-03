/** 로그인 화면 — 이메일·비밀번호로 로그인 / 가입, 또는 게스트 입장 */
import { useState } from 'react'
import { loginGuest, signIn, signUp } from './session.ts'

export function LoginPage() {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async (f: () => Promise<string | null>) => {
    setBusy(true)
    setMsg(null)
    setMsg(await f())
    setBusy(false)
  }

  return (
    <main className="page login">
      <h1>보드게임 플랫폼</h1>
      <form
        className="col"
        onSubmit={(e) => {
          e.preventDefault()
          void run(() => (mode === 'in' ? signIn(email, password) : signUp(email, password, nickname)))
        }}
      >
        <div className="tabs">
          <button type="button" className={mode === 'in' ? '' : 'ghost'} onClick={() => setMode('in')}>
            로그인
          </button>
          <button type="button" className={mode === 'up' ? '' : 'ghost'} onClick={() => setMode('up')}>
            가입
          </button>
        </div>
        <input type="email" autoComplete="email" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          placeholder="비밀번호 (8자 이상)"
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {mode === 'up' && <input placeholder="별명" maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} required />}
        <button type="submit" disabled={busy}>
          {mode === 'in' ? '로그인' : '가입하고 들어가기'}
        </button>
        <button type="button" className="ghost" disabled={busy} onClick={() => void run(loginGuest)}>
          게스트로 입장
        </button>
        {msg && <p className="msg">{msg}</p>}
      </form>
    </main>
  )
}
