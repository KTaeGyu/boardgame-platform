/** 화면 위 내 정보 줄 — 별명(바꾸기) · 역할 · 로그아웃 */
import { useState } from 'react'
import { deleteAccount, logout, setNickname, type Session } from '../auth/session.ts'

const ROLE: Record<Session['role'], string> = { owner: '운영자', dev: '개발자', player: '플레이어', guest: '게스트' }

export function UserBar({ session, left }: { session: Session; left?: React.ReactNode }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  return (
    <header className="userbar">
      <div className="left">{left}</div>
      <div className="me">
        {editing !== null ? (
          <form
            className="nick"
            onSubmit={(e) => {
              e.preventDefault()
              void setNickname(editing).then((m) => (m ? setMsg(m) : (setEditing(null), setMsg(null))))
            }}
          >
            <input autoFocus maxLength={20} value={editing} onChange={(e) => setEditing(e.target.value)} />
            <button type="submit">저장</button>
            <button type="button" className="ghost" onClick={() => (setEditing(null), setMsg(null))}>
              취소
            </button>
          </form>
        ) : (
          <>
            <b>{session.nickname}</b>
            {session.role !== 'guest' && (
              <button className="link" title="별명 바꾸기" onClick={() => setEditing(session.nickname)}>
                ✎
              </button>
            )}
            <span className="role">{ROLE[session.role]}</span>
          </>
        )}
        {msg && <span className="msg">{msg}</span>}
        <button className="ghost" onClick={() => void logout()}>
          로그아웃
        </button>
        {session.role !== 'guest' && (
          <button className="link danger" onClick={() => setLeaving(true)}>
            탈퇴
          </button>
        )}
      </div>
      {leaving && <LeaveDialog onClose={() => setLeaving(false)} />}
    </header>
  )
}

/** 탈퇴 확인 — 되돌릴 수 없으니 «탈퇴» 를 직접 쳐야 버튼이 눌린다 */
function LeaveDialog({ onClose }: { onClose: () => void }) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <div className="menu-veil" onPointerDown={busy ? undefined : onClose}>
      <div className="menu" onPointerDown={(e) => e.stopPropagation()}>
        <h2>탈퇴</h2>
        <p className="hint">{'계정과 내가 올린 게임이 바로 지워지고,\n되돌릴 수 없어요.\n\n다른 사람이 이미 복제해 고친 게임은 남아요.'}</p>
        <input autoFocus placeholder="확인하려면 «탈퇴» 라고 입력" value={typed} onChange={(e) => setTyped(e.target.value)} />
        <button
          className="danger"
          disabled={typed.trim() !== '탈퇴' || busy}
          onClick={() => {
            setBusy(true)
            void deleteAccount().then((m) => (setMsg(m), setBusy(false)))
          }}
        >
          탈퇴하기
        </button>
        <button className="ghost" disabled={busy} onClick={onClose}>
          취소
        </button>
        {msg && <p className="msg">{msg}</p>}
      </div>
    </div>
  )
}
