/**
 * 게임 진행 상태.
 *
 * 정의(ObjectDef)는 틀이고 배치(Instance)는 실물이다. 「개수 3」인 카드는 정의 1개 · 배치 3개.
 * 상태는 고치지 않고 새로 만들어 갈아 끼운다(멀티플레이 동기화·되돌리기 대비).
 * 난수 씨앗도 상태에 있다 — 같은 상태에 같은 이벤트를 주면 어느 화면에서나 같은 결과가 나온다.
 */
import type { PropValue } from '../schema/common.ts'
import type { Game, ObjectDef } from '../schema/game.ts'
import { screenAnchor } from './anchor.ts'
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
  /** 배율 — 붙은 것까지 함께 줄고 는다. 없으면 1 (`spawn.scale`·`spawn.mine`) */
  scale?: number
  /** 보이는 면 번호 */
  face: number
  /** 붙어 있는 바닥 오브젝트의 iid. 없으면 null */
  parent: string | null
  /** 사용자 특성 — 정의의 props 를 복사해 시작한다 */
  props: Record<string, PropValue>
  /** 주인 플레이어 번호(1부터). 없으면 null */
  owner: number | null
  /** 숨김 — 그리지도 누르지도 않는다 */
  hidden: boolean
  /** 끌기 고정을 배치만 따로 바꾼 값. null 이면 정의의 lock.move */
  lockMove: boolean | null
  /** 크기를 배치만 따로 정한 값 (카드에 맞춰 만든 더미 등). null 이면 정의의 size */
  size: { w: number; h: number } | null
  /** 엔진이 저절로 만든 더미 — 한 장 이하가 되면 저절로 풀린다 */
  auto: boolean
}

/** 게임 끝 */
export type GameOver = { message: string; winner: number | null }

/** 한 판의 상태 전부 */
export type State = {
  /** 배치 목록. 같은 부모·같은 layer 안에서는 배열 뒤쪽이 위에 그려진다 */
  objects: readonly Instance[]
  /** 게임 변수 ($game 의 사용자 특성) */
  vars: Record<string, PropValue>
  /** 난수 씨앗 (32비트) */
  seed: number
  /** 지금 차례 플레이어 (1부터) */
  turn: number
  /** 라운드 (1부터) */
  round: number
  /** 끝났으면 그 내용 */
  over: GameOver | null
  /** 정의별 다음 배치 번호 — spawn 이 이름을 겹치지 않게 */
  counters: Record<string, number>
}

/** 정의 id → 정의 */
export function indexDefs(game: Game): Map<string, ObjectDef> {
  return new Map(game.objects.map((o) => [o.id, o]))
}

/** stack 으로 쌓을 때 한 장마다 비키는 거리 pt */
export const STACK_OFFSET = 2
/** stack 이 아무리 높아도 이 높이(pt) 안에 쌓는다 */
export const STACK_MAX_SPREAD = 20
/** row 로 늘어놓을 때 사이 간격 pt */
export const ROW_GAP = 12
/** row 그릇 안쪽 여백 pt */
export const ROW_PAD = 8

/** 새 배치 하나 — x·y 는 돌리기 전 왼쪽 위, spawn.rot 은 가운데를 축으로 돌린다 */
export function makeInstance(def: ObjectDef, iid: string, x: number, y: number, owner: number | null): Instance {
  const inst: Instance = {
    iid,
    def: def.id,
    x,
    y,
    rot: 0,
    face: def.spawn?.face ?? 0,
    parent: null,
    props: { ...def.props },
    owner,
    hidden: false,
    lockMove: null,
    size: null,
    auto: false,
  }
  const rot = def.spawn?.rot ?? 0
  return rot ? turnAboutCenter(inst, def.size, rot) : inst
}

/** 배치의 크기 — 배치에 따로 정한 크기가 있으면 그것, 아니면 정의의 size */
export function sizeOf(inst: Instance, defs: ReadonlyMap<string, ObjectDef>): { w: number; h: number } {
  return inst.size ?? defs.get(inst.def)!.size
}

/**
 * 가운데를 축으로 돌린 배치 — 회전은 늘 오브젝트 가운데가 제자리에 있게 한다(원판·카드 눕히기).
 * 배치의 x·y 는 왼쪽 위라서, 돌리면서 그만큼 옮겨 준다.
 * @param rot 새 각도(도). 0~360 으로 맞춘다
 */
export function turnAboutCenter(inst: Instance, size: { w: number; h: number }, rot: number): Instance {
  const next = ((rot % 360) + 360) % 360
  const off = (deg: number): [number, number] => {
    const r = (deg * Math.PI) / 180
    return [(size.w / 2) * Math.cos(r) - (size.h / 2) * Math.sin(r), (size.w / 2) * Math.sin(r) + (size.h / 2) * Math.cos(r)]
  }
  const k = inst.scale ?? 1
  size = { w: size.w * k, h: size.h * k }
  const [ax, ay] = off(inst.rot)
  const [bx, by] = off(next)
  const round = (v: number) => Math.round(v * 100) / 100
  return { ...inst, rot: next, x: round(inst.x + ax - bx), y: round(inst.y + ay - by) }
}

/**
 * 게임 정의로 첫 상태를 만든다.
 * - 각 정의를 count 개 (perPlayer 면 플레이어마다 count 개) 깐다
 * - spawn.on 이 있으면 그 정의의 배치 위에 붙인다 (perPlayer 끼리는 같은 주인에게)
 * - 그릇의 layout 을 적용한다
 * start 이벤트는 여기서 돌리지 않는다 — `rules.ts` 의 `startGame` 이 한다.
 */
export function spawn(game: Game, seed: number): State {
  const defs = indexDefs(game)
  const objects: Instance[] = []
  const counters: Record<string, number> = {}
  const pending: { inst: Instance; on: string }[] = []

  for (const def of game.objects) {
    const sp = def.spawn
    const owners: (number | null)[] = sp?.perPlayer ? range(1, game.players) : [null]
    owners.forEach((owner, oi) => {
      for (let k = 0; k < def.count; k++) {
        const n = (counters[def.id] = (counters[def.id] ?? 0) + 1)
        const g = oi * def.count + k
        const arrange = sp?.arrange ?? 'stack'
        // mine — P1(정본) 것은 «내 자리», 나머지는 x·y 부터 차례로 (화면은 보는 사람마다 돌려 보인다: view.ts 의 seatView)
        const mine = sp?.mine && sp.perPlayer && k === 0 && oi === 0 ? sp.mine : null
        const gi = sp?.mine && sp.perPlayer ? g - def.count : g
        const scale = mine ? mine.scale : (sp?.scale ?? 1)
        const gap = sp?.gap ?? ROW_GAP
        const cols = sp?.cols ?? Infinity
        const dx = arrange === 'row' ? (gi % cols) * (def.size.w * scale + gap) : gi * STACK_OFFSET
        const dy = arrange === 'row' ? Math.floor(gi / cols) * (def.size.h * scale + gap) : gi * STACK_OFFSET
        // 화면에 고정한 것은 자리를 anchor 가 정한다 — x·y 는 0
        const screen = screenAnchor(def) !== null
        const bx = screen ? 0 : (sp?.x ?? (sp?.on ? 0 : (game.table.w - def.size.w) / 2))
        const by = screen ? 0 : (sp?.y ?? (sp?.on ? 0 : (game.table.h - def.size.h) / 2))
        const base = makeInstance(def, `${def.id}-${n}`, bx + (sp?.on ? 0 : dx), by + (sp?.on ? 0 : dy), owner)
        const inst = mine ? { ...base, x: mine.x, y: mine.y, scale } : scale !== 1 ? { ...base, scale } : base
        objects.push(inst)
        if (sp?.on) pending.push({ inst, on: sp.on })
      }
    })
  }
  for (const { inst, on } of pending) {
    const host =
      objects.find((o) => o.def === on && inst.owner !== null && o.owner === inst.owner) ?? objects.find((o) => o.def === on)
    if (host) inst.parent = host.iid
  }
  return {
    objects: applyLayouts(objects, defs),
    vars: { ...game.vars },
    seed: seed >>> 0,
    turn: 1,
    round: 1,
    over: null,
    counters,
  }
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

/** 한 부모에 붙은 배치들을 그리는 순서(아래 → 위)로. 부모 null 이면 테이블 바로 위. */
export function childrenOf(objects: readonly Instance[], parent: string | null, defs: ReadonlyMap<string, ObjectDef>): Instance[] {
  return objects
    .map((inst, idx) => ({ inst, idx }))
    .filter(({ inst }) => inst.parent === parent)
    .sort((a, b) => defs.get(a.inst.def)!.layer - defs.get(b.inst.def)!.layer || a.idx - b.idx)
    .map(({ inst }) => inst)
}

/** 전체를 그리는 순서(아래 → 위)로 늘어놓은 iid. 자식은 부모 바로 위에 온다. */
export function paintOrder(objects: readonly Instance[], defs: ReadonlyMap<string, ObjectDef>): string[] {
  const out: string[] = []
  const walk = (parent: string | null) => {
    for (const c of childrenOf(objects, parent, defs)) {
      out.push(c.iid)
      walk(c.iid)
    }
  }
  walk(null)
  return out
}

/** 배치의 자기 좌표 → 테이블 좌표 변환 (부모를 따라 올라가며 곱한다) */
export function worldMatrix(objects: readonly Instance[], iid: string): Mat {
  const byId = new Map(objects.map((i) => [i.iid, i]))
  const chain: Instance[] = []
  let cur = byId.get(iid)
  while (cur && chain.length <= objects.length) {
    chain.push(cur)
    cur = cur.parent ? byId.get(cur.parent) : undefined
  }
  return chain.reduceRight<Mat>((m, i) => multiply(m, placement(i.x, i.y, i.rot, i.scale ?? 1)), IDENTITY)
}

/** `ancestor` 가 `iid` 자신이거나 그 부모·조부모… 중 하나인가 */
export function isSelfOrDescendant(objects: readonly Instance[], iid: string, ancestor: string): boolean {
  const byId = new Map(objects.map((i) => [i.iid, i]))
  let cur = byId.get(iid)
  let guard = 0
  while (cur && guard++ <= objects.length) {
    if (cur.iid === ancestor) return true
    cur = cur.parent ? byId.get(cur.parent) : undefined
  }
  return false
}

/** `iid` 와 거기 붙은 것 전부의 iid */
export function withDescendants(objects: readonly Instance[], iid: string): Set<string> {
  return new Set(objects.filter((o) => isSelfOrDescendant(objects, o.iid, iid)).map((o) => o.iid))
}

/**
 * 그릇의 layout 에 따라 자식 자리를 다시 잡는다. 바뀐 배치만 새 객체가 된다.
 * - stack: 가운데에 조금씩 비켜 쌓는다 (덱·버림더미)
 * - row: 왼쪽부터 늘어놓는다. 넘치면 겹쳐서 너비 안에 맞춘다 (손패)
 * - free: 놓인 자리 그대로
 */
export function applyLayouts(objects: readonly Instance[], defs: ReadonlyMap<string, ObjectDef>): Instance[] {
  const next = new Map<string, Instance>()
  for (const host of objects) {
    const hd = defs.get(host.def)!
    if (hd.layout === 'free') continue
    const kids = childrenOf(objects, host.iid, defs)
    if (!kids.length) continue
    const hs = sizeOf(host, defs)
    if (hd.layout === 'stack') {
      // 더미는 납작하게 — 장수가 많아도 STACK_MAX_SPREAD 안에서 아주 조금씩만 비킨다
      const step = kids.length > 1 ? Math.min(STACK_OFFSET, STACK_MAX_SPREAD / (kids.length - 1)) / 4 : 0
      kids.forEach((k, i) => {
        const ks = sizeOf(k, defs)
        next.set(k.iid, { ...k, x: (hs.w - ks.w) / 2 - i * step, y: (hs.h - ks.h) / 2 - i * step, rot: 0 })
      })
    } else {
      const widths = kids.map((k) => sizeOf(k, defs).w)
      const total = widths.reduce((a, b) => a + b, 0) + ROW_GAP * (kids.length - 1)
      const room = hs.w - ROW_PAD * 2
      let x = total <= room ? (hs.w - total) / 2 : ROW_PAD
      const squeeze = total <= room || kids.length < 2 ? 0 : (total - room) / (kids.length - 1)
      kids.forEach((k, i) => {
        const ks = sizeOf(k, defs)
        next.set(k.iid, { ...k, x, y: (hs.h - ks.h) / 2, rot: 0 })
        x += widths[i] + ROW_GAP - squeeze
      })
    }
  }
  return objects.map((o) => {
    const n = next.get(o.iid)
    return n && (n.x !== o.x || n.y !== o.y || n.rot !== o.rot) ? n : o
  })
}

/** 32비트 씨앗 하나로 [0,1) 난수와 다음 씨앗을 낸다 (mulberry32) */
export function nextRandom(seed: number): [number, number] {
  const s = (seed + 0x6d2b79f5) >>> 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s]
}
