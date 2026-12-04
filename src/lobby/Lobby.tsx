/**
 * 로비 — 로그인 뒤 첫 화면. 큰 카드 셋: 방 만들기 · 방 참가 · 게임 만들기.
 * 방 만들기는 새 방 주소(/room/<코드>)로 간다. 게임은 방 안에서 고른다.
 * 방 참가·게임 만들기는 아직 없다(멀티플레이 · 게임 등록 단계에서).
 */
import { useNavigate } from 'react-router'
import { canAuthor, type Session } from '../auth/session.ts'
import { UserBar } from './UserBar.tsx'

/** 방 코드 — 헷갈리는 글자(0·O·1·I·L)를 뺀 6자 */
function newRoomCode(): string {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => abc[b % abc.length]).join('')
}

export function Lobby({ session }: { session: Session }) {
  const nav = useNavigate()
  const author = canAuthor(session.role)
  return (
    <main className="page wide">
      <UserBar session={session} left={<h1 className="brand">보드게임 플랫폼</h1>} />
      <section className="lobby">
        <button className="tile" onClick={() => nav(`/room/${newRoomCode()}`)}>
          <span className="icon">🎲</span>
          <b>방 만들기</b>
          <small>방을 만들고 안에서 게임을 골라요</small>
        </button>
        <button className="tile" disabled>
          <span className="icon">🚪</span>
          <b>방 참가</b>
          <small>준비 중이에요</small>
        </button>
        <button className="tile" disabled>
          <span className="icon">✏️</span>
          <b>게임 만들기</b>
          <small>{session.role === 'guest' ? '가입한 회원만 만들 수 있어요' : author ? '준비 중이에요' : '만들기 권한이 필요해요'}</small>
        </button>
      </section>
    </main>
  )
}
