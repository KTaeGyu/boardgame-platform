/**
 * 로그인 화면 오른쪽 장식 — 보드게임 그림 캐러셀. 넓은 화면에서만 보인다.
 * 그림은 SVG 로 직접 그린다(파일 없음). 3초마다 넘기고, 마우스를 올리면 멈추고, «움직임 줄이기» 설정이면 넘기지 않는다.
 */
import { cloneElement, useEffect, useState, type ReactNode } from 'react'

const CREAM = '#f5e6c8'
const INK = '#1d1430'

/** 체스 폰 — 파비콘과 같은 모양 */
const Pawn = ({ x, y, s = 1, fill = CREAM }: { x: number; y: number; s?: number; fill?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill} stroke={INK} strokeWidth={2.5} strokeLinejoin="round">
    <path d="M26 33h12c0 7 3 12 7 16H19c4-4 7-9 7-16z" />
    <path d="M23 28h18l-3 5H26z" />
    <circle cx="32" cy="18" r="8.5" />
    <rect x="14" y="48" width="36" height="8" rx="3" />
  </g>
)

const chess = (
  <svg viewBox="0 0 400 300">
    <g transform="translate(80 30) skewX(-12)">
      {Array.from({ length: 64 }, (_, i) => (
        <rect key={i} x={(i % 8) * 30} y={Math.floor(i / 8) * 30} width={30} height={30} fill={(i + Math.floor(i / 8)) % 2 ? '#5b4a7a' : '#d9cdea'} />
      ))}
    </g>
    <Pawn x={118} y={92} s={0.9} />
    <Pawn x={208} y={152} s={0.9} fill="#2b2140" />
    <Pawn x={160} y={180} s={1.2} />
  </svg>
)

const Card = ({ r, suit, color }: { r: number; suit: string; color: string }) => (
  <g transform={`rotate(${r} 200 300)`}>
    <rect x={155} y={70} width={90} height={128} rx={10} fill="#fffdf7" stroke={INK} strokeWidth={2.5} />
    <text x={168} y={98} fontSize={22} fill={color}>
      {suit}
    </text>
    <text x={200} y={150} fontSize={48} fill={color} textAnchor="middle">
      {suit}
    </text>
  </g>
)

const cards = (
  <svg viewBox="0 0 400 300">
    <Card r={-30} suit="♣" color={INK} />
    <Card r={-12} suit="♦" color="#d1495b" />
    <Card r={6} suit="♠" color={INK} />
    <Card r={24} suit="♥" color="#d1495b" />
  </svg>
)

const dice = (
  <svg viewBox="0 0 400 300" fontFamily="Jua, sans-serif">
    <g transform="rotate(-10 110 160)">
      <rect x={70} y={120} width={84} height={84} rx={16} fill="#fff" stroke={INK} strokeWidth={3} />
      {[
        [92, 142],
        [132, 142],
        [112, 162],
        [92, 182],
        [132, 182],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={7} fill={INK} />
      ))}
    </g>
    <g transform="translate(170 100)">
      <path d="M45 4 88 80H2z" fill="#ffe7a8" stroke="#7a5a00" strokeWidth={3} strokeLinejoin="round" />
      <text x={45} y={66} fontSize={30} textAnchor="middle" fill="#4a3800">
        4
      </text>
    </g>
    <g transform="translate(270 140) rotate(12)">
      <path d="M40 2 78 30 64 76H16L2 30z" fill="#d9c8ff" stroke="#4b2e8a" strokeWidth={3} strokeLinejoin="round" />
      <text x={40} y={54} fontSize={28} textAnchor="middle" fill="#2a1659">
        12
      </text>
    </g>
  </svg>
)

const Hex = ({ x, y, fill }: { x: number; y: number; fill: string }) => (
  <path transform={`translate(${x} ${y})`} d="M30 0 60 17v34L30 68 0 51V17z" fill={fill} stroke={INK} strokeWidth={2} />
)
const Meeple = ({ x, y, fill }: { x: number; y: number; fill: string }) => (
  <path
    transform={`translate(${x} ${y})`}
    d="M20 0c6 0 10 4 10 10 0 3-1 5-3 7l11 6c3 2 2 6-1 6h-6l7 15H2l7-15H3c-3 0-4-4-1-6l11-6c-2-2-3-4-3-7 0-6 4-10 10-10z"
    fill={fill}
    stroke={INK}
    strokeWidth={2}
    strokeLinejoin="round"
  />
)

const tiles = (
  <svg viewBox="0 0 400 300">
    <Hex x={110} y={60} fill="#7fb069" />
    <Hex x={170} y={60} fill="#e6aa68" />
    <Hex x={230} y={60} fill="#7fb069" />
    <Hex x={80} y={111} fill="#5b8e7d" />
    <Hex x={140} y={111} fill="#ca3c25" />
    <Hex x={200} y={111} fill="#e6aa68" />
    <Hex x={260} y={111} fill="#5b8e7d" />
    <Hex x={110} y={162} fill="#e6aa68" />
    <Hex x={170} y={162} fill="#7fb069" />
    <Hex x={230} y={162} fill="#ca3c25" />
    <Meeple x={150} y={118} fill="#3b82f6" />
    <Meeple x={210} y={72} fill="#f5c542" />
    <Meeple x={240} y={170} fill="#d1495b" />
  </svg>
)

/** 메인 화면 그림 — 카드 · 체스판 · 주사위를 한 장에 */
export const HERO = (
  <svg viewBox="0 0 900 320">
    {cloneElement(cards, { x: 10, y: 40, width: 320, height: 240 })}
    {cloneElement(dice, { x: 570, y: 50, width: 320, height: 240 })}
    {cloneElement(chess, { x: 230, y: 0, width: 440, height: 330 })}
  </svg>
)

const SLIDES: { art: ReactNode; title: string; sub: string }[] = [
  { art: chess, title: '말을 옮기고', sub: '판 위의 모든 것이 오브젝트' },
  { art: cards, title: '카드를 펼치고', sub: '겹치면 더미, 뒤집으면 통째로' },
  { art: dice, title: '주사위를 굴리고', sub: '정사면체부터 정십이면체까지' },
  { art: tiles, title: '나만의 게임을 만들고', sub: '규칙은 말로 설명하면 충분해요' },
]

const WAIT = 3000

export function Showcase() {
  const [i, setI] = useState(0)
  const [hold, setHold] = useState(false)
  useEffect(() => {
    if (hold || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((v) => (v + 1) % SLIDES.length), WAIT)
    return () => clearInterval(t)
  }, [hold])
  return (
    <section className="showcase" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} aria-hidden>
      {SLIDES.map((s, k) => (
        <div key={k} className={`slide${k === i ? ' on' : ''}`}>
          <div className="art">{s.art}</div>
          <h2>{s.title}</h2>
          <p>{s.sub}</p>
        </div>
      ))}
    </section>
  )
}
