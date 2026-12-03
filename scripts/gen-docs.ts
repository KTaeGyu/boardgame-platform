/**
 * 설명서 만들기 — AI 가 내려받아 읽는 함수·필드 설명서.
 *   npm run docs
 * 만드는 것 둘 (손으로 고치지 않는다 — 코드의 describe·등록부를 고친 뒤 다시 돌린다):
 *   docs/manual.md          사람·AI 가 읽는 설명서
 *   schema/game.schema.json 편집기 자동완성·AI 구조화 출력용 JSON Schema (입력 형식, extends 포함)
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { BUILTIN_ACTIONS, type ActionGroup } from '../src/engine/actions.ts'
import { GameInput } from '../src/engine/parse.ts'
import { PREFABS } from '../src/engine/prefabs.ts'
import { MAX_CALL_DEPTH, MAX_STEPS } from '../src/engine/rules.ts'
import { FIELD_DOCS, OP_DOCS, TARGET_SYMBOL_DOCS } from '../src/schema/expr.ts'
import { BUILTIN_EVENTS, Face, gameShape, MAX_INSTANCES, ObjectDef, Rule, Shape } from '../src/schema/game.ts'

type JS = {
  type?: string | string[]
  enum?: unknown[]
  const?: unknown
  items?: JS
  anyOf?: JS[]
  oneOf?: JS[]
  properties?: Record<string, JS>
  required?: string[]
  default?: unknown
  description?: string
  additionalProperties?: JS | boolean
  $ref?: string
}

const js = (s: z.ZodType) => z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }) as JS & { $defs?: Record<string, JS> }

/** JSON Schema 조각 하나를 짧은 형식 이름으로 */
function typeName(s: JS): string {
  if (s.$ref) return s.$ref.split('/').pop()!
  if (s.const !== undefined) return JSON.stringify(s.const)
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(' \\| ')
  const alt = s.anyOf ?? s.oneOf
  if (alt) return alt.map(typeName).join(' \\| ')
  if (s.type === 'array') return `${s.items ? typeName(s.items) : '?'}[]`
  if (s.type === 'object' && s.additionalProperties && typeof s.additionalProperties === 'object' && !s.properties) {
    return `{ 이름: ${typeName(s.additionalProperties)} }`
  }
  if (s.type === 'integer') return '정수'
  return Array.isArray(s.type) ? s.type.join(' \\| ') : (s.type ?? 'object')
}

const cell = (t: string | undefined) => (t ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ')

/** 객체 스키마의 필드를 표로 */
function fieldTable(s: JS, skip: string[] = []): string {
  const req = new Set(s.required ?? [])
  const rows = Object.entries(s.properties ?? {})
    .filter(([k]) => !skip.includes(k))
    .map(([k, p]) => {
      const need = p.default !== undefined ? `기본 \`${JSON.stringify(p.default)}\`` : req.has(k) ? '필수' : '선택'
      return `| \`${k}\` | ${typeName(p)} | ${need} | ${cell(p.description)} |`
    })
  return ['| 필드 | 형식 | 필수·기본 | 설명 |', '|---|---|---|---|', ...rows].join('\n')
}

const table = (head: string[], rows: string[][]) =>
  [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n')

const out: string[] = []
const h = (...lines: string[]) => out.push(...lines, '')

h(
  '# 게임 정의 설명서',
  '> 자동 생성 — `npm run docs`. 손으로 고치지 않는다.\n> 게임 하나 = `games/<id>.json` 하나. 만든 뒤 `npm run validate -- <id>` 로 검사한다.',
  '## 큰 그림',
  [
    '- 테이블 위에는 **오브젝트만** 있다. 배경·보드·슬롯·카드·토큰·버튼이 모두 같은 틀이다.',
    '- **정의**(틀, `objects[]`) 하나가 테이블에 `count` 개의 **배치**(실물)로 깔린다. 배치 이름은 `{id}-{번호}`.',
    '- 흔한 부품은 **내장 오브젝트**를 `"extends"` 로 가져다 쓰고 필요한 것만 덮어쓴다 (아래 목록).',
    '- 좌표 단위는 **pt**. 테이블은 모든 사람에게 같은 크기다(기본 1920×1080). `size` 상자는 그려지지 않고 보이는 것은 `faces` 뿐이다.',
    '- 그릇 오브젝트는 위에 붙은 것을 `layout` 으로 늘어놓고, `privacy` 로 누가 볼지 정한다 (손패·주머니).',
    '- 사용자가 자유롭게 늘리는 자리: `props`(특성) · `classes`(분류) · `actions`(새 기능) · `vars`(게임 변수) · 사용자 정의 이벤트. 나머지 필드는 **모르는 키를 오류로** 본다(오타 방지).',
    '- 기능은 **규칙**(`on`: 이벤트 → 조건 → 행동)과 **이름 붙은 행동**(`actions`)으로 만든다. 행동은 아래 내장 행동을 조합한다.',
    `- 한도: 배치 합계 ${MAX_INSTANCES} · call·emit 깊이 ${MAX_CALL_DEPTH} · 이벤트 하나의 행동 수 ${MAX_STEPS}.`,
    '- 난수(주사위·섞기)는 상태에 든 씨앗으로 만든다 — 같은 상태와 같은 이벤트면 어느 화면에서나 같은 결과다.',
  ].join('\n'),
)

h('## 게임 (맨 바깥)', fieldTable(js(z.strictObject(gameShape)), ['objects']), '`objects`: 오브젝트 정의 목록 (아래).')

h('## 오브젝트 정의 (`objects[]`)', fieldTable(js(ObjectDef)), '`extends`: 내장 오브젝트 이름. 그러면 id 말고는 생략할 수 있고, 준 필드만 덮어쓴다. 객체 필드는 겹쳐 합치고 배열은 갈아 끼우되 `classes` 는 합치고 `on` 은 내장 규칙 뒤에 덧붙인다.')

h('## 내장 오브젝트 (`extends`)')
for (const p of PREFABS) {
  h(`### \`${p.id}\` — ${p.summary}`, p.notes, '```json\n' + JSON.stringify(p.uses) + '\n```')
}

h('## 면 (`faces[]`)', fieldTable(js(Face)))
h('## 그리기 단위 (`faces[].draw[]`)', '`shape` 값으로 갈린다. text 의 글에는 아래 «글 채우기»를 쓸 수 있다.')
const shapes = js(Shape)
for (const opt of shapes.oneOf ?? shapes.anyOf ?? []) {
  const name = opt.properties?.shape?.const as string
  h(`### \`${name}\` — ${opt.description ?? ''}`, fieldTable(opt, ['shape']))
}

h('## 규칙 (`on[]`)', fieldTable(js(Rule)))
h('### 이벤트', table(['이름', '언제'], Object.entries(BUILTIN_EVENTS).map(([k, v]) => [`\`${k}\``, v])), '그 밖의 이름은 사용자 정의 이벤트 — `emit` 행동으로 보낸다. 받는 쪽에서 `$source` 가 보낸 오브젝트다.')

h('## 대상 (`target` 등)', '기호 하나, 또는 `{"def": 정의 id}` (그 정의의 첫 배치) · `{"iid": 배치 이름}` · `{"first": 고르기}`.', table(['기호', '뜻'], Object.entries(TARGET_SYMBOL_DOCS).map(([k, v]) => [`\`${k}\``, v])))

h(
  '## 고르기 (`select` 등)',
  '조건을 모두 만족하는 오브젝트들. 기본 순서는 그리는 순서(아래부터).',
  table(['필드', '뜻'], [
    ['def', '이 정의의 배치만'],
    ['class', '이 클래스를 가진 것만'],
    ['on', '이 대상 바로 위에 붙은 것만 (예: 덱 위 카드 = {"on": "$self"})'],
    ['owner', '주인이 이 번호인 것만'],
    ['where', '조건이 참인 것만 — 안에서 $it 이 검사 중인 오브젝트'],
    ['order', 'bottom(기본) · top · random'],
    ['limit', '최대 개수'],
  ]),
)

h(
  '## 값 (`Expr`)',
  '그냥 값(숫자·글·참거짓)이거나 아래 객체 하나. 조건(if·cond·where)도 값이다 — 0·빈 글·false 만 거짓.',
  table(['모양', '뜻'], [
    ['{"get": 특성, "of": 대상}', '사용자 특성 (of 생략 = $self, of: "$game" = 게임 변수). 없으면 0'],
    ['{"field": 칸, "of": 대상}', '내장 칸 (아래 표)'],
    ['{"var": 이름}', 'let 으로 만든 지역 변수'],
    ['{"op": 연산, "args": [값…]}', '계산 (아래 표)'],
    ['{"count": 고르기}', '개수'],
    ['{"sum": 특성, "over": 고르기}', '특성 합'],
    ['{"random": {"min": 값, "max": 값}}', 'min 이상 max 이하 정수'],
    ['{"has": 클래스, "of": 대상}', '그 클래스를 가졌나'],
    ['{"exists": 대상}', '대상이 있나'],
  ]),
  '### 연산',
  table(['묶음', '연산'], Object.entries(OP_DOCS).map(([k, v]) => [k, v])),
  '### 내장 칸 (`field`)',
  table(['칸', '뜻'], Object.entries(FIELD_DOCS).map(([k, v]) => [`\`${k}\``, v])),
)

h(
  '## 글 채우기',
  '`text` 그리기 단위와 `log`·`endGame` 의 글 속 `{누구.무엇}` 은 값으로 바뀐다.',
  table(['쓰기', '뜻'], [
    ['{self.hp}', '사용자 특성 (누구: self · dropped · target · source · parent · it · spawned · hand)'],
    ['{self.name}', '이름'],
    ['{self.#children}', '내장 칸 — # 를 붙인다'],
    ['{game.kills}', '게임 변수'],
    ['{game.#turn}', '게임 내장 칸 (turn · round · players · actor)'],
    ['{var.i}', '지역 변수'],
  ]),
)

h('## 내장 행동 (`do`)', '규칙의 `do` 와 `actions` 의 값에 쓴다. 대상(target)을 생략하면 대개 $self.')
const groups: ActionGroup[] = ['흐름', '값', '오브젝트', '모으기·섞기', '게임']
for (const g of groups) {
  h(`### ${g}`)
  for (const a of BUILTIN_ACTIONS.filter((x) => x.group === g)) {
    h(`#### \`${a.name}\` — ${a.summary}`, ...(a.notes ? [a.notes] : []), fieldTable(js(a.schema), ['do']), '```json\n' + JSON.stringify(a.example) + '\n```')
  }
}

const root = join(import.meta.dirname, '..')
mkdirSync(join(root, 'docs'), { recursive: true })
mkdirSync(join(root, 'schema'), { recursive: true })
writeFileSync(join(root, 'docs', 'manual.md'), out.join('\n'))
writeFileSync(join(root, 'schema', 'game.schema.json'), JSON.stringify(js(GameInput), null, 2) + '\n')
console.log(`✓ docs/manual.md (행동 ${BUILTIN_ACTIONS.length} · 내장 오브젝트 ${PREFABS.length}) · schema/game.schema.json`)
