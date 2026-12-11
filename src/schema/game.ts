/**
 * 게임 정의 스키마 — AI 가 만드는 `games/*.json` 의 형식.
 *
 * - 기본 필드는 엄격하다(strictObject): 모르는 키는 오류다. AI 의 오타(`stiky`)를 잡기 위해서다.
 * - 사용자가 자유롭게 늘리는 자리는 따로 있다: `props`(특성) · `classes`(분류) · `actions`(새 기능).
 * - 각 필드의 `.describe()` 는 설명서(`npm run docs`)로 그대로 나간다. 판단 기준까지 적는다.
 */
import { z } from 'zod'
import { ActionRef } from '../engine/actions.ts'
import { Color, Id, PropName, PropValue } from './common.ts'
import { Expr } from './expr.ts'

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
const PathShape = z
  .strictObject({
    shape: z.literal('path'),
    ...paint,
    d: z.string().min(1).max(8000).describe('SVG 경로 글 (M·L·H·V·C·S·Q·T·A·Z, 소문자는 상대 좌표). 오브젝트 왼쪽 위 기준 pt'),
  })
  .describe(
    '자유 모양 (SVG 경로). 곡선·구멍·들쭉날쭉한 가장자리를 그린다. 칠하기는 짝홀 규칙 — 하위 경로(M) 안에 든 하위 경로는 구멍이 된다. ' +
      '첫 그리기 단위면 누르기·놓기도 이 모양대로(구멍은 통과)',
  )
const RingShape = z
  .strictObject({
    shape: z.literal('ring'),
    ...paint,
    cx: z.number().optional().describe('중심 x pt. 생략하면 오브젝트 가운데'),
    cy: z.number().optional().describe('중심 y pt. 생략하면 오브젝트 가운데'),
    r: z.number().positive().optional().describe('바깥 반지름 pt. 생략하면 오브젝트 짧은 변의 절반'),
    inner: z.number().min(0).default(0).describe('안쪽 반지름 pt — 0 이면 가운데가 찬 원·부채꼴'),
    from: z.number().default(0).describe('시작 각도 — 12시가 0, 시계방향 도'),
    to: z.number().default(360).describe('끝 각도 — from 보다 크게. from+360 이상이면 한 바퀴'),
  })
  .describe('고리·고리 조각·부채꼴 — 도는 원판과 그 칸을 그릴 때. 첫 그리기 단위면 누르기·놓기도 이 모양대로(가운데 구멍은 통과)')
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
export const Shape = z.discriminatedUnion('shape', [RectShape, EllipseShape, PolygonShape, PathShape, RingShape, TextShape, ImageShape, PixelShape])
export type Shape = z.output<typeof Shape>

/** 면 하나. 그리기 단위를 아래부터 위로 겹친다. */
export const Face = z.strictObject({
  draw: z.array(Shape).min(1).max(30).describe('아래부터 위로 그린다'),
})

/** 엔진이 일으키는 이벤트. 이 밖의 이름은 사용자 정의 이벤트(emit 으로 보낸다) */
export const BUILTIN_EVENTS = {
  click: '이 오브젝트를 눌렀다 (끌기는 아님)',
  drop: '다른 오브젝트가 이 위에 놓였다 ($dropped)',
  land: '이 오브젝트가 어딘가에 놓였다 ($target = 바닥, 테이블이면 없음)',
  start: '게임이 시작됐다 (모든 오브젝트에 한 번)',
  spawn: 'spawn 행동으로 이 오브젝트가 막 만들어졌다',
  turn_start: '누군가의 차례가 시작됐다 (모든 오브젝트에)',
  turn_end: '누군가의 차례가 끝났다 (모든 오브젝트에)',
} as const

/** 규칙: 이벤트가 나면 조건을 보고 행동을 차례로 실행한다. */
export const Rule = z.strictObject({
  event: Id.describe('이벤트 이름 — 내장(click·drop·land·start·spawn·turn_start·turn_end) 또는 emit 으로 보내는 사용자 정의 이름'),
  if: Expr.optional().describe('조건. 생략하면 늘 실행. 예: {"has": "card", "of": "$dropped"}'),
  do: z.array(ActionRef).min(1).max(50).describe('차례로 실행할 행동'),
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
    .describe('분류. 조건의 has·select 의 class·accepts 가 본다. 자유롭게 짓는다 (예: card, token). hand 는 $hand 가 찾는 이름'),
  count: z.int().min(0).max(1000).default(1).describe('이 정의로 테이블에 깔리는 개수 (perPlayer 면 플레이어마다). 0 이면 정의만 두고 나중에 spawn 으로 만든다. 그림은 하나만 받는다'),
  size: z
    .strictObject({ w: z.number().positive().max(8000), h: z.number().positive().max(8000) })
    .describe('크기 pt. 테이블 가로 1920pt 기준 — 카드는 120×168 안팎. 화면에 그려지지 않는 틀이고 보이는 것은 faces 뿐'),
  faces: z.array(Face).min(1).max(8).describe('면. 0번이 처음 보이는 면. 카드는 [앞, 뒤] — 남에게 숨길 때는 «마지막 면»을 보인다'),
  layer: z
    .int()
    .min(-1000)
    .max(1000)
    .default(0)
    .describe('클수록 위에 그린다. 권장: 배경 -100 · 보드 -50 · 그릇·슬롯 0 · 카드 10 · 토큰 20 · 버튼 30'),
  lock: z
    .strictObject({
      move: z.boolean().default(false).describe('끌어 옮길 수 없다 (보드·슬롯). 이 위에서 끌면 PC 는 상자 고르기, 폰은 스크롤'),
      pick: z
        .boolean()
        .default(false)
        .describe('누를 수 없고 아래로 통과한다 (배경). 놓을 자리로도 잡히지 않는다'),
    })
    .default({ move: false, pick: false })
    .describe('고정. 정의에 둔 값이 모든 배치의 기본이다 (배치 하나만은 lock 행동으로)'),
  editable: z
    .boolean()
    .default(true)
    .describe(
      '플레이어가 고칠 수 있나. false 면 고르기·옮기기·뒤집기·돌리기·고정·숨기기·지우기·숫자 같은 손 명령이 안 먹고 누르기(click 규칙)만 된다. ' +
        '관리자(admin)만 쓴다(방 메뉴 등) — 개발자(dev)의 게임 파일에서는 false 로 둘 수 없다',
    ),
  anchor: z
    .union([
      z.literal('grid'),
      z
        .strictObject({
          top: z.number().optional().describe('화면 위에서 pt'),
          right: z.number().optional().describe('화면 오른쪽에서 pt'),
          bottom: z.number().optional().describe('화면 아래에서 pt'),
          left: z.number().optional().describe('화면 왼쪽에서 pt'),
          x: z.number().default(0).describe('거기서 오른쪽으로 더 미는 pt (가운데 둔 것을 옆으로 비킬 때)'),
          y: z.number().default(0).describe('거기서 아래로 더 미는 pt'),
        })
        .describe('화면에 고정 — CSS absolute 처럼 가장자리에서 떨어진 거리. 한 축에 둘 다 없으면 그 축 가운데'),
    ])
    .default('grid')
    .describe(
      '어디에 붙나. "grid": 테이블 위 — 스크롤·확대를 따라가고 놓으면 격자에 맞춘다 (대부분). ' +
        '{ top, right, bottom, left, x, y }: 화면에 고정 — 스크롤·확대와 상관없이 그 자리 (메뉴·점수판). ' +
        '예) { top: 10 } 위 가운데 · { bottom: 0, right: 12 } 오른쪽 아래 · { top: 10, x: -80 } 위 가운데에서 왼쪽으로. ' +
        'pt 는 화면 너비에 맞춰 함께 커지고 작아진다. spawn 의 x·y 는 안 쓴다. ' +
        '아직 끌어 옮길 수 없고, 다른 것이 놓일 자리로도 잡히지 않는다',
    ),
  hit: z
    .enum(['auto', 'box'])
    .default('auto')
    .describe(
      '누르기·놓기가 걸리는 범위. auto: 지금 면의 첫 그리기 단위 모양대로 — ellipse 는 타원, polygon 은 다각형, ' +
        'pixel 은 칠한 칸만(투명 칸은 아래로 통과), rect·text·image 는 오브젝트 네모. box: 늘 오브젝트 네모. ' +
        '모양이 작거나 가늘어 누르기 힘들면 box',
    ),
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
  max: z
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe('이 위에 바로 붙을 수 있는 개수. 생략하면 끝없음. 다 차면 놓을 자리로 안 잡히고 이 아래 오브젝트에 놓인다 — 한 칸에 하나(max: 1)인 자리·끼우는 판에'),
  layout: z
    .enum(['free', 'stack', 'row'])
    .default('free')
    .describe('그릇일 때 위에 붙은 것의 자리: free 놓인 그대로 · stack 가운데에 쌓기(덱) · row 가로로 늘어놓기(손패)'),
  privacy: z
    .enum(['public', 'owner', 'hidden'])
    .default('public')
    .describe('그릇일 때 위에 붙은 것을 누가 보나: public 모두 · owner 주인만 앞면, 남은 마지막 면(뒷면)만 보고 못 만짐(손패) · hidden 아무도 못 봄(주머니)'),
  spawn: z
    .strictObject({
      x: z.number().optional().describe('왼쪽 위 x pt (on 이면 생략). 화면에 고정한 것(anchor)은 안 쓴다'),
      y: z.number().optional().describe('왼쪽 위 y pt (on 이면 생략). 화면에 고정한 것(anchor)은 안 쓴다'),
      rot: z.number().default(0).describe('회전(도, 시계방향) — 가운데를 축으로. x·y 는 돌리기 전 왼쪽 위'),
      face: z.int().min(0).default(0).describe('처음 면 (덱의 카드는 뒷면 = 1)'),
      arrange: z
        .enum(['stack', 'row'])
        .default('stack')
        .describe('여럿일 때 stack: 2pt 씩 겹쳐 쌓기 · row: 가로로 늘어놓기'),
      cols: z.int().min(1).optional().describe('row 일 때 한 줄에 이만큼 놓고 다음 줄로 (개인판 2×2 = 2). 생략하면 한 줄'),
      gap: z.number().min(0).optional().describe('row 일 때 사이 pt (가로·세로 같음). 생략하면 12'),
      scale: z.number().positive().optional().describe('배율 — 그림과 붙은 것이 함께 줄고 는다(놓기·누르기도 그 크기로). 생략하면 1'),
      mine: z
        .strictObject({
          x: z.number().describe('왼쪽 위 x pt'),
          y: z.number().describe('왼쪽 위 y pt'),
          scale: z.number().positive().default(1).describe('배율'),
        })
        .optional()
        .describe('perPlayer 일 때 «내 것» 자리 — 화면은 보는 사람마다 자리를 돌려 자기 것을 여기에, 다음 사람부터 차례로 x·y 부터의 자리에 보인다(개인판: 내 것 크게, 남의 것 작게). 저장되는 상태에서는 P1 이 여기. count 1 일 때만'),
      on: Id.optional().describe('이 정의의 배치 위에 붙여 시작 (카드를 덱 위에). 둘 다 perPlayer 면 같은 주인끼리'),
      perPlayer: z.boolean().default(false).describe('플레이어마다 count 개씩 만들고 주인을 정한다 (손패·개인판)'),
    })
    .optional()
    .describe('처음 놓이는 자리. 생략하면 테이블 가운데'),
  props: z
    .record(PropName, PropValue)
    .default({})
    .describe('사용자 특성. 이름·값 자유 (예: hp, cost, 속성). 배치마다 복사되고 set·add 행동으로 바뀐다'),
  on: z.array(Rule).max(30).default([]).describe('이벤트 규칙'),
  actions: z
    .record(Id, z.array(ActionRef).min(1).max(50))
    .default({})
    .describe('이름 붙은 행동 = 사용자가 만드는 새 기능. call 로 부른다 (예: active)'),
})
export type ObjectDef = z.output<typeof ObjectDef>
export type ScreenAnchor = Exclude<ObjectDef['anchor'], 'grid'>

/** 배치 수 합계 상한 — 한 판에 이보다 많으면 폰에서 버벅인다. */
export const MAX_INSTANCES = 2000

/** JSON 의 모든 객체를 돈다 */
function walk(node: unknown, visit: (o: Record<string, unknown>) => void): void {
  if (Array.isArray(node)) node.forEach((n) => walk(n, visit))
  else if (node && typeof node === 'object') {
    visit(node as Record<string, unknown>)
    Object.values(node).forEach((n) => walk(n, visit))
  }
}
/** JSON 안의 글 값 전부 */
function strings(node: unknown): Set<string> {
  const out = new Set<string>()
  const go = (n: unknown) => {
    if (typeof n === 'string') out.add(n)
    else if (Array.isArray(n)) n.forEach(go)
    else if (n && typeof n === 'object') Object.values(n).forEach(go)
  }
  go(node)
  return out
}

/** 게임 맨 바깥 필드 — 검사용(GameDef)과 입력용(GameInput)이 같이 쓴다 */
export const gameShape = {
  $schema: z.string().optional().describe('편집기 자동완성용 스키마 경로. 무시된다'),
  id: Id.describe('게임 이름 (파일 이름과 같게)'),
  name: z.string().min(1).max(60).describe('사람이 읽는 게임 이름'),
  players: z.int().min(1).max(8).default(1).describe('플레이어 수'),
  table: z
    .strictObject({
      w: z.literal(1920).default(1920).describe('가로 pt — 모든 게임 1920 고정(화면 너비에 맞춘다)'),
      h: z.int().min(180).max(8000).default(1080).describe('세로 pt — 만드는 사람이 판 크기만큼 늘린다. 화면을 넘치면 스크롤'),
      grid: z.number().min(1).max(200).default(40).describe('격자 한 칸 pt — 화면에 긋는 선이고, 끌어 놓으면 이 선에 맞춘다'),
    })
    .default({ w: 1920, h: 1080, grid: 40 })
    .describe('공용 테이블 크기 pt. 모든 사람에게 같다. 가로는 1920 고정, 세로는 자유 — 격자도 같은 크기로 그어진다'),
  vars: z.record(PropName, PropValue).default({}).describe('게임 변수 첫 값. $game 으로 읽고 바꾼다 (예: 점수, 단계)'),
  objects: z.array(ObjectDef).min(1).max(500).describe('오브젝트 정의 목록'),
}

/** 게임 정의 하나 = `games/*.json` 파일 하나 (내장 오브젝트를 펼친 뒤). */
export const GameDef = z
  .strictObject(gameShape)
  .superRefine((g, ctx) => {
    const defs = new Map<string, ObjectDef>()
    let total = 0
    g.objects.forEach((o, i) => {
      if (defs.has(o.id)) ctx.addIssue({ code: 'custom', path: ['objects', i, 'id'], message: `id "${o.id}" 가 겹친다` })
      defs.set(o.id, o)
      total += o.count * (o.spawn?.perPlayer ? g.players : 1)
    })
    if (total > MAX_INSTANCES) {
      ctx.addIssue({ code: 'custom', path: ['objects'], message: `배치 합계 ${total} — ${MAX_INSTANCES}개까지` })
    }

    const emitted = new Set<string>()
    walk(g.objects, (o) => {
      if (o.do === 'emit' && typeof o.event === 'string') emitted.add(o.event)
    })

    // 이벤트에 묶인 기호를 그 이벤트 밖에서 쓰면 늘 «없음»이 된다
    const scoped: Record<string, (event: string | null) => boolean> = {
      $dropped: (e) => e === 'drop',
      $target: (e) => e === 'land',
      $source: (e) => e !== null && !(e in BUILTIN_EVENTS),
    }

    g.objects.forEach((o, i) => {
      if (o.spawn?.on && !defs.has(o.spawn.on)) {
        ctx.addIssue({ code: 'custom', path: ['objects', i, 'spawn', 'on'], message: `정의 "${o.spawn.on}" 가 없다` })
      }
      const check = (node: unknown, path: (string | number)[], event: string | null, dropClass?: string) => {
        const used = strings(node)
        for (const [sym, ok] of Object.entries(scoped)) {
          if (used.has(sym) && !ok(event)) {
            ctx.addIssue({ code: 'custom', path, message: `${sym} 는 ${sym === '$dropped' ? 'drop' : sym === '$target' ? 'land' : '사용자 정의 이벤트'} 규칙 안에서만 쓴다` })
          }
        }
        walk(node, (n) => {
          if (typeof n.def === 'string' && !defs.has(n.def)) {
            ctx.addIssue({ code: 'custom', path, message: `정의 "${n.def}" 가 없다` })
          }
          if (n.do !== 'call' || typeof n.action !== 'string') return
          const t = n.target
          const want = (d: ObjectDef) => {
            if (!(n.action as string in d.actions)) {
              ctx.addIssue({ code: 'custom', path, message: `"${d.id}" 에 행동 "${n.action}" 이 없다` })
            }
          }
          if (t === '$self') want(o)
          else if (t && typeof t === 'object' && 'def' in t && defs.has((t as { def: string }).def)) want(defs.get((t as { def: string }).def)!)
          else if (t === '$dropped' && dropClass) {
            for (const d of defs.values()) if (d.classes.includes(dropClass)) want(d)
          }
        })
      }
      o.on.forEach((r, k) => {
        const path = ['objects', i, 'on', k]
        if (!(r.event in BUILTIN_EVENTS) && !emitted.has(r.event)) {
          ctx.addIssue({ code: 'custom', path: [...path, 'event'], message: `이벤트 "${r.event}" 는 내장이 아니고 emit 하는 곳도 없다` })
        }
        const cond = r.if as { has?: string; of?: unknown } | undefined
        const dropClass = cond && typeof cond === 'object' && cond.of === '$dropped' ? cond.has : undefined
        check(r, path, r.event, dropClass)
      })
      for (const [name, acts] of Object.entries(o.actions)) check(acts, ['objects', i, 'actions', name], null)
    })
  })
export type Game = z.output<typeof GameDef>
