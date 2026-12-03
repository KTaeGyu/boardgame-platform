/**
 * 진입점 — 로그인 → 게임 고르기 → 테이블.
 * 게임은 `games/*.json` 을 빌드 때 읽어 스키마로 검사한다. 틀린 게임은 목록에 오류와 함께 뜬다.
 */
import { useState } from 'react'
import { z } from 'zod'
import { canAuthor, loginDummy, loginGuest, logout, useSession } from './auth/session.ts'
import { GameDef, type Game } from './schema/game.ts'
import { Table } from './table/Table.tsx'

type Entry = { file: string; game: Game | null; error: string | null }

const files = import.meta.glob('../games/*.json', { eager: true, import: 'default' })
const entries: Entry[] = Object.entries(files).map(([path, raw]) => {
  const file = path.split('/').pop()!
  const r = GameDef.safeParse(raw)
  return r.success ? { file, game: r.data, error: null } : { file, game: null, error: z.prettifyError(r.error) }
})

export default function App() {
  const session = useSession()
  const [playing, setPlaying] = useState<Game | null>(null)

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
        <Table game={playing} />
        <button className="back" onClick={() => setPlaying(null)}>
          ← 목록
        </button>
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
