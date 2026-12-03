/**
 * 게임 JSON 읽기 — 내장 오브젝트(`extends`)를 펼친 뒤 스키마로 검사한다.
 * 화면·검사 스크립트·테스트가 모두 이 `parseGame` 하나로 게임을 읽는다.
 */
import { z } from 'zod'
import { gameShape, GameDef, ObjectDef, type Game } from '../schema/game.ts'
import { PILE_DEF } from './piles.ts'
import { expandPrefabs, PREFAB_IDS } from './prefabs.ts'

/** 입력용 오브젝트 — extends 로 내장 오브젝트를 가져오면 id 말고는 다 생략할 수 있다 */
export const ObjectInput = ObjectDef.partial()
  .required({ id: true })
  .extend({
    extends: z.enum(PREFAB_IDS).optional().describe('가져올 내장 오브젝트. 준 필드만 덮어쓴다 (classes 는 합치고 on 은 덧붙인다)'),
  })
  .meta({ id: 'ObjectInput', description: '오브젝트 정의 (extends 가 없으면 size·faces 필수)' })

/** 입력용 게임 — 편집기 자동완성·AI 구조화 출력의 JSON Schema 가 이것에서 나온다 */
export const GameInput = z.strictObject({
  ...gameShape,
  objects: z.array(ObjectInput).min(1).max(500).describe('오브젝트 정의 목록'),
})

/** 카드가 겹치면 만들 더미 정의(id "pile")를 모든 게임에 넣는다 — 제작자가 직접 두었으면 그것을 쓴다 */
function withPile(raw: unknown): unknown {
  const r = raw as { objects?: unknown }
  if (!r || typeof r !== 'object' || !Array.isArray(r.objects)) return raw
  if (r.objects.some((o) => (o as { id?: unknown })?.id === PILE_DEF)) return raw
  return { ...r, objects: [...r.objects, { id: PILE_DEF, extends: 'pile', count: 0 }] }
}

export type ParseResult = { ok: true; game: Game } | { ok: false; error: string }

/** 게임 JSON 하나를 읽는다. 실패하면 사람이 읽는 오류 글을 돌려준다 */
export function parseGame(raw: unknown): ParseResult {
  const objs = (raw as { objects?: unknown })?.objects
  if (Array.isArray(objs)) {
    const bad = objs.flatMap((o, i) => {
      const ext = (o as { extends?: unknown })?.extends
      return ext !== undefined && !PREFAB_IDS.includes(ext as string) ? [`objects[${i}].extends "${String(ext)}" — 없는 내장 오브젝트. 있는 것: ${PREFAB_IDS.join(', ')}`] : []
    })
    if (bad.length) return { ok: false, error: bad.join('\n') }
  }
  const r = GameDef.safeParse(expandPrefabs(withPile(raw)))
  return r.success ? { ok: true, game: r.data } : { ok: false, error: z.prettifyError(r.error) }
}
