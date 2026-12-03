/**
 * 로그인 화면 — 이메일·비밀번호 한 벌에 [로그인] [가입] 두 버튼. 화면이 바뀌지 않는다.
 * 별명은 가입 때 묻지 않고(메일 앞부분으로 시작) 목록 화면에서 바꾼다.
 * «가입» 은 동의 창(약관·처리방침·만 14세)을 먼저 띄우고, 모두 동의해야 가입한다.
 */
import { useState } from 'react'
import { loginGuest, signIn, signUp } from './session.ts'
import { Showcase } from './Showcase.tsx'
import { ConsentDialog, DocModal } from '../legal/Consent.tsx'
import { PRIVACY, TERMS, type LegalDoc } from '../legal/texts.ts'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [consent, setConsent] = useState(false)
  const [doc, setDoc] = useState<LegalDoc | null>(null)

  const run = async (f: () => Promise<string | null>) => {
    setBusy(true)
    setMsg(null)
    setMsg(await f())
    setBusy(false)
  }

  return (
    <div className="split">
      <main className="page login">
        <h1>보드게임 플랫폼</h1>
        <form
          className="col"
          onSubmit={(e) => {
            e.preventDefault()
            const up = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'up'
            if (up) setConsent(true)
            else void run(() => signIn(email, password))
          }}
        >
          <input type="email" autoComplete="email" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input
            type="password"
            autoComplete="current-password"
            placeholder="비밀번호 (8자 이상)"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="tabs">
            <button type="submit" value="in" disabled={busy}>
              로그인
            </button>
            <button type="submit" value="up" className="ghost" disabled={busy}>
              가입
            </button>
          </div>
          <button type="button" className="ghost" disabled={busy} onClick={() => void run(loginGuest)}>
            게스트로 입장
          </button>
          <p className="hint">처음이면 이메일과 비밀번호를 정하고 «가입» — 별명은 들어가서 바꿀 수 있어요</p>
          {msg && <p className="msg">{msg}</p>}
          <p className="legal-links">
            <button type="button" className="link" onClick={() => setDoc(TERMS)}>
              이용약관
            </button>
            ·
            <button type="button" className="link" onClick={() => setDoc(PRIVACY)}>
              개인정보 처리방침
            </button>
          </p>
        </form>
      </main>
      {consent && (
        <ConsentDialog
          keys={['terms', 'privacy', 'age']}
          title="가입 동의"
          lead={email}
          confirm="동의하고 가입"
          cancel="취소"
          busy={busy}
          onConfirm={() => void run(() => signUp(email, password, '')).then(() => setConsent(false))}
          onCancel={() => setConsent(false)}
        />
      )}
      {doc && <DocModal doc={doc} onClose={() => setDoc(null)} />}
      <Showcase />
    </div>
  )
}
