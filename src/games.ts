/**
 * 게임 목록 — 지금은 `games/*.json` 을 빌드 때 읽어 스키마로 검사한다. 틀린 게임은 오류와 함께 남긴다.
 * 나중에: DB 의 «구독한 게임» 으로 바꾼다 (사람 ↔ 게임 매핑).
 */
import { parseGame } from './engine/parse.ts'
import type { Game } from './schema/game.ts'

export type Entry = { file: string; game: Game | null; error: string | null }

const files = import.meta.glob('../games/*.json', { eager: true, import: 'default' })

/** 모든 게임 파일 — 검사 실패한 것까지 */
export const entries: Entry[] = Object.entries(files).map(([path, raw]) => {
  const file = path.split('/').pop()!
  const r = parseGame(raw)
  return r.ok ? { file, game: r.game, error: null } : { file, game: null, error: r.error }
})

/** 불러올 수 있는 게임 */
export const games: Game[] = entries.flatMap((e) => (e.game ? [e.game] : []))
