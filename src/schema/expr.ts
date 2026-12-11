/**
 * 값 계산식(Expr) · 대상(Target) · 고르기(Select) — 규칙과 행동이 «무엇을» «얼마나» 를 말하는 문법.
 * 셋이 서로를 품는 재귀 구조라 한 파일에 둔다. 각 형식의 `.describe()` 는 설명서로 나간다.
 */
import { z } from 'zod'
import { Id, PropName } from './common.ts'

/** 기호로 가리키는 대상 */
export const TARGET_SYMBOLS = ['$self', '$dropped', '$target', '$source', '$parent', '$it', '$spawned', '$hand', '$ownerHand', '$game'] as const
export type TargetSymbol = (typeof TARGET_SYMBOLS)[number]

/** 기호 설명 — 설명서 표로 나간다 */
export const TARGET_SYMBOL_DOCS: Record<TargetSymbol, string> = {
  $self: '이 규칙·행동을 가진 오브젝트',
  $dropped: 'drop 규칙에서, 이 위에 놓인 오브젝트',
  $target: 'land 규칙에서, 내가 놓인 바닥 오브젝트 (테이블에 놓였으면 없음)',
  $source: '사용자 정의 이벤트 규칙에서, emit 한 오브젝트',
  $parent: '내가 붙어 있는 바닥 오브젝트 (없으면 없음)',
  $it: 'forEach 안에서 지금 차례의 오브젝트 · select 의 where 안에서 검사 중인 오브젝트',
  $spawned: '방금 spawn 으로 만든 오브젝트 (여럿이면 마지막)',
  $hand: '이벤트를 일으킨 사람(행동한 사람)의 손패 — classes 에 hand 가 있고 owner 가 그 사람인 오브젝트',
  $ownerHand: '이 오브젝트 주인(owner)의 손패 — 개인보드에 남의 손패 장수를 띄울 때 `{ownerHand.#children}` (주인이 없으면 없음)',
  $game: '게임 전체. set·add·unset·toggle 로 게임 변수를, field 로 turn·round·players·actor 를 읽는다',
}

/** 배치가 가진 내장 칸 — 사용자 특성(props)과 다르게 엔진이 관리한다 */
export const FIELDS = ['face', 'owner', 'x', 'y', 'rot', 'def', 'iid', 'name', 'children', 'parent', 'hidden', 'turn', 'round', 'players', 'actor'] as const
export const FIELD_DOCS: Record<(typeof FIELDS)[number], string> = {
  face: '보이는 면 번호 (0부터)',
  owner: '주인 플레이어 번호 (1부터, 없으면 0)',
  x: '부모 기준 x pt',
  y: '부모 기준 y pt',
  rot: '부모 기준 회전(도)',
  def: '정의 id',
  iid: '배치 이름',
  name: '정의의 name (없으면 id)',
  children: '바로 위에 붙은 오브젝트 수',
  parent: '붙어 있는 바닥의 iid (없으면 빈 글)',
  hidden: '숨김 여부',
  turn: '[$game] 지금 차례인 플레이어 번호 (1부터)',
  round: '[$game] 라운드 (1부터, 모두 한 번씩 하면 +1)',
  players: '[$game] 플레이어 수',
  actor: '[$game] 이 이벤트를 일으킨 플레이어 번호 (없으면 0)',
}

export const OPS = [
  '+', '-', '*', '/', '%', 'min', 'max', 'abs', 'floor', 'ceil', 'round',
  '==', '!=', '<', '<=', '>', '>=', 'and', 'or', 'not', 'if', 'concat',
] as const
export const OP_DOCS = {
  arithmetic: '+ - * / % min max — 숫자 (0으로 나누면 0). abs floor ceil round — 인자 하나',
  compare: '== != < <= > >= — 인자 둘, 참거짓',
  logic: 'and or — 인자 여럿 · not — 하나 · if — [조건, 참일 때, 거짓일 때]',
  text: 'concat — 글자로 이어 붙인다',
}

export type TargetRef = TargetSymbol | { def: string } | { iid: string } | { first: Select }
export type Select = {
  def?: string
  class?: string
  on?: TargetRef
  owner?: Expr
  where?: Expr
  order?: 'bottom' | 'top' | 'random'
  limit?: Expr
}
export type Expr =
  | number
  | string
  | boolean
  | { get: string; of?: TargetRef }
  | { field: (typeof FIELDS)[number]; of?: TargetRef }
  | { var: string }
  | { op: (typeof OPS)[number]; args: Expr[] }
  | { count: Select }
  | { sum: string; over: Select }
  | { random: { min: Expr; max: Expr } }
  | { has: string; of?: TargetRef }
  | { exists: TargetRef }

export const TargetRef: z.ZodType<TargetRef> = z
  .lazy(() =>
    z.union([
      z.enum(TARGET_SYMBOLS),
      z.strictObject({ def: Id.describe('정의 id') }).describe('그 정의의 첫 배치 (버림더미처럼 하나뿐인 것)'),
      z.strictObject({ iid: z.string().describe('배치 이름 {정의 id}-{번호}') }).describe('배치 하나를 이름으로'),
      z.strictObject({ first: Select }).describe('고르기 결과의 첫 오브젝트'),
    ]),
  )
  .meta({ id: 'Target', description: '대상 하나. 기호($self 등) · {def} · {iid} · {first: 고르기}' })

export const Select: z.ZodType<Select> = z
  .lazy(() =>
    z.strictObject({
      def: Id.optional().describe('이 정의의 배치만'),
      class: Id.optional().describe('이 클래스를 가진 것만'),
      on: TargetRef.optional().describe('이 대상 바로 위에 붙은 것만'),
      owner: Expr.optional().describe('주인이 이 번호인 것만'),
      where: Expr.optional().describe('이 조건이 참인 것만 ($it 이 검사 중인 오브젝트)'),
      order: z.enum(['bottom', 'top', 'random']).optional().describe('순서: bottom(아래부터, 기본) · top(위부터) · random(섞어서)'),
      limit: Expr.optional().describe('최대 개수'),
    }),
  )
  .meta({ id: 'Select', description: '오브젝트 여럿 고르기. 조건을 모두 만족하는 것만' })

export const Expr: z.ZodType<Expr> = z
  .lazy(() =>
    z.union([
      z.number(),
      z.string().max(200),
      z.boolean(),
      z.strictObject({ get: PropName, of: TargetRef.optional() }).describe('대상의 사용자 특성 (of 생략 = $self). 없으면 0'),
      z.strictObject({ field: z.enum(FIELDS), of: TargetRef.optional() }).describe('대상의 내장 칸 (of 생략 = $self)'),
      z.strictObject({ var: Id }).describe('let 으로 만든 지역 변수'),
      z.strictObject({ op: z.enum(OPS), args: z.array(Expr).min(1).max(10) }).describe('계산'),
      z.strictObject({ count: Select }).describe('고르기 결과의 개수'),
      z.strictObject({ sum: PropName, over: Select }).describe('고르기 결과들의 특성 합'),
      z.strictObject({ random: z.strictObject({ min: Expr, max: Expr }) }).describe('min 이상 max 이하 정수 하나 (모든 화면에서 같은 값)'),
      z.strictObject({ has: Id, of: TargetRef.optional() }).describe('대상이 이 클래스를 가졌나'),
      z.strictObject({ exists: TargetRef }).describe('대상이 있나'),
    ]),
  )
  .meta({ id: 'Expr', description: '값. 그냥 값(숫자·글·참거짓)이거나 계산식 객체' })
