/** 그리기 단위(Shape) 하나를 Konva 로 — 테이블과 검색 드로어 미리보기가 함께 쓴다 */
import { useMemo } from 'react'
import { Ellipse, Group, Image as KImage, Line, Rect, Text } from 'react-konva'
import type { Shape } from '../schema/game.ts'
import { pixelCanvas } from './pixel.ts'

/**
 * @param w @param h 오브젝트 크기 — 모양에 w·h 가 없으면 이것을 쓴다
 * @param text 글 채우기 (`{self.hp}` 등)
 */
export function ShapeNode({ shape: sh, w, h, text }: { shape: Shape; w: number; h: number; text: (t: string) => string }) {
  if (sh.shape === 'polygon') {
    return <Line points={sh.points} closed fill={sh.fill} stroke={sh.stroke} strokeWidth={sh.strokeWidth} />
  }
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
      return <Text x={x} y={y} width={bw} height={bh} text={text(sh.text)} fontSize={sh.fontSize} fill={sh.color} align={sh.align} verticalAlign="middle" />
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
