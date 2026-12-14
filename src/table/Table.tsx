/**
 * 테이블 화면 — 게임 하나를 Konva 캔버스에 그리고 사람의 손짓을 엔진에 넘긴다.
 *
 * 카메라: 테이블 좌표(pt)는 고정이고, 화면은 그 위를 보는 카메라(배율 s · 위치 x,y)다.
 * - 가로폭은 화면 너비에 고정, 세로는 자유 — 넘치면 휠·오른쪽 끌기로 스크롤(Ctrl+휠 = 확대) · 안 넘치면 휠 = 확대 · 빈 곳 왼쪽 끌기 = 여러 개 고르기
 * - 폰: 너비에 맞추고 세로는 스크롤 · 두 손가락 확대 · 세로로 들면 「가로로 돌려 주세요」
 *
 * 고르기와 단축키:
 * - 누르면 고른다(Shift 로 더하기·빼기). 더미 안 카드를 누르면 더미를 고른다
 * - 단축키는 «마우스 아래 것» 에 먹는다. 마우스 아래 것이 고른 것 중 하나면 고른 것 전부에
 * - 고른 더미의 카드를 끌면 더미째 옮긴다. 안 고른 더미의 카드를 끌면 그 한 장만 빠진다
 * - 여러 개 고른 채 하나를 끌면 함께 움직인다
 */
import Konva from 'konva'
import type { KonvaEventObject } from 'konva/lib/Node'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Group, Layer, Line, Rect, Shape, Stage, Text } from 'react-konva'
import {
  collectCmd,
  cutCmd,
  dealCmd,
  deckCardDefs,
  destroyCmd,
  homeDeckOf,
  extractCmd,
  flipCmd,
  gatherCmd,
  handOf,
  hideCmd,
  lockCmd,
  numberCmd,
  revealTopCmd,
  rotateCmd,
  rootsOf,
  searchPile,
  shuffleCmd,
  spawnPrefabCmd,
  SPAWNABLE,
  splitCmd,
  spreadCmd,
  type CmdResult,
} from '../engine/commands.ts'
import { fillTemplate } from '../engine/eval.ts'
import { hitRegion } from '../engine/hit.ts'
import { apply as applyMat } from '../engine/geometry.ts'
import { isCardLike, isPile, rootOf } from '../engine/piles.ts'
import { endTurnBy, playerClick, playerDrop, startGame, type Outcome } from '../engine/rules.ts'
import { drop } from '../engine/drop.ts'
import { childrenOf, indexDefs, isSelfOrDescendant, sizeOf, worldMatrix, type Instance, type State } from '../engine/state.ts'
import { seatView, seenBy } from '../engine/view.ts'
import type { Game } from '../schema/game.ts'
import { screenAnchor } from '../engine/anchor.ts'
import { keyLabel, useKeyMap, type Command } from './keys.ts'
import { ContextMenu, GameMenu, Peek, SearchDrawer, type MenuItem } from './Overlays.tsx'
import { FONT, FONT_NAME, HitNode, ShapeNode } from './shapes.tsx'

Konva.hitOnDragEnabled = true
/** 이만큼 움직여야 끌기로 친다 — 이보다 적으면 누르기(click) */
Konva.dragDistance = 4

/** 확대 상한 (배율). 기본 배율의 4배와 1:1 의 두 배 중 큰 쪽 */
const maxScale = (base: number) => Math.max(base * 4, 2)
/** 기록 창에 남기는 줄 수 */
const LOG_LINES = 6
/** 숫자를 이어 누르는 사이 — 이 안에 또 누르면 한 수로 (1, 1 → 11) */
const DIGIT_WAIT = 700
/** 턴 넘기기 키를 두 번 누르는 사이 */
const DOUBLE_PRESS = 500
/** 돌리기 각도 고르기 */
const ROT_STEPS = [15, 30, 45, 90] as const
const ROT_STORE = 'bgp:rotStep'

type Cam = { x: number; y: number; s: number }
type Size = { w: number; h: number }
type Pt = { x: number; y: number }

function useViewport(): Size {
  const [vp, set] = useState<Size>({ w: innerWidth, h: innerHeight })
  useEffect(() => {
    const on = () => set({ w: innerWidth, h: innerHeight })
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  return vp
}

/**
 * 테이블 격자 — 보이는 칸은 맞춤 격자(grid)의 배수로 40pt 안팎, 5칸마다 굵게.
 * 칸마다 Konva 선을 만들지 않고 한 번에 긋는다.
 */
function Grid({ w, h, snap }: { w: number; h: number; snap: number }) {
  const step = snap * Math.max(1, Math.round(40 / snap))
  const lines = (major: boolean) => (ctx: Konva.Context, shape: Konva.Shape) => {
    ctx.beginPath()
    for (let i = 1; i * step < w; i++) if ((i % 5 === 0) === major) (ctx.moveTo(i * step, 0), ctx.lineTo(i * step, h))
    for (let i = 1; i * step < h; i++) if ((i % 5 === 0) === major) (ctx.moveTo(0, i * step), ctx.lineTo(w, i * step))
    ctx.strokeShape(shape)
  }
  return (
    <>
      <Shape sceneFunc={lines(false)} stroke="#ffffff10" strokeWidth={1} listening={false} />
      <Shape sceneFunc={lines(true)} stroke="#ffffff24" strokeWidth={1.5} listening={false} />
    </>
  )
}

/** 손가락 기기인가 (폰·태블릿) */
const coarse = matchMedia('(pointer: coarse)').matches

/** 테이블이 화면보다 작으면 가운데, 크면 빈 곳이 안 보이게 가둔다 */
function clampCam(c: Cam, vp: Size, table: Size): Cam {
  const fit = (view: number, world: number, at: number) => (world <= view ? (view - world) / 2 : Math.min(0, Math.max(view - world, at)))
  return { s: c.s, x: fit(vp.w, table.w * c.s, c.x), y: fit(vp.h, table.h * c.s, c.y) }
}

/**
 * @param viewer 이 화면을 보는 플레이어 번호(1부터) — 손패 앞면·뒷면과 「행동한 사람」이 이것으로 정해진다
 * @param games Esc → 게임 불러오기 목록
 * @param init 이어 받을 테이블 상태(방에 저장된 것) — 없으면 새로 깐다
 * @param onChange 상태가 바뀔 때마다 — 방이 저장·전달한다
 * @param announce 깔자마자 onChange 를 한 번 — 사람이 «게임 불러오기» 로 새로 깐 때만 (들어오며 깔린 빈 테이블이 남의 테이블을 덮지 않게)
 * @param remote 다른 사람이 바꾼 모습 — n 이 바뀌면 그대로 덮는다
 */
export function Table(p: {
  game: Game
  viewer: number
  games: Game[]
  init?: State
  announce?: boolean
  onChange?: (game: Game, state: State) => void
  remote?: { game: Game; state: State; n: number }
  onLoad: (g: Game) => void
  onCode: () => void
  onLeave: () => void
  onLogout: () => void
}) {
  const { viewer } = p
  const vp = useViewport()
  // 빈 곳 우클릭 → 새 오브젝트 로 정의가 늘 수 있어서 게임도 상태로 든다
  const [game, setGame] = useState(p.game)
  const defs = useMemo(() => indexDefs(game), [game])
  const [first] = useState<Outcome>(() => (p.init ? { state: p.init, logs: [] } : startGame(p.game, Math.floor(Math.random() * 2 ** 32))))
  // 화면이 드는 상태는 «내 자리 돌려 보기»를 한 것 — 방에 보낼 때 되돌린다(seatView)
  const [state, setState] = useState<State>(() => seatView(p.game, first.state, viewer))
  const [logs, setLogs] = useState<string[]>(first.logs.slice(-LOG_LINES))
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [box, setBox] = useState<{ a: Pt; b: Pt; onEmpty: boolean } | null>(null)
  /** 끄는 동안 놓일 자리 미리보기 — 놓일 오브젝트 테두리(테이블 좌표 꼭짓점 넷)와 받을 쪽 테두리 */
  const [ghost, setGhost] = useState<{ spots: number[][]; target: number[] | null } | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; title?: string; items: MenuItem[] } | null>(null)
  const [drawer, setDrawer] = useState<{ pile: string; query: string } | null>(null)
  /** Esc 메뉴 — 열렸으면 처음 펼칠 칸 */
  const [gameMenu, setGameMenu] = useState<false | 'main' | 'load'>(false)
  const [rotStep, setRotStep] = useState<number>(() => Number(localStorage.getItem(ROT_STORE) ?? 90))
  const [keys, bindKey, resetKeys] = useKeyMap()
  const stageRef = useRef<Konva.Stage>(null)
  /** 화면에 붙은 층 — 폰에서 화면을 끄는 동안(cam 은 손 뗄 때만 바뀐다) 직접 따라 옮긴다 */
  const pinRef = useRef<Konva.Group>(null)
  const overStage = useRef(false)
  /** 크게 보기 — Alt 를 누르는 동안 마우스 아래 것. opp = Shift 도 눌러 반대 면 */
  const [peek, setPeek] = useState<{ iid: string; opp: boolean } | null>(null)
  const peekRef = useRef(peek)
  peekRef.current = peek

  // 타이머·창 이벤트에서 최신 값을 읽으려고
  const live = useRef({ game, state, selected })
  live.current = { game, state, selected }

  // 시점(P1~P4)을 바꾸면 자리를 다시 돌린다
  const seatOf = useRef(viewer)
  useEffect(() => {
    if (seatOf.current === viewer) return
    const g = live.current.game
    setState((s) => seatView(g, seatView(g, s, seatOf.current, true), viewer))
    seatOf.current = viewer
  }, [viewer])

  // 새로 깐 테이블은 방에 한 번 알린다
  useEffect(() => {
    if (p.announce) p.onChange?.(p.game, first.state)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // 다른 사람이 바꾼 모습 — 그대로 덮고, 사라진 것은 고른 목록에서 뺀다
  const remoteN = p.remote?.n
  useEffect(() => {
    const r = p.remote
    if (!r) return
    setGame(r.game)
    setState(seatView(r.game, r.state, viewer))
    const alive = new Set(r.state.objects.map((o) => o.iid))
    setSelected((s) => new Set([...s].filter((i) => alive.has(i))))
  }, [remoteN]) // eslint-disable-line react-hooks/exhaustive-deps

  // 글꼴은 글자 범위별로 나뉘어 늦게 온다 — 게임에 쓰인 글자를 먼저 불러오고, 오면 캔버스 글자를 다시 잰다
  useEffect(() => {
    const chars = [...new Set(JSON.stringify(game) + '0123456789숨김장차례')].join('')
    void document.fonts.load(`16px ${FONT_NAME}`, chars).then(() => {
      const st = stageRef.current
      if (!st) return
      st.find('Text').forEach((t) => (t as unknown as { _setTextData(): void })._setTextData())
      st.batchDraw()
    })
  }, [game])

  // 가로폭은 화면 너비에 고정, 세로는 자유 — 넘치는 만큼 아래로 스크롤한다
  const base = vp.w / game.table.w
  const tall = game.table.h * base > vp.h
  const [cam, setCam] = useState<Cam>(() => clampCam({ x: 0, y: 0, s: base }, vp, game.table))
  useEffect(() => setCam(clampCam({ x: 0, y: 0, s: base }, vp, game.table)), [base, vp, game.table])
  const camRef = useRef(cam)
  camRef.current = cam

  /** 화면의 한 점을 붙잡은 채로 배율을 f 배 */
  const zoomAt = (pt: Pt, f: number, to?: Pt) => {
    setCam((c) => {
      const s = Math.min(maxScale(base), Math.max(base, c.s * f))
      const wx = (pt.x - c.x) / c.s
      const wy = (pt.y - c.y) / c.s
      const at = to ?? pt
      return clampCam({ s, x: at.x - wx * s, y: at.y - wy * s }, vp, game.table)
    })
  }
  const toWorld = (pt: Pt): Pt => ({ x: (pt.x - camRef.current.x) / camRef.current.s, y: (pt.y - camRef.current.y) / camRef.current.s })

  /** 엔진 결과를 화면에 — 사라진 것은 고른 목록에서도 뺀다 */
  const apply = (out: CmdResult) => {
    setState(out.state)
    if (out.game) setGame(out.game)
    if (out.state !== live.current.state || out.game) {
      const g = out.game ?? live.current.game
      p.onChange?.(g, seatView(g, out.state, viewer, true))
    }
    if (out.logs.length) setLogs((l) => [...l, ...out.logs].slice(-LOG_LINES))
    // 방 메뉴 버튼(openMenu) — 누른 이 화면에만
    if (out.ui?.includes('leave')) p.onLeave()
    else if (out.ui?.includes('load')) setGameMenu('load')
    else if (out.ui?.includes('code')) p.onCode()
    // 사라진 것 · 고정된 것은 고른 목록에서 뺀다
    const pickable = new Set(out.state.objects.filter((o) => !lockedIn(o)).map((o) => o.iid))
    setSelected((s) => new Set([...s].filter((i) => pickable.has(i))))
  }
  /** 플레이어가 못 고치는 것 — 시스템 오브젝트(editable false)와 화면에 붙은 것. 누르기(click 규칙)만 된다 */
  const frozen = (o: Instance) => {
    const d = defs.get(o.def)!
    return !d.editable || screenAnchor(d) !== null
  }
  /** 고정됐나 — 고정된 것은 고르지 않는다(누르면 빈 곳처럼) */
  const lockedIn = (o: Instance) => frozen(o) || (o.lockMove ?? defs.get(o.def)!.lock.move)
  /** iid 로 — 못 고치는 것의 일부인가 */
  const frozenId = (iid: string) => {
    const { state: s, game: g } = live.current
    const d = indexDefs(g)
    const r = s.objects.find((o) => o.iid === rootOf(s.objects, d, iid))
    if (!r) return false
    const rd = d.get(r.def)!
    return !rd.editable || screenAnchor(rd) !== null
  }

  // ── 마우스 아래 것 ───────────────────────────────────────────
  /** 마우스 바로 아래, 가장 위에 그려진 오브젝트 iid */
  const hovered = (): string | null => {
    const st = stageRef.current
    if (!st || !overStage.current) return null
    const pt = st.getPointerPosition()
    if (!pt) return null
    let n: Konva.Node | null = st.getIntersection(pt)
    const ids = new Set(live.current.state.objects.map((o) => o.iid))
    while (n && n !== st) {
      if (ids.has(n.id())) return n.id()
      n = n.getParent()
    }
    return null
  }
  /** 단축키를 먹일 것들 — 마우스 아래 것이 고른 것 중 하나면 고른 것 전부, 아니면 마우스 아래 것, 없으면 고른 것 */
  const targets = (): string[] => {
    const { game: g, state: s, selected: sel } = live.current
    const h = hovered()
    if (!h) return [...sel]
    if (frozenId(h)) return []
    const r = rootOf(s.objects, indexDefs(g), h)
    return rootsOf(g, s, [...sel]).includes(r) ? [...sel] : [h]
  }

  // ── 단축키 ───────────────────────────────────────────────────
  const digits = useRef<{ buf: string; target: string | null; timer: number }>({ buf: '', target: null, timer: 0 })
  const lastEndTurn = useRef(0)

  useEffect(() => {
    const cmd = (c: Command) => {
      const { game: g, state: s, selected: sel } = live.current
      const t = targets()
      switch (c) {
        case 'flip':
          return apply(flipCmd(g, s, t))
        case 'rotateLeft':
          return apply(rotateCmd(g, s, t, -rotStep))
        case 'rotateRight':
          return apply(rotateCmd(g, s, t, rotStep))
        case 'lock':
          return apply(lockCmd(g, s, t))
        case 'hide':
          return apply(hideCmd(g, s, t))
        case 'destroy':
          return apply(destroyCmd(g, s, t))
        case 'shuffle':
          return apply(shuffleCmd(g, s, t, viewer))
        case 'gather': {
          const onto = hovered()
          if (onto && sel.size && !frozenId(onto)) apply(gatherCmd(g, s, [...sel], onto))
          return
        }
        case 'endTurn': {
          const now = performance.now()
          if (now - lastEndTurn.current < DOUBLE_PRESS) {
            lastEndTurn.current = 0
            apply(endTurnBy(g, s, viewer))
          } else lastEndTurn.current = now
          return
        }
      }
    }

    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return
      const k = e.key.toLowerCase()
      if (k === 'escape') {
        if (menu) setMenu(null)
        else setGameMenu((v) => (v ? false : 'main'))
        return
      }
      if (!gameMenu && !e.ctrlKey && !e.metaKey && (k === 'alt' || (k === 'shift' && e.altKey))) {
        e.preventDefault()
        const h = hovered()
        setPeek(h ? { iid: h, opp: e.shiftKey } : null)
        return
      }
      if (gameMenu || e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9]$/.test(k)) {
        const d = digits.current
        const sel = live.current.selected
        d.buf += k
        const h = hovered()
        d.target = h && frozenId(h) ? null : (h ?? (sel.size === 1 ? [...sel][0] : d.target))
        clearTimeout(d.timer)
        d.timer = window.setTimeout(() => {
          const n = Number(d.buf)
          const t = d.target
          d.buf = ''
          d.target = null
          if (t) apply(numberCmd(live.current.game, live.current.state, t, n, viewer))
        }, DIGIT_WAIT)
        return
      }
      const c = (Object.keys(keys) as Command[]).find((x) => keys[x] === k)
      if (!c) return
      e.preventDefault()
      cmd(c)
    }
    // Alt 를 떼면 닫는다(브라우저 메뉴 막대로 가지 않게) · Shift 만 떼면 보던 면으로 · 창을 떠나면 닫는다
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') {
        e.preventDefault()
        setPeek(null)
      } else if (e.key === 'Shift' && peekRef.current) setPeek({ ...peekRef.current, opp: false })
    }
    const onBlur = () => setPeek(null)
    addEventListener('keydown', onKey)
    addEventListener('keyup', onKeyUp)
    addEventListener('blur', onBlur)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('keyup', onKeyUp)
      removeEventListener('blur', onBlur)
    }
  })

  // ── 오른쪽 끌기 = 스크롤, 오른쪽 누르기 = 메뉴 ───────────────
  const pan = useRef<{ sx: number; sy: number; cx: number; cy: number; moved: boolean; hit: string | null } | null>(null)
  /** 마지막 오른쪽 누름 — 메뉴(contextmenu)는 손을 뗀 뒤에 오므라서 들고 있는다 */
  const lastRight = useRef<{ moved: boolean; hit: string | null }>({ moved: false, hit: null })
  const onRightDown = (e: React.MouseEvent) => {
    if (e.button !== 2) return
    const st = stageRef.current!
    st.setPointersPositions(e.nativeEvent)
    overStage.current = true
    const c = camRef.current
    pan.current = { sx: e.clientX, sy: e.clientY, cx: c.x, cy: c.y, moved: false, hit: hovered() }
    lastRight.current = pan.current
    st.container().style.cursor = 'grab'
  }
  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    if (!lastRight.current.moved) openMenu(e.clientX, e.clientY, lastRight.current.hit)
  }
  useEffect(() => {
    const move = (e: MouseEvent) => {
      const pp = pan.current
      if (!pp) return
      const dx = e.clientX - pp.sx
      const dy = e.clientY - pp.sy
      if (!pp.moved && Math.hypot(dx, dy) > 4) {
        pp.moved = true
        stageRef.current?.container().style.setProperty('cursor', 'grabbing')
      }
      if (pp.moved) setCam((c) => clampCam({ ...c, x: pp.cx + dx, y: pp.cy + dy }, vp, game.table))
    }
    const up = (e: MouseEvent) => {
      if (e.button !== 2) return
      pan.current = null
      stageRef.current?.container().style.removeProperty('cursor')
    }
    addEventListener('mousemove', move)
    addEventListener('mouseup', up)
    return () => {
      removeEventListener('mousemove', move)
      removeEventListener('mouseup', up)
    }
  })

  /** 우클릭 메뉴 — 더미면 검색·섞기, 오브젝트면 기본 조작, 빈 곳·보드면 새 오브젝트 */
  const openMenu = (x: number, y: number, hit: string | null) => {
    const { game: g, state: s } = live.current
    const d = indexDefs(g)
    // 못 고치는 것(방 메뉴 등) 위에서는 메뉴를 열지 않는다
    if (hit && frozenId(hit)) return
    const at = toWorld({ x, y })
    // 보드(바탕판) 위는 빈 곳으로 친다 — 테이블 전체를 덮는 일이 많다
    const hitDef = hit ? d.get(s.objects.find((o) => o.iid === rootOf(s.objects, d, hit))!.def)! : null
    if (!hit || hitDef?.classes.includes('board')) {
      setMenu({
        x,
        y,
        title: '새 오브젝트',
        items: SPAWNABLE.map((o) => ({ label: o.name, hint: o.summary, run: () => apply(spawnPrefabCmd(live.current.game, live.current.state, o.id, at.x, at.y, viewer)) })),
      })
      return
    }
    const root = rootOf(s.objects, d, hit)
    const inst = s.objects.find((o) => o.iid === root)!
    const def = d.get(inst.def)!
    const now = () => live.current
    // 단축키와 같은 대상 — 누른 것이 고른 것 중 하나면 고른 것 전부
    const sel = [...live.current.selected]
    const many = sel.length > 1 && rootsOf(g, s, sel).includes(root)
    const tg = many ? sel : [root]
    const k = (c: Command) => keyLabel(keys[c])
    const run = (f: (g: Game, s: State) => CmdResult) => () => apply(f(now().game, now().state))
    const items: MenuItem[] = []
    const pile = isPile(inst, d) || def.layout === 'stack'
    const cls = def.classes
    if (!many && pile) {
      const n = childrenOf(s.objects, root, d).length
      /** 숫자를 고르는 하위 메뉴 — 같은 자리에 갈아 끼운다 */
      const pick = (label: string, title: string, nums: number[], unit: string, f: (g: Game, s: State, k: number) => CmdResult): MenuItem => ({
        label: `${label} ▸`,
        keep: true,
        run: () => setMenu({ x, y, title, items: nums.map((k) => ({ label: `${k}${unit}`, run: run((g, s) => f(g, s, k)) })) }),
      })
      items.push({ label: `🔍 검색  (${n}장)`, run: () => setDrawer({ pile: root, query: '' }) })
      items.push({ label: `✋ 맨 위 1장 손패로 · 1`, hint: '숫자 n 을 누르면 n 장', run: run((g, s) => numberCmd(g, s, root, 1, viewer)) })
      if (n) {
        items.push(pick('🃏 배분', '손패마다 몇 장씩', [1, 2, 3, 4, 5, 6, 7], '장씩', (g, s, k) => dealCmd(g, s, root, k, viewer)))
        items.push({ label: '👁 한 장 공개', hint: '맨 위 카드를 앞면으로 옆에', run: run((g, s) => revealTopCmd(g, s, root)) })
      }
      if (n > 1) {
        items.push(pick('✂ 분할', '몇 더미로', [2, 3, 4, 5, 6], '등분', (g, s, k) => splitCmd(g, s, root, k)))
        items.push({ label: '↔ 펼치기', hint: '오른쪽으로 겹쳐 늘어놓기', run: run((g, s) => spreadCmd(g, s, root)) })
        items.push({ label: '⇅ 컷', hint: '위 절반을 아래로', run: run((g, s) => cutCmd(g, s, root)) })
      }
    } else if (!many && isCardLike(inst, d) && handOf(g, s, viewer)) {
      if (inst.parent === handOf(g, s, viewer)!.iid) items.push({ label: '🂠 테이블에 내기 · 두 번 누르기', hint: '화면 가운데로', run: () => playToTable(root) })
      else items.push({ label: `✋ 손패로 · 1`, run: run((g, s) => numberCmd(g, s, root, 1, viewer)) })
    }
    // 덱 자신 · 덱에서 시작한 카드·더미 — 덱이 카드 밑에 깔려도 여기서 회수한다
    const home = deckCardDefs(g, s, root).size ? root : homeDeckOf(g, s, root)
    if (!many && home) items.push({ label: '♻ 모두 회수', hint: '이 덱의 카드를 손패·테이블·버림더미에서 모아 뒷면으로 섞기', run: run((g, s) => collectCmd(g, s, home, viewer)) })
    if (pile) items.push({ label: `🔀 섞기 · ${k('shuffle')}`, run: run((g, s) => shuffleCmd(g, s, tg, viewer)) })
    else if (cls.includes('dice') || cls.includes('coin')) items.push({ label: `🎲 ${cls.includes('dice') ? '굴리기' : '던지기'} · ${k('shuffle')}`, run: run((g, s) => shuffleCmd(g, s, tg, viewer)) })
    items.push({ label: `↻ 뒤집기 · ${k('flip')}`, run: run((g, s) => flipCmd(g, s, tg)) })
    items.push({ label: `⟲ 왼쪽으로 돌리기 · ${k('rotateLeft')}`, run: run((g, s) => rotateCmd(g, s, tg, -rotStep)) })
    items.push({ label: `⟳ 오른쪽으로 돌리기 · ${k('rotateRight')}`, run: run((g, s) => rotateCmd(g, s, tg, rotStep)) })
    items.push({ label: `🔒 고정 · ${k('lock')}`, run: run((g, s) => lockCmd(g, s, tg)) })
    items.push({ label: `🙈 숨기기 · ${k('hide')}`, run: run((g, s) => hideCmd(g, s, tg)) })
    items.push({ label: `🗑 지우기 · ${k('destroy')}`, run: run((g, s) => destroyCmd(g, s, tg)) })
    setMenu({ x, y, title: many ? `고른 것 ${rootsOf(g, s, sel).length}개` : (def.name ?? inst.def), items })
  }

  // ── 고르기 ───────────────────────────────────────────────────
  const onObjClick = (inst: Instance) => (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if ('button' in e.evt && e.evt.button !== 0) return
    e.cancelBubble = true
    // 상자 고르기 끝의 click 은 고르기가 아니다
    if (boxDone.current) return void (boxDone.current = false)
    const root = rootOf(state.objects, defs, inst.iid)
    const shift = 'shiftKey' in e.evt && e.evt.shiftKey
    if (lockedIn(state.objects.find((o) => o.iid === root)!)) {
      // 고정된 것은 고르지 않는다 — 빈 곳을 누른 것처럼 고르기를 푼다 (규칙의 click 은 그대로)
      if (!shift) setSelected(new Set())
      return apply(playerClick(game, state, inst.iid, viewer))
    }
    setSelected((s) => {
      if (!shift) return new Set([root])
      const n = new Set(s)
      if (n.has(root)) n.delete(root)
      else n.add(root)
      return n
    })
    apply(playerClick(game, state, inst.iid, viewer))
  }

  /** 두 번 누르기 — 내 손패의 카드는 화면 가운데 테이블로 내고, 테이블의 카드·더미는 뒤집는다 */
  const onObjDblClick = (inst: Instance) => (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if ('button' in e.evt && e.evt.button !== 0) return
    e.cancelBubble = true
    const { game: g, state: s } = live.current
    const d = indexDefs(g)
    const root = s.objects.find((o) => o.iid === rootOf(s.objects, d, inst.iid))
    if (!root || frozen(root) || !(isCardLike(root, d) || isPile(root, d))) return
    const hand = handOf(g, s, viewer)
    if (hand && root.parent === hand.iid) return playToTable(root.iid)
    apply(flipCmd(g, s, [root.iid]))
  }
  /** 내 손패의 카드를 화면 가운데 테이블로 — 그 자리에 카드·더미가 있으면 그 위에 */
  const playToTable = (iid: string) => {
    const { game: g, state: s } = live.current
    const o = s.objects.find((x) => x.iid === iid)
    if (!o) return
    const sz = sizeOf(o, indexDefs(g))
    const c = toWorld({ x: vp.w / 2, y: vp.h / 2 })
    apply(playerDrop(g, s, iid, { x: c.x - sz.w / 2, y: c.y - sz.h / 2, rot: 0 }, viewer, [c.x, c.y]))
  }

  const boxDone = useRef(false)
  const onStageDown = (e: KonvaEventObject<MouseEvent>) => {
    if (coarse || e.evt.button !== 0) return
    // 빈 곳이나 끌 수 없는 것(보드·자리·고정된 것) 위에서 시작하면 상자 고르기
    const h = hovered()
    if (h) {
      const r = state.objects.find((o) => o.iid === rootOf(state.objects, defs, h))!
      // 화면에 붙은 것(방 메뉴) 위에서는 상자를 시작하지 않는다
      if (!lockedIn(r) || screenAnchor(defs.get(r.def)!)) return
    }
    const pt = e.target.getStage()!.getPointerPosition()!
    const w = toWorld(pt)
    setBox({ a: w, b: w, onEmpty: !h })
  }
  const onStageMove = () => {
    // Alt 를 누른 채 옮기면 그 아래 것으로 바꿔 보인다
    const pk = peekRef.current
    if (pk) {
      const h = hovered()
      if (h !== pk.iid) setPeek(h ? { ...pk, iid: h } : null)
    }
    if (!box) return
    const pt = stageRef.current!.getPointerPosition()
    if (pt) setBox({ ...box, b: toWorld(pt) })
  }
  const onStageUp = (e: KonvaEventObject<MouseEvent>) => {
    if (!box || e.evt.button !== 0) return
    setBox(null)
    const [x0, x1] = [Math.min(box.a.x, box.b.x), Math.max(box.a.x, box.b.x)]
    const [y0, y1] = [Math.min(box.a.y, box.b.y), Math.max(box.a.y, box.b.y)]
    if ((x1 - x0) * camRef.current.s < 4 && (y1 - y0) * camRef.current.s < 4) {
      // 그냥 누른 것 — 빈 곳이면 고르기 풀기, 오브젝트 위면 click 이 고른다
      if (box.onEmpty && !e.evt.shiftKey) setSelected(new Set())
      return
    }
    boxDone.current = true
    setTimeout(() => (boxDone.current = false))
    // 중심이 상자 안에 든 것 — 고정된 것(보드 · L 로 고정한 것)과 정렬하는 그릇(더미·덱·손패) 안 것은 뺀다.
    // 보드처럼 free 인 것 위에 붙은(sticky) 것은 놓인 그대로이니 담는다
    const picked = state.objects.filter((o) => {
      const d = defs.get(o.def)!
      const host = o.parent ? state.objects.find((h) => h.iid === o.parent) : undefined
      if ((host && defs.get(host.def)!.layout !== 'free') || d.lock.pick || lockedIn(o) || !seenBy(state.objects, defs, o.iid, viewer).visible) return false
      const sz = sizeOf(o, defs)
      const [cx, cy] = applyMat(worldMatrix(state.objects, o.iid), sz.w / 2, sz.h / 2)
      return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1
    })
    setSelected((s) => new Set([...(e.evt.shiftKey ? s : []), ...picked.map((o) => o.iid)]))
  }

  // ── 끌기 ─────────────────────────────────────────────────────
  const group = useRef<{ lead: string; start: Pt; others: { node: Konva.Node; start: Pt }[] } | null>(null)
  const nodeOf = (iid: string) => stageRef.current!.findOne((n: Konva.Node) => n.id() === iid) ?? null

  const onObjDragStart = (inst: Instance) => (e: KonvaEventObject<DragEvent>) => {
    const node = e.currentTarget
    if (e.target !== node) return
    e.cancelBubble = true
    const root = rootOf(state.objects, defs, inst.iid)
    // 고른 더미의 카드를 끌면 더미째
    if (root !== inst.iid && selected.has(root)) {
      node.stopDrag()
      node.position({ x: inst.x, y: inst.y })
      nodeOf(root)?.startDrag()
      return
    }
    const others = selected.has(inst.iid) && selected.size > 1 ? [...selected].filter((i) => i !== inst.iid).flatMap((i) => (nodeOf(i) ? [nodeOf(i)!] : [])) : []
    lastMoves.current = null
    group.current = { lead: inst.iid, start: node.getAbsolutePosition(), others: others.map((n) => ({ node: n, start: n.getAbsolutePosition() })) }
  }
  const onObjDragMove = (inst: Instance) => (e: KonvaEventObject<DragEvent>) => {
    const g = group.current
    if (e.target !== e.currentTarget || !g || g.lead !== inst.iid) return
    const p0 = e.currentTarget.getAbsolutePosition()
    for (const o of g.others) o.node.setAbsolutePosition({ x: o.start.x + p0.x - g.start.x, y: o.start.y + p0.y - g.start.y })
    lastMoves.current = movesOf(inst, e.currentTarget)
    updateGhost(inst)
  }
  /** 끄는 중인 것들의 놓일 자세와 손 뗀 지점 — 함께 끈 것들은 잡은 것과 같은 만큼 비킨 점으로 잰다 */
  const movesOf = (inst: Instance, node: Konva.Node) => {
    const st = node.getStage()!
    const inv = st.getAbsoluteTransform().copy().invert()
    const pose = (n: Konva.Node) => {
      const pt = inv.point(n.getAbsolutePosition())
      return { x: pt.x, y: pt.y, rot: n.getAbsoluteRotation() }
    }
    const ptr = st.getPointerPosition()
    const at = ptr ? inv.point(ptr) : null
    const lead = pose(node)
    const moves = [{ iid: inst.iid, pose: lead, point: at ? ([at.x, at.y] as [number, number]) : undefined }]
    const g = group.current
    if (g && g.lead === inst.iid)
      for (const o of g.others) {
        const op = pose(o.node)
        moves.push({ iid: o.node.id(), pose: op, point: at ? [at.x + op.x - lead.x, at.y + op.y - lead.y] : undefined })
      }
    return moves
  }

  /** 오브젝트 테두리 꼭짓점 넷 (테이블 좌표, Line 의 points 꼴) */
  const outline = (objs: readonly Instance[], iid: string) => {
    const o = objs.find((i) => i.iid === iid)!
    const sz = sizeOf(o, defs)
    const m = worldMatrix(objs, iid)
    return [applyMat(m, 0, 0), applyMat(m, sz.w, 0), applyMat(m, sz.w, sz.h), applyMat(m, 0, sz.h)].flat()
  }

  // 미리보기는 그림 한 장에 한 번만 잰다
  const ghostFrame = useRef(0)
  /** 마지막으로 미리보기한 놓기 — 손을 떼면 이것을 그대로 쓴다(보인 대로 놓이게). 뗄 때 잰 손 위치는 믿지 못한다 */
  const lastMoves = useRef<ReturnType<typeof movesOf> | null>(null)
  const updateGhost = (inst: Instance) => {
    cancelAnimationFrame(ghostFrame.current)
    ghostFrame.current = requestAnimationFrame(() => {
      const moves = lastMoves.current
      if (!moves) return
      // 화면 손패 위면 테이블 미리보기 대신 손패에 노란 테두리
      const st = stageRef.current
      const hot = !!st && overHand(st) !== null
      setHandHot(hot)
      if (hot) return setGhost(null)
      let s = state
      let target: string | null = null
      for (const m of moves) {
        const r = drop(game, s, m.iid, m.pose, m.point)
        s = r.state
        if (m.iid === inst.iid) target = r.target
      }
      const spots = moves.flatMap((m) => (s.objects.some((o) => o.iid === m.iid) ? [outline(s.objects, m.iid)] : []))
      // 노란 테두리는 «이 안에 들어간다» 일 때만 — 카드를 앞뒤가 다른 덱에 놓으면 옆에 비켜 놓이니 칠하지 않는다
      const t = target && isSelfOrDescendant(s.objects, inst.iid, target) ? target : null
      // 보드처럼 넓은 바닥은 테두리를 그리지 않는다 — 판 전체가 번쩍인다
      const tDef = t ? defs.get(s.objects.find((o) => o.iid === t)!.def)! : null
      setGhost({ spots, target: t && !(tDef!.lock.move && tDef!.layout === 'free') ? outline(s.objects, t) : null })
    })
  }
  const clearGhost = () => {
    cancelAnimationFrame(ghostFrame.current)
    setHandHot(false)
    setGhost(null)
  }

  /** 화면에 붙은 내 손패의 자리(화면 px) — 그릴 때마다 적어 둔다. 손을 뗀 곳이 이 안이면 손패에 넣는다 */
  const [handHot, setHandHot] = useState(false)
  const handRect = useRef<{ iid: string; x: number; y: number; w: number; h: number } | null>(null)
  const overHand = (node: Konva.Node): string | null => {
    const r = handRect.current
    const pt = node.getStage()?.getPointerPosition()
    if (!r || !pt) return null
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h ? r.iid : null
  }

  const onObjDragEnd = (inst: Instance) => (e: KonvaEventObject<DragEvent>) => {
    const node = e.currentTarget
    if (e.target !== node) return
    e.cancelBubble = true
    clearGhost()
    const moves = lastMoves.current ?? movesOf(inst, node)
    const into = overHand(node)
    lastMoves.current = null
    const others = group.current?.lead === inst.iid ? group.current.others.map((o) => o.node) : []
    group.current = null
    let s = state
    const out: string[] = []
    let rejected = false
    for (const m of moves) {
      const r = playerDrop(game, s, m.iid, m.pose, viewer, m.point, into ?? undefined)
      if (into && r.state.objects.find((o) => o.iid === m.iid)?.parent !== into) rejected = true
      s = r.state
      out.push(...r.logs)
    }
    // 손패가 꽉 찼으면 원래 자리로 — 상태가 안 바뀌면 화면이 끈 자리에 남는다
    if (rejected)
      for (const n of [node, ...others]) {
        const o = s.objects.find((i) => i.iid === n.id())
        if (o) n.position({ x: o.x, y: o.y })
      }
    apply({ state: s, logs: out })
  }

  /** 검색 드로어에서 끌어 온 카드를 화면 좌표 (x,y) 에 꺼내 놓는다 */
  const onDrawerDrop = (iid: string, x: number, y: number) => {
    const { game: g, state: s } = live.current
    const inst = s.objects.find((o) => o.iid === iid)
    if (!inst) return
    const box = stageRef.current!.container().getBoundingClientRect()
    const w = toWorld({ x: x - box.left, y: y - box.top })
    apply(extractCmd(g, s, iid, w.x, w.y))
  }

  // 두 손가락 확대 — 직전 두 점 사이 거리와 가운데를 들고 있는다
  const pinch = useRef<{ dist: number; mid: Pt } | null>(null)
  const onTouchMove = (e: KonvaEventObject<TouchEvent>) => {
    const t = e.evt.touches
    if (t.length !== 2) return
    e.evt.preventDefault()
    const st = stageRef.current!
    if (st.isDragging()) st.stopDrag()
    const r = st.container().getBoundingClientRect()
    const a = { x: t[0].clientX - r.left, y: t[0].clientY - r.top }
    const b = { x: t[1].clientX - r.left, y: t[1].clientY - r.top }
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const dist = Math.hypot(a.x - b.x, a.y - b.y)
    const prev = pinch.current
    pinch.current = { dist, mid }
    if (prev) zoomAt(prev.mid, dist / prev.dist, mid)
  }

  // ── 그리기 ───────────────────────────────────────────────────
  /**
   * 크게 보기 — 지금 보이는 면, Shift 면 반대 면.
   * 숨은 앞면(남의 손패 · 뒤집힌 카드)은 반대 면으로도 안 보인다 — 엿보기가 된다
   */
  const peekView = () => {
    const inst = peek && state.objects.find((o) => o.iid === peek.iid)
    if (!inst) return null
    const def = defs.get(inst.def)!
    const seen = seenBy(state.objects, defs, inst.iid, viewer)
    if (!seen.visible || frozenId(inst.iid)) return null
    const sz = sizeOf(inst, defs)
    const n = def.faces.length
    const back = n - 1
    if (!peek.opp || n < 2) return <Peek def={def} inst={inst} w={sz.w} h={sz.h} face={seen.face} shown={seen.face} text={textFor} note={peek.opp ? '면이 하나뿐이에요' : undefined} />
    const other = seen.face === back ? 0 : back
    const hidden = seen.face !== inst.face || (seen.face === back && def.classes.includes('card'))
    return hidden ? (
      <Peek def={def} inst={inst} w={sz.w} h={sz.h} face={null} shown={seen.face} text={textFor} note="뒤집지 않으면 반대 면은 볼 수 없어요" />
    ) : (
      <Peek def={def} inst={inst} w={sz.w} h={sz.h} face={other} shown={seen.face} text={textFor} note={other === back ? '뒷면' : '앞면'} />
    )
  }
  const textFor = (iid: string, t: string) => fillTemplate({ game, defs, state, ctx: { self: iid, actor: viewer, vars: {} } }, t)

  const renderObj = (inst: Instance, siblings: Instance[]): React.ReactNode => {
    const def = defs.get(inst.def)!
    const seen = seenBy(state.objects, defs, inst.iid, viewer)
    const sz = sizeOf(inst, defs)
    const sel = selected.has(inst.iid)
    if (!seen.visible) {
      // 숨긴 것 — 자리만 점선으로 (그 위 그릇이 보일 때만). 다시 h 로 꺼낼 수 있게
      const parentSeen = !inst.parent || seenBy(state.objects, defs, inst.parent, viewer).visible
      if (!inst.hidden || !parentSeen) return null
      return (
        <Group key={inst.iid} id={inst.iid} x={inst.x} y={inst.y} rotation={inst.rot} scaleX={inst.scale ?? 1} scaleY={inst.scale ?? 1} onClick={onObjClick(inst)} onTap={onObjClick(inst)}>
          <Rect width={sz.w} height={sz.h} stroke={sel ? '#3b82f6' : '#ffffff55'} dash={[8, 6]} strokeWidth={2} strokeScaleEnabled={false} fill="#00000001" />
          <Text width={sz.w} height={sz.h} text="숨김" fontFamily={FONT} align="center" verticalAlign="middle" fill="#ffffff66" fontSize={16} />
        </Group>
      )
    }
    const face = def.faces[seen.face] ?? def.faces[0]
    const host = inst.parent ? state.objects.find((o) => o.iid === inst.parent) : undefined
    // stack 그릇 안에서는 맨 위 한 장만 끌린다
    const buried = host && defs.get(host.def)!.layout === 'stack' && siblings.at(-1)?.iid !== inst.iid
    const locked = inst.lockMove ?? def.lock.move
    // 시스템 메뉴처럼 못 고치는 것(과 그 안의 것)은 끌리지 않는다 — 누르기만
    const root = state.objects.find((o) => o.iid === rootOf(state.objects, defs, inst.iid))
    const frozenRoot = !!root && frozen(root)
    const kids = childrenOf(state.objects, inst.iid, defs)
    return (
      <Group
        key={inst.iid}
        id={inst.iid}
        x={inst.x}
        y={inst.y}
        rotation={inst.rot} scaleX={inst.scale ?? 1} scaleY={inst.scale ?? 1}
        draggable={seen.interactive && !locked && !buried && !frozenRoot}
        listening={!def.lock.pick}
        onDragStart={onObjDragStart(inst)}
        onDragMove={onObjDragMove(inst)}
        onDragEnd={onObjDragEnd(inst)}
        onClick={onObjClick(inst)}
        onTap={onObjClick(inst)}
        onDblClick={onObjDblClick(inst)}
        onDblTap={onObjDblClick(inst)}
      >
        <Group listening={false}>
          {face.draw.map((sh, i) => (
            <ShapeNode key={i} shape={sh} w={sz.w} h={sz.h} text={(t) => textFor(inst.iid, t)} />
          ))}
        </Group>
        <HitNode region={hitRegion(def, seen.face, sz)} />
        {kids.map((k) => renderObj(k, kids))}
        {sel && <Rect x={-4} y={-4} width={sz.w + 8} height={sz.h + 8} stroke="#3b82f6" strokeWidth={3} strokeScaleEnabled={false} cornerRadius={6} listening={false} />}
        {/* 처음부터 고정인 보드·자리·손패는 빼고, 쌓는 그릇(버림더미)은 L 로 풀 수 있으니 보인다 */}
        {(inst.lockMove ?? (def.lock.move && def.layout === 'stack')) && <Text x={sz.w - 18} y={-20} text="🔒" fontSize={16} listening={false} />}
      </Group>
    )
  }

  if (coarse && vp.h > vp.w) {
    return <div className="notice">📱 화면을 가로로 돌려 주세요</div>
  }

  const roots = childrenOf(state.objects, null, defs)
  const top = roots.filter((o) => !screenAnchor(defs.get(o.def)!))
  // 화면에 붙은 것 — 남의 손패(주인만 보는 그릇)는 그리지 않는다
  const pinned = roots.filter((o) => {
    const d = defs.get(o.def)!
    return screenAnchor(d) && !(d.privacy === 'owner' && o.owner !== null && o.owner !== viewer)
  })
  // 화면에 붙은 것의 배율 — 확대와 상관없이 화면 너비에만 맞춘다 (1920 기준, 너무 작거나 크지 않게)
  const ui = Math.min(1.25, Math.max(0.6, vp.w / 1920))
  /** 화면에 붙은 것의 왼쪽 위 (화면 px) — CSS absolute 처럼: 가장자리에서 떨어뜨리고, 한 축에 둘 다 없으면 가운데. 그다음 x·y 만큼 민다 */
  const pinAt = (o: Instance) => {
    const a = screenAnchor(defs.get(o.def)!)!
    const sz = sizeOf(o, defs)
    const w = sz.w * ui
    const h = sz.h * ui
    const x = a.left !== undefined ? a.left * ui : a.right !== undefined ? vp.w - w - a.right * ui : (vp.w - w) / 2
    const y = a.top !== undefined ? a.top * ui : a.bottom !== undefined ? vp.h - h - a.bottom * ui : (vp.h - h) / 2
    return { x: x + a.x * ui, y: y + a.y * ui }
  }
  {
    const h = pinned.find((o) => o.owner !== null && o.owner === viewer && defs.get(o.def)!.classes.includes('hand'))
    const sz = h && sizeOf(h, defs)
    handRect.current = h && sz ? { iid: h.iid, ...pinAt(h), w: sz.w * ui, h: sz.h * ui } : null
  }
  const drawerPile = drawer && state.objects.find((o) => o.iid === drawer.pile)

  return (
    <>
      <div onMouseDown={onRightDown} onContextMenu={onContextMenu} onMouseEnter={() => (overStage.current = true)} onMouseLeave={() => (overStage.current = false)}>
        <Stage
          ref={stageRef}
          width={vp.w}
          height={vp.h}
          x={cam.x}
          y={cam.y}
          scaleX={cam.s}
          scaleY={cam.s}
          draggable={coarse}
          dragBoundFunc={(pos) => {
            const c = clampCam({ ...pos, s: cam.s }, vp, game.table)
            return { x: c.x, y: c.y }
          }}
          onDragMove={(e) => {
            const st = e.target
            if (st !== st.getStage()) return
            pinRef.current?.position({ x: -st.x() / cam.s, y: -st.y() / cam.s })
          }}
          onDragEnd={(e) => {
            if (e.target !== e.target.getStage()) return
            setCam((c) => ({ ...c, x: e.target.x(), y: e.target.y() }))
          }}
          onMouseDown={onStageDown}
          onMouseMove={onStageMove}
          onMouseUp={onStageUp}
          onWheel={(e) => {
            e.evt.preventDefault()
            // 세로가 넘치면 휠 = 스크롤, Ctrl(터치패드 집기)+휠 = 확대
            if (tall && !e.evt.ctrlKey && !e.evt.metaKey) {
              const { deltaX: dx, deltaY: dy } = e.evt
              setCam((c) => clampCam({ ...c, x: c.x - dx, y: c.y - dy }, vp, game.table))
              return
            }
            const pt = e.target.getStage()!.getPointerPosition()
            if (pt) zoomAt(pt, e.evt.deltaY < 0 ? 1.1 : 1 / 1.1)
          }}
          onTouchMove={onTouchMove}
          onTouchEnd={() => (pinch.current = null)}
        >
          <Layer imageSmoothingEnabled={false}>
            <Rect width={game.table.w} height={game.table.h} fill="#1f2a24" listening={false} />
            <Grid w={game.table.w} h={game.table.h} snap={game.table.grid} />
            {top.map((o) => renderObj(o, top))}
            {/* 놓일 자리 미리보기 — 판보다 위에 그려야 보인다 */}
            {ghost?.target && <Line points={ghost.target} closed stroke="#facc15" strokeWidth={3} dash={[10, 6]} strokeScaleEnabled={false} listening={false} />}
            {ghost?.spots.map((pts, i) => <Line key={i} points={pts} closed fill="#ffffff1f" stroke="#ffffffcc" strokeWidth={2} dash={[8, 6]} strokeScaleEnabled={false} listening={false} />)}
            {box && (
              <Rect
                x={Math.min(box.a.x, box.b.x)}
                y={Math.min(box.a.y, box.b.y)}
                width={Math.abs(box.b.x - box.a.x)}
                height={Math.abs(box.b.y - box.a.y)}
                fill="#3b82f622"
                stroke="#3b82f6"
                strokeWidth={1}
                strokeScaleEnabled={false}
                listening={false}
              />
            )}
          </Layer>
          {/* 화면에 붙은 것 — 카메라(스크롤·확대)를 되돌려 화면 좌표로 그린다 */}
          <Layer>
            <Group ref={pinRef} x={-cam.x / cam.s} y={-cam.y / cam.s} scaleX={1 / cam.s} scaleY={1 / cam.s}>
              {pinned.map((o) => (
                <Group key={o.iid} {...pinAt(o)} scaleX={ui} scaleY={ui}>
                  {renderObj({ ...o, x: 0, y: 0 }, pinned)}
                  {handHot && handRect.current?.iid === o.iid && (
                    <Rect width={sizeOf(o, defs).w} height={sizeOf(o, defs).h} stroke="#facc15" strokeWidth={3} dash={[10, 6]} cornerRadius={14} listening={false} />
                  )}
                </Group>
              ))}
            </Group>
          </Layer>
        </Stage>
      </div>

      <div className="toolbar">
        <span>돌리기</span>
        {ROT_STEPS.map((d) => (
          <button
            key={d}
            className={d === rotStep ? '' : 'ghost'}
            onClick={() => {
              setRotStep(d)
              localStorage.setItem(ROT_STORE, String(d))
            }}
          >
            {d}°
          </button>
        ))}
        <span className="turn">
          P{state.turn} 차례{state.turn === viewer ? ' (나)' : ''}
        </span>
        {selected.size > 0 && <span>고름 {selected.size}</span>}
      </div>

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

      {peekView()}
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
      {drawer && (
        <SearchDrawer
          title={drawerPile ? (defs.get(drawerPile.def)!.name ?? drawerPile.def) : '더미가 없어졌어요'}
          cards={drawerPile ? searchPile(game, state, drawer.pile, drawer.query) : []}
          defs={defs}
          query={drawer.query}
          onQuery={(q) => setDrawer({ ...drawer, query: q })}
          onClose={() => setDrawer(null)}
          text={textFor}
          onDropOut={onDrawerDrop}
        />
      )}
      {gameMenu && (
        <GameMenu
          start={gameMenu}
          games={p.games}
          keys={keys}
          onBind={bindKey}
          onResetKeys={resetKeys}
          onLoad={p.onLoad}
          onLeave={p.onLeave}
          onLogout={p.onLogout}
          onClose={() => setGameMenu(false)}
        />
      )}
    </>
  )
}
