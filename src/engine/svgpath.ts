/**
 * SVG 경로 글(`d`)을 꺾은선 여러 개로 편다 — 엔진의 누르기·놓기 판정용(브라우저 없이 돈다).
 * 화면은 Konva `Path` 가 경로 글을 그대로 그리므로, 여기 결과는 판정에만 쓴다.
 * 판정은 짝홀 규칙(evenodd) — 안쪽 고리는 구멍이 된다. 화면도 같은 규칙으로 칠한다.
 */

/** 곡선 하나를 몇 토막으로 펼지 */
const SEG = 24

/** 경로 글을 하위 경로마다 꺾은선 하나로 — [x1,y1, x2,y2, …] */
export function flattenPath(d: string): number[][] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) ?? []
  const out: number[][] = []
  let cur: number[] = []
  let i = 0
  let cmd = ''
  let x = 0
  let y = 0
  let sx = 0
  let sy = 0
  // S·T 가 비추는 직전 조절점
  let cx = 0
  let cy = 0
  let prev = ''
  const num = () => Number(tokens[i++])
  const isNum = () => i < tokens.length && !/[a-zA-Z]/.test(tokens[i])
  const flush = () => {
    if (cur.length >= 6) out.push(cur)
    cur = []
  }
  const lineTo = (nx: number, ny: number) => {
    if (cur.length === 0) cur.push(x, y)
    cur.push(nx, ny)
    x = nx
    y = ny
  }

  while (i < tokens.length) {
    const at = i
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++]
    else if (!cmd) break
    const rel = cmd === cmd.toLowerCase()
    const ox = rel ? x : 0
    const oy = rel ? y : 0
    switch (cmd.toUpperCase()) {
      case 'M': {
        flush()
        x = ox + num()
        y = oy + num()
        sx = x
        sy = y
        cur = [x, y]
        // M 뒤에 이어진 좌표는 L 이다
        cmd = rel ? 'l' : 'L'
        break
      }
      case 'L':
        lineTo(ox + num(), oy + num())
        break
      case 'H':
        lineTo(ox + num(), y)
        break
      case 'V':
        lineTo(x, oy + num())
        break
      case 'C':
      case 'S': {
        let x1: number, y1: number
        if (cmd.toUpperCase() === 'C') {
          x1 = ox + num()
          y1 = oy + num()
        } else {
          const smooth = /[CS]/i.test(prev)
          x1 = smooth ? 2 * x - cx : x
          y1 = smooth ? 2 * y - cy : y
        }
        const x2 = ox + num()
        const y2 = oy + num()
        const ex = ox + num()
        const ey = oy + num()
        const [x0, y0] = [x, y]
        for (let k = 1; k <= SEG; k++) {
          const t = k / SEG
          const u = 1 - t
          lineTo(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey)
        }
        cx = x2
        cy = y2
        break
      }
      case 'Q':
      case 'T': {
        let x1: number, y1: number
        if (cmd.toUpperCase() === 'Q') {
          x1 = ox + num()
          y1 = oy + num()
        } else {
          const smooth = /[QT]/i.test(prev)
          x1 = smooth ? 2 * x - cx : x
          y1 = smooth ? 2 * y - cy : y
        }
        const ex = ox + num()
        const ey = oy + num()
        const [x0, y0] = [x, y]
        for (let k = 1; k <= SEG; k++) {
          const t = k / SEG
          const u = 1 - t
          lineTo(u * u * x0 + 2 * u * t * x1 + t * t * ex, u * u * y0 + 2 * u * t * y1 + t * t * ey)
        }
        cx = x1
        cy = y1
        break
      }
      case 'A': {
        const rx = Math.abs(num())
        const ry = Math.abs(num())
        const phi = (num() * Math.PI) / 180
        const large = num() !== 0
        const sweep = num() !== 0
        const ex = ox + num()
        const ey = oy + num()
        for (const [px, py] of arcPoints(x, y, rx, ry, phi, large, sweep, ex, ey)) lineTo(px, py)
        break
      }
      case 'Z':
        if (cur.length) lineTo(sx, sy)
        flush()
        x = sx
        y = sy
        break
      default:
        // 모르는 명령 — 그 뒤 숫자들을 건너뛴다
        while (isNum()) i++
    }
    prev = cmd
    // 아무것도 못 읽었으면(Z 뒤 숫자 등) 하나 건너뛴다 — 끝없이 돌지 않게
    if (i === at) i++
  }
  flush()
  return out
}

/** 끝점 표기 타원호를 점들로 (SVG 명세 F.6.5) */
function arcPoints(x1: number, y1: number, rx: number, ry: number, phi: number, large: boolean, sweep: boolean, x2: number, y2: number): [number, number][] {
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return [[x2, y2]]
  const cos = Math.cos(phi)
  const sin = Math.sin(phi)
  const dx = (x1 - x2) / 2
  const dy = (y1 - y2) / 2
  const xp = cos * dx + sin * dy
  const yp = -sin * dx + cos * dy
  const lam = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry)
  if (lam > 1) {
    rx *= Math.sqrt(lam)
    ry *= Math.sqrt(lam)
  }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp
  const den = rx * rx * yp * yp + ry * ry * xp * xp
  const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den))
  const cxp = (co * rx * yp) / ry
  const cyp = (-co * ry * xp) / rx
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2
  const cy = sin * cxp + cos * cyp + (y1 + y2) / 2
  const ang = (ux: number, uy: number, vx: number, vy: number) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry)
  let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry)
  if (!sweep && dt > 0) dt -= 2 * Math.PI
  if (sweep && dt < 0) dt += 2 * Math.PI
  const n = Math.max(2, Math.ceil((Math.abs(dt) / (Math.PI / 2)) * (SEG / 2)))
  const pts: [number, number][] = []
  for (let k = 1; k <= n; k++) {
    const t = t1 + (dt * k) / n
    pts.push([cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos])
  }
  return pts
}

/** 고리(조각) 를 SVG 경로 글로 — 각도는 12시에서 시계방향 도. 한 바퀴면 바깥 원 + 안쪽 구멍 */
export function ringPath(cx: number, cy: number, r: number, inner: number, from: number, to: number): string {
  const pt = (rad: number, deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180
    return `${cx + rad * Math.cos(a)} ${cy + rad * Math.sin(a)}`
  }
  const span = to - from
  if (span >= 360) {
    const circle = (rad: number) => `M ${cx - rad} ${cy} A ${rad} ${rad} 0 1 1 ${cx + rad} ${cy} A ${rad} ${rad} 0 1 1 ${cx - rad} ${cy} Z`
    return inner > 0 ? `${circle(r)} ${circle(inner)}` : circle(r)
  }
  const large = span > 180 ? 1 : 0
  const outer = `M ${pt(r, from)} A ${r} ${r} 0 ${large} 1 ${pt(r, to)}`
  if (inner <= 0) return `${outer} L ${cx} ${cy} Z`
  return `${outer} L ${pt(inner, to)} A ${inner} ${inner} 0 ${large} 0 ${pt(inner, from)} Z`
}
