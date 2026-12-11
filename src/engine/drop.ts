/**
 * 놓기 — 끌어서 놓은 오브젝트가 어디에 붙는지 정한다.
 * 어디에 놓였는지는 «손을 뗀 지점» 한 점으로 잰다 (모르면 오브젝트 중심). 받는 쪽은 판정 모양(`hit.ts`)으로 잰다.
 * - 카드·더미를 카드·더미 위에 놓으면 합치거나(같은 면) 옆에 비켜 놓는다(`piles.ts`)
 * - 그 밖에는 sticky 면 아래 오브젝트에 붙는다
 * - 놓인 자리가 자유 배치면 테이블 격자선(table.grid)에 맞춘다 — 감싸는 네모의 왼쪽 위를 교차점에
 * 화면(Konva)과 무관한 순수 계산이라 테스트에서 그대로 부른다.
 * 이벤트(land·drop)까지 돌리려면 `rules.ts` 의 `playerDrop` 을 쓴다.
 */
import type { Game } from '../schema/game.ts'
import { screenAnchor } from './anchor.ts'
import { apply, invert, placement, rotationOf } from './geometry.ts'
import { hitRegion, inHit } from './hit.ts'
import { isCardLike, normalize, placeCard, rootOf } from './piles.ts'
import { indexDefs, isSelfOrDescendant, paintOrder, sizeOf, worldMatrix, type State } from './state.ts'
import { seenBy } from './view.ts'

/** 테이블 좌표로 잰 놓인 자리 — 오브젝트 왼쪽 위와 회전 */
export type WorldPose = { x: number; y: number; rot: number }

/** 놓은 결과 */
export type DropResult = {
  /** 바뀐 상태 */
  state: State
  /** 받은 쪽 iid — drop 규칙을 받을 쪽. 없으면 null */
  target: string | null
}

const round = (v: number) => Math.round(v * 100) / 100
const normDeg = (d: number) => round(((((d + 180) % 360) + 360) % 360) - 180)

/**
 * 격자에 맞춘 자리 — 오브젝트를 감싸는 네모(돌린 것은 돌린 채로)의 왼쪽 위를 가장 가까운 격자선 교차점에 붙인다.
 * @param size 오브젝트 크기 pt
 */
export function snapPose(pose: WorldPose, size: { w: number; h: number }, grid: number): WorldPose {
  const m = placement(pose.x, pose.y, pose.rot)
  const cs = [apply(m, 0, 0), apply(m, size.w, 0), apply(m, 0, size.h), apply(m, size.w, size.h)]
  const minX = Math.min(...cs.map((c) => c[0]))
  const minY = Math.min(...cs.map((c) => c[1]))
  return { rot: pose.rot, x: pose.x + Math.round(minX / grid) * grid - minX, y: pose.y + Math.round(minY / grid) * grid - minY }
}

/**
 * 한 점 바로 아래에서 가장 위에 그려진 오브젝트를 찾는다 — 판정 모양 안에 그 점이 든 것.
 * 건너뛰는 것: 자기 자신과 자기에게 붙은 것 · 안 보이는 것 · `lock.pick` · 화면에 붙은 것(anchor screen) · `accepts` 가 안 맞는 것 · `max` 만큼 찬 것.
 * @param point 손을 뗀 지점(테이블 좌표)
 */
export function findDropTarget(game: Game, state: State, iid: string, point: [number, number]): string | null {
  const defs = indexDefs(game)
  const objs = state.objects
  const me = objs.find((i) => i.iid === iid)
  if (!me) return null
  const myClasses = defs.get(me.def)!.classes
  for (const cand of paintOrder(objs, defs).reverse()) {
    if (isSelfOrDescendant(objs, cand, iid)) continue
    const inst = objs.find((i) => i.iid === cand)!
    const def = defs.get(inst.def)!
    // 화면에 붙은 것은 테이블 좌표가 없다 — 놓일 자리가 아니다
    if (def.lock.pick || screenAnchor(def) || !seenBy(objs, defs, cand, null).visible) continue
    if (def.accepts && !def.accepts.some((c) => myClasses.includes(c))) continue
    if (def.max !== undefined && objs.filter((o) => o.parent === cand && o.iid !== iid).length >= def.max) continue
    const [lx, ly] = apply(invert(worldMatrix(objs, cand)), point[0], point[1])
    if (inHit(hitRegion(def, inst.face, sizeOf(inst, defs)), lx, ly)) return cand
  }
  return null
}

/**
 * 오브젝트를 놓는다.
 * @param point 손을 뗀 지점(테이블 좌표). 없으면 놓인 오브젝트의 중심
 * @param into 놓을 그릇을 정해 준다 — 화면에 붙은 손패처럼 테이블 좌표로는 못 찾는 그릇(화면이 손 뗀 자리로 고른다)
 * 카드끼리는 합치거나 비켜 놓고(손패처럼 row 그릇 안의 카드 위면 그릇에 넣는다),
 * 그 밖에는 sticky 면 아래에 붙고 아니면 테이블에 놓인다. 붙어 있던 것은 함께 따라온다.
 */
export function drop(game: Game, state: State, iid: string, pose: WorldPose, point?: [number, number], into?: string): DropResult {
  const defs = indexDefs(game)
  const objs = state.objects
  const me = objs.find((i) => i.iid === iid)
  if (!me) return { state, target: null }
  const def = defs.get(me.def)!
  if (screenAnchor(def)) return { state, target: null }
  const ms = sizeOf(me, defs)
  const at = point ?? apply(placement(pose.x, pose.y, pose.rot), ms.w / 2, ms.h / 2)
  if (into) {
    const host = objs.find((o) => o.iid === into)
    if (!host || isSelfOrDescendant(objs, into, iid)) return { state, target: null }
    const hd = defs.get(host.def)!
    if (me.parent === into) return { state, target: into }
    // 꽉 찼거나 안 받는 것이면 그대로 — 원래 자리로 돌아간다
    if (hd.max !== undefined && objs.filter((o) => o.parent === into).length >= hd.max) return { state, target: null }
    if (hd.accepts && !hd.accepts.some((c) => def.classes.includes(c))) return { state, target: null }
    // 자리는 그릇의 layout 이 다시 잡는다 — 손 뗀 테이블 좌표는 화면에 붙은 그릇과 상관없다
    // 손패에 넣은 카드는 앞면으로(주인만 앞면을 본다) — 숫자키로 가져올 때와 같다
    const moved = { ...me, rot: 0, face: isCardLike(me, defs) ? 0 : me.face, parent: def.sticky ? into : null }
    return { state: normalize({ ...state, objects: [...objs.filter((i) => i.iid !== iid), moved] }, defs), target: into }
  }
  let target = findDropTarget(game, state, iid, at)

  if (target) {
    // row 그릇(손패) 안의 것 위에 놓으면 그릇에 넣는다 — 손패 안에서 더미를 만들지 않는다
    const t = objs.find((o) => o.iid === target)!
    const host = t.parent ? objs.find((o) => o.iid === t.parent) : undefined
    if (host && defs.get(host.def)!.layout === 'row') target = host.iid
    else target = rootOf(objs, defs, target)
  }

  const tInst = target ? objs.find((o) => o.iid === target)! : null
  if (tInst && isCardLike(me, defs) && isCardLike(tInst, defs)) {
    return { state: placeCard(game, state, iid, tInst.iid), target: tInst.iid }
  }

  const parent = target && def.sticky ? target : null
  const host = parent ? objs.find((o) => o.iid === parent)! : null
  // 자유 배치 자리면 테이블 격자선에 맞춘다 — 붙는 그릇이 격자에서 비켜 있어도 화면의 격자선에 맞게, 붙이기 전에
  let { x, y, rot } = !host || defs.get(host.def)!.layout === 'free' ? snapPose(pose, ms, game.table.grid) : pose
  if (parent) {
    const tm = worldMatrix(objs, parent)
    ;[x, y] = apply(invert(tm), x, y)
    rot -= rotationOf(tm)
  }
  const moved = { ...me, x: round(x), y: round(y), rot: normDeg(rot), parent }
  const next = [...objs.filter((i) => i.iid !== iid), moved]
  return { state: normalize({ ...state, objects: next }, defs), target }
}
