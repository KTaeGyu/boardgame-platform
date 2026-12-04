/**
 * 방 — /room/<코드>. 들어오면 격자만 깔린 빈 테이블이다.
 * 어떤 게임이 깔려도 화면 위 가운데에 시스템 메뉴(게임 불러오기 | 방 코드 | 나가기)가 붙는다(`system.ts`). Esc 메뉴에도 불러오기·나가기가 있다.
 * 방 코드는 늘 보이지 않는다 — «방 코드» 를 누르면 복사하고 창으로 보여 준다.
 * 지금은 혼자 쓰는 방이다 — 멀티플레이(Realtime) 단계에서 같은 코드로 여럿이 들어온다.
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { logout } from '../auth/session.ts'
import { parseGame } from '../engine/parse.ts'
import { games } from '../games.ts'
import type { Game } from '../schema/game.ts'
import { Table } from '../table/Table.tsx'
import { withSystem } from './system.ts'

/** 빈 테이블 — 오브젝트 없이 격자만 */
const EMPTY = (() => {
  const r = parseGame({ id: 'empty', name: '빈 테이블', objects: [] })
  if (!r.ok) throw new Error(r.error)
  return r.game
})()

export function Room() {
  const { code = '' } = useParams()
  const nav = useNavigate()
  const [playing, setPlaying] = useState<Game>(() => withSystem(EMPTY))
  // 같은 게임을 다시 불러와도 테이블을 새로 깔도록
  const [round, setRound] = useState(0)
  // 멀티플레이 전까지는 한 화면에서 보는 사람을 바꿔 가며 시험한다
  const [viewer, setViewer] = useState(1)
  // 방 코드 창 — 복사가 됐나(브라우저가 막으면 false)
  const [codeShown, setCodeShown] = useState<boolean | null>(null)
  const showCode = () =>
    navigator.clipboard.writeText(code).then(
      () => setCodeShown(true),
      () => setCodeShown(false),
    )
  const load = (g: Game) => {
    setPlaying(withSystem(g))
    setRound((r) => r + 1)
  }

  return (
    <>
      <Table
        key={`${playing.id}#${round}`}
        game={playing}
        viewer={viewer}
        games={games}
        onLoad={load}
        onCode={() => void showCode()}
        onLeave={() => nav('/')}
        onLogout={() => void logout()}
      />
      <div className="topbar room-bar">
        <span className="tip">Esc 메뉴</span>
        {playing.players > 1 &&
          Array.from({ length: playing.players }, (_, i) => i + 1).map((p) => (
            <button key={p} className={p === viewer ? '' : 'ghost'} onClick={() => setViewer(p)}>
              P{p} 시점
            </button>
          ))}
      </div>
      {codeShown !== null && (
        <div className="menu-veil" onPointerDown={() => setCodeShown(null)}>
          <div className="menu" onPointerDown={(e) => e.stopPropagation()}>
            <h2>방 코드</h2>
            <p className="room-code">{code}</p>
            <p className="hint">{codeShown ? '복사됐어요. 함께할 사람에게 보내 주세요.' : '복사하지 못했어요. 위 코드를 직접 알려 주세요.'}</p>
            <button onClick={() => setCodeShown(null)}>닫기</button>
          </div>
        </div>
      )}
    </>
  )
}
