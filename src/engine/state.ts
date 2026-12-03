/**
 * 게임 진행 상태 — 테이블 위 배치(Instance)들.
 *
 * 정의(ObjectDef)는 틀이고 배치는 실물이다. 「개수 3」인 카드는 정의 1개 · 배치 3개.
 * 상태는 바꾸지 않고 새 배열로 갈아 끼운다(멀티플레이 동기화·되돌리기 대비).
 */
import type { PropValue } from '../schema/common.ts'
import type { Game, ObjectDef } from '../schema/game.ts'
import { IDENTITY, multiply, placement, type Mat } from './geometry.ts'

/** 테이블 위 오브젝트 하나 */
export type Instance = {
  /** 배치 이름 — `{정의 id}-{번호}` */
  iid: string
  /** 정의 id */
  def: string
  /** 부모 기준 좌표 pt (부모가 없으면 테이블 기준) */
  x: number
  y: number
  /** 부모 기준 회전(도) */
  rot: number
  /** 보이는 면 번호 */
  face: number
  /** 붙어 있는 바닥 오브젝트의 iid. 없으면 null */
  parent: string | null
  /** 사용자 특성 — 정의의 props 를 복사해 시작한다 */
  props: Record<string, PropValue>
}

/** 배치 목록. 같은 부모·같은 layer 안에서는 배열 뒤쪽이 위에 그려진다. */
export type State = readonly Instance[]

/** 정의 id → 정의 */
export function indexDefs(game: Game): Map<string, ObjectDef> {
  return new Map(game.objects.map((o) => [o.id, o]))
}

/** stack 으로 쌓을 때 한 장마다 비키는 거리 pt */
export const STACK_OFFSET = 2
/** row 로 늘어놓을 때 사이 간격 pt */
export const ROW_GAP = 12

/** 게임 정의로 첫 상태를 만든다. 각 정의의 count 만큼 spawn 자리에 깐다. */
export function spawn(game: Game): State {
  const out: Instance[] = []
  for (const def of game.objects) {
    const sp = def.spawn ?? {
      x: (game.table.w - def.size.w) / 2,
      y: (game.table.h - def.size.h) / 2,
      rot: 0,
      arrange: 'stack' as const,
    }
    for (let k = 0; k < def.count; k++) {
      const dx = sp.arrange === 'row' ? k * (def.size.w + ROW_GAP) : k * STACK_OFFSET
      const dy = sp.arrange === 'row' ? 0 : k * STACK_OFFSET
      out.push({
        iid: `${def.id}-${k + 1}`,
        def: def.id,
        x: sp.x + dx,
        y: sp.y + dy,
        rot: sp.rot,
        face: 0,
        parent: null,
        props: { ...def.props },
      })
    }
  }
  return out
}

/** 한 부모에 붙은 배치들을 그리는 순서(아래 → 위)로. 부모 null 이면 테이블 바로 위. */
export function childrenOf(state: State, parent: string | null, defs: ReadonlyMap<string, ObjectDef>): Instance[] {
  return state
    .map((inst, idx) => ({ inst, idx }))
    .filter(({ inst }) => inst.parent === parent)
    .sort((a, b) => (defs.get(a.inst.def)!.layer - defs.get(b.inst.def)!.layer) || a.idx - b.idx)
    .map(({ inst }) => inst)
}

/** 전체를 그리는 순서(아래 → 위)로 늘어놓은 iid. 자식은 부모 바로 위에 온다. */
export function paintOrder(state: State, defs: ReadonlyMap<string, ObjectDef>): string[] {
  const out: string[] = []
  const walk = (parent: string | null) => {
    for (const c of childrenOf(state, parent, defs)) {
      out.push(c.iid)
      walk(c.iid)
    }
  }
  walk(null)
  return out
}

/** 배치의 자기 좌표 → 테이블 좌표 변환 (부모를 따라 올라가며 곱한다) */
export function worldMatrix(state: State, iid: string): Mat {
  const byId = new Map(state.map((i) => [i.iid, i]))
  const chain: Instance[] = []
  let cur = byId.get(iid)
  while (cur && chain.length <= state.length) {
    chain.push(cur)
    cur = cur.parent ? byId.get(cur.parent) : undefined
  }
  return chain.reduceRight<Mat>((m, i) => multiply(m, placement(i.x, i.y, i.rot)), IDENTITY)
}

/** `ancestor` 가 `iid` 의 부모·조부모… 중 하나인가 (자기 자신 포함) */
export function isSelfOrDescendant(state: State, iid: string, ancestor: string): boolean {
  const byId = new Map(state.map((i) => [i.iid, i]))
  let cur = byId.get(iid)
  let guard = 0
  while (cur && guard++ <= state.length) {
    if (cur.iid === ancestor) return true
    cur = cur.parent ? byId.get(cur.parent) : undefined
  }
  return false
}
