/**
 * 게임 정의 스키마 — AI 가 만드는 `games/*.json` 의 형식.
 *
 * - 기본 필드는 엄격하다(strictObject): 모르는 키는 오류다. AI 의 오타(`stiky`)를 잡기 위해서다.
 * - 사용자가 자유롭게 늘리는 자리는 따로 있다: `props`(특성) · `classes`(분류) · `actions`(새 기능).
 * - 각 필드의 `.describe()` 는 설명서(`npm run docs`)로 그대로 나간다. 판단 기준까지 적는다.
 */
import { z } from 'zod'
import { Action } from '../engine/actions.ts'
import { Color, Id, PropName, PropValue } from './common.ts'

const box = {
  x: z.number().optional().describe('오브젝트 왼쪽 위 기준 pt. 생략하면 0'),
  y: z.number().optional().describe('오브젝트 왼쪽 위 기준 pt. 생략하면 0'),
  w: z.number().positive().optional().describe('너비 pt. 생략하면 오브젝트 너비'),
  h: z.number().positive().optional().describe('높이 pt. 생략하면 오브젝트 높이'),
}
const paint = {
  fill: Color.optional().describe('채우기 색. 생략하면 비움'),
  stroke: Color.optional().describe('테두리 색. 생략하면 테두리 없음'),
  strokeWidth: z.number().min(0).max(50).optional().describe('테두리 두께 pt'),
}

const RectShape = z
  .strictObject({ shape: z.literal('rect'), ...box, ...paint, radius: z.number().min(0).optional().describe('모서리 둥글기 pt') })
  .describe('사각형')
const EllipseShape = z.strictObject({ shape: z.literal('ellipse'), ...box, ...paint }).describe('타원 (상자에 꽉 차게)')
const PolygonShape = z
  .strictObject({
    shape: z.literal('polygon'),
    ...paint,
    points: z.array(z.number()).min(6).max(200).describe('[x1,y1, x2,y2, …] 오브젝트 왼쪽 위 기준 pt. 마지막 점은 첫 점과 자동으로 이어진다'),
  })
  .describe('다각형')
const TextShape = z
  .strictObject({
    shape: z.literal('text'),
    ...box,
    text: z.string().max(200).describe('보일 글. {self.특성} 은 값으로 바뀐다'),
    fontSize: z.number().min(6).max(200).default(16).describe('글자 크기 pt'),
    color: Color.default('#000000'),
    align: z.enum(['left', 'center', 'right']).default('center'),
  })
  .describe('글자 (상자 안 세로 가운데)')
const ImageShape = z
  .strictObject({
    shape: z.literal('image'),
    ...box,
    asset: z.string().regex(/^sha256:[0-9a-f]{64}$/, 'asset 은 sha256:<64자리 16진수>').describe('올린 이미지의 해시 이름'),
  })
  .describe('이미지 (저장소 연결 전에는 회색 자리표시로 보인다)')
const PixelShape = z
  .strictObject({
    shape: z.literal('pixel'),
    ...box,
    palette: z.array(Color).min(1).max(16).describe('팔레트. rows 의 글자 0-9a-f 가 이 배열의 번호다'),
    rows: z
      .array(z.string().regex(/^[0-9a-f.]+$/, 'rows 의 글자는 0-9a-f 와 . 만'))
      .min(1)
      .max(64)
      .describe('도트를 한 줄씩. 글자 하나가 한 칸: 0-9a-f 는 palette 번호, "." 은 투명. 모든 줄 길이가 같아야 하고 64칸까지'),
  })
  .superRefine((p, ctx) => {
    const cols = p.rows[0]?.length ?? 0
    if (cols > 64) ctx.addIssue({ code: 'custom', path: ['rows', 0], message: `한 줄이 ${cols}칸 — 64칸까지` })
    p.rows.forEach((r, i) => {
      if (r.length !== cols) ctx.addIssue({ code: 'custom', path: ['rows', i], message: `${i}번 줄 길이 ${r.length} ≠ 첫 줄 ${cols}` })
      for (const ch of r) {
        if (ch !== '.' && parseInt(ch, 16) >= p.palette.length) {
          ctx.addIssue({ code: 'custom', path: ['rows', i], message: `"${ch}" 번 색이 palette(${p.palette.length}개)에 없다` })
          break
        }
      }
    })
  })
  .describe('픽셀아트 (확대해도 번지지 않는다)')

/** 그리기 단위 하나. `shape` 값으로 갈린다. */
export const Shape = z.discriminatedUnion('shape', [RectShape, EllipseShape, PolygonShape, TextShape, ImageShape, PixelShape])
export type Shape = z.output<typeof Shape>

/** 면 하나. 그리기 단위를 아래부터 위로 겹친다. */
export const Face = z.strictObject({
  draw: z.array(Shape).min(1).max(30).describe('아래부터 위로 그린다'),
})

/** 규칙: 이벤트가 나면 조건을 보고 행동을 차례로 실행한다. */
export const Rule = z.strictObject({
  event: z
    .enum(['drop', 'click'])
    .describe('drop: 다른 오브젝트가 이 위에 놓였다 · click: 이 오브젝트를 눌렀다(끌기는 아님)'),
  if: z
    .strictObject({
      class: Id.optional().describe('drop 에서, 놓인 오브젝트가 이 클래스를 가질 때만'),
    })
    .optional()
    .describe('조건. 생략하면 늘 실행'),
  do: z.array(Action).min(1).max(20).describe('차례로 실행할 행동'),
})
export type Rule = z.output<typeof Rule>

/** 오브젝트 정의 — 틀 하나. 테이블에는 `count` 개의 배치로 깔린다. */
export const ObjectDef = z.strictObject({
  id: Id.describe('게임 안에서 유일한 이름'),
  name: z.string().max(40).optional().describe('사람이 읽는 이름. {self.name} 으로 쓴다'),
  classes: z
    .array(Id)
    .max(10)
    .default([])
    .describe('분류. 규칙의 if.class 와 accepts 가 본다. 자유롭게 짓는다 (예: card, token, slot)'),
  count: z.int().min(1).max(1000).default(1).describe('이 정의로 테이블에 깔리는 개수. 그림은 하나만 받는다'),
  size: z
    .strictObject({ w: z.number().positive().max(8000), h: z.number().positive().max(8000) })
    .describe('크기 pt. 테이블 가로 1920pt 기준 — 카드는 120×168 안팎'),
  faces: z.array(Face).min(1).max(2).describe('면. 0번이 처음 보이는 면. 카드는 [앞, 뒤]'),
  layer: z
    .int()
    .min(-1000)
    .max(1000)
    .default(0)
    .describe('클수록 위에 그린다. 권장: 배경 -100 · 보드·슬롯 0 · 카드 10 · 토큰 20'),
  lock: z
    .strictObject({
      move: z.boolean().default(false).describe('끌어 옮길 수 없다 (보드·슬롯). 이걸 끌면 화면이 스크롤된다'),
      pick: z
        .boolean()
        .default(false)
        .describe('누를 수 없고 아래로 통과한다 (배경). 놓을 자리로도 잡히지 않는다'),
    })
    .default({ move: false, pick: false })
    .describe('고정. 정의에 둔 값이 모든 배치의 기본이다'),
  sticky: z
    .boolean()
    .default(true)
    .describe(
      'true: 다른 오브젝트 위에 놓이면 거기 붙어 함께 움직이고 함께 돈다 (카드·토큰·마커). ' +
        'false: 겹쳐 보이기만 하고 아래가 움직여도 제자리 (테이블에 따로 노는 메모 등). 대부분 true',
    ),
  accepts: z
    .array(Id)
    .max(10)
    .optional()
    .describe('이 위에 놓일 수 있는 클래스. 생략하면 전부. 안 맞는 것은 이 아래 오브젝트에 놓인다'),
  spawn: z
    .strictObject({
      x: z.number().describe('왼쪽 위 x pt'),
      y: z.number().describe('왼쪽 위 y pt'),
      rot: z.number().default(0).describe('회전(도, 시계방향)'),
      arrange: z
        .enum(['stack', 'row'])
        .default('stack')
        .describe('count>1 일 때 stack: 2pt 씩 겹쳐 쌓기 · row: 가로로 늘어놓기'),
    })
    .optional()
    .describe('처음 놓이는 자리. 생략하면 테이블 가운데'),
  props: z
    .record(PropName, PropValue)
    .default({})
    .describe('사용자 특성. 이름·값 자유 (예: hp, cost, element). 배치마다 복사되고 set·add 행동으로 바뀐다'),
  on: z.array(Rule).max(20).default([]).describe('이벤트 규칙'),
  actions: z
    .record(Id, z.array(Action).min(1).max(20))
    .default({})
    .describe('이름 붙은 행동 = 사용자가 만드는 새 기능. 다른 오브젝트가 call 로 부른다 (예: active)'),
})
export type ObjectDef = z.output<typeof ObjectDef>

/** 배치 수 합계 상한 — 한 판에 이보다 많으면 폰에서 버벅인다. */
export const MAX_INSTANCES = 2000

/** 게임 정의 하나 = `games/*.json` 파일 하나. */
export const GameDef = z
  .strictObject({
    $schema: z.string().optional().describe('편집기 자동완성용 스키마 경로. 무시된다'),
    id: Id.describe('게임 이름 (파일 이름과 같게)'),
    name: z.string().min(1).max(60).describe('사람이 읽는 게임 이름'),
    table: z
      .strictObject({
        w: z.int().min(320).max(8000).default(1920),
        h: z.int().min(180).max(8000).default(1080),
      })
      .default({ w: 1920, h: 1080 })
      .describe('공용 테이블 크기 pt. 모든 사람에게 같다. 가로 1920 이 기본, 판이 크면 세로를 늘린다'),
    objects: z.array(ObjectDef).min(1).max(500).describe('오브젝트 정의 목록'),
  })
  .superRefine((g, ctx) => {
    const defs = new Map<string, ObjectDef>()
    let total = 0
    g.objects.forEach((o, i) => {
      if (defs.has(o.id)) ctx.addIssue({ code: 'custom', path: ['objects', i, 'id'], message: `id "${o.id}" 가 겹친다` })
      defs.set(o.id, o)
      total += o.count
    })
    if (total > MAX_INSTANCES) {
      ctx.addIssue({ code: 'custom', path: ['objects'], message: `배치 합계 ${total} — ${MAX_INSTANCES}개까지` })
    }

    // 행동이 가리키는 대상·이름이 실제로 있는지 — 실행해 보기 전에 잡는다
    g.objects.forEach((o, i) => {
      const check = (acts: Action[], path: (string | number)[], dropClass: string | undefined, inDrop: boolean) => {
        acts.forEach((a, j) => {
          const p = [...path, j]
          const target = 'target' in a ? a.target : undefined
          if (target === '$dropped' && !inDrop) {
            ctx.addIssue({ code: 'custom', path: p, message: '$dropped 는 drop 규칙 안에서만 쓴다' })
          }
          if (a.do !== 'call') return
          if (a.target === '$self' && !(a.action in o.actions)) {
            ctx.addIssue({ code: 'custom', path: p, message: `"${o.id}" 에 행동 "${a.action}" 이 없다` })
          }
          if (a.target === '$dropped' && dropClass) {
            for (const d of defs.values()) {
              if (d.classes.includes(dropClass) && !(a.action in d.actions)) {
                ctx.addIssue({ code: 'custom', path: p, message: `클래스 ${dropClass} 인 "${d.id}" 에 행동 "${a.action}" 이 없다` })
              }
            }
          }
        })
      }
      o.on.forEach((r, k) => check(r.do, ['objects', i, 'on', k, 'do'], r.if?.class, r.event === 'drop'))
      for (const [name, acts] of Object.entries(o.actions)) check(acts, ['objects', i, 'actions', name], undefined, false)
    })
  })
export type Game = z.output<typeof GameDef>
