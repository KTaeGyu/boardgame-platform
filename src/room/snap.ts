/** 방에 오가는 «게임 + 상태» — 보내기 전·받은 뒤 (supabase 없이 시험하려고 sync.ts 와 따로) */
import { parseGame } from '../engine/parse.ts'
import type { State } from '../engine/state.ts'
import type { Game } from '../schema/game.ts'

export type Snap = { game: Game; state: State }

/** 저장·전달용 — 시스템 오브젝트를 뺀 게임 */
export function stripSystem(g: Game): Game {
  return { ...g, objects: g.objects.filter((o) => !o.id.startsWith('sys_')) }
}

/** 받은 JSON 을 읽는다 — 게임은 스키마 검사, 상태는 모양만. 틀리면 null */
export function readSnap(raw: unknown): Snap | null {
  if (!raw || typeof raw !== 'object') return null
  const { game, state } = raw as { game?: unknown; state?: unknown }
  const r = parseGame(game)
  if (!r.ok) return null
  const s = state as State | null
  if (!s || typeof s !== 'object' || !Array.isArray(s.objects) || typeof s.seed !== 'number') return null
  return { game: r.game, state: s }
}
