/**
 * 방 — /room/<코드>. 들어오면 격자만 깔린 빈 테이블이다.
 * 어떤 게임이 깔려도 화면 위 가운데에 시스템 메뉴(게임 불러오기 | 방 코드 | 나가기)가 붙는다(`system.ts`). Esc 메뉴에는 나가기만 겹친다(불러오기는 시스템 메뉴에만).
 * 방 코드는 늘 보이지 않는다 — «방 코드» 를 누르면 복사하고 창으로 보여 준다.
 * 왼쪽 위 «전체화면» — 폰에서 주소창을 걷는다. 못 하는 브라우저(아이폰)는 홈 화면에 추가하는 법을 알려 준다.
 * 같은 코드로 들어온 사람은 같은 테이블을 보고, 새로고침해도 남는다(`sync.ts`). 자리·관전자 권한은 아직 — 누구나 움직인다.
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { logout } from '../auth/session.ts'
import { parseGame } from '../engine/parse.ts'
import { games } from '../games.ts'
import type { Game } from '../schema/game.ts'
import { Table } from '../table/Table.tsx'
import { canFullscreen, standalone, useFullscreen } from './fullscreen.ts'
import { useRoomSync } from './sync.ts'
import { withSystem } from './system.ts'
import type { State } from '../engine/state.ts'

/** 빈 테이블 — 오브젝트 없이 격자만 */
const EMPTY = (() => {
  const r = parseGame({ id: 'empty', name: '빈 테이블', objects: [] })
  if (!r.ok) throw new Error(r.error)
  return r.game
})()

export function Room() {
  const { code = '' } = useParams()
  const nav = useNavigate()
  const sync = useRoomSync(code)
  const [playing, setPlaying] = useState<Game>(() => withSystem(EMPTY))
  /** 이어 받을 상태 — 저장된 방·다른 사람이 새로 깐 게임 */
  const [init, setInit] = useState<State | undefined>()
  /** 이 화면에서 «게임 불러오기» 로 막 깔았나 — 그때만 방에 알린다 */
  const [announce, setAnnounce] = useState(false)
  // 같은 게임을 다시 불러와도 테이블을 새로 깔도록
  const [round, setRound] = useState(0)
  // 저장된 방을 다 읽으면 그 모습으로 깐다
  useEffect(() => {
    if (sync.loading || !sync.saved) return
    setPlaying(withSystem(sync.saved.game))
    setInit(sync.saved.state)
    setAnnounce(false)
    setRound((r) => r + 1)
  }, [sync.loading, sync.saved])
  // 다른 사람이 다른 게임을 깔았으면 새로 깔고, 같은 게임이면 테이블이 덮는다
  const remote = useMemo(() => (sync.remote ? { ...sync.remote, game: withSystem(sync.remote.game) } : undefined), [sync.remote])
  useEffect(() => {
    if (!remote || remote.game.id === playing.id) return
    setPlaying(remote.game)
    setInit(remote.state)
    setAnnounce(false)
    setRound((r) => r + 1)
  }, [remote]) // eslint-disable-line react-hooks/exhaustive-deps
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
    setInit(undefined)
    setAnnounce(true)
    setRound((r) => r + 1)
  }

  if (sync.loading) return <main className="page">방 불러오는 중…</main>

  return (
    <>
      <Table
        key={`${playing.id}#${round}`}
        game={playing}
        viewer={viewer}
        games={games}
        init={init}
        announce={announce}
        onChange={sync.push}
        remote={remote && remote.game.id === playing.id ? remote : undefined}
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
