/**
 * 테이블 화면 — 게임 하나를 Konva 캔버스에 그리고 끌기·놓기·누르기를 엔진에 넘긴다.
 *
 * 카메라: 테이블 좌표(pt)는 고정이고, 화면은 그 위를 보는 카메라(배율 s · 위치 x,y)다.
 * - PC: 테이블 전체가 들어오게 · 폰: 너비에 맞추고 세로는 스크롤
 * - 빈 곳·고정 오브젝트를 끌면 스크롤 · 휠/두 손가락으로 확대
 * - 폰을 세로로 들면 「가로로 돌려 주세요」만 띄운다
 */
import Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Ellipse, Group, Image as KImage, Layer, Line, Rect, Stage, Text } from 'react-konva'
import { fillTemplate } from '../engine/eval.ts'
import { playerClick, playerDrop, startGame, type Outcome } from '../engine/rules.ts'
import { childrenOf, indexDefs, type Instance, type State } from '../engine/state.ts'
import { seenBy } from '../engine/view.ts'
import type { Game, Shape } from '../schema/game.ts'
import { pixelCanvas } from './pixel.ts'

Konva.hitOnDragEnabled = true
/** 이만큼 움직여야 끌기로 친다 — 이보다 적으면 누르기(click) */
Konva.dragDistance = 4

/** 확대 상한 (배율). 기본 배율의 4배와 1:1 의 두 배 중 큰 쪽 */
const maxScale = (base: number) => Math.max(base * 4, 2)
/** 기록 창에 남기는 줄 수 */
const LOG_LINES = 6

type Cam = { x: number; y: number; s: number }
type Size = { w: number; h: number }

function useViewport(): Size {
  const [vp, set] = useState<Size>({ w: innerWidth, h: innerHeight })
  useEffect(() => {
    const on = () => set({ w: innerWidth, h: innerHeight })
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  return vp
}

/** 손가락 기기인가 (폰·태블릿) */
const coarse = matchMedia('(pointer: coarse)').matches

/** 테이블이 화면보다 작으면 가운데, 크면 빈 곳이 안 보이게 가둔다 */
function clampCam(c: Cam, vp: Size, table: Size): Cam {
  const fit = (view: number, world: number, at: number) =>
    world <= view ? (view - world) / 2 : Math.min(0, Math.max(view - world, at))
  return { s: c.s, x: fit(vp.w, table.w * c.s, c.x), y: fit(vp.h, table.h * c.s, c.y) }
}

/**
 * @param viewer 이 화면을 보는 플레이어 번호(1부터) — 손패 앞면·뒷면과 「행동한 사람」이 이것으로 정해진다
 */
export function Table({ game, viewer }: { game: Game; viewer: number }) {
  const vp = useViewport()
  const defs = useMemo(() => indexDefs(game), [game])
  const [first] = useState<Outcome>(() => startGame(game, Math.floor(Math.random() * 2 ** 32)))
  const [state, setState] = useState<State>(first.state)
  const [logs, setLogs] = useState<string[]>(first.logs.slice(-LOG_LINES))
  const stageRef = useRef<Konva.Stage>(null)

  const base = coarse ? vp.w / game.table.w : Math.min(vp.w / game.table.w, vp.h / game.table.h)
  const [cam, setCam] = useState<Cam>(() => clampCam({ x: 0, y: 0, s: base }, vp, game.table))
  useEffect(() => setCam(clampCam({ x: 0, y: 0, s: base }, vp, game.table)), [base, vp, game.table])

  /** 화면의 한 점을 붙잡은 채로 배율을 f 배 */
  const zoomAt = (p: { x: number; y: number }, f: number, to?: { x: number; y: number }) => {
    setCam((c) => {
      const s = Math.min(maxScale(base), Math.max(base, c.s * f))
      const wx = (p.x - c.x) / c.s
      const wy = (p.y - c.y) / c.s
      const at = to ?? p
      return clampCam({ s, x: at.x - wx * s, y: at.y - wy * s }, vp, game.table)
    })
  }

  const apply = (out: Outcome) => {
    setState(out.state)
    if (out.logs.length) setLogs((l) => [...l, ...out.logs].slice(-LOG_LINES))
  }

  const onObjDragEnd = (inst: Instance) => (e: KonvaEventObject<DragEvent>) => {
    const node = e.currentTarget
    if (e.target !== node) return
    e.cancelBubble = true
    const st = node.getStage()!
    const p = st.getAbsoluteTransform().copy().invert().point(node.getAbsolutePosition())
    apply(playerDrop(game, state, inst.iid, { x: p.x, y: p.y, rot: node.getAbsoluteRotation() }, viewer))
  }

  const onObjClick = (inst: Instance) => (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    e.cancelBubble = true
    apply(playerClick(game, state, inst.iid, viewer))
  }

  // 두 손가락 확대 — 직전 두 점 사이 거리와 가운데를 들고 있는다
  const pinch = useRef<{ dist: number; mid: { x: number; y: number } } | null>(null)
  const onTouchMove = (e: KonvaEventObject<TouchEvent>) => {
    const t = e.evt.touches
    if (t.length !== 2) return
    e.evt.preventDefault()
    const st = stageRef.current!
    if (st.isDragging()) st.stopDrag()
    const box = st.container().getBoundingClientRect()
    const a = { x: t[0].clientX - box.left, y: t[0].clientY - box.top }
    const b = { x: t[1].clientX - box.left, y: t[1].clientY - box.top }
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const dist = Math.hypot(a.x - b.x, a.y - b.y)
    const prev = pinch.current
    pinch.current = { dist, mid }
    if (prev) zoomAt(prev.mid, dist / prev.dist, mid)
  }

  const renderObj = (inst: Instance): React.ReactNode => {
    const def = defs.get(inst.def)!
    const seen = seenBy(state.objects, defs, inst.iid, viewer)
    if (!seen.visible) return null
    const face = def.faces[seen.face] ?? def.faces[0]
    const text = (t: string) => fillTemplate({ game, defs, state, ctx: { self: inst.iid, actor: viewer, vars: {} } }, t)
    return (
      <Group
        key={inst.iid}
        id={inst.iid}
        x={inst.x}
        y={inst.y}
        rotation={inst.rot}
        draggable={seen.interactive && !(inst.lockMove ?? def.lock.move)}
        listening={!def.lock.pick}
        onDragEnd={onObjDragEnd(inst)}
        onClick={onObjClick(inst)}
        onTap={onObjClick(inst)}
      >
        {face.draw.map((sh, i) => (
          <ShapeNode key={i} shape={sh} w={def.size.w} h={def.size.h} text={text} />
        ))}
        {childrenOf(state.objects, inst.iid, defs).map(renderObj)}
      </Group>
    )
  }

  if (coarse && vp.h > vp.w) {
    return <div className="notice">📱 화면을 가로로 돌려 주세요</div>
  }

  return (
    <>
      <Stage
        ref={stageRef}
        width={vp.w}
        height={vp.h}
        x={cam.x}
        y={cam.y}
        scaleX={cam.s}
        scaleY={cam.s}
        draggable
        dragBoundFunc={(pos) => {
          const c = clampCam({ ...pos, s: cam.s }, vp, game.table)
          return { x: c.x, y: c.y }
        }}
        onDragEnd={(e) => {
          if (e.target !== e.target.getStage()) return
          setCam((c) => ({ ...c, x: e.target.x(), y: e.target.y() }))
        }}
        onWheel={(e) => {
          e.evt.preventDefault()
          const p = e.target.getStage()!.getPointerPosition()
          if (p) zoomAt(p, e.evt.deltaY < 0 ? 1.1 : 1 / 1.1)
        }}
        onTouchMove={onTouchMove}
        onTouchEnd={() => (pinch.current = null)}
      >
        <Layer imageSmoothingEnabled={false}>
          <Rect width={game.table.w} height={game.table.h} fill="#1f2a24" listening={false} />
          {childrenOf(state.objects, null, defs).map(renderObj)}
        </Layer>
      </Stage>
      {state.over && (
        <div className="over">
          🏁 {state.over.message}
          {state.over.winner ? ` — P${state.over.winner} 승리` : ''}
        </div>
      )}
      <div className="log">
        {logs.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </>
  )
}

/** 그리기 단위 하나 */
function ShapeNode({ shape: sh, w, h, text }: { shape: Shape; w: number; h: number; text: (t: string) => string }) {
  if (sh.shape === 'polygon') {
    return <Line points={sh.points} closed fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} />
  }
  const x = sh.x ?? 0
  const y = sh.y ?? 0
  const bw = sh.w ?? w
  const bh = sh.h ?? h
  switch (sh.shape) {
    case 'rect':
      return (
        <Rect x={x} y={y} width={bw} height={bh} fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} cornerRadius={sh.radius} />
      )
    case 'ellipse':
      return (
        <Ellipse x={x + bw / 2} y={y + bh / 2} radiusX={bw / 2} radiusY={bh / 2} fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} />
      )
    case 'text':
      return (
        <Text x={x} y={y} width={bw} height={bh} text={text(sh.text)} fontSize={sh.fontSize} fill={sh.color} align={sh.align} verticalAlign="middle" />
      )
    case 'image':
      return (
        <Group x={x} y={y}>
          <Rect width={bw} height={bh} fill="#888888" />
          <Text width={bw} height={bh} text="image" align="center" verticalAlign="middle" fill="#ffffff" />
        </Group>
      )
    case 'pixel':
      return <PixelNode rows={sh.rows} palette={sh.palette} x={x} y={y} w={bw} h={bh} />
  }
}

function PixelNode(p: { rows: string[]; palette: string[]; x: number; y: number; w: number; h: number }) {
  const img = useMemo(() => pixelCanvas(p.rows, p.palette), [p.rows, p.palette])
  return <KImage image={img} x={p.x} y={p.y} width={p.w} height={p.h} />
}
