/**
 * 2D 변환 행렬 — 붙은(sticky) 오브젝트의 상대좌표 ↔ 테이블 좌표 계산용.
 * 화면 좌표계(y 아래로)이며 회전은 Konva 와 같게 «시계방향 +».
 */

/** `[a, b, c, d, e, f]` — x' = a·x + c·y + e, y' = b·x + d·y + f */
export type Mat = readonly [number, number, number, number, number, number]

/** 아무것도 안 하는 변환 */
export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0]

/** 합성 `m · n` — 점에 `n` 을 먼저, `m` 을 나중에 적용한다. 부모 변환을 `m`, 자식 변환을 `n` 에 넣는다 */
export function multiply(m: Mat, n: Mat): Mat {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ]
}

/** 위치 (x, y) 로 옮기고 rotDeg 도 돌리는 변환 — 오브젝트 하나의 자기 변환 */
export function placement(x: number, y: number, rotDeg: number, scale = 1): Mat {
  const r = (rotDeg * Math.PI) / 180
  const c = Math.cos(r) * scale
  const s = Math.sin(r) * scale
  return [c, s, -s, c, x, y]
}

/** 점 하나에 변환을 적용한다 */
export function apply(m: Mat, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
}

/** 역변환. 크기 0 인 변환은 오지 않는다(오브젝트 크기 > 0) */
export function invert(m: Mat): Mat {
  const det = m[0] * m[3] - m[1] * m[2]
  const a = m[3] / det
  const b = -m[1] / det
  const c = -m[2] / det
  const d = m[0] / det
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])]
}

/** 변환에 담긴 회전 각(도) */
export function rotationOf(m: Mat): number {
  return (Math.atan2(m[1], m[0]) * 180) / Math.PI
}
