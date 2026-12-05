/**
 * 내장 행동 등록부.
 *
 * 행동 하나의 이름·분류·설명·매개변수·예시·실행 코드가 여기 한 곳에 있다.
 * 스키마 검사(`Action`), 실행(`runAction`), 설명서(`npm run docs`)가 모두 이 등록부에서 나온다.
 * 새 내장 행동은 `defineAction` 으로 만들고 `BUILTIN_ACTIONS` 에 넣는다 — 그것만 하면 설명서에도 실린다.
 *
 * 내장 행동은 `Runtime` 말고는 아무것도 만지지 않는다. 상태를 바꾸는 길은 Runtime 하나뿐이다.
 */
import { z } from 'zod'
import { Id, PropName, type PropValue } from '../schema/common.ts'
import { Expr, Select, TargetRef } from '../schema/expr.ts'
import type { Game, ObjectDef } from '../schema/game.ts'
import { childrenOf, isSelfOrDescendant, makeInstance, sizeOf, turnAboutCenter, withDescendants, type GameOver, type Instance } from './state.ts'

/** 행동 하나가 실행되는 동안의 문맥 */
export type Ctx = {
  /** 이 규칙·행동을 가진 오브젝트 */
  self: string
  dropped?: string
  target?: string
  source?: string
  it?: string
  spawned?: string
  /** 이벤트를 일으킨 플레이어 (없으면 null) */
  actor: number | null
  /** let 지역 변수 — 한 규칙(또는 한 call) 안에서 공유 */
  vars: Record<string, PropValue>
  /** stop 이 켜면 이 규칙(또는 call)의 남은 행동을 건너뛴다 */
  frame: { stopped: boolean }
}

/** 중첩 행동 목록 안의 행동 하나 (검사를 통과한 것) */
export type AnyAction = { do: string } & Record<string, unknown>

/**
 * 내장 행동이 게임을 읽고 바꿀 때 쓰는 손잡이. 실행기(`rules.ts`)가 만들어 넘긴다.
 */
export type Runtime = {
  game: Game
  defs: ReadonlyMap<string, ObjectDef>
  ctx: Ctx
  /** 지금 배치 목록 */
  objects(): readonly Instance[]
  /** 대상 하나. 없으면 undefined. `$game` 은 오브젝트가 아니라 undefined */
  resolve(ref: TargetRef): Instance | undefined
  /** 고르기 */
  select(sel: Select): Instance[]
  /** 값 계산 */
  eval(e: Expr): PropValue
  num(e: Expr): number
  bool(e: Expr): boolean
  /** 글 속 {self.hp} 같은 자리를 채운다 */
  text(t: string): string
  /** 배치 하나를 바꾼다 */
  update(iid: string, fn: (i: Instance) => Instance): void
  /** 배치 목록을 통째로 바꾼다 (만들기·지우기·순서) */
  setObjects(fn: (objs: readonly Instance[]) => Instance[]): void
  /** 게임 변수를 정한다. undefined 면 지운다 */
  setGameVar(name: string, v: PropValue | undefined): void
  gameVar(name: string): PropValue | undefined
  /** 지역 변수 */
  setLocal(name: string, v: PropValue): void
  /** 중첩 행동 목록 실행 — 같은 문맥에 patch 만 덮는다 */
  exec(list: readonly AnyAction[], patch?: Partial<Ctx>): void
  /** 대상의 이름 붙은 행동 실행 (새 문맥) */
  call(target: Instance, action: string): void
  /** 대상에 사용자 정의 이벤트를 보낸다 */
  emit(event: string, target: Instance): void
  /** 대상에 내장 이벤트(spawn 등)를 보낸다 */
  fire(event: string, target: Instance): void
  /** 차례를 넘긴다 */
  endTurn(): void
  endGame(over: GameOver): void
  /** [0,1) 난수 — 상태의 씨앗으로 만든다 */
  random(): number
  /** 이 정의의 새 배치 이름 */
  newIid(def: string): string
  log(text: string): void
  /** 누른 사람 화면에 창을 띄우라고 화면에 알린다 (상태는 안 바뀐다) */
  ui(request: UiRequest): void
}

/** 화면에 보내는 요청 — load: 게임 불러오기 창 · code: 방 코드 복사 · leave: 방 나가기 */
export type UiRequest = 'load' | 'code' | 'leave'

/** 설명서에서 행동을 묶는 분류 */
export type ActionGroup = '흐름' | '값' | '오브젝트' | '모으기·섞기' | '게임'

/** 내장 행동 하나의 명세 */
export type ActionSpec = {
  /** JSON 의 `do` 값 */
  name: string
  group: ActionGroup
  /** 한 줄 설명 */
  summary: string
  /** 언제 쓰는지 · 주의할 점 */
  notes?: string
  /** 설명서에 그대로 싣는 JSON 예시 */
  example: Record<string, unknown>
  /** `do` 를 포함한 매개변수 검사기 */
  schema: z.ZodObject
  run(args: never, rt: Runtime): void
}

/**
 * 내장 행동을 만든다.
 * @param spec.params `do` 를 뺀 매개변수. 각 필드의 `.describe()` 가 설명서의 매개변수 설명이 된다.
 */
export function defineAction<const N extends string, P extends Record<string, z.ZodType>>(spec: {
  name: N
  group: ActionGroup
  summary: string
  notes?: string
  params: P
  example: Record<string, unknown>
  run(args: z.output<z.ZodObject<P & { do: z.ZodLiteral<N> }>>, rt: Runtime): void
}) {
  const schema = z.strictObject({ do: z.literal(spec.name), ...spec.params }).describe(spec.summary)
  return { ...spec, schema }
}

/** 중첩 행동 목록 (if·forEach·repeat 안) */
/** 행동 하나를 가리키는 이름표 붙은 참조 — 재귀 구조라 설명서·JSON Schema 에서 «Action» 으로 보이게 한다 */
export const ActionRef = z
  .lazy((): z.ZodType<AnyAction> => Action as z.ZodType<AnyAction>)
  .meta({ id: 'Action', description: '행동 하나. do 값이 내장 행동 이름' })
const ActionList = z.array(ActionRef).min(1).max(50)
const self = () => TargetRef.default('$self')

/** 대상의 특성을 바꾼다 — `$game` 이면 게임 변수 */
function changeProp(rt: Runtime, ref: TargetRef, prop: string, fn: (cur: PropValue | undefined) => PropValue | undefined) {
  if (ref === '$game') return rt.setGameVar(prop, fn(rt.gameVar(prop)))
  const t = rt.resolve(ref)
  if (!t) return
  rt.update(t.iid, (i) => {
    const props = { ...i.props }
    const v = fn(props[prop])
    if (v === undefined) delete props[prop]
    else props[prop] = v
    return { ...i, props }
  })
}

/** 오브젝트를 다른 오브젝트 위(가운데)로, 또는 테이블 좌표로 옮긴다. 붙은 것은 함께 간다 */
function moveTo(rt: Runtime, iid: string, host: Instance | null, at?: { x: number; y: number }) {
  rt.setObjects((objs) => {
    const me = objs.find((o) => o.iid === iid)
    if (!me) return [...objs]
    if (host && isSelfOrDescendant(objs, host.iid, iid)) {
      rt.log(`⚠ ${iid} 를 자기 위(${host.iid})로 옮길 수 없다`)
      return [...objs]
    }
    let x = at?.x ?? 0
    let y = at?.y ?? 0
    if (host) {
      const hs = sizeOf(host, rt.defs)
      const ms = sizeOf(me, rt.defs)
      x = (hs.w - ms.w) / 2
      y = (hs.h - ms.h) / 2
    }
    return [...objs.filter((o) => o.iid !== iid), { ...me, parent: host?.iid ?? null, x, y, rot: 0 }]
  })
}

const Point = z.strictObject({ x: Expr.describe('테이블 x pt'), y: Expr.describe('테이블 y pt') }).describe('테이블 좌표')
const Place = z.union([TargetRef, Point])

// ───────────── 흐름 ─────────────

const if_ = defineAction({
  name: 'if',
  group: '흐름',
  summary: '조건이 참이면 then, 아니면 else 를 실행한다.',
  params: {
    cond: Expr.describe('조건'),
    then: ActionList.describe('참일 때'),
    else: ActionList.optional().describe('거짓일 때'),
  },
  example: { do: 'if', cond: { op: '<=', args: [{ get: 'hp' }, 0] }, then: [{ do: 'destroy' }] },
  run: (a, rt) => {
    if (rt.bool(a.cond)) rt.exec(a.then)
    else if (a.else) rt.exec(a.else)
  },
})

const forEach = defineAction({
  name: 'forEach',
  group: '흐름',
  summary: '고른 오브젝트마다 each 를 실행한다. 그 안에서 $it 이 지금 오브젝트다.',
  params: { select: Select.describe('고르기'), each: ActionList.describe('하나마다 실행할 행동') },
  example: { do: 'forEach', select: { class: 'enemy' }, each: [{ do: 'add', target: '$it', prop: 'hp', amount: -1 }] },
  run: (a, rt) => {
    for (const it of rt.select(a.select)) {
      if (rt.ctx.frame.stopped) return
      rt.exec(a.each, { it: it.iid })
    }
  },
})

const repeat = defineAction({
  name: 'repeat',
  group: '흐름',
  summary: 'body 를 times 번 실행한다. 몇 번째인지(0부터)는 지역 변수 as 에 담긴다.',
  notes: '한 번에 1000번까지.',
  params: {
    times: Expr.describe('횟수'),
    as: Id.default('i').describe('번호를 담을 지역 변수 이름'),
    body: ActionList.describe('반복할 행동'),
  },
  example: { do: 'repeat', times: 3, body: [{ do: 'spawn', def: 'coin' }] },
  run: (a, rt) => {
    const n = Math.min(1000, Math.max(0, Math.floor(rt.num(a.times))))
    for (let i = 0; i < n; i++) {
      if (rt.ctx.frame.stopped) return
      rt.setLocal(a.as, i)
      rt.exec(a.body)
    }
  },
})

const let_ = defineAction({
  name: 'let',
  group: '흐름',
  summary: '지역 변수를 만든다. 같은 규칙(또는 같은 call) 안에서 {var: 이름} 으로 읽는다.',
  params: { name: Id, value: Expr },
  example: { do: 'let', name: 'dmg', value: { op: '*', args: [{ get: 'power' }, 2] } },
  run: (a, rt) => rt.setLocal(a.name, rt.eval(a.value)),
})

const stop = defineAction({
  name: 'stop',
  group: '흐름',
  summary: '이 규칙(또는 이 call)의 남은 행동을 건너뛴다.',
  params: {},
  example: { do: 'stop' },
  run: (_a, rt) => {
    rt.ctx.frame.stopped = true
  },
})

const call = defineAction({
  name: 'call',
  group: '흐름',
  summary: '대상 오브젝트의 이름 붙은 행동(actions)을 실행한다.',
  notes: '실행되는 동안 $self 는 대상 오브젝트, 지역 변수는 새로 시작한다. 서로 부르는 고리는 깊이 제한에서 멈춘다.',
  params: { target: TargetRef, action: Id.describe('대상 정의의 actions 이름') },
  example: { do: 'call', target: '$dropped', action: 'active' },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.call(t, a.action)
  },
})

const emit = defineAction({
  name: 'emit',
  group: '흐름',
  summary: '대상에 사용자 정의 이벤트를 보낸다. 대상의 on 규칙 중 event 가 같은 것이 실행된다.',
  notes: '받는 쪽에서 $source 가 보낸 오브젝트다. 여럿에게 보내려면 forEach 안에서 target: "$it".',
  params: { event: Id.describe('이벤트 이름 (내장 이벤트 이름은 피한다)'), target: self() },
  example: { do: 'emit', event: 'explode', target: { first: { class: 'bomb' } } },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.emit(a.event, t)
  },
})

const log = defineAction({
  name: 'log',
  group: '흐름',
  summary: '기록 창에 한 줄 남긴다.',
  notes: '글 속 {self.hp} · {dropped.name} · {self.#face} · {game.#turn} · {game.score} · {var.i} 는 값으로 바뀐다.',
  params: { text: z.string().min(1).max(200).describe('남길 글') },
  example: { do: 'log', text: '{self.name} 사용 — 피해 {self.damage}' },
  run: (a, rt) => rt.log(rt.text(a.text)),
})

// ───────────── 값 ─────────────

const set = defineAction({
  name: 'set',
  group: '값',
  summary: '대상의 사용자 특성 하나를 값으로 정한다. 대상이 $game 이면 게임 변수.',
  notes: '없던 특성이면 새로 생긴다. 정의가 아닌 «그 배치 하나»만 바뀐다.',
  params: { target: self(), prop: PropName, value: Expr.describe('새 값') },
  example: { do: 'set', target: '$game', prop: 'phase', value: 'battle' },
  run: (a, rt) => {
    const v = rt.eval(a.value)
    changeProp(rt, a.target, a.prop, () => v)
  },
})

const add = defineAction({
  name: 'add',
  group: '값',
  summary: '대상의 숫자 특성에 값을 더한다 (빼려면 음수).',
  notes: '특성이 없거나 숫자가 아니면 0 에서 시작한다.',
  params: { target: self(), prop: PropName, amount: Expr.describe('더할 값') },
  example: { do: 'add', target: '$dropped', prop: 'hp', amount: -3 },
  run: (a, rt) => {
    const n = rt.num(a.amount)
    changeProp(rt, a.target, a.prop, (cur) => (typeof cur === 'number' ? cur : 0) + n)
  },
})

const toggle = defineAction({
  name: 'toggle',
  group: '값',
  summary: '대상의 참거짓 특성을 뒤집는다.',
  params: { target: self(), prop: PropName },
  example: { do: 'toggle', prop: 'tapped' },
  run: (a, rt) => changeProp(rt, a.target, a.prop, (cur) => !cur),
})

const unset = defineAction({
  name: 'unset',
  group: '값',
  summary: '대상의 특성 하나를 지운다.',
  params: { target: self(), prop: PropName },
  example: { do: 'unset', prop: 'poison' },
  run: (a, rt) => changeProp(rt, a.target, a.prop, () => undefined),
})

// ───────────── 오브젝트 ─────────────

const flip = defineAction({
  name: 'flip',
  group: '오브젝트',
  summary: '대상의 면을 다음 면으로 넘긴다 (앞 ↔ 뒤).',
  notes: '면이 하나뿐인 오브젝트는 그대로다.',
  params: { target: self() },
  example: { do: 'flip' },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (!t) return
    const faces = rt.defs.get(t.def)!.faces.length
    rt.update(t.iid, (i) => ({ ...i, face: (i.face + 1) % faces }))
  },
})

const setFace = defineAction({
  name: 'setFace',
  group: '오브젝트',
  summary: '대상의 면을 정한다 (0 = 앞면).',
  params: { target: self(), face: Expr.describe('면 번호') },
  example: { do: 'setFace', target: '$it', face: 1 },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (!t) return
    const faces = rt.defs.get(t.def)!.faces.length
    const f = ((Math.floor(rt.num(a.face)) % faces) + faces) % faces
    rt.update(t.iid, (i) => ({ ...i, face: f }))
  },
})

const rotate = defineAction({
  name: 'rotate',
  group: '오브젝트',
  summary: '대상을 가운데를 축으로 돌린다 (시계방향 +, 도). 붙은 것은 함께 돈다.',
  notes: '카드를 눕히는(탭) 것은 by: 90.',
  params: { target: self(), by: Expr.default(90).describe('돌릴 각도') },
  example: { do: 'rotate', by: 90 },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.update(t.iid, (i) => turnAboutCenter(i, sizeOf(i, rt.defs), i.rot + rt.num(a.by)))
  },
})

const setRotation = defineAction({
  name: 'setRotation',
  group: '오브젝트',
  summary: '대상의 회전을 정한다 (도). 가운데를 축으로 돈다.',
  params: { target: self(), to: Expr.describe('각도') },
  example: { do: 'setRotation', to: 0 },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.update(t.iid, (i) => turnAboutCenter(i, sizeOf(i, rt.defs), rt.num(a.to)))
  },
})

const move = defineAction({
  name: 'move',
  group: '오브젝트',
  summary: '대상을 다른 오브젝트 위로(붙는다) 또는 테이블 좌표로 옮긴다. 붙은 것은 함께 간다.',
  notes: 'sticky 와 상관없이 붙는다. 이벤트(drop·land)는 일어나지 않는다 — 필요하면 emit.',
  params: { target: self(), to: Place.describe('목적지: 대상 하나 또는 {x, y}') },
  example: { do: 'move', target: '$self', to: { def: 'discard' } },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (!t) return
    if (typeof a.to === 'object' && 'x' in a.to) {
      moveTo(rt, t.iid, null, { x: rt.num(a.to.x), y: rt.num(a.to.y) })
    } else {
      const host = rt.resolve(a.to as TargetRef)
      if (host) moveTo(rt, t.iid, host)
    }
  },
})

const moveBy = defineAction({
  name: 'moveBy',
  group: '오브젝트',
  summary: '대상을 지금 자리에서 dx, dy 만큼 옮긴다 (부모 기준 pt).',
  params: { target: self(), dx: Expr.default(0), dy: Expr.default(0) },
  example: { do: 'moveBy', dx: 0, dy: -60 },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.update(t.iid, (i) => ({ ...i, x: i.x + rt.num(a.dx), y: i.y + rt.num(a.dy) }))
  },
})

const spawn = defineAction({
  name: 'spawn',
  group: '오브젝트',
  summary: '정의로 새 오브젝트를 만든다. 만든 것은 $spawned 로 가리킨다.',
  notes: '만든 것마다 spawn 이벤트가 일어난다. at 을 생략하면 정의의 spawn 자리 (없으면 테이블 가운데).',
  params: {
    def: Id.describe('만들 정의 id'),
    at: Place.optional().describe('놓을 곳: 대상 하나(그 위에 붙는다) 또는 {x, y}'),
    count: Expr.default(1).describe('개수 (100까지)'),
    owner: Expr.optional().describe('주인 번호 (0 = 없음)'),
  },
  example: { do: 'spawn', def: 'coin', at: '$hand', count: 2 },
  run: (a, rt) => {
    const def = rt.defs.get(a.def)
    if (!def) return rt.log(`⚠ 정의 "${a.def}" 가 없다`)
    const n = Math.min(100, Math.max(0, Math.floor(rt.num(a.count))))
    const owner = a.owner === undefined ? null : rt.num(a.owner) || null
    for (let k = 0; k < n; k++) {
      const iid = rt.newIid(def.id)
      let x = def.spawn?.x ?? (rt.game.table.w - def.size.w) / 2
      let y = def.spawn?.y ?? (rt.game.table.h - def.size.h) / 2
      let parent: string | null = null
      if (a.at !== undefined && typeof a.at === 'object' && 'x' in a.at) {
        x = rt.num(a.at.x)
        y = rt.num(a.at.y)
      } else if (a.at !== undefined) {
        const host = rt.resolve(a.at as TargetRef)
        if (host) {
          const hs = sizeOf(host, rt.defs)
          parent = host.iid
          x = (hs.w - def.size.w) / 2
          y = (hs.h - def.size.h) / 2
        }
      }
      const inst = { ...makeInstance(def, iid, x, y, owner), parent }
      rt.setObjects((objs) => [...objs, inst])
      rt.ctx.spawned = iid
      rt.fire('spawn', inst)
    }
  },
})

const destroy = defineAction({
  name: 'destroy',
  group: '오브젝트',
  summary: '대상을 없앤다. 그 위에 붙은 것도 함께 없어진다.',
  notes: '붙은 것을 남기려면 먼저 move 로 옮긴다.',
  params: { target: self() },
  example: { do: 'destroy', target: '$dropped' },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (!t) return
    rt.setObjects((objs) => {
      const gone = withDescendants(objs, t.iid)
      return objs.filter((o) => !gone.has(o.iid))
    })
  },
})

const bringToFront = defineAction({
  name: 'bringToFront',
  group: '오브젝트',
  summary: '대상을 같은 층 맨 위로 올린다.',
  params: { target: self() },
  example: { do: 'bringToFront' },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.setObjects((objs) => [...objs.filter((o) => o.iid !== t.iid), objs.find((o) => o.iid === t.iid)!])
  },
})

const lock = defineAction({
  name: 'lock',
  group: '오브젝트',
  summary: '대상 하나만 끌기 고정을 켜거나 끈다. null 이면 정의의 lock.move 로 돌아간다.',
  params: { target: self(), move: z.boolean().nullable().describe('true 고정 · false 풀기 · null 정의대로') },
  example: { do: 'lock', target: '$dropped', move: true },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.update(t.iid, (i) => ({ ...i, lockMove: a.move }))
  },
})

const setVisible = defineAction({
  name: 'setVisible',
  group: '오브젝트',
  summary: '대상을 숨기거나 보인다. 숨긴 것은 그리지도 누르지도 않는다.',
  params: { target: self(), visible: Expr.describe('참이면 보임') },
  example: { do: 'setVisible', target: { def: 'secret_door' }, visible: true },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.update(t.iid, (i) => ({ ...i, hidden: !rt.bool(a.visible) }))
  },
})

const setOwner = defineAction({
  name: 'setOwner',
  group: '오브젝트',
  summary: '대상의 주인을 정한다 (플레이어 번호, 0 = 없음).',
  notes: '손패처럼 privacy: owner 인 그릇은 주인에게만 앞면을 보인다.',
  params: { target: self(), player: Expr.describe('플레이어 번호') },
  example: { do: 'setOwner', player: { field: 'actor', of: '$game' } },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.update(t.iid, (i) => ({ ...i, owner: rt.num(a.player) || null }))
  },
})

// ───────────── 모으기·섞기 ─────────────

const shuffle = defineAction({
  name: 'shuffle',
  group: '모으기·섞기',
  summary: '고른 오브젝트들의 자리와 쌓인 순서를 무작위로 섞는다.',
  notes: '덱을 섞을 때: select: {on: "$self"}. 난수는 상태의 씨앗을 써서 모든 화면에서 같다.',
  params: { select: Select.describe('섞을 것') },
  example: { do: 'shuffle', select: { on: '$self' } },
  run: (a, rt) => {
    const picked = new Set(rt.select(a.select).map((i) => i.iid))
    if (picked.size < 2) return
    rt.setObjects((objs) => {
      const slots = objs.flatMap((o, idx) => (picked.has(o.iid) ? [idx] : []))
      const items = slots.map((i) => objs[i])
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(rt.random() * (i + 1))
        ;[items[i], items[j]] = [items[j], items[i]]
      }
      const out = [...objs]
      slots.forEach((slot, k) => {
        const place = objs[slot]
        out[slot] = { ...items[k], parent: place.parent, x: place.x, y: place.y, rot: place.rot }
      })
      return out
    })
  },
})

const draw = defineAction({
  name: 'draw',
  group: '모으기·섞기',
  summary: 'from 위에 쌓인 것 중 맨 위 count 개를 to 위로 옮긴다 (덱에서 뽑기).',
  notes: 'face 를 주면 옮긴 것의 면을 그것으로 정한다 (덱은 뒷면, 손패는 앞면). 뽑을 것이 모자라면 있는 만큼.',
  params: {
    from: self().describe('가져올 곳'),
    to: TargetRef.describe('보낼 곳'),
    count: Expr.default(1),
    face: Expr.optional().describe('옮긴 뒤 면 번호'),
    random: z.boolean().default(false).describe('맨 위 대신 무작위로 (주머니)'),
  },
  example: { do: 'draw', from: '$self', to: '$hand', count: 1, face: 0 },
  run: (a, rt) => {
    const from = rt.resolve(a.from)
    const to = rt.resolve(a.to)
    if (!from || !to) return
    const n = Math.max(0, Math.floor(rt.num(a.count)))
    for (let k = 0; k < n; k++) {
      const pile = childrenOf(rt.objects(), from.iid, rt.defs)
      if (!pile.length) return
      const pick = a.random ? pile[Math.floor(rt.random() * pile.length)] : pile[pile.length - 1]
      moveTo(rt, pick.iid, to)
      if (a.face !== undefined) {
        const faces = rt.defs.get(pick.def)!.faces.length
        const f = ((Math.floor(rt.num(a.face)) % faces) + faces) % faces
        rt.update(pick.iid, (i) => ({ ...i, face: f }))
      }
    }
  },
})

const gather = defineAction({
  name: 'gather',
  group: '모으기·섞기',
  summary: '고른 오브젝트들을 모두 to 위로 모은다 (버림더미를 덱으로 되돌리기 등).',
  params: { select: Select, to: TargetRef, face: Expr.optional().describe('모은 뒤 면 번호') },
  example: { do: 'gather', select: { on: { def: 'discard' } }, to: '$self', face: 1 },
  run: (a, rt) => {
    const to = rt.resolve(a.to)
    if (!to) return
    for (const it of rt.select(a.select)) {
      moveTo(rt, it.iid, to)
      if (a.face !== undefined) {
        const faces = rt.defs.get(it.def)!.faces.length
        const f = ((Math.floor(rt.num(a.face)) % faces) + faces) % faces
        rt.update(it.iid, (i) => ({ ...i, face: f }))
      }
    }
  },
})

// ───────────── 게임 ─────────────

const endTurn = defineAction({
  name: 'endTurn',
  group: '게임',
  summary: '차례를 다음 플레이어에게 넘긴다. 모두 한 번씩 하면 라운드 +1.',
  notes: '모든 오브젝트에 turn_end → (차례 넘김) → turn_start 이벤트가 간다.',
  params: {},
  example: { do: 'endTurn' },
  run: (_a, rt) => rt.endTurn(),
})

const openMenu = defineAction({
  name: 'openMenu',
  group: '게임',
  summary: '누른 사람의 화면에 메뉴를 띄운다 — load: 게임 불러오기 · code: 방 코드 복사 · leave: 방 나가기.',
  notes: '상태는 바뀌지 않고 그 화면에만 일어난다. 방 위쪽 메뉴의 버튼이 이것을 쓴다.',
  params: { menu: z.enum(['load', 'code', 'leave']).describe('띄울 것') },
  example: { do: 'openMenu', menu: 'load' },
  run: (a, rt) => rt.ui(a.menu),
})

const endGame = defineAction({
  name: 'endGame',
  group: '게임',
  summary: '게임을 끝낸다. 이후 이벤트는 처리하지 않는다.',
  params: { message: z.string().min(1).max(200).describe('끝 문구 ({...} 채움)'), winner: Expr.optional().describe('이긴 플레이어 번호') },
  example: { do: 'endGame', message: '{self.name} 파괴 — 승리!', winner: { field: 'actor', of: '$game' } },
  run: (a, rt) => rt.endGame({ message: rt.text(a.message), winner: a.winner === undefined ? null : rt.num(a.winner) || null }),
})

/** 내장 행동 전부. 순서가 설명서 순서다. */
export const BUILTIN_ACTIONS = [
  if_, forEach, repeat, let_, stop, call, emit, log,
  set, add, toggle, unset,
  flip, setFace, rotate, setRotation, move, moveBy, spawn, destroy, bringToFront, lock, setVisible, setOwner,
  shuffle, draw, gather,
  endTurn, endGame, openMenu,
] as const

/** 행동 하나의 JSON 형식 — `do` 값으로 갈린다. */
export const Action = z
  .discriminatedUnion(
    'do',
    BUILTIN_ACTIONS.map((s) => s.schema) as unknown as [
      (typeof BUILTIN_ACTIONS)[number]['schema'],
      ...(typeof BUILTIN_ACTIONS)[number]['schema'][],
    ],
  )
  .describe('행동 하나. do 값이 내장 행동 이름')
export type Action = z.output<typeof Action>

const BY_NAME = new Map<string, ActionSpec>(BUILTIN_ACTIONS.map((s) => [s.name, s as unknown as ActionSpec]))

/** 검사를 통과한 행동 하나를 실행한다. */
export function runAction(a: AnyAction, rt: Runtime): void {
  BY_NAME.get(a.do)!.run(a as never, rt)
}
