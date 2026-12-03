/**
 * 진입점 — 로그인 → 게임 고르기 → 테이블.
 * 게임은 `games/*.json` 을 빌드 때 읽어 스키마로 검사한다. 틀린 게임은 목록에 오류와 함께 뜬다.
 */
import { useEffect, useState } from 'react'
import { canAuthor, loginDummy, loginGuest, logout, useSession } from './auth/session.ts'
import { parseGame } from './engine/parse.ts'
import { checkDb, type DbStatus } from './lib/supabase.ts'
import type { Game } from './schema/game.ts'
import { Table } from './table/Table.tsx'

type Entry = { file: string; game: Game | null; error: string | null }

const files = import.meta.glob('../games/*.json', { eager: true, import: 'default' })
const entries: Entry[] = Object.entries(files).map(([path, raw]) => {
  const file = path.split('/').pop()!
  const r = parseGame(raw)
  return r.ok ? { file, game: r.game, error: null } : { file, game: null, error: r.error }
})

const games = entries.flatMap((e) => (e.game ? [e.game] : []))

export default function App() {
  const session = useSession()
  const [playing, setPlaying] = useState<Game | null>(null)
  // 같은 게임을 다시 불러와도 테이블을 새로 깔도록
  const [round, setRound] = useState(0)
  // 멀티플레이 전까지는 한 화면에서 보는 사람을 바꿔 가며 시험한다
  const [viewer, setViewer] = useState(1)
  const [db, setDb] = useState<DbStatus | null>(null)
  useEffect(() => void checkDb().then(setDb), [])

  if (!session) {
    return (
      <main className="page">
        <h1>보드게임 플랫폼</h1>
        <div className="col">
          <button onClick={loginDummy}>로그인</button>
          <button className="ghost" onClick={loginGuest}>
            게스트로 입장
          </button>
        </div>
      </main>
    )
  }

  if (playing) {
    return (
      <>
        <Table
          key={`${playing.id}#${round}`}
          game={playing}
          viewer={viewer}
          games={games}
          onLoad={(g) => {
            setPlaying(g)
            setRound((r) => r + 1)
          }}
          onLeave={() => setPlaying(null)}
          onLogout={() => {
            setPlaying(null)
            logout()
          }}
        />
        <div className="topbar">
          <button onClick={() => setPlaying(null)}>← 목록</button>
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
  }

  return (
    <main className="page">
      <header className="row">
        <span>
          {session.nickname} · {session.role}
          {canAuthor(session.role) ? ' · 등록 가능' : ''}
        </span>
        <button className="ghost" onClick={logout}>
          로그아웃
        </button>
      </header>
      <p className="db">
        DB{' '}
        {!db ? '확인 중…' : db.ok ? (db.tables ? '🟢 연결됨' : '🟡 연결됨 · 표 없음 (supabase/migrations 실행 전)') : `🔴 ${db.reason}`}
      </p>
      <h1>게임</h1>
      <ul className="games">
        {entries.map((e) => (
          <li key={e.file}>
            {e.game ? (
              <button onClick={() => setPlaying(e.game)}>{e.game.name}</button>
            ) : (
              <details>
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
