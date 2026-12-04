/**
 * 메인 화면 — 로그인 뒤 첫 화면. 게임 타이틀 화면처럼 배경 위 가운데에 모은다.
 * 위: 제목 · 그림 / 아래: 게임 시작 · 게임 만들기 · 옵션 · 나가기.
 * «게임 시작» 은 창을 띄워 방 찾기 · 방 만들기를 고른다(방 찾기가 생기면 방 목록 화면으로). 게임은 방 안에서 고른다.
 * 방 찾기·게임 만들기는 아직 없다(멀티플레이 · 게임 등록 단계에서).
 */
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { HERO } from '../auth/Showcase.tsx'
import { canAuthor, logout, setNickname, type Session } from '../auth/session.ts'
import { LeaveDialog } from './UserBar.tsx'

const ROLE: Record<Session['role'], string> = { admin: '관리자', dev: '개발자', player: '플레이어', guest: '게스트' }
const VOLUME = 'bgp:volume'

/** 방 코드 — 헷갈리는 글자(0·O·1·I·L)를 뺀 6자 */
function newRoomCode(): string {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => abc[b % abc.length]).join('')
}

export function Lobby({ session }: { session: Session }) {
  const nav = useNavigate()
  const [dialog, setDialog] = useState<'start' | 'options' | 'exit' | null>(null)
  const author = canAuthor(session.role)
  const makeNote = session.role === 'guest' ? '회원만' : author ? '준비 중' : '권한 필요'

  return (
    <main className="title-screen">
      <div className="corner">
        <b>{session.nickname || '이름 없음'}</b>
        <span className="role">{ROLE[session.role]}</span>
      </div>

      <div className="title-stack">
        <h1 className="game-title">보드게임 플랫폼</h1>
        <div className="hero" aria-hidden>
          {HERO}
        </div>

        <nav className="title-menu">
          <button className="primary" onClick={() => setDialog('start')}>
            게임 시작
          </button>
          <button disabled>
            게임 만들기 <small>{makeNote}</small>
          </button>
          <button onClick={() => setDialog('options')}>옵션</button>
          <button onClick={() => setDialog('exit')}>나가기</button>
        </nav>
      </div>

      {dialog === 'start' && (
        <div className="menu-veil" onPointerDown={() => setDialog(null)}>
          <div className="menu start" onPointerDown={(e) => e.stopPropagation()}>
            <h2>게임 시작</h2>
            <div className="choices">
              <button className="tile" disabled>
                <span className="icon">🔍</span>
                <b>방 찾기</b>
                <small>준비 중이에요</small>
              </button>
              <button className="tile" onClick={() => nav(`/room/${newRoomCode()}`)}>
                <span className="icon">🎲</span>
                <b>방 만들기</b>
                <small>방을 만들고 안에서 게임을 골라요</small>
              </button>
            </div>
            <button className="ghost" onClick={() => setDialog(null)}>
              닫기
            </button>
          </div>
        </div>
      )}
      {dialog === 'options' && <Options session={session} onClose={() => setDialog(null)} />}
      {dialog === 'exit' && (
        <div className="menu-veil" onPointerDown={() => setDialog(null)}>
          <div className="menu" onPointerDown={(e) => e.stopPropagation()}>
            <h2>나갈까요?</h2>
            <p className="hint">{session.role === 'guest' ? '게스트 기록은 이어지지 않아요.' : '로그아웃해요.'}</p>
            <button onClick={() => void logout()}>나가기</button>
            <button className="ghost" onClick={() => setDialog(null)}>
              취소
            </button>
          </div>
        </div>
      )}
    </main>
  )
}

/** 옵션 — 볼륨 · 별명 · 탈퇴 */
function Options({ session, onClose }: { session: Session; onClose: () => void }) {
  const [volume, setVolume] = useState(() => Number(localStorage.getItem(VOLUME) ?? 70))
  const [nick, setNick] = useState(session.nickname)
  const [msg, setMsg] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const member = session.role !== 'guest'
  if (leaving) return <LeaveDialog onClose={() => setLeaving(false)} />
  return (
    <div className="menu-veil" onPointerDown={onClose}>
      <div className="menu options" onPointerDown={(e) => e.stopPropagation()}>
        <h2>옵션</h2>
        <label className="vol">
          볼륨 {volume}
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onChange={(e) => {
              setVolume(Number(e.target.value))
              localStorage.setItem(VOLUME, e.target.value)
            }}
          />
        </label>
        {member && (
          <form
            className="vol"
            onSubmit={(e) => {
              e.preventDefault()
              void setNickname(nick).then((m) => setMsg(m ?? '별명을 바꿨어요'))
            }}
          >
            별명
            <span className="nick">
              <input maxLength={20} value={nick} onChange={(e) => setNick(e.target.value)} />
              <button type="submit" disabled={nick.trim() === session.nickname}>
                저장
              </button>
            </span>
          </form>
        )}
        {msg && <p className="msg">{msg}</p>}
        <button onClick={onClose}>닫기</button>
        {member && (
          <button className="link danger" onClick={() => setLeaving(true)}>
            탈퇴
          </button>
        )}
      </div>
    </div>
  )
}
