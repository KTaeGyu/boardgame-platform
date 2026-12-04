/**
 * 로그인 화면 — 이메일·비밀번호 한 벌에 [로그인] [가입] 두 버튼. 화면이 바뀌지 않는다.
 * 별명은 가입 때 묻지 않고(메일 앞부분으로 시작) 목록 화면에서 바꾼다.
 * «가입» 은 동의 창(약관·처리방침·만 14세)을 먼저 띄우고, 모두 동의해야 가입한다.
 */
import { useRef, useState } from 'react'
import { loginGuest, signIn, signUp } from './session.ts'
import { Showcase } from './Showcase.tsx'
import { CAPTCHA_KEY, Captcha, type CaptchaHandle } from './Captcha.tsx'
import { Help } from '../ui/Help.tsx'
import { ConsentDialog, DocModal } from '../legal/Consent.tsx'
import { PRIVACY, TERMS, type LegalDoc } from '../legal/texts.ts'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [consent, setConsent] = useState(false)
  const [doc, setDoc] = useState<LegalDoc | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const captcha = useRef<CaptchaHandle>(null)
  /** 사람 확인을 켰는데 아직 안 끝났으면 막는다 */
  const waiting = !!CAPTCHA_KEY && !token

  const run = async (f: () => Promise<string | null>) => {
    setBusy(true)
    setMsg(null)
    setMsg(await f())
    setBusy(false)
    captcha.current?.reset() // 토큰은 한 번 쓰면 끝
  }

  return (
    <div className="split">
      <main className="page login">
        <h1>
          보드게임 플랫폼
          <Help
            text={
              '처음 오셨다면 이메일과 비밀번호를 입력하고\n가입을 눌러 주세요.\n\n별명은 로그인한 뒤에 바꿀 수 있어요.\n게스트는 게임만 할 수 있고, 만들 수는 없어요.'
            }
          />
        </h1>
        <form
          className="col"
          onSubmit={(e) => {
            e.preventDefault()
            const up = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'up'
            if (up) setConsent(true)
            else void run(() => signIn(email, password, token ?? undefined))
          }}
        >
          <input
            type="email"
            id="email"
            name="email"
            autoComplete="username"
            placeholder="이메일"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            id="password"
            name="password"
            autoComplete="current-password"
            placeholder="비밀번호 (8자 이상)"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="tabs">
            <button type="submit" value="in" disabled={busy || waiting}>
              로그인
            </button>
            <button type="submit" value="up" className="ghost" disabled={busy || waiting}>
              가입
            </button>
          </div>
          <button type="button" className="ghost" disabled={busy || waiting} onClick={() => void run(() => loginGuest(token ?? undefined))}>
            게스트로 입장
          </button>
          <Captcha ref={captcha} onToken={setToken} />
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
          busy={busy || waiting}
          onConfirm={() => void run(() => signUp(email, password, '', token ?? undefined)).then(() => setConsent(false))}
          onCancel={() => setConsent(false)}
        />
      )}
      {doc && <DocModal doc={doc} onClose={() => setDoc(null)} />}
      <Showcase />
    </div>
  )
}
