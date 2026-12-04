/** 화면 위 내 정보 줄 — 별명(바꾸기) · 역할 · 로그아웃 */
import { useState } from 'react'
import { logout, setNickname, type Session } from '../auth/session.ts'

const ROLE: Record<Session['role'], string> = { owner: '운영자', dev: '개발자', player: '플레이어', guest: '게스트' }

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
