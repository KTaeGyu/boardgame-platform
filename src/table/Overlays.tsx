/**
 * 테이블 위에 뜨는 HTML 들 — 우클릭 메뉴 · 검색 드로어 · Esc 메뉴.
 * 상태는 `Table` 이 들고, 여기는 그리고 눌린 것을 돌려주기만 한다.
 */
import { useEffect, useState } from 'react'
import { Help } from '../ui/Help.tsx'
import { Layer, Stage } from 'react-konva'
import type { Game, ObjectDef } from '../schema/game.ts'
import type { Instance } from '../engine/state.ts'
import { COMMANDS, keyLabel, RESERVED, type Command, type KeyMap } from './keys.ts'
import { ShapeNode } from './shapes.tsx'

/** 메뉴 한 줄 */
export type MenuItem = { label: string; hint?: string; run: () => void; /** 누른 뒤 닫지 않는다 — 하위 메뉴(숫자 고르기)로 갈아 끼울 때 */ keep?: boolean }

/** 우클릭 메뉴 — 화면 좌표 (x,y) 에 뜬다. 밖을 누르면 닫힌다 */
export function ContextMenu({ x, y, title, items, onClose }: { x: number; y: number; title?: string; items: MenuItem[]; onClose: () => void }) {
  const left = Math.min(x, innerWidth - 240)
  const top = Math.min(y, innerHeight - 64 - items.length * 34)
  return (
    <div className="ctx-veil" onPointerDown={onClose} onContextMenu={(e) => (e.preventDefault(), onClose())}>
      <div className="ctx" style={{ left, top: Math.max(8, top) }} onPointerDown={(e) => e.stopPropagation()}>
        {title && <div className="ctx-title">{title}</div>}
        {items.map((it, i) => (
          <button
            key={i}
            onClick={() => {
              it.run()
              if (!it.keep) onClose()
            }}
            title={it.hint}
          >
            {it.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** 카드 한 장 미리보기 — 앞면(0번 면) */
function CardThumb({ def, inst, width, text }: { def: ObjectDef; inst: Instance; width: number; text: (iid: string, t: string) => string }) {
  const s = width / def.size.w
  return (
    <Stage width={width} height={def.size.h * s} scaleX={s} scaleY={s} listening={false}>
      <Layer imageSmoothingEnabled={false}>
        {def.faces[0].draw.map((sh, i) => (
          <ShapeNode key={i} shape={sh} w={def.size.w} h={def.size.h} text={(t) => text(inst.iid, t)} />
        ))}
      </Layer>
    </Stage>
  )
}

/**
 * 크게 보기(Alt) — 마우스 아래 것을 화면 가운데에 크게. 손을 대지 않는 그림일 뿐(누르기는 통과)
 * @param face 그릴 면. null 이면 «볼 수 없는 면» — `shown` 면을 그리고 그렇다고 적는다
 */
export function Peek({ def, inst, w, h, face, shown, note, text }: { def: ObjectDef; inst: Instance; w: number; h: number; face: number | null; shown: number; note?: string; text: (iid: string, t: string) => string }) {
  const s = Math.min((innerWidth * 0.8) / w, (innerHeight * 0.75) / h)
  return (
    <div className="peek">
      <div className={face === null ? 'blocked' : ''}>
        <Stage width={w * s} height={h * s} scaleX={s} scaleY={s} listening={false}>
          <Layer imageSmoothingEnabled={false}>
            {def.faces[face ?? shown].draw.map((sh, i) => (
              <ShapeNode key={i} shape={sh} w={w} h={h} text={(t) => text(inst.iid, t)} />
            ))}
          </Layer>
        </Stage>
      </div>
      {note && <p>{note}</p>}
    </div>
  )
}

/**
 * 검색 드로어 — 더미 안 카드를 앞면으로 늘어놓는다. 이름으로 거르고, 끌어서 테이블에 놓으면 꺼내진다.
 * 꺼내도 닫히지 않는다.
 */
export function SearchDrawer(p: {
  title: string
  cards: Instance[]
  defs: ReadonlyMap<string, ObjectDef>
  query: string
  onQuery: (q: string) => void
  onClose: () => void
  text: (iid: string, t: string) => string
  /** 카드를 드로어 밖에 놓았다 — 화면 좌표 */
  onDropOut: (iid: string, x: number, y: number) => void
}) {
  const [drag, setDrag] = useState<{ iid: string; x: number; y: number } | null>(null)
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => setDrag((d) => d && { ...d, x: e.clientX, y: e.clientY })
    const up = (e: PointerEvent) => {
      const iid = drag.iid
      setDrag(null)
      // 드로어 위에서 놓으면 취소, 테이블(캔버스) 위에서 놓으면 꺼낸다
      if ((document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.tagName === 'CANVAS') p.onDropOut(iid, e.clientX, e.clientY)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    return () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
    }
  }, [drag?.iid]) // eslint-disable-line react-hooks/exhaustive-deps
  const dragged = drag && p.cards.find((c) => c.iid === drag.iid)
  return (
    <aside className="drawer" onPointerDown={(e) => e.stopPropagation()}>
      <header>
        <b>{p.title}</b>
        <Help align="left" text={'카드를 테이블로 끌어다 놓으면\n더미에서 꺼낼 수 있어요.\n맨 위 카드부터 보여요.'} />
        <span>{p.cards.length}장</span>
        <button className="ghost" onClick={p.onClose}>
          ✕
        </button>
      </header>
      <input autoFocus placeholder="이름으로 찾기" value={p.query} onChange={(e) => p.onQuery(e.target.value)} />
      <div className="grid">
        {p.cards.map((c) => {
          const def = p.defs.get(c.def)!
          return (
            <div
              key={c.iid}
              className="cell"
              onPointerDown={(e) => {
                e.preventDefault()
                setDrag({ iid: c.iid, x: e.clientX, y: e.clientY })
              }}
              title={def.name ?? c.def}
            >
              <CardThumb def={def} inst={c} width={92} text={p.text} />
              <span>{def.name ?? c.def}</span>
            </div>
          )
        })}
        {!p.cards.length && <p className="hint">찾는 카드가 없어요</p>}
      </div>
      {drag && dragged && (
        <div className="ghost-card" style={{ left: drag.x - 46, top: drag.y - 64 }}>
          <CardThumb def={p.defs.get(dragged.def)!} inst={dragged} width={92} text={p.text} />
        </div>
      )}
    </aside>
  )
}

const VOLUME = 'bgp:volume'

/** Esc 메뉴 — 볼륨 · 단축키 변경 · 방 나가기 · 로그아웃. 게임 불러오기는 화면 위 시스템 메뉴에서만(start: 'load') */
export function GameMenu(p: {
  games: Game[]
  keys: KeyMap
  onBind: (cmd: Command, key: string) => void
  onResetKeys: () => void
  onLoad: (g: Game) => void
  onLeave: () => void
  onLogout: () => void
  onClose: () => void
  /** 처음 펼칠 칸 (방 메뉴의 «게임 불러오기» 는 load) */
  start?: 'main' | 'load'
}) {
  const [tab, setTab] = useState<'main' | 'load' | 'keys'>(p.start ?? 'main')
  const [volume, setVolume] = useState(() => Number(localStorage.getItem(VOLUME) ?? 70))
  const [waiting, setWaiting] = useState<Command | null>(null)

  // 단축키 바꾸기 — 다음에 누른 키를 잡는다 (Esc 는 취소)
  useEffect(() => {
    if (!waiting) return
    const on = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopImmediatePropagation()
      const k = e.key.toLowerCase()
      if (k !== 'escape' && !RESERVED(k)) p.onBind(waiting, k)
      setWaiting(null)
    }
    addEventListener('keydown', on, true)
    return () => removeEventListener('keydown', on, true)
  }, [waiting, p])

  return (
    <div className="menu-veil" onPointerDown={p.onClose}>
      <div className="menu" onPointerDown={(e) => e.stopPropagation()}>
        {tab === 'main' && (
          <>
            <h2>메뉴</h2>
            <label className="vol">
              볼륨 {volume}
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => {
                  setVolume(Number(e.target.value))
                  localStorage.setItem(VOLUME, e.target.value)
                }}
              />
            </label>
            <button onClick={() => setTab('keys')}>단축키 변경</button>
            <button className="ghost" onClick={p.onLeave}>
              방 나가기
            </button>
            <button className="ghost" onClick={p.onLogout}>
              로그아웃
            </button>
            <button className="ghost" onClick={p.onClose}>
              닫기 (Esc)
            </button>
          </>
        )}
        {tab === 'load' && (
          <>
            <h2>게임 불러오기</h2>
            <p className="hint">게임을 고르면 지금 테이블은 지워지고 처음 상태로 돌아가요.</p>
            {p.games.map((g) => (
              <button key={g.id} onClick={() => p.onLoad(g)}>
                {g.name}
              </button>
            ))}
            <button className="ghost" onClick={p.onClose}>
              닫기 (Esc)
            </button>
          </>
        )}
        {tab === 'keys' && (
          <>
            <h2>
              단축키 변경
              <Help text={'바꿀 칸을 누른 뒤 새 키를 누르세요.\n이미 쓰는 키를 고르면 두 키가 서로 바뀌어요.\n\n숫자 키와 Esc는 바꿀 수 없어요.\n\nAlt를 누르고 있으면 마우스 아래 것을 크게 봐요. Shift도 누르면 반대 면이에요(뒤집힌 카드의 앞면은 안 보여요).'} />
            </h2>
            <table className="keys">
              <tbody>
                {(Object.keys(COMMANDS) as Command[]).map((c) => (
                  <tr key={c}>
                    <td>{COMMANDS[c]}</td>
                    <td>
                      <button className={waiting === c ? '' : 'ghost'} onClick={() => setWaiting(c)}>
                        {waiting === c ? '키를 누르세요…' : keyLabel(p.keys[c])}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="ghost" onClick={p.onResetKeys}>
              기본값으로
            </button>
            <button className="ghost" onClick={() => setTab('main')}>
              ← 뒤로
            </button>
          </>
        )}
      </div>
    </div>
  )
}
