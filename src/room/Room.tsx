/**
 * 방 — /room/<코드>. 들어오면 격자만 깔린 빈 테이블이다.
 * 어떤 게임이 깔려도 화면 위 가운데에 시스템 메뉴(게임 불러오기 | 방 코드 | 나가기)가 붙는다(`system.ts`). Esc 메뉴에도 불러오기·나가기가 있다.
 * 방 코드는 늘 보이지 않는다 — «방 코드» 를 누르면 복사하고 창으로 보여 준다.
 * 왼쪽 위 «전체화면» — 폰에서 주소창을 걷는다. 못 하는 브라우저(아이폰)는 홈 화면에 추가하는 법을 알려 준다.
 * 지금은 혼자 쓰는 방이다 — 멀티플레이(Realtime) 단계에서 같은 코드로 여럿이 들어온다.
 */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { logout } from '../auth/session.ts'
import { parseGame } from '../engine/parse.ts'
import { games } from '../games.ts'
import type { Game } from '../schema/game.ts'
import { Table } from '../table/Table.tsx'
import { canFullscreen, standalone, useFullscreen } from './fullscreen.ts'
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
  const fs = useFullscreen()
  // 전체화면을 못 하는 브라우저 — 홈 화면에 추가하는 법 창
  const [homeHint, setHomeHint] = useState(false)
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
        {!standalone && (
          <button className="ghost" onClick={() => (canFullscreen ? fs.toggle(() => setHomeHint(true)) : setHomeHint(true))}>
            {fs.on ? '전체화면 끄기' : '전체화면'}
          </button>
        )}
      </div>
      {/* 플레이어 자리 — 오른쪽 위 세로. 멀티플레이에서는 «누구를 몇 번째 자리에 앉힌다» 로 바뀐다 */}
      {playing.players > 1 && (
        <div className="seat-bar">
          {Array.from({ length: playing.players }, (_, i) => i + 1).map((p) => (
            <button key={p} className={p === viewer ? '' : 'ghost'} onClick={() => setViewer(p)}>
              P{p} 시점
            </button>
          ))}
        </div>
      )}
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
      {homeHint && (
        <div className="menu-veil" onPointerDown={() => setHomeHint(false)}>
          <div className="menu" onPointerDown={(e) => e.stopPropagation()}>
            <h2>전체화면</h2>
            <p className="hint">이 브라우저에서는 바로 전체화면이 되지 않아요.</p>
            <p className="hint">브라우저 메뉴(아이폰은 아래 공유 버튼)에서 «홈 화면에 추가» 를 누른 뒤 홈 화면 아이콘으로 열면 주소창 없이 꽉 찬 화면으로 열려요.</p>
            <button onClick={() => setHomeHint(false)}>닫기</button>
          </div>
        </div>
      )}
    </>
  )
}
