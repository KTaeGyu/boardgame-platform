/**
 * 놓기 — 끌어서 놓은 오브젝트가 어디에 붙는지 정한다 (sticky).
 * 화면(Konva)과 무관한 순수 계산이라 테스트에서 그대로 부른다.
 * 이벤트(land·drop)까지 돌리려면 `rules.ts` 의 `playerDrop` 을 쓴다.
 */
import type { Game } from '../schema/game.ts'
import { apply, invert, placement, rotationOf } from './geometry.ts'
import { applyLayouts, indexDefs, isSelfOrDescendant, paintOrder, worldMatrix, type State } from './state.ts'
import { seenBy } from './view.ts'

/** 테이블 좌표로 잰 놓인 자리 — 오브젝트 왼쪽 위와 회전 */
export type WorldPose = { x: number; y: number; rot: number }

/** 놓은 결과 */
export type DropResult = {
  /** 바뀐 상태. 놓인 오브젝트는 같은 층에서 맨 위로 온다 */
  state: State
  /** 아래에 깔린 오브젝트 iid — drop 규칙을 받을 쪽. 없으면 null */
  target: string | null
}

const round = (v: number) => Math.round(v * 100) / 100
const normDeg = (d: number) => round(((((d + 180) % 360) + 360) % 360) - 180)

/**
 * 놓은 오브젝트 중심 바로 아래에서 가장 위에 그려진 오브젝트를 찾는다.
 * 건너뛰는 것: 자기 자신과 자기에게 붙은 것 · 안 보이는 것 · `lock.pick` · `accepts` 가 안 맞는 것.
 * @param center 놓인 오브젝트의 중심(테이블 좌표)
 */
export function findDropTarget(game: Game, state: State, iid: string, center: [number, number]): string | null {
  const defs = indexDefs(game)
  const objs = state.objects
  const me = objs.find((i) => i.iid === iid)
  if (!me) return null
  const myClasses = defs.get(me.def)!.classes
  for (const cand of paintOrder(objs, defs).reverse()) {
    if (isSelfOrDescendant(objs, cand, iid)) continue
    const inst = objs.find((i) => i.iid === cand)!
    const def = defs.get(inst.def)!
    if (def.lock.pick || !seenBy(objs, defs, cand, null).visible) continue
    if (def.accepts && !def.accepts.some((c) => myClasses.includes(c))) continue
    const [lx, ly] = apply(invert(worldMatrix(objs, cand)), center[0], center[1])
    if (lx >= 0 && ly >= 0 && lx <= def.size.w && ly <= def.size.h) return cand
  }
  return null
}

/**
 * 오브젝트를 놓는다.
 * - 아래 오브젝트가 있고 sticky 면: 거기 붙는다 (부모 기준 상대좌표로 바꿔 저장)
 * - 아니면: 테이블에 바로 놓인다
 * 자기에게 붙어 있던 것들은 상대좌표 그대로라 함께 따라온다. 그릇 layout 도 다시 적용한다.
 */
export function drop(game: Game, state: State, iid: string, pose: WorldPose): DropResult {
  const defs = indexDefs(game)
  const objs = state.objects
  const me = objs.find((i) => i.iid === iid)
  if (!me) return { state, target: null }
  const def = defs.get(me.def)!
  const center = apply(placement(pose.x, pose.y, pose.rot), def.size.w / 2, def.size.h / 2)
  const target = findDropTarget(game, state, iid, center)

  let { x, y, rot } = pose
  let parent: string | null = null
  if (target && def.sticky) {
    const tm = worldMatrix(objs, target)
    ;[x, y] = apply(invert(tm), pose.x, pose.y)
    rot = pose.rot - rotationOf(tm)
    parent = target
  }
  const moved = { ...me, x: round(x), y: round(y), rot: normDeg(rot), parent }
  const next = [...objs.filter((i) => i.iid !== iid), moved]
  return { state: { ...state, objects: applyLayouts(next, defs) }, target }
}
