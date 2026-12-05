/**
 * 판정 모양 — 누르기·놓기가 걸리는 범위. 화면(Konva 의 hitFunc)과 엔진(놓을 자리 찾기)이 같은 것을 쓴다.
 * 범위는 `hitRegion` 이 돌려주는 모양 하나이고, `inHit` 이 오브젝트 기준 좌표 한 점을 잰다.
 */
import type { ObjectDef, Shape } from '../schema/game.ts'
import { flattenPath, ringPath } from './svgpath.ts'

/** 판정 모양 — 오브젝트 왼쪽 위 기준 pt */
export type HitRegion =
  | { kind: 'box'; w: number; h: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number }
  | { kind: 'polygon'; points: readonly number[] }
  /** 꺾은선 여럿 — 짝홀 규칙(안에 든 것은 구멍). path·ring */
  | { kind: 'paths'; rings: readonly (readonly number[])[] }
  /** 칠한 칸만. cells[r][c] 가 true 면 칠한 칸 */
  | { kind: 'cells'; x: number; y: number; cw: number; ch: number; cells: readonly (readonly boolean[])[] }

/**
 * 이 오브젝트의 판정 모양.
 * @param face 지금 보이는 면 — 면마다 첫 그리기 단위가 다를 수 있다
 * @param size 배치의 크기 (더미처럼 배치마다 다를 수 있다)
 */
export function hitRegion(def: ObjectDef, face: number, size: { w: number; h: number }): HitRegion {
  const box: HitRegion = { kind: 'box', w: size.w, h: size.h }
  if (def.hit === 'box') return box
  const sh: Shape | undefined = (def.faces[face] ?? def.faces[0]).draw[0]
  if (!sh) return box
  if (sh.shape === 'polygon') return { kind: 'polygon', points: sh.points }
  if (sh.shape === 'path') return { kind: 'paths', rings: flattenPath(sh.d) }
  if (sh.shape === 'ring') return { kind: 'paths', rings: flattenPath(ringData(sh, size)) }
  const x = sh.x ?? 0
  const y = sh.y ?? 0
  const w = sh.w ?? size.w
  const h = sh.h ?? size.h
  if (sh.shape === 'ellipse') return { kind: 'ellipse', cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2 }
  if (sh.shape === 'pixel') {
    const cols = sh.rows[0]?.length ?? 1
    return { kind: 'cells', x, y, cw: w / cols, ch: h / sh.rows.length, cells: sh.rows.map((r) => [...r].map((c) => c !== '.')) }
  }
  return box
}

/** 오브젝트 기준 좌표 (lx, ly) 가 판정 모양 안인가 */
export function inHit(r: HitRegion, lx: number, ly: number): boolean {
  switch (r.kind) {
    case 'box':
      return lx >= 0 && ly >= 0 && lx <= r.w && ly <= r.h
    case 'ellipse': {
      if (r.rx <= 0 || r.ry <= 0) return false
      const dx = (lx - r.cx) / r.rx
      const dy = (ly - r.cy) / r.ry
      return dx * dx + dy * dy <= 1
    }
    case 'polygon':
      return crossings(r.points, lx, ly) % 2 === 1
    case 'paths':
      return r.rings.reduce((n, p) => n + crossings(p, lx, ly), 0) % 2 === 1
    case 'cells': {
      const c = Math.floor((lx - r.x) / r.cw)
      const row = Math.floor((ly - r.y) / r.ch)
      return r.cells[row]?.[c] ?? false
    }
  }
}

/** 반직선 교차 세기 — 점에서 오른쪽으로 그은 선이 꺾은선(닫힌 것으로 본다)을 몇 번 건너나 */
function crossings(p: readonly number[], lx: number, ly: number): number {
  let n = 0
  for (let i = 0, j = p.length - 2; i < p.length - 1; j = i, i += 2) {
    const [xi, yi, xj, yj] = [p[i], p[i + 1], p[j], p[j + 1]]
    if (yi > ly !== yj > ly && lx < ((xj - xi) * (ly - yi)) / (yj - yi) + xi) n++
  }
  return n
}

/** ring 그리기 단위의 SVG 경로 글 — 화면과 판정이 함께 쓴다 */
export function ringData(sh: Extract<Shape, { shape: 'ring' }>, size: { w: number; h: number }): string {
  const cx = sh.cx ?? size.w / 2
  const cy = sh.cy ?? size.h / 2
  const r = sh.r ?? Math.min(size.w, size.h) / 2
  return ringPath(cx, cy, r, Math.min(sh.inner, r), sh.from, Math.max(sh.to, sh.from))
}
