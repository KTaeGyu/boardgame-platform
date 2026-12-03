/**
 * 카드 더미 — 카드끼리 겹치면 더미가 되고, 더미는 통째로 뒤집고 돌린다.
 *
 * - **더미**는 `pile` 클래스를 가진 그릇이다 (내장 오브젝트 deck 이 그 틀). layout: stack 으로 카드를 쌓는다
 * - 카드를 카드·더미 위에 놓으면 **같은 면끼리만** 합쳐진다. 앞·뒤가 다르면 오른쪽 빈자리로 비켜 놓는다
 * - 엔진이 저절로 만든 더미(auto)는 한 장 이하가 되면 저절로 풀린다. 제작자가 깔아 둔 덱은 비어도 남는다
 * - «앞면» = 0번 면, «뒷면» = 그 밖의 면
 */
import type { Game, ObjectDef } from '../schema/game.ts'
import { applyLayouts, childrenOf, indexDefs, makeInstance, sizeOf, type Instance, type State } from './state.ts'

/** 저절로 만드는 더미의 정의 id — parse 가 모든 게임에 넣어 둔다 */
export const PILE_DEF = 'pile'
/** 비켜 놓을 때 사이 간격 pt */
export const BESIDE_GAP = 10
/** 비켜 놓을 자리를 찾는 최대 횟수 */
const BESIDE_TRIES = 60

type Defs = ReadonlyMap<string, ObjectDef>

/** 카드처럼 다루는가 (카드 · 더미) */
export function isCardLike(inst: Instance, defs: Defs): boolean {
  const c = defs.get(inst.def)!.classes
  return c.includes('card') || c.includes('pile')
}
/** 더미인가 */
export function isPile(inst: Instance, defs: Defs): boolean {
  return defs.get(inst.def)!.classes.includes('pile')
}

/** 이 오브젝트를 조작하면 실제로 움직일 것 — 더미 안의 카드는 더미 */
export function rootOf(objs: readonly Instance[], defs: Defs, iid: string): string {
  const me = objs.find((o) => o.iid === iid)
  const host = me?.parent ? objs.find((o) => o.iid === me.parent) : undefined
  return host && isPile(host, defs) ? host.iid : iid
}

/** 카드 묶음 — 더미면 쌓인 카드(아래 → 위), 카드면 자기 하나 */
export function cardsOf(objs: readonly Instance[], defs: Defs, iid: string): Instance[] {
  const me = objs.find((o) => o.iid === iid)
  if (!me) return []
  return isPile(me, defs) ? childrenOf(objs, iid, defs) : [me]
}

/** 앞면인가 뒷면인가 — 빈 더미는 null(아무 면이나 받는다) */
export function sideOf(objs: readonly Instance[], defs: Defs, iid: string): 'front' | 'back' | null {
  const top = cardsOf(objs, defs, iid).at(-1)
  return top ? (top.face === 0 ? 'front' : 'back') : null
}

const same = (a: 'front' | 'back' | null, b: 'front' | 'back' | null) => a === null || b === null || a === b

/** 새 더미 배치 이름 */
function newIid(state: State, def: string): [string, State] {
  const n = (state.counters[def] ?? 0) + 1
  return [`${def}-${n}`, { ...state, counters: { ...state.counters, [def]: n } }]
}

/** 카드 하나를 그 자리에서 더미로 감싼다. 이미 더미면 그대로 */
function ensurePile(state: State, defs: Defs, iid: string): [string, State] {
  const me = state.objects.find((o) => o.iid === iid)!
  if (isPile(me, defs)) return [iid, state]
  const pd = defs.get(PILE_DEF)!
  const [pid, s1] = newIid(state, PILE_DEF)
  const pile: Instance = { ...makeInstance(pd, pid, me.x, me.y, null), rot: me.rot, parent: me.parent, size: sizeOf(me, defs), auto: true }
  const objects = s1.objects.flatMap((o) => (o.iid === iid ? [pile, { ...o, parent: pid, x: 0, y: 0, rot: 0 }] : [o]))
  return [pid, { ...s1, objects }]
}

/**
 * `moving`(카드 또는 더미)의 카드들을 `target` 위에 얹는다. 순서: 원래 것 아래, 얹는 것 위.
 * @param matchFace true 면 얹는 카드의 면을 대상 더미에 맞춘다 (합치기 단축키). false 면 그대로
 */
export function stackOnto(game: Game, state: State, moving: string, target: string, matchFace: boolean): State {
  const defs = indexDefs(game)
  if (moving === target) return state
  const side = sideOf(state.objects, defs, target)
  const [pid, s1] = ensurePile(state, defs, target)
  const cards = cardsOf(s1.objects, defs, moving)
  const ids = new Set(cards.map((c) => c.iid))
  const moved = cards.map((c) => {
    const faces = defs.get(c.def)!.faces.length
    const face = matchFace && side ? (side === 'front' ? 0 : faces - 1) : c.face
    return { ...c, parent: pid, x: 0, y: 0, rot: 0, face }
  })
  const objects = [...s1.objects.filter((o) => !ids.has(o.iid)), ...moved]
  return normalize({ ...s1, objects }, defs)
}

/**
 * 끌어 놓은 카드·더미를 `target` 에 놓는다.
 * - 같은 면이면 합친다
 * - 다르면 target 오른쪽 빈자리로 비켜 놓는다. 오른쪽에 같은 면 더미가 있으면 거기 합치고,
 *   다른 면이면 더 오른쪽으로, 끝에 닿으면 한 줄 아래로 내려간다
 */
export function placeCard(game: Game, state: State, moving: string, target: string): State {
  const defs = indexDefs(game)
  const objs = state.objects
  const mSide = sideOf(objs, defs, moving)
  if (same(mSide, sideOf(objs, defs, target))) return stackOnto(game, state, moving, target, false)

  const t = objs.find((o) => o.iid === target)!
  const ts = sizeOf(t, defs)
  const me = objs.find((o) => o.iid === moving)!
  const ms = sizeOf(me, defs)
  const limit = t.parent ? sizeOf(objs.find((o) => o.iid === t.parent)!, defs).w : game.table.w
  const neighbours = objs.filter((o) => o.parent === t.parent && o.iid !== moving && o.iid !== target && isCardLike(o, defs))

  let x = t.x + ts.w + BESIDE_GAP
  let y = t.y
  for (let k = 0; k < BESIDE_TRIES; k++) {
    if (x + ms.w > limit) {
      x = t.x
      y += ts.h + BESIDE_GAP
    }
    const cx = x + ms.w / 2
    const cy = y + ms.h / 2
    const hit = neighbours.find((o) => {
      const s = sizeOf(o, defs)
      return cx >= o.x && cx <= o.x + s.w && cy >= o.y && cy <= o.y + s.h
    })
    if (!hit) {
      const objects = [...objs.filter((o) => o.iid !== moving), { ...me, parent: t.parent, x, y, rot: 0 }]
      return normalize({ ...state, objects }, defs)
    }
    if (same(mSide, sideOf(objs, defs, hit.iid))) return stackOnto(game, state, moving, hit.iid, false)
    x = hit.x + sizeOf(hit, defs).w + BESIDE_GAP
  }
  return state
}

/** 통째로 뒤집는다 — 더미는 순서가 거꾸로 되고(맨 위가 맨 아래로) 모든 카드의 면이 바뀐다 */
export function flipStack(game: Game, state: State, iid: string): State {
  const defs = indexDefs(game)
  const root = rootOf(state.objects, defs, iid)
  const me = state.objects.find((o) => o.iid === root)
  if (!me) return state
  const flipOne = (c: Instance) => ({ ...c, face: (c.face + 1) % defs.get(c.def)!.faces.length })
  if (!isPile(me, defs)) return { ...state, objects: state.objects.map((o) => (o.iid === root ? flipOne(o) : o)) }
  const kids = childrenOf(state.objects, root, defs)
  const slots = kids.map((k) => state.objects.findIndex((o) => o.iid === k.iid)).sort((a, b) => a - b)
  const reversed = [...kids].reverse().map(flipOne)
  const objects = [...state.objects]
  slots.forEach((slot, i) => (objects[slot] = reversed[i]))
  return normalize({ ...state, objects }, defs)
}

/** 저절로 만든 더미 중 한 장 이하인 것을 푼다. 남은 한 장은 더미 자리에 놓인다 */
export function dissolvePiles(objs: readonly Instance[]): Instance[] {
  let out = [...objs]
  for (const p of objs) {
    if (!p.auto) continue
    const kids = out.filter((o) => o.parent === p.iid)
    if (kids.length > 1) continue
    out = out.flatMap((o) => {
      if (o.iid === p.iid) return []
      if (kids[0] && o.iid === kids[0].iid) return [{ ...o, parent: p.parent, x: p.x, y: p.y, rot: p.rot }]
      return [o]
    })
  }
  return out
}

/** 더미 풀기 → 그릇 layout — 상태를 바꾼 뒤 늘 이것으로 마무리한다 */
export function normalize(state: State, defs: Defs): State {
  return { ...state, objects: applyLayouts(dissolvePiles(state.objects), defs) }
}
