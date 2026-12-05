/**
 * 손 명령 — 단축키·메뉴가 부르는 조작. 규칙(on)과 달리 «사람이 직접» 하는 일이다.
 *
 * 모두 순수 함수다: (게임, 상태, …) → 새 상태 + 기록. 멀티플레이에서는 이 명령을 그대로 주고받는다.
 * 대상 iid 는 화면이 준 그대로 받고, 더미 안의 카드면 더미로 바꿔서 다룬다(`rootOf`).
 */
import { z } from 'zod'
import { ObjectDef, type Game } from '../schema/game.ts'
import { drop } from './drop.ts'
import { expandPrefabs, INTERNAL_PREFABS, PREFABS } from './prefabs.ts'
import { flipStack, isCardLike, isPile, normalize, rootOf, stackOnto } from './piles.ts'
import { runActions, type Outcome } from './rules.ts'
import { childrenOf, indexDefs, makeInstance, sizeOf, turnAboutCenter, withDescendants, type Instance, type State } from './state.ts'

/** 명령 결과 — 오브젝트를 새로 만들면 게임 정의도 늘어난다 */
export type CmdResult = Outcome & { game?: Game }

const done = (state: State, logs: string[] = []): CmdResult => ({ state, logs })

/** 여러 대상을 실제로 다룰 것들로 — 더미 안 카드는 더미, 겹치면 하나 */
export function rootsOf(game: Game, state: State, iids: readonly string[]): string[] {
  const defs = indexDefs(game)
  return [...new Set(iids.filter((i) => state.objects.some((o) => o.iid === i)).map((i) => rootOf(state.objects, defs, i)))]
}

const has = (game: Game, inst: Instance, cls: string) => indexDefs(game).get(inst.def)!.classes.includes(cls)
const find = (state: State, iid: string) => state.objects.find((o) => o.iid === iid)

/** 뒤집기 (f) — 더미는 통째로: 순서가 거꾸로, 모든 카드 면이 바뀐다 */
export function flipCmd(game: Game, state: State, iids: readonly string[]): CmdResult {
  return done(rootsOf(game, state, iids).reduce((s, r) => flipStack(game, s, r), state))
}

/** 돌리기 (q·e) — deg 만큼 (시계방향 +) */
export function rotateCmd(game: Game, state: State, iids: readonly string[], deg: number): CmdResult {
  const roots = new Set(rootsOf(game, state, iids))
  const defs = indexDefs(game)
  return done({ ...state, objects: state.objects.map((o) => (roots.has(o.iid) ? turnAboutCenter(o, sizeOf(o, defs), o.rot + deg) : o)) })
}

/** 고정 켜기·끄기 (l) — 고정된 것은 끌 수 없다 */
export function lockCmd(game: Game, state: State, iids: readonly string[]): CmdResult {
  const defs = indexDefs(game)
  const roots = new Set(rootsOf(game, state, iids))
  const logs: string[] = []
  const objects = state.objects.map((o) => {
    if (!roots.has(o.iid)) return o
    const locked = !(o.lockMove ?? defs.get(o.def)!.lock.move)
    logs.push(`${locked ? '🔒 고정' : '🔓 풀림'} — ${defs.get(o.def)!.name ?? o.def}`)
    return { ...o, lockMove: locked }
  })
  return done({ ...state, objects }, logs)
}

/**
 * 숨기기 켜기·끄기 (h) — 숨긴 것은 내용이 아무에게도 안 보인다.
 * 화면은 자리만 점선으로 그려서 다시 h 로 꺼낼 수 있게 한다
 */
export function hideCmd(game: Game, state: State, iids: readonly string[]): CmdResult {
  const roots = new Set(rootsOf(game, state, iids))
  return done({ ...state, objects: state.objects.map((o) => (roots.has(o.iid) ? { ...o, hidden: !o.hidden } : o)) })
}

/** 지우기 (Delete) — 붙은 것까지 */
export function destroyCmd(game: Game, state: State, iids: readonly string[]): CmdResult {
  const gone = new Set<string>()
  for (const r of rootsOf(game, state, iids)) withDescendants(state.objects, r).forEach((i) => gone.add(i))
  return done(normalize({ ...state, objects: state.objects.filter((o) => !gone.has(o.iid)) }, indexDefs(game)))
}

/** 보는 사람의 손패 */
export function handOf(game: Game, state: State, viewer: number): Instance | undefined {
  return state.objects.find((o) => o.owner === viewer && has(game, o, 'hand'))
}

/**
 * 숫자 (1~n, 0.7초 안에 이어 누르면 여러 자리)
 * - 주사위: 그 눈으로 맞춘다 (면 수를 넘으면 무시)
 * - 카드·더미: 맨 위 n 장을 내 손패로 (앞면으로)
 * - 주머니 같은 숨김 더미: 무작위 n 개를 내 손패로
 */
export function numberCmd(game: Game, state: State, iid: string, n: number, viewer: number): CmdResult {
  const defs = indexDefs(game)
  const root = find(state, rootOf(state.objects, defs, iid))
  if (!root || n < 1) return done(state)
  if (has(game, root, 'dice')) {
    const sides = Number(root.props.sides ?? 6)
    if (n > sides) return done(state)
    return runActions(game, state, [{ do: 'set', target: { iid: root.iid }, prop: 'value', value: n }], viewer, root.iid)
  }
  const hand = handOf(game, state, viewer)
  if (!hand) return done(state, ['손패가 없는 게임이다'])
  if (root.iid === hand.iid || root.parent === hand.iid) return done(state)
  const rd = defs.get(root.def)!
  if (isPile(root, defs) || rd.layout === 'stack') {
    return runActions(game, state, [{ do: 'draw', from: { iid: root.iid }, to: { iid: hand.iid }, count: n, face: 0, random: rd.privacy === 'hidden' }], viewer, root.iid)
  }
  if (isCardLike(root, defs)) {
    return runActions(game, state, [{ do: 'move', target: { iid: root.iid }, to: { iid: hand.iid } }, { do: 'setFace', target: { iid: root.iid }, face: 0 }], viewer, root.iid)
  }
  return done(state)
}

/** 섞기·굴리기 (r) — 더미는 섞고, 주사위는 무작위 눈, 동전은 무작위 면 */
export function shuffleCmd(game: Game, state: State, iids: readonly string[], viewer: number): CmdResult {
  const defs = indexDefs(game)
  let cur: CmdResult = done(state)
  for (const r of rootsOf(game, state, iids)) {
    const o = find(cur.state, r)
    if (!o) continue
    const t = { iid: r }
    const name = defs.get(o.def)!.name ?? o.def
    let list: Record<string, unknown>[] = []
    if (has(game, o, 'dice')) {
      list = [
        { do: 'set', target: t, prop: 'value', value: { random: { min: 1, max: { get: 'sides', of: t } } } },
        { do: 'log', text: `🎲 ${name}: {self.value}` },
      ]
    } else if (has(game, o, 'coin')) {
      list = [{ do: 'setFace', target: t, face: { random: { min: 0, max: 1 } } }, { do: 'log', text: `🪙 ${name}: {self.#face}` }]
    } else if (isPile(o, defs) || defs.get(o.def)!.layout === 'stack') {
      list = [{ do: 'shuffle', select: { on: t } }, { do: 'log', text: `🔀 ${name} 섞음` }]
    }
    if (!list.length) continue
    const out = runActions(game, cur.state, list as never, viewer, r)
    cur = { state: out.state, logs: [...cur.logs, ...out.logs] }
  }
  return cur
}

/** 합치기 (g) — 고른 카드·더미를 hover 한 카드·더미 위에 얹는다. 원래 것 아래, 고른 것 위. 면은 대상에 맞춘다 */
export function gatherCmd(game: Game, state: State, selected: readonly string[], onto: string): CmdResult {
  const defs = indexDefs(game)
  const target = rootOf(state.objects, defs, onto)
  const t = find(state, target)
  if (!t || !isCardLike(t, defs)) return done(state)
  let s = state
  for (const r of rootsOf(game, state, selected)) {
    const o = find(s, r)
    if (!o || r === target || !isCardLike(o, defs)) continue
    // 대상이 낱장이면 첫 합치기에서 더미로 감싸진다 — 매번 지금의 바깥을 다시 찾는다
    s = stackOnto(game, s, r, rootOf(s.objects, defs, target), true)
  }
  return done(s)
}

/**
 * 더미에서 카드 하나를 꺼내 손을 뗀 지점에 놓는다 (검색 드로어에서 끌어냄). 카드 중심이 그 점에 온다.
 * 놓인 곳에서 합치기·비켜 놓기가 그대로 일어난다
 */
export function extractCmd(game: Game, state: State, iid: string, px: number, py: number): CmdResult {
  const me = find(state, iid)
  if (!me) return done(state)
  const sz = sizeOf(me, indexDefs(game))
  const [x, y] = [px - sz.w / 2, py - sz.h / 2]
  const lifted = { ...state, objects: [...state.objects.filter((o) => o.iid !== iid), { ...me, parent: null, x, y, rot: 0 }] }
  return done(drop(game, normalize(lifted, indexDefs(game)), iid, { x, y, rot: 0 }, [px, py]).state)
}

/** 만들 수 있는 내장 오브젝트 목록 (빈 곳 우클릭 → 새 오브젝트) */
export const SPAWNABLE = PREFABS.filter((p) => !INTERNAL_PREFABS.has(p.id)).map((p) => ({ id: p.id, name: String(p.def.name ?? p.id), summary: p.summary }))

/**
 * 내장 오브젝트 하나를 테이블에 새로 만든다. 게임에 그 정의가 없으면 `lib_<id>` 로 더한다.
 * 플레이어마다 두는 것(손패·개인판)은 만든 사람이 주인이 된다.
 */
export function spawnPrefabCmd(game: Game, state: State, prefabId: string, x: number, y: number, viewer: number): CmdResult {
  const id = `lib_${prefabId}`
  let g = game
  if (!game.objects.some((o) => o.id === id)) {
    const raw = expandPrefabs({ objects: [{ id, extends: prefabId, count: 0 }] }) as { objects: unknown[] }
    const parsed = ObjectDef.safeParse(raw.objects[0])
    if (!parsed.success) return done(state, [`⚠ ${prefabId} 를 만들 수 없다: ${z.prettifyError(parsed.error)}`])
    g = { ...game, objects: [...game.objects, parsed.data] }
  }
  const def = indexDefs(g).get(id)!
  const n = (state.counters[id] ?? 0) + 1
  const grid = g.table.grid
  const inst = makeInstance(def, `${id}-${n}`, Math.round(x / grid) * grid, Math.round(y / grid) * grid, def.spawn?.perPlayer ? viewer : null)
  const next: State = { ...state, counters: { ...state.counters, [id]: n }, objects: [...state.objects, inst] }
  return { state: next, logs: [`＋ ${def.name ?? prefabId}`], game: g }
}

/** 더미 안 카드 목록 (검색 드로어) — 위에서부터, 이름 필터 */
export function searchPile(game: Game, state: State, pile: string, query: string): Instance[] {
  const defs = indexDefs(game)
  const q = query.trim().toLowerCase()
  return childrenOf(state.objects, pile, defs)
    .reverse()
    .filter((c) => !q || (defs.get(c.def)!.name ?? c.def).toLowerCase().includes(q))
}

