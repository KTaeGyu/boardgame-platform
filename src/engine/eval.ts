/**
 * 값 계산기 — 대상(Target) 찾기 · 고르기(Select) · 계산식(Expr) · 글 채우기.
 * 상태를 읽기만 한다. 실행기(rules.ts)와 화면(Table.tsx)이 함께 쓴다.
 */
import type { PropValue } from '../schema/common.ts'
import type { Expr, Select, TargetRef } from '../schema/expr.ts'
import type { Game, ObjectDef } from '../schema/game.ts'
import { childrenOf, paintOrder, type Instance, type State } from './state.ts'

/** 계산이 보는 문맥 */
export type EvalCtx = {
  self: string
  dropped?: string
  target?: string
  source?: string
  it?: string
  spawned?: string
  actor: number | null
  vars: Record<string, PropValue>
}

/** 계산 한 번에 필요한 것 */
export type View = {
  game: Game
  defs: ReadonlyMap<string, ObjectDef>
  state: State
  ctx: EvalCtx
  /** [0,1) 난수. 없으면 0 (화면 표시처럼 난수가 필요 없는 곳) */
  random?: () => number
}

const byIid = (v: View, iid: string | undefined) => (iid ? v.state.objects.find((o) => o.iid === iid) : undefined)

/** 대상 하나. 없으면 undefined. `$game` 은 오브젝트가 아니어서 undefined */
export function resolve(v: View, ref: TargetRef): Instance | undefined {
  if (typeof ref === 'string') {
    switch (ref) {
      case '$self':
        return byIid(v, v.ctx.self)
      case '$dropped':
        return byIid(v, v.ctx.dropped)
      case '$target':
        return byIid(v, v.ctx.target)
      case '$source':
        return byIid(v, v.ctx.source)
      case '$it':
        return byIid(v, v.ctx.it)
      case '$spawned':
        return byIid(v, v.ctx.spawned)
      case '$parent':
        return byIid(v, byIid(v, v.ctx.self)?.parent ?? undefined)
      case '$hand':
        return v.ctx.actor === null
          ? undefined
          : v.state.objects.find((o) => o.owner === v.ctx.actor && v.defs.get(o.def)?.classes.includes('hand'))
      case '$ownerHand': {
        const owner = byIid(v, v.ctx.self)?.owner ?? null
        return owner === null ? undefined : v.state.objects.find((o) => o.owner === owner && v.defs.get(o.def)?.classes.includes('hand'))
      }
      case '$game':
        return undefined
    }
  }
  if ('def' in ref) return v.state.objects.find((o) => o.def === ref.def)
  if ('iid' in ref) return byIid(v, ref.iid)
  return select(v, { ...ref.first, limit: 1 })[0]
}

/** 고르기. 기본 순서는 그리는 순서(아래부터) */
export function select(v: View, sel: Select): Instance[] {
  const host = sel.on !== undefined ? resolve(v, sel.on) : undefined
  if (sel.on !== undefined && !host) return []
  let list = host ? childrenOf(v.state.objects, host.iid, v.defs) : orderAll(v)
  list = list.filter((o) => {
    const d = v.defs.get(o.def)!
    if (sel.def && o.def !== sel.def) return false
    if (sel.class && !d.classes.includes(sel.class)) return false
    if (sel.owner !== undefined && (o.owner ?? 0) !== toNum(evaluate(v, sel.owner))) return false
    if (sel.where !== undefined && !toBool(evaluate({ ...v, ctx: { ...v.ctx, it: o.iid } }, sel.where))) return false
    return true
  })
  if (sel.order === 'top') list.reverse()
  else if (sel.order === 'random') {
    const rnd = v.random ?? (() => 0)
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
  }
  if (sel.limit !== undefined) list = list.slice(0, Math.max(0, Math.floor(toNum(evaluate(v, sel.limit)))))
  return list
}

function orderAll(v: View): Instance[] {
  const at = new Map(v.state.objects.map((o) => [o.iid, o]))
  return paintOrder(v.state.objects, v.defs).map((iid) => at.get(iid)!)
}

/** 값을 숫자로 — 참 1 · 거짓 0 · 숫자 글은 숫자 · 그 밖 0 */
export function toNum(x: PropValue | undefined): number {
  if (typeof x === 'number') return Number.isFinite(x) ? x : 0
  if (typeof x === 'boolean') return x ? 1 : 0
  if (typeof x === 'string' && x.trim() !== '' && !Number.isNaN(Number(x))) return Number(x)
  return 0
}
/** 값을 참거짓으로 — 0 · 빈 글 · false 만 거짓 */
export function toBool(x: PropValue | undefined): boolean {
  return !(x === undefined || x === false || x === 0 || x === '')
}

/** 대상의 내장 칸 */
function field(v: View, name: string, ref: TargetRef | undefined): PropValue {
  if (ref === '$game') {
    if (name === 'turn') return v.state.turn
    if (name === 'round') return v.state.round
    if (name === 'players') return v.game.players
    if (name === 'actor') return v.ctx.actor ?? 0
    return 0
  }
  const o = resolve(v, ref ?? '$self')
  if (!o) return 0
  const d = v.defs.get(o.def)!
  switch (name) {
    case 'face':
      return o.face
    case 'owner':
      return o.owner ?? 0
    case 'x':
      return o.x
    case 'y':
      return o.y
    case 'rot':
      return o.rot
    case 'def':
      return o.def
    case 'iid':
      return o.iid
    case 'name':
      return d.name ?? d.id
    case 'children':
      return v.state.objects.filter((c) => c.parent === o.iid).length
    case 'parent':
      return o.parent ?? ''
    case 'hidden':
      return o.hidden
    default:
      return 0
  }
}

/** 계산식 하나를 값으로 */
export function evaluate(v: View, e: Expr): PropValue {
  if (typeof e !== 'object') return e
  if ('get' in e) {
    if (e.of === '$game') return v.state.vars[e.get] ?? 0
    return resolve(v, e.of ?? '$self')?.props[e.get] ?? 0
  }
  if ('field' in e) return field(v, e.field, e.of)
  if ('var' in e) return v.ctx.vars[e.var] ?? 0
  if ('count' in e) return select(v, e.count).length
  if ('sum' in e) return select(v, e.over).reduce((a, o) => a + toNum(o.props[e.sum]), 0)
  if ('random' in e) {
    const lo = Math.ceil(toNum(evaluate(v, e.random.min)))
    const hi = Math.floor(toNum(evaluate(v, e.random.max)))
    if (hi <= lo) return lo
    return lo + Math.floor((v.random?.() ?? 0) * (hi - lo + 1))
  }
  if ('has' in e) return !!resolve(v, e.of ?? '$self') && v.defs.get(resolve(v, e.of ?? '$self')!.def)!.classes.includes(e.has)
  if ('exists' in e) return e.exists === '$game' || !!resolve(v, e.exists)
  return op(v, e.op, e.args)
}

function op(v: View, name: string, args: Expr[]): PropValue {
  const val = (i: number) => evaluate(v, args[i])
  const nums = () => args.map((a) => toNum(evaluate(v, a)))
  switch (name) {
    case '+':
      return nums().reduce((a, b) => a + b, 0)
    case '-': {
      const n = nums()
      return n.length === 1 ? -n[0] : n.slice(1).reduce((a, b) => a - b, n[0])
    }
    case '*':
      return nums().reduce((a, b) => a * b, 1)
    case '/': {
      const n = nums()
      return n.slice(1).reduce((a, b) => (b === 0 ? 0 : a / b), n[0])
    }
    case '%': {
      const [a, b] = nums()
      return b ? ((a % b) + b) % b : 0
    }
    case 'min':
      return Math.min(...nums())
    case 'max':
      return Math.max(...nums())
    case 'abs':
      return Math.abs(nums()[0])
    case 'floor':
      return Math.floor(nums()[0])
    case 'ceil':
      return Math.ceil(nums()[0])
    case 'round':
      return Math.round(nums()[0])
    case '==':
      return same(val(0), val(1))
    case '!=':
      return !same(val(0), val(1))
    case '<':
      return toNum(val(0)) < toNum(val(1))
    case '<=':
      return toNum(val(0)) <= toNum(val(1))
    case '>':
      return toNum(val(0)) > toNum(val(1))
    case '>=':
      return toNum(val(0)) >= toNum(val(1))
    case 'and':
      return args.every((a) => toBool(evaluate(v, a)))
    case 'or':
      return args.some((a) => toBool(evaluate(v, a)))
    case 'not':
      return !toBool(val(0))
    case 'if':
      return toBool(val(0)) ? val(1) : args.length > 2 ? val(2) : 0
    case 'concat':
      return args.map((a) => String(evaluate(v, a))).join('')
    default:
      return 0
  }
}

/** 같은가 — 숫자끼리는 숫자로, 아니면 글로 견준다 */
function same(a: PropValue, b: PropValue): boolean {
  if (typeof a === 'number' || typeof b === 'number') return toNum(a) === toNum(b)
  return String(a) === String(b)
}

const WHO = ['self', 'dropped', 'target', 'source', 'parent', 'it', 'spawned', 'hand', 'ownerHand', 'game', 'var'] as const
const TEMPLATE = new RegExp(`\\{(${WHO.join('|')})\\.(#?[\\p{L}_][\\p{L}\\p{N}_]*)\\}`, 'gu')

/**
 * 글 속 자리를 값으로 채운다.
 * `{self.hp}` 사용자 특성 · `{self.#face}` 내장 칸 · `{self.name}` 이름 · `{game.score}` 게임 변수 ·
 * `{game.#turn}` 게임 내장 칸 · `{var.i}` 지역 변수. 없는 값은 빈칸.
 */
export function fillTemplate(v: View, text: string): string {
  return text.replace(TEMPLATE, (_, who: string, key: string) => {
    if (who === 'var') return String(v.ctx.vars[key] ?? '')
    const ref = (who === 'game' ? '$game' : `$${who}`) as TargetRef
    if (key.startsWith('#')) return String(field(v, key.slice(1), ref))
    if (key === 'name' && who !== 'game') return String(field(v, 'name', ref))
    if (who === 'game') return String(v.state.vars[key] ?? '')
    const o = resolve(v, ref)
    return o && o.props[key] !== undefined ? String(o.props[key]) : ''
  })
}
