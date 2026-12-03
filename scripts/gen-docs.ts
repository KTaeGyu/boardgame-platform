/**
 * 설명서 만들기 — AI 가 내려받아 읽는 함수·필드 설명서.
 *   npm run docs
 * 만드는 것 둘 (손으로 고치지 않는다 — 코드의 describe·등록부를 고친 뒤 다시 돌린다):
 *   docs/manual.md          사람·AI 가 읽는 설명서
 *   schema/game.schema.json 편집기 자동완성·AI 구조화 출력용 JSON Schema
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { BUILTIN_ACTIONS, Target } from '../src/engine/actions.ts'
import { MAX_CALL_DEPTH } from '../src/engine/rules.ts'
import { Face, GameDef, MAX_INSTANCES, ObjectDef, Rule, Shape } from '../src/schema/game.ts'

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
}

const js = (s: z.ZodType) => z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }) as JS

/** JSON Schema 조각 하나를 짧은 형식 이름으로 */
function typeName(s: JS): string {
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
function fieldTable(s: JS): string {
  const req = new Set(s.required ?? [])
  const rows = Object.entries(s.properties ?? {}).map(([k, p]) => {
    const need = req.has(k) && p.default === undefined ? '필수' : p.default !== undefined ? `기본 \`${JSON.stringify(p.default)}\`` : '선택'
    return `| \`${k}\` | ${typeName(p)} | ${need} | ${cell(p.description)} |`
  })
  return ['| 필드 | 형식 | 필수·기본 | 설명 |', '|---|---|---|---|', ...rows].join('\n')
}

const out: string[] = []
out.push(
  '# 게임 정의 설명서',
  '',
  '> 자동 생성 — `npm run docs`. 손으로 고치지 않는다.',
  '> 게임 하나 = `games/<id>.json` 하나. 만든 뒤 `npm run validate -- <id>` 로 검사한다.',
  '',
  '## 큰 그림',
  '',
  '- 테이블 위에는 **오브젝트만** 있다. 배경·보드·슬롯·카드·토큰이 모두 같은 틀이다.',
  '- **정의**(틀, `objects[]`) 하나가 테이블에 `count` 개의 **배치**(실물)로 깔린다. 배치 이름은 `{id}-{번호}`.',
  '- 좌표 단위는 **pt**. 테이블은 모든 사람에게 같은 크기다(기본 1920×1080).',
  '- 사용자가 자유롭게 늘리는 자리: `props`(특성) · `classes`(분류) · `actions`(새 기능). 나머지 필드는 **모르는 키를 오류로** 본다(오타 방지).',
  '- 기능은 **규칙**(`on`: 이벤트 → 조건 → 행동)과 **이름 붙은 행동**(`actions`)으로 만든다. 행동은 아래 내장 행동을 조합한다.',
  `- 한 판 배치 합계는 ${MAX_INSTANCES}개까지. call 이 서로 부르는 고리는 ${MAX_CALL_DEPTH}단에서 멈춘다.`,
  '',
  '## 게임 (`games/*.json` 맨 바깥)',
  '',
)
const game = js(GameDef)
out.push(fieldTable(game), '')

out.push('## 오브젝트 정의 (`objects[]`)', '', fieldTable(js(ObjectDef)), '')
out.push('## 면 (`faces[]`)', '', fieldTable(js(Face)), '')

out.push('## 그리기 단위 (`faces[].draw[]`)', '', '`shape` 값으로 갈린다.', '')
for (const opt of (js(Shape).oneOf ?? js(Shape).anyOf ?? [])) {
  const name = opt.properties?.shape?.const as string
  out.push(`### \`${name}\` — ${opt.description ?? ''}`, '', fieldTable(opt), '')
}

out.push('## 규칙 (`on[]`)', '', fieldTable(js(Rule)), '')
out.push('### 대상 (`target`)', '', cell(js(Target).description), '')

out.push('## 내장 행동 (`do`)', '', '규칙의 `do` 와 `actions` 의 값에 쓴다.', '')
for (const a of BUILTIN_ACTIONS) {
  out.push(`### \`${a.name}\` — ${a.summary}`, '')
  if (a.notes) out.push(a.notes, '')
  out.push(fieldTable(js(a.schema)), '', '```json', JSON.stringify(a.example), '```', '')
}

const root = join(import.meta.dirname, '..')
mkdirSync(join(root, 'docs'), { recursive: true })
mkdirSync(join(root, 'schema'), { recursive: true })
writeFileSync(join(root, 'docs', 'manual.md'), out.join('\n'))
writeFileSync(join(root, 'schema', 'game.schema.json'), JSON.stringify(game, null, 2) + '\n')
console.log('✓ docs/manual.md · schema/game.schema.json')
