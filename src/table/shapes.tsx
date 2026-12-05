/** 그리기 단위(Shape) 하나를 Konva 로 — 테이블과 검색 드로어 미리보기가 함께 쓴다 */
import { useMemo, useReducer } from 'react'
import { Ellipse, Group, Image as KImage, Line, Path, Rect, Shape as KShape, Text } from 'react-konva'
import { ringData, type HitRegion } from '../engine/hit.ts'
import type { Shape } from '../schema/game.ts'
import { assetImage } from './assets.ts'
import { pixelCanvas } from './pixel.ts'

/** 캔버스 글꼴 — 화면 글꼴과 같게 (main.tsx 가 주아를 들여온다) */
export const FONT_NAME = 'Jua'
export const FONT = `${FONT_NAME}, 'Malgun Gothic', sans-serif`

/**
 * @param w @param h 오브젝트 크기 — 모양에 w·h 가 없으면 이것을 쓴다
 * @param text 글 채우기 (`{self.hp}` 등)
 */
export function ShapeNode({ shape: sh, w, h, text }: { shape: Shape; w: number; h: number; text: (t: string) => string }) {
  if (sh.shape === 'polygon') {
    return <Line points={sh.points} closed fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} />
  }
  if (sh.shape === 'path') return <Path data={sh.d} fillRule="evenodd" fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} />
  if (sh.shape === 'ring') return <Path data={ringData(sh, { w, h })} fillRule="evenodd" fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} />
  const x = sh.x ?? 0
  const y = sh.y ?? 0
  const bw = sh.w ?? w
  const bh = sh.h ?? h
  switch (sh.shape) {
    case 'rect':
      return <Rect x={x} y={y} width={bw} height={bh} fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} cornerRadius={sh.radius} />
    case 'ellipse':
      return <Ellipse x={x + bw / 2} y={y + bh / 2} radiusX={bw / 2} radiusY={bh / 2} fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} />
    case 'text':
      return <Text x={x} y={y} width={bw} height={bh} text={text(sh.text)} fontSize={sh.fontSize} fontFamily={FONT} fill={sh.color} align={sh.align} verticalAlign="middle" />
    case 'image':
      return <AssetNode asset={sh.asset} x={x} y={y} w={bw} h={bh} />
    case 'pixel':
      return <PixelNode rows={sh.rows} palette={sh.palette} x={x} y={y} w={bw} h={bh} />
  }
}

/**
 * 판정 모양 — 그리지는 않고 누르기만 받는다. 엔진의 놓기 판정과 같은 `HitRegion` 을 쓴다.
 * 이걸 쓰는 오브젝트는 그리기 단위들을 listening=false 로 둔다
 */
export function HitNode({ region: r }: { region: HitRegion }) {
  return (
    <KShape
      fill="#000"
      fillRule="evenodd"
      sceneFunc={() => {}}
      hitFunc={(ctx, shape) => {
        ctx.beginPath()
        if (r.kind === 'box') ctx.rect(0, 0, r.w, r.h)
        else if (r.kind === 'ellipse') ctx.ellipse(r.cx, r.cy, Math.max(0, r.rx), Math.max(0, r.ry), 0, 0, Math.PI * 2)
        else if (r.kind === 'polygon') {
          ctx.moveTo(r.points[0], r.points[1])
          for (let i = 2; i < r.points.length; i += 2) ctx.lineTo(r.points[i], r.points[i + 1])
          ctx.closePath()
        } else if (r.kind === 'paths') {
          for (const p of r.rings) {
            ctx.moveTo(p[0], p[1])
            for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
            ctx.closePath()
          }
        } else
          r.cells.forEach((row, y) =>
            row.forEach((on, x) => {
              if (on) ctx.rect(r.x + x * r.cw, r.y + y * r.ch, r.cw, r.ch)
            }),
          )
        ctx.fillStrokeShape(shape)
      }}
    />
  )
}

function PixelNode(p: { rows: string[]; palette: string[]; x: number; y: number; w: number; h: number }) {
  const img = useMemo(() => pixelCanvas(p.rows, p.palette), [p.rows, p.palette])
  return <KImage image={img} x={p.x} y={p.y} width={p.w} height={p.h} />
}

/** 에셋 그림 — 읽히는 동안·없는 해시는 회색 자리표시 */
function AssetNode(p: { asset: string; x: number; y: number; w: number; h: number }) {
  const [, loaded] = useReducer((n: number) => n + 1, 0)
  const img = assetImage(p.asset, loaded)
  if (img?.complete && img.naturalWidth > 0) return <KImage image={img} x={p.x} y={p.y} width={p.w} height={p.h} />
  return (
    <Group x={p.x} y={p.y}>
      <Rect width={p.w} height={p.h} fill="#88888855" />
      <Text width={p.w} height={p.h} text={img ? '' : '그림 없음'} fontFamily={FONT} align="center" verticalAlign="middle" fill="#ffffff" />
    </Group>
  )
}
