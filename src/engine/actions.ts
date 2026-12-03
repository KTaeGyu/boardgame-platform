/**
 * 내장 행동 등록부.
 *
 * 행동 하나의 이름·설명·매개변수·예시·실행 코드가 여기 한 곳에 있다.
 * 스키마 검사(`Action`), 실행(`runAction`), 설명서(`npm run docs`)가 모두 이 등록부에서 나온다.
 * 새 내장 행동은 `defineAction` 으로 만들고 `BUILTIN_ACTIONS` 에 넣는다 — 그것만 하면 설명서에도 실린다.
 */
import { z } from 'zod'
import { Id, PropName, PropValue } from '../schema/common.ts'
import type { ObjectDef } from '../schema/game.ts'
import type { Instance } from './state.ts'

/** 행동이 가리킬 수 있는 대상. */
export const Target = z
  .enum(['$self', '$dropped'])
  .describe('$self: 이 규칙·행동을 가진 오브젝트 · $dropped: drop 규칙에서 이 위에 놓인 오브젝트 (drop 규칙 안에서만)')
export type Target = z.output<typeof Target>

/** 행동 하나가 실행되는 동안의 문맥. `self` 는 행동을 가진 오브젝트, `dropped` 는 drop 이벤트에서 놓인 오브젝트. */
export type Ctx = { self: string; dropped?: string }

/**
 * 내장 행동이 게임 상태를 읽고 바꿀 때 쓰는 손잡이.
 * 실행기(`rules.ts` 의 `dispatch`)가 만들어 넘긴다. 내장 행동은 이것 말고는 아무것도 만지지 않는다.
 */
export type Runtime = {
  /** 정의 id → 오브젝트 정의 */
  defs: ReadonlyMap<string, ObjectDef>
  /** 지금 문맥 */
  ctx: Ctx
  /** 대상 기호를 지금 문맥의 오브젝트로 바꾼다. 없으면 undefined (예: click 규칙에서 `$dropped`) */
  resolve(t: Target): Instance | undefined
  /** 오브젝트 하나를 바꾼다. 상태는 새 배열로 갈아 끼워진다 */
  update(iid: string, fn: (i: Instance) => Instance): void
  /** 기록 창에 한 줄 남긴다 */
  log(text: string): void
  /** 대상 오브젝트의 이름 붙은 행동을 실행한다. 호출 깊이 제한은 실행기가 센다 */
  call(target: Instance, action: string): void
}

/** 내장 행동 하나의 명세. `defineAction` 이 돌려준다. */
export type ActionSpec<N extends string = string, A = unknown> = {
  /** JSON 의 `do` 값 */
  name: N
  /** 한 줄 설명 — 설명서 제목 아래에 나간다 */
  summary: string
  /** 언제 쓰는지 · 주의할 점 — 설명서에 나간다 */
  notes?: string
  /** 설명서에 그대로 싣는 JSON 예시 */
  example: Record<string, unknown>
  /** `do` 를 포함한 매개변수 검사기 */
  schema: z.ZodObject
  /** 실행 */
  run(args: A, rt: Runtime): void
}

/**
 * 내장 행동을 만든다.
 * @param spec.params `do` 를 뺀 매개변수. 각 필드의 `.describe()` 가 설명서의 매개변수 설명이 된다.
 */
export function defineAction<const N extends string, P extends Record<string, z.ZodType>>(spec: {
  name: N
  summary: string
  notes?: string
  params: P
  example: Record<string, unknown>
  run(args: z.output<z.ZodObject<P & { do: z.ZodLiteral<N> }>>, rt: Runtime): void
}) {
  const schema = z.strictObject({ do: z.literal(spec.name), ...spec.params }).describe(spec.summary)
  return { name: spec.name, summary: spec.summary, notes: spec.notes, example: spec.example, schema, run: spec.run }
}

/**
 * 글 속 `{self.hp}` · `{dropped.name}` 를 값으로 채운다.
 * `name` 은 정의의 name(없으면 id), 그 밖은 배치의 props. 없는 값은 빈칸.
 */
export function fillTemplate(text: string, rt: Runtime): string {
  return text.replace(/\{(self|dropped)\.([\p{L}_][\p{L}\p{N}_]*)\}/gu, (_, who: string, key: string) => {
    const inst = rt.resolve(who === 'self' ? '$self' : '$dropped')
    if (!inst) return ''
    if (key === 'name') {
      const def = rt.defs.get(inst.def)
      return def?.name ?? inst.def
    }
    const v = inst.props[key]
    return v === undefined ? '' : String(v)
  })
}

const log = defineAction({
  name: 'log',
  summary: '기록 창에 한 줄 남긴다.',
  notes: '글 속 {self.특성}·{dropped.특성}·{self.name} 은 값으로 바뀐다.',
  params: { text: z.string().min(1).max(200).describe('남길 글') },
  example: { do: 'log', text: '{self.name} 사용 — 피해 {self.damage}' },
  run: (a, rt) => rt.log(fillTemplate(a.text, rt)),
})

const flip = defineAction({
  name: 'flip',
  summary: '대상의 면을 다음 면으로 넘긴다 (앞 ↔ 뒤).',
  notes: '면이 하나뿐인 오브젝트는 그대로다.',
  params: { target: Target.default('$self') },
  example: { do: 'flip', target: '$self' },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (!t) return
    const faces = rt.defs.get(t.def)?.faces.length ?? 1
    rt.update(t.iid, (i) => ({ ...i, face: (i.face + 1) % faces }))
  },
})

const call = defineAction({
  name: 'call',
  summary: '대상 오브젝트의 이름 붙은 행동(actions)을 실행한다.',
  notes: '실행되는 동안 $self 는 대상 오브젝트로 바뀐다. 서로 부르는 고리는 16단에서 멈춘다.',
  params: {
    target: Target,
    action: Id.describe('대상 오브젝트 정의의 actions 이름'),
  },
  example: { do: 'call', target: '$dropped', action: 'active' },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.call(t, a.action)
  },
})

const set = defineAction({
  name: 'set',
  summary: '대상의 사용자 특성 하나를 값으로 정한다.',
  notes: '없던 특성이면 새로 생긴다. 정의가 아닌 «그 배치 하나»만 바뀐다.',
  params: {
    target: Target.default('$self'),
    prop: PropName,
    value: PropValue.describe('새 값 (글자·숫자·참거짓)'),
  },
  example: { do: 'set', target: '$self', prop: 'used', value: true },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (t) rt.update(t.iid, (i) => ({ ...i, props: { ...i.props, [a.prop]: a.value } }))
  },
})

const add = defineAction({
  name: 'add',
  summary: '대상의 숫자 특성에 값을 더한다 (빼려면 음수).',
  notes: '특성이 없거나 숫자가 아니면 0 에서 시작한다.',
  params: {
    target: Target.default('$self'),
    prop: PropName,
    amount: z.number().describe('더할 값'),
  },
  example: { do: 'add', target: '$dropped', prop: 'hp', amount: -3 },
  run: (a, rt) => {
    const t = rt.resolve(a.target)
    if (!t) return
    rt.update(t.iid, (i) => {
      const cur = i.props[a.prop]
      const base = typeof cur === 'number' ? cur : 0
      return { ...i, props: { ...i.props, [a.prop]: base + a.amount } }
    })
  },
})

/** 내장 행동 전부. 순서가 설명서 순서다. */
export const BUILTIN_ACTIONS = [log, flip, call, set, add] as const

/** 행동 하나의 JSON 형식 — `do` 값으로 갈린다. */
export const Action = z.discriminatedUnion('do', [log.schema, flip.schema, call.schema, set.schema, add.schema])
export type Action = z.output<typeof Action>

const BY_NAME = new Map<string, ActionSpec<string, never>>(BUILTIN_ACTIONS.map((s) => [s.name, s as ActionSpec<string, never>]))

/** 검사를 통과한 행동 하나를 실행한다. */
export function runAction(a: Action, rt: Runtime): void {
  BY_NAME.get(a.do)!.run(a as never, rt)
}
