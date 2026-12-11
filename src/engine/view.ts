/**
 * 보는 사람마다 다른 것 — 공개 범위(privacy)와 숨김, 그리고 누르면 무엇을 누른 것인지.
 * 엔진 상태는 하나이고, 화면은 보는 사람(viewer)에 따라 이걸로 걸러 그린다.
 */
import type { Game, ObjectDef } from '../schema/game.ts'
import type { Instance, State } from './state.ts'

/** 한 사람에게 보이는 모습 */
export type Seen = {
  /** 그리나 */
  visible: boolean
  /** 보이는 면 번호 — 남의 손패 안이면 마지막 면(뒷면) */
  face: number
  /** 끌기·누르기가 되나 — 안 보이면 안 된다. 남의 손패 안이어도 만질 수는 있다 */
  interactive: boolean
}

/**
 * `viewer`(플레이어 번호, 없으면 null)에게 이 배치가 어떻게 보이나.
 * - 숨김(hidden)이거나 privacy: hidden 그릇 안이면 안 보이고 못 만진다
 * - privacy: owner 그릇 안인데 그릇 주인이 아니면 마지막 면(뒷면)만 보인다. 만지는 것은 된다
 */
export function seenBy(objects: readonly Instance[], defs: ReadonlyMap<string, ObjectDef>, iid: string, viewer: number | null): Seen {
  const byId = new Map(objects.map((o) => [o.iid, o]))
  const me = byId.get(iid)
  if (!me) return { visible: false, face: 0, interactive: false }
  const faces = defs.get(me.def)!.faces.length
  const seen: Seen = { visible: !me.hidden, face: me.face, interactive: true }
  let a = me.parent ? byId.get(me.parent) : undefined
  let guard = 0
  while (a && guard++ <= objects.length) {
    const ad = defs.get(a.def)!
    if (a.hidden || ad.privacy === 'hidden') seen.visible = false
    if (ad.privacy === 'owner' && a.owner !== viewer) seen.face = faces - 1
    a = a.parent ? byId.get(a.parent) : undefined
  }
  if (!seen.visible) seen.interactive = false
  return seen
}

/** 이걸 누르면 누구를 누른 것인가 — stack 그릇(덱·버림더미) 위의 것은 그릇을 누른 것으로 친다 */
export function clickTarget(objects: readonly Instance[], defs: ReadonlyMap<string, ObjectDef>, iid: string): string {
  const me = objects.find((o) => o.iid === iid)
  const host = me?.parent ? objects.find((o) => o.iid === me.parent) : undefined
  return host && defs.get(host.def)!.layout === 'stack' ? host.iid : iid
}

/**
 * 내 자리 돌려 보기 — `spawn.mine` 인 perPlayer 정의는 보는 사람 것이 «내 자리»에, 다음 사람부터 차례로 나머지 자리에 보이게
 * 그 배치들의 자리(x·y·rot·scale)만 돌린다. 붙은 것은 부모를 따라간다.
 * 저장·전달되는 상태는 정본(P1 이 내 자리) — 화면은 받은 것을 `seatView(…, viewer)` 로 돌려 그리고,
 * 바꾼 결과는 `seatView(…, viewer, true)` 로 되돌려 보낸다. 보는 사람 것이 없으면(관전자) 그대로.
 */
export function seatView(game: Game, state: State, viewer: number | null, back = false): State {
  if (!viewer) return state
  const pose = new Map<string, Pick<Instance, 'x' | 'y' | 'rot' | 'scale'>>()
  for (const def of game.objects) {
    if (!def.spawn?.mine || !def.spawn.perPlayer) continue
    const seats = state.objects.filter((o) => o.def === def.id && o.parent === null && o.owner !== null).sort((a, b) => a.owner! - b.owner!)
    const me = seats.findIndex((o) => o.owner === viewer)
    if (me <= 0) continue
    const n = seats.length
    // 볼 때: i 번째 것은 (i - me) 번째 자리로 · 되돌릴 때는 그 반대
    seats.forEach((o, i) => {
      const from = seats[(((back ? i + me : i - me) % n) + n) % n]
      pose.set(o.iid, { x: from.x, y: from.y, rot: from.rot, scale: from.scale })
    })
  }
  if (!pose.size) return state
  return { ...state, objects: state.objects.map((o) => (pose.has(o.iid) ? { ...o, ...pose.get(o.iid)! } : o)) }
}
