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
import { cardsOf, flipStack, isCardLike, isPile, normalize, rootOf, stackOnto } from './piles.ts'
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


// ───────────── 카드 다루기 (더미 우클릭) ─────────────

/** 더미의 카드(아래 → 위). 더미가 아니면 빈 목록 */
function pileCards(game: Game, state: State, iid: string): { pile: Instance; cards: Instance[] } | null {
  const defs = indexDefs(game)
  const pile = find(state, rootOf(state.objects, defs, iid))
  if (!pile || !(isPile(pile, defs) || defs.get(pile.def)!.layout === 'stack')) return null
  return { pile, cards: childrenOf(state.objects, pile.iid, defs) }
}
const nameOf = (game: Game, inst: Instance) => indexDefs(game).get(inst.def)!.name ?? inst.def

/** 카드들을 한 자리에 한 더미로 — 첫 장을 (x,y) 에 놓고 나머지를 그 위에 차례로 */
function pileAt(game: Game, state: State, cards: readonly Instance[], parent: string | null, x: number, y: number): State {
  if (!cards.length) return state
  const [first, ...rest] = cards
  let s: State = { ...state, objects: [...state.objects.filter((o) => o.iid !== first.iid), { ...first, parent, x, y, rot: 0 }] }
  s = normalize(s, indexDefs(game))
  for (const c of rest) s = stackOnto(game, s, c.iid, rootOf(s.objects, indexDefs(game), first.iid), false)
  return s
}

/** 오른쪽으로 빈자리 — 카드·더미와 겹치지 않는 첫 자리 (테이블 끝이면 한 줄 아래) */
function freeSpotRight(game: Game, state: State, from: Instance, w: number, h: number, skip: ReadonlySet<string>): [number, number] {
  const defs = indexDefs(game)
  const fs = sizeOf(from, defs)
  const others = state.objects.filter((o) => o.parent === from.parent && !skip.has(o.iid) && o.iid !== from.iid && isCardLike(o, defs))
  let [x, y] = [from.x + fs.w + 20, from.y]
  for (let k = 0; k < 60; k++) {
    if (x + w > game.table.w) [x, y] = [from.x, y + fs.h + 20]
    // 네모가 조금이라도 겹치면 비켜 간다 (가운데만 재면 옆 더미와 반쯤 겹친다)
    const hit = others.find((o) => {
      const s = sizeOf(o, defs)
      return x < o.x + s.w && x + w > o.x && y < o.y + s.h && y + h > o.y
    })
    if (!hit) return [x, y]
    x = hit.x + sizeOf(hit, defs).w + 20
  }
  return [x, y]
}

/**
 * 배분 — 손패를 가진 사람마다 n 장씩, 한 장씩 돌아가며. 나눠 주는 사람(viewer) 다음 사람부터.
 * 모자라면 있는 만큼. 손패에 들어간 카드는 앞면(주인만 본다)
 */
export function dealCmd(game: Game, state: State, iid: string, n: number, viewer: number): CmdResult {
  const pc = pileCards(game, state, iid)
  if (!pc) return done(state)
  const hands = state.objects.filter((o) => o.owner !== null && has(game, o, 'hand')).sort((a, b) => a.owner! - b.owner!)
  if (!hands.length) return done(state, ['손패가 없는 게임이다'])
  const start = Math.max(0, hands.findIndex((h) => h.owner! > viewer))
  const order = [...hands.slice(start), ...hands.slice(0, start)]
  const list = Array.from({ length: n }, () => order.map((h) => ({ do: 'draw', from: { iid: pc.pile.iid }, to: { iid: h.iid }, count: 1, face: 0 }))).flat()
  const out = runActions(game, state, list as never, viewer, pc.pile.iid)
  return { ...out, logs: [...out.logs, `🃏 ${nameOf(game, pc.pile)} → ${order.length}명에게 ${n}장씩`] }
}

/** 분할 — 더미를 n 등분해 오른쪽으로 나란히. 원래 더미에는 맨 아래 몫이 남고, 나머지는 앞 몫부터 한 장씩 더 */
export function splitCmd(game: Game, state: State, iid: string, n: number): CmdResult {
  const pc = pileCards(game, state, iid)
  if (!pc || n < 2 || pc.cards.length < 2) return done(state)
  const k = Math.min(n, pc.cards.length)
  const sizes = Array.from({ length: k }, (_, i) => Math.floor(pc.cards.length / k) + (i < pc.cards.length % k ? 1 : 0))
  const chunks: Instance[][] = []
  let at = 0
  for (const sz of sizes) chunks.push(pc.cards.slice(at, (at += sz)))
  const sz = sizeOf(pc.pile, indexDefs(game))
  const moving = new Set(pc.cards.slice(sizes[0]).map((c) => c.iid))
  let s = state
  let from = pc.pile
  for (const c of chunks.slice(1)) {
    // 옆 더미·카드를 덮지 않게 앞 더미 오른쪽 빈자리에
    const [x, y] = freeSpotRight(game, s, from, sz.w, sz.h, moving)
    s = pileAt(game, s, c, pc.pile.parent, x, y)
    c.forEach((x) => moving.delete(x.iid))
    from = find(s, rootOf(s.objects, indexDefs(game), c[0].iid))!
  }
  return done(s, [`✂ ${nameOf(game, pc.pile)} ${k}등분`])
}

/** 펼치기 — 더미의 카드를 그 자리부터 오른쪽으로 겹쳐 늘어놓는다(면은 그대로). 테이블 끝을 넘지 않게 간격을 줄인다 */
export function spreadCmd(game: Game, state: State, iid: string): CmdResult {
  const pc = pileCards(game, state, iid)
  if (!pc || pc.cards.length < 2) return done(state)
  const defs = indexDefs(game)
  const cw = sizeOf(pc.cards[0], defs).w
  // 더미가 풀리니 그 자리에서부터 — 옆에서 시작하면 테이블 끝에 몰린다
  const x0 = pc.pile.x
  const step = Math.max(8, Math.min(cw * 0.3, (game.table.w - x0 - cw) / (pc.cards.length - 1)))
  const ids = new Set(pc.cards.map((c) => c.iid))
  const laid = pc.cards.map((c, i) => ({ ...c, parent: pc.pile.parent, x: x0 + i * step, y: pc.pile.y, rot: 0 }))
  const objects = [...state.objects.filter((o) => !ids.has(o.iid)), ...laid]
  return done(normalize({ ...state, objects }, defs), [`↔ ${nameOf(game, pc.pile)} 펼침`])
}

/** 한 장 공개 — 맨 위 카드를 앞면으로 더미 오른쪽 빈자리에 (공용 카드 깔기) */
export function revealTopCmd(game: Game, state: State, iid: string): CmdResult {
  const pc = pileCards(game, state, iid)
  const top = pc?.cards.at(-1)
  if (!pc || !top) return done(state)
  const defs = indexDefs(game)
  const sz = sizeOf(top, defs)
  const [x, y] = freeSpotRight(game, state, pc.pile, sz.w, sz.h, new Set([top.iid]))
  const objects = [...state.objects.filter((o) => o.iid !== top.iid), { ...top, parent: pc.pile.parent, x, y, rot: 0, face: 0 }]
  return done(normalize({ ...state, objects }, defs), [`👁 ${nameOf(game, top)} 공개`])
}

/** 컷 — 위 절반을 들어 아래로 (순서만 바뀐다) */
export function cutCmd(game: Game, state: State, iid: string): CmdResult {
  const pc = pileCards(game, state, iid)
  if (!pc || pc.cards.length < 2) return done(state)
  const half = Math.ceil(pc.cards.length / 2)
  const order = [...pc.cards.slice(half), ...pc.cards.slice(0, half)]
  const slots = pc.cards.map((c) => state.objects.findIndex((o) => o.iid === c.iid)).sort((a, b) => a - b)
  const objects = [...state.objects]
  slots.forEach((slot, i) => (objects[slot] = order[i]))
  return done(normalize({ ...state, objects }, indexDefs(game)), [`✂ ${nameOf(game, pc.pile)} 컷`])
}

/** 이 덱에서 시작하는 카드 정의 (spawn.on 이 이 덱) — 회수할 수 있는가도 이것으로 */
export function deckCardDefs(game: Game, state: State, iid: string): Set<string> {
  const pile = find(state, iid)
  if (!pile) return new Set()
  return new Set(game.objects.filter((d) => d.spawn?.on === pile.def).map((d) => d.id))
}

/** 모두 회수 — 이 덱에서 시작한 카드를 어디에 있든(테이블·손패·버림더미) 덱으로 모아 뒷면으로 섞는다 */
export function collectCmd(game: Game, state: State, iid: string, viewer: number): CmdResult {
  const pc = pileCards(game, state, iid)
  if (!pc) return done(state)
  const mine = deckCardDefs(game, state, pc.pile.iid)
  const t = { iid: pc.pile.iid }
  const away = state.objects.filter((o) => mine.has(o.def) && o.parent !== pc.pile.iid)
  if (!away.length) return done(state)
  const list = [
    ...away.map((o) => ({ do: 'move', target: { iid: o.iid }, to: t })),
    ...state.objects.filter((o) => mine.has(o.def)).map((o) => ({ do: 'setFace', target: { iid: o.iid }, face: indexDefs(game).get(o.def)!.faces.length - 1 })),
    { do: 'shuffle', select: { on: t } },
  ]
  const out = runActions(game, state, list as never, viewer, pc.pile.iid)
  return { ...out, logs: [...out.logs, `♻ ${away.length}장 ${nameOf(game, pc.pile)}으로 회수 · 섞음`] }
}

/** 이 카드(또는 더미의 맨 위 카드)가 시작한 덱 — 덱이 카드 밑에 깔려도 회수할 수 있게 */
export function homeDeckOf(game: Game, state: State, iid: string): string | null {
  const defs = indexDefs(game)
  const root = rootOf(state.objects, defs, iid)
  const top = cardsOf(state.objects, defs, root).at(-1) ?? find(state, root)
  const on = top && defs.get(top.def)!.spawn?.on
  return (on && state.objects.find((o) => o.def === on)?.iid) || null
}
