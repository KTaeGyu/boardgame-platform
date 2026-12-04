/**
 * 방 — /room/<코드>. 들어오면 게임 고르기, 고르면 테이블.
 * 테이블 안에서도 Esc → 게임 불러오기로 바꿀 수 있다. «게임 나가기» 는 방으로, «← 로비» 는 방을 나간다.
 * 지금은 혼자 쓰는 방이다 — 멀티플레이(Realtime) 단계에서 같은 코드로 여럿이 들어온다.
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { logout, type Session } from '../auth/session.ts'
import { entries, games } from '../games.ts'
import { UserBar } from '../lobby/UserBar.tsx'
import type { Game } from '../schema/game.ts'
import { Table } from '../table/Table.tsx'

export function Room({ session }: { session: Session }) {
  const { code = '' } = useParams()
  const nav = useNavigate()
  const [playing, setPlaying] = useState<Game | null>(null)
  // 같은 게임을 다시 불러와도 테이블을 새로 깔도록
  const [round, setRound] = useState(0)
  // 멀티플레이 전까지는 한 화면에서 보는 사람을 바꿔 가며 시험한다
  const [viewer, setViewer] = useState(1)
  const load = (g: Game) => {
    setPlaying(g)
    setRound((r) => r + 1)
  }

  if (playing)
    return (
      <>
        <Table
          key={`${playing.id}#${round}`}
          game={playing}
          viewer={viewer}
          games={games}
          onLoad={load}
          onLeave={() => setPlaying(null)}
          onLogout={() => void logout()}
        />
        <div className="topbar">
          <button onClick={() => setPlaying(null)}>← 방</button>
          <span className="tip">Esc 메뉴</span>
          {playing.players > 1 &&
            Array.from({ length: playing.players }, (_, i) => i + 1).map((p) => (
              <button key={p} className={p === viewer ? '' : 'ghost'} onClick={() => setViewer(p)}>
                P{p} 시점
              </button>
            ))}
        </div>
      </>
    )

  return (
    <main className="page wide">
      <UserBar
        session={session}
        left={
          <>
            <button className="ghost" onClick={() => nav('/')}>
              ← 로비
            </button>
            <span className="room-code">
              방 <b>{code}</b>
            </span>
          </>
        }
      />
      <h2>게임 고르기</h2>
      <ul className="game-grid">
        {entries.map((e) => (
          <li key={e.file}>
            {e.game ? (
              <button className="tile" onClick={() => load(e.game!)}>
                <b>{e.game.name}</b>
                <small>{e.game.players}인</small>
              </button>
            ) : (
              <details className="tile bad">
                <summary>⚠ {e.file} — 검사 실패</summary>
                <pre>{e.error}</pre>
              </details>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}
