/** 화면 위 내 정보 줄 — 별명(바꾸기) · 역할 · 로그아웃 */
import { useState } from 'react'
import { deleteAccount, logout, setNickname, type Session } from '../auth/session.ts'

const ROLE: Record<Session['role'], string> = { admin: '관리자', dev: '개발자', player: '플레이어', guest: '게스트' }

export function UserBar({ session, left }: { session: Session; left?: React.ReactNode }) {
  const [editing, setEditing] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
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
      </div>
    </header>
  )
}

/** 탈퇴 확인 — 되돌릴 수 없으니 «탈퇴» 를 직접 쳐야 버튼이 눌린다 */
export function LeaveDialog({ onClose }: { onClose: () => void }) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <div className="menu-veil" onPointerDown={busy ? undefined : onClose}>
      <div className="menu" onPointerDown={(e) => e.stopPropagation()}>
        <h2>탈퇴</h2>
        <p className="hint">{'계정이 바로 지워지고, 되돌릴 수 없어요.\n\n올린 게임은 지워지지 않고 운영자에게 넘어가요.\n남기기 싫은 게임은 탈퇴 전에 지우거나\n문의처로 알려 주세요.'}</p>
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
