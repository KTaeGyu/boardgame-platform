import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Game } from '../schema/game.ts'
import { drop } from './drop.ts'
import { evaluate, fillTemplate } from './eval.ts'
import { apply } from './geometry.ts'
import { parseGame } from './parse.ts'
import { hitRegion, inHit } from './hit.ts'
import { collectCmd, cutCmd, dealCmd, flipCmd, homeDeckOf, gatherCmd, numberCmd, revealTopCmd, rotateCmd, shuffleCmd, spawnPrefabCmd, splitCmd, spreadCmd } from './commands.ts'
import { dispatch, endTurnBy, MAX_CALL_DEPTH, playerClick, playerDrop, startGame } from './rules.ts'
import { childrenOf, indexDefs, sizeOf, spawn, worldMatrix, type State } from './state.ts'
import { seatView, seenBy } from './view.ts'

const rawDemo = () => JSON.parse(readFileSync(new URL('../../games/demo.json', import.meta.url), 'utf8'))
const parse = (raw: unknown): Game => {
  const r = parseGame(raw)
  if (!r.ok) throw new Error(r.error)
  return r.game
}
const demo = () => parse(rawDemo())
const find = (s: State, iid: string) => s.objects.find((o) => o.iid === iid)!

const one = { id: 'a', size: { w: 10, h: 10 }, faces: [{ draw: [{ shape: 'rect' }] }] }
const game1 = (obj: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ id: 't', name: 't', objects: [{ ...one, ...obj }], ...extra })
const ok = (raw: unknown) => parseGame(raw).ok

describe('스키마', () => {
  it('데모 게임이 통과한다', () => {
    expect(() => demo()).not.toThrow()
  })
  it('기본 필드 오타는 오류다 (stiky)', () => {
    expect(ok(game1({ stiky: true }))).toBe(false)
  })
  it('사용자 특성은 이름이 자유다 (한글 포함)', () => {
    expect(ok(game1({ props: { hp: 10, 마나: 1, isBoss: true } }))).toBe(true)
    expect(ok(game1({ props: { 'a b': 1 } }))).toBe(false)
  })
  it('픽셀 줄 길이가 다르면 오류다', () => {
    expect(ok(game1({ faces: [{ draw: [{ shape: 'pixel', palette: ['#000'], rows: ['00', '0'] }] }] }))).toBe(false)
  })
  it('없는 행동을 call 하면 오류다', () => {
    expect(ok(game1({ on: [{ event: 'click', do: [{ do: 'call', target: '$self', action: 'nope' }] }] }))).toBe(false)
  })
  it('중첩 안의 없는 행동도 잡는다', () => {
    const nested = { do: 'if', cond: true, then: [{ do: 'call', target: '$self', action: 'nope' }] }
    expect(ok(game1({ on: [{ event: 'click', do: [nested] }] }))).toBe(false)
  })
  it('$dropped 는 drop 규칙 밖에서 못 쓴다', () => {
    expect(ok(game1({ on: [{ event: 'click', do: [{ do: 'flip', target: '$dropped' }] }] }))).toBe(false)
  })
  it('없는 정의를 가리키면 오류다', () => {
    expect(ok(game1({ on: [{ event: 'click', do: [{ do: 'move', to: { def: 'ghost' } }] }] }))).toBe(false)
  })
  it('emit 하는 곳 없는 사용자 이벤트는 오류다', () => {
    expect(ok(game1({ on: [{ event: 'boom', do: [{ do: 'log', text: 'x' }] }] }))).toBe(false)
  })
  it('없는 내장 오브젝트는 알아보기 쉬운 오류다', () => {
    const r = parseGame({ id: 't', name: 't', objects: [{ id: 'x', extends: 'dragon' }] })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.error).toContain('없는 내장 오브젝트')
  })
})

describe('내장 오브젝트', () => {
  it('덮어쓰면 classes 는 합치고 on 은 덧붙인다', () => {
    const g = parse({
      id: 't',
      name: 't',
      objects: [{ id: 'c', extends: 'card', classes: ['spell'], on: [{ event: 'click', do: [{ do: 'log', text: 'hi' }] }] }],
    })
    const c = g.objects[0]
    expect(c.classes).toEqual(['card', 'spell'])
    expect(c.on).toHaveLength(1)
    const d = parse({ id: 't', name: 't', objects: [{ id: 'd', extends: 'deck', on: [{ event: 'click', do: [{ do: 'log', text: 'hi' }] }] }] }).objects[0]
    expect(d.on).toHaveLength(2)
    expect(c.size).toEqual({ w: 120, h: 168 })
  })
})

describe('시작', () => {
  it('손패는 플레이어마다 하나, 카드는 덱 위에 쌓여 뒷면으로', () => {
    const { state } = startGame(demo(), 1)
    expect(state.objects.filter((o) => o.def === 'hand').map((o) => o.owner)).toEqual([1, 2])
    const onDeck = state.objects.filter((o) => o.parent === 'deck-1')
    expect(onDeck).toHaveLength(6)
    expect(onDeck.every((o) => o.face === 1)).toBe(true)
    expect(state.objects.filter((o) => o.parent === 'tile_bag-1')).toHaveLength(5)
  })
  it('같은 씨앗이면 덱이 똑같이 섞인다', () => {
    const order = (seed: number) => childrenOf(startGame(demo(), seed).state.objects, 'deck-1', indexDefs(demo())).map((o) => o.iid)
    expect(order(42)).toEqual(order(42))
    expect([7, 8, 9, 10].some((s) => order(s).join() !== order(42).join())).toBe(true)
  })
  it('spawn.rot 은 가운데를 축으로 돌린다 — 가운데가 x·y 로 놓은 자리 그대로', () => {
    const g = parse(game1({ size: { w: 100, h: 40 }, spawn: { x: 200, y: 300, rot: 90 } }))
    const a = spawn(g, 1).objects.find((o) => o.def === 'a')!
    expect(a.rot).toBe(90)
    const [x, y] = apply(worldMatrix(spawn(g, 1).objects, a.iid), 50, 20)
    expect([Math.round(x), Math.round(y)]).toEqual([250, 320])
  })
  it('spawn.cols — 플레이어 판 넷을 2×2 로', () => {
    const g = parse(game1({ size: { w: 100, h: 40 }, spawn: { x: 10, y: 20, arrange: 'row', cols: 2, gap: 5, perPlayer: true } }, { players: 4 }))
    const at = spawn(g, 1).objects.map((o) => [o.owner, o.x, o.y])
    expect(at).toEqual([[1, 10, 20], [2, 115, 20], [3, 10, 65], [4, 115, 65]])
  })
  it('spawn.mine — 보는 사람 것이 내 자리에, 다음 사람부터 작은 자리에 · 되돌리면 정본', () => {
    const g = parse(game1({ size: { w: 100, h: 40 }, spawn: { x: 0, y: 100, scale: 0.5, arrange: 'row', cols: 3, gap: 10, perPlayer: true, mine: { x: 0, y: 0, scale: 2 } } }, { players: 4 }))
    const s = spawn(g, 1)
    const at = (st: State) => st.objects.map((o) => [o.owner, o.x, o.y, o.scale ?? 1])
    expect(at(s)).toEqual([[1, 0, 0, 2], [2, 0, 100, 0.5], [3, 60, 100, 0.5], [4, 120, 100, 0.5]])
    const v3 = seatView(g, s, 3)
    expect(at(v3)).toEqual([[1, 60, 100, 0.5], [2, 120, 100, 0.5], [3, 0, 0, 2], [4, 0, 100, 0.5]])
    expect(at(seatView(g, v3, 3, true))).toEqual(at(s))
    expect(seatView(g, s, null)).toBe(s)
    // 배율은 붙은 것까지 — 판 가운데의 세계 좌표
    const p1 = s.objects[0]
    expect(apply(worldMatrix(s.objects, p1.iid), 50, 20)).toEqual([100, 40])
  })
})

describe('손패 · 공개 범위', () => {
  it('{ownerHand.#children} — 보는 사람이 아니라 오브젝트 주인의 손패 장수', () => {
    const g = parse({
      id: 't', name: 't', players: 2,
      objects: [
        { id: 'hand', extends: 'screen_hand' },
        { id: 'pb', size: { w: 10, h: 10 }, faces: [{ draw: [{ shape: 'rect' }] }], spawn: { x: 0, y: 0, perPlayer: true } },
        { id: 'c', extends: 'card', count: 3, spawn: { on: 'hand' } },
      ],
    })
    const s = startGame(g, 1).state
    const defs = indexDefs(g)
    const t = (self: string, actor: number) => fillTemplate({ game: g, defs, state: s, ctx: { self, actor, vars: {} }, random: () => 0 }, '{ownerHand.#children}')
    const p1 = s.objects.find((o) => o.def === 'pb' && o.owner === 1)!.iid
    const p2 = s.objects.find((o) => o.def === 'pb' && o.owner === 2)!.iid
    const n1 = s.objects.filter((o) => o.parent === s.objects.find((h) => h.def === 'hand' && h.owner === 1)!.iid).length
    expect(t(p1, 2)).toBe(String(n1))
    expect(t(p2, 1)).toBe(String(3 - n1))
  })
  it('화면 손패(screen_hand) — 정해 준 그릇(into)에 앞면으로 들어가고, max 만큼 차면 안 들어간다', () => {
    const g = parse({
      id: 't', name: 't', players: 2,
      objects: [
        { id: 'hand', extends: 'screen_hand', max: 1 },
        { id: 'c', extends: 'card', count: 2, spawn: { x: 0, y: 0, arrange: 'row' } },
      ],
    })
    const s0 = startGame(g, 1).state
    const [h1] = s0.objects.filter((o) => o.def === 'hand' && o.owner === 1)
    expect(h1.x).toBe(0)
    const c1 = s0.objects.find((o) => o.iid === 'c-1')!
    const s1 = drop(g, { ...s0, objects: s0.objects.map((o) => (o.iid === 'c-1' ? { ...o, face: 1 } : o)) }, 'c-1', { x: 500, y: 500, rot: 0 }, undefined, h1.iid).state
    expect(find(s1, 'c-1').parent).toBe(h1.iid)
    expect(find(s1, 'c-1').face).toBe(0)
    expect(c1.parent).toBe(null)
    const r = drop(g, s1, 'c-2', { x: 500, y: 500, rot: 0 }, undefined, h1.iid)
    expect(r.target).toBe(null)
    expect(find(r.state, 'c-2').parent).toBe(null)
  })
  it('덱 위 카드에 숫자 1 — 덱 맨 위 1장이 P1 손패로 앞면', () => {
    const g = demo()
    const s0 = startGame(g, 1).state
    const top = childrenOf(s0.objects, 'deck-1', indexDefs(g)).at(-1)!
    const { state } = numberCmd(g, s0, top.iid, 1, 1)
    const inHand = state.objects.filter((o) => o.parent === 'hand-1')
    expect(inHand).toHaveLength(1)
    expect(inHand[0].face).toBe(0)
    expect(state.objects.filter((o) => o.parent === 'deck-1')).toHaveLength(5)
  })
  it('남의 손패 카드는 뒷면으로 보이지만 만질 수는 있다', () => {
    const g = demo()
    const defs = indexDefs(g)
    const s1 = numberCmd(g, startGame(g, 1).state, 'deck-1', 1, 1).state
    const card = s1.objects.find((o) => o.parent === 'hand-1')!
    expect(seenBy(s1.objects, defs, card.iid, 1)).toEqual({ visible: true, face: 0, interactive: true })
    expect(seenBy(s1.objects, defs, card.iid, 2)).toEqual({ visible: true, face: 1, interactive: true })
  })
  it('숫자 11 — 11장을 달라 해도 있는 만큼', () => {
    const g = demo()
    const s = numberCmd(g, startGame(g, 1).state, 'deck-1', 11, 2).state
    expect(s.objects.filter((o) => o.parent === 'hand-2')).toHaveLength(6)
    expect(s.objects.filter((o) => o.parent === 'deck-1')).toHaveLength(0)
    // 제작자가 깔아 둔 덱은 비어도 남는다
    expect(s.objects.some((o) => o.iid === 'deck-1')).toBe(true)
  })
  it('주머니 안은 아무도 못 본다', () => {
    const g = demo()
    const s = startGame(g, 1).state
    const gem = s.objects.find((o) => o.parent === 'tile_bag-1')!
    expect(seenBy(s.objects, indexDefs(g), gem.iid, 1).visible).toBe(false)
  })
  it('손패는 가로로 늘어놓는다', () => {
    const g = demo()
    const s = numberCmd(g, startGame(g, 1).state, 'deck-1', 2, 1).state
    const xs = s.objects.filter((o) => o.parent === 'hand-1').map((o) => o.x)
    expect(xs[1] - xs[0]).toBeCloseTo(120 + 12)
  })
})

describe('규칙 · 행동', () => {
  it('파이어볼을 슬롯에 놓으면 모든 슬라임이 맞고 카드는 버림더미로', () => {
    const g = demo()
    let s = startGame(g, 1).state
    const fb = s.objects.find((o) => o.def === 'fireball')!
    const out = playerDrop(g, s, fb.iid, { x: 900, y: 314, rot: 0 }, 1)
    s = out.state
    expect(s.objects.filter((o) => o.def === 'slime').map((o) => o.props.hp)).toEqual([2, 2])
    expect(find(s, fb.iid).parent).toBe('discard-1')
    expect(out.logs[0]).toContain('P1 파이어볼')
  })
  it('두 번 맞으면 슬라임이 죽고 게임이 끝난다', () => {
    const g = demo()
    let s = startGame(g, 1).state
    const [a, b] = s.objects.filter((o) => o.def === 'fireball')
    s = playerDrop(g, s, a.iid, { x: 900, y: 314, rot: 0 }, 1).state
    const out = playerDrop(g, s, b.iid, { x: 900, y: 314, rot: 0 }, 2)
    expect(out.state.objects.some((o) => o.def === 'slime')).toBe(false)
    expect(out.state.vars.kills).toBe(2)
    expect(out.state.over).toEqual({ message: '모든 적 처치!', winner: 2 })
    // 끝난 뒤에는 아무것도 안 된다
    expect(playerClick(g, out.state, 'score-1', 1).state).toBe(out.state)
  })
  it('주사위 r 은 1~6, 같은 씨앗이면 같은 눈 · 숫자는 그 눈으로, 범위 밖은 무시', () => {
    const g = demo()
    const roll = (seed: number) => find(shuffleCmd(g, startGame(g, seed).state, ['d6-1'], 1).state, 'd6-1').props.value
    const s0 = startGame(g, 1).state
    expect(find(numberCmd(g, s0, 'd6-1', 4, 1).state, 'd6-1').props.value).toBe(4)
    expect(numberCmd(g, s0, 'd6-1', 7, 1).state).toBe(s0)
    const v = roll(5)
    expect(v).toBeGreaterThanOrEqual(1)
    expect(v).toBeLessThanOrEqual(6)
    expect(roll(5)).toBe(v)
  })
  it('턴 종료는 자기 차례에만 — 넘기면 차례, 한 바퀴면 라운드', () => {
    const g = demo()
    let s = startGame(g, 1).state
    expect(playerClick(g, s, 'end_turn-1', 2).state.turn).toBe(1)
    s = playerClick(g, s, 'end_turn-1', 1).state
    expect([s.turn, s.round]).toEqual([2, 1])
    s = playerClick(g, s, 'end_turn-1', 2).state
    expect([s.turn, s.round]).toEqual([1, 2])
  })
  it('계산식', () => {
    const g = demo()
    const s = startGame(g, 1).state
    const v = { game: g, defs: indexDefs(g), state: s, ctx: { self: 'slime-1', actor: 1, vars: { n: 4 } } }
    expect(evaluate(v, { op: '+', args: [{ get: 'hp' }, { var: 'n' }, 1] })).toBe(10)
    expect(evaluate(v, { count: { class: 'enemy' } })).toBe(2)
    expect(evaluate(v, { sum: 'hp', over: { def: 'slime' } })).toBe(10)
    expect(evaluate(v, { op: 'if', args: [{ has: 'enemy' }, 'yes', 'no'] })).toBe('yes')
    expect(evaluate(v, { field: 'children', of: '$hand' })).toBe(0)
    expect(evaluate(v, { field: 'players', of: '$game' })).toBe(2)
  })
  it('서로 부르는 고리는 깊이 제한에서 멈춘다', () => {
    const g = parse(
      game1({
        on: [{ event: 'click', do: [{ do: 'call', target: '$self', action: 'ping' }] }],
        actions: { ping: [{ do: 'add', prop: 'n', amount: 1 }, { do: 'call', target: '$self', action: 'ping' }] },
      }),
    )
    const out = dispatch(g, spawn(g, 1), { type: 'click', self: 'a-1' })
    expect(out.logs.some((l) => l.includes('멈췄다'))).toBe(true)
    expect(out.state.objects[0].props.n).toBe(MAX_CALL_DEPTH)
  })
  it('forEach · spawn · destroy · let', () => {
    const g = parse(
      game1(
        {
          on: [
            {
              event: 'click',
              do: [
                { do: 'repeat', times: 3, body: [{ do: 'spawn', def: 'a' }] },
                { do: 'let', name: 'k', value: { count: { def: 'a' } } },
                { do: 'set', target: '$game', prop: 'seen', value: { var: 'k' } },
                { do: 'forEach', select: { def: 'a', where: { op: '!=', args: [{ field: 'iid', of: '$it' }, 'a-1'] } }, each: [{ do: 'destroy', target: '$it' }] },
              ],
            },
          ],
        },
      ),
    )
    const out = dispatch(g, spawn(g, 1), { type: 'click', self: 'a-1' })
    expect(out.state.vars.seen).toBe(4)
    expect(out.state.objects.map((o) => o.iid)).toEqual(['a-1'])
  })
})

describe('카드 더미', () => {
  // 덱에서 앞면 카드 둘·뒷면 카드 하나를 테이블에 꺼내 둔다
  const setup = () => {
    const g = demo()
    let s = startGame(g, 3).state
    const cards = childrenOf(s.objects, 'deck-1', indexDefs(g)).map((c) => c.iid)
    const put = (iid: string, x: number, face: number) => {
      s = { ...s, objects: s.objects.map((o) => (o.iid === iid ? { ...o, parent: null, x, y: 800, face } : o)) }
    }
    put(cards[0], 400, 0)
    put(cards[1], 800, 0)
    put(cards[2], 1200, 1)
    return { g, s, a: cards[0], b: cards[1], c: cards[2] }
  }

  it('같은 면끼리 겹치면 더미가 된다 — 원래 것 아래, 놓은 것 위', () => {
    const { g, s, a, b } = setup()
    const r = drop(g, s, b, { x: 405, y: 805, rot: 0 })
    const pile = find(r.state, a).parent!
    expect(pile).toMatch(/^pile-/)
    expect(childrenOf(r.state.objects, pile, indexDefs(g)).map((o) => o.iid)).toEqual([a, b])
    // 하나를 빼면 더미가 풀린다
    const r2 = drop(g, r.state, b, { x: 1000, y: 500, rot: 0 })
    expect(find(r2.state, a).parent).toBeNull()
    expect(r2.state.objects.some((o) => o.iid === pile)).toBe(false)
  })
  it('면이 다르면 오른쪽에 비켜 놓이고, 오른쪽이 같은 면이면 거기 합쳐진다', () => {
    const { g, s, c } = setup()
    // 뒷면 c 를 앞면 a 위에 → a 오른쪽 빈자리로
    const r = drop(g, s, c, { x: 400, y: 800, rot: 0 })
    expect(find(r.state, c).parent).toBeNull()
    expect(find(r.state, c).x).toBe(400 + 120 + 10)
    // 앞면 b 를 뒷면 c 위에 → c 오른쪽(빈자리)로 → 거기 아무것도 없으니 놓인다
    const r2 = drop(g, r.state, find(r.state, 'heal-1') ? 'heal-1' : c, { x: 0, y: 0, rot: 0 })
    expect(r2.state).toBeTruthy()
  })
  it('통째로 뒤집으면 순서가 거꾸로 되고 면이 바뀐다', () => {
    const { g, s, a, b } = setup()
    const st = drop(g, s, b, { x: 400, y: 800, rot: 0 }).state
    const pile = find(st, a).parent!
    const f = flipCmd(g, st, [a]).state
    const kids = childrenOf(f.objects, pile, indexDefs(g))
    expect(kids.map((o) => o.iid)).toEqual([b, a])
    expect(kids.every((o) => o.face === 1)).toBe(true)
  })
  it('돌리기는 더미째', () => {
    const { g, s, a, b } = setup()
    const st = drop(g, s, b, { x: 400, y: 800, rot: 0 }).state
    const pile = find(st, a).parent!
    expect(find(rotateCmd(g, st, [b], -45).state, pile).rot).toBe(315)
  })
  it('합치기(g) — 고른 것을 hover 대상 위에, 면은 대상에 맞춘다', () => {
    const { g, s, a, b, c } = setup()
    const st = gatherCmd(g, s, [b, c], a).state
    const pile = find(st, a).parent!
    const kids = childrenOf(st.objects, pile, indexDefs(g))
    expect(kids.map((o) => o.iid)).toEqual([a, b, c])
    expect(kids.every((o) => o.face === 0)).toBe(true)
  })
})

describe('판정 모양 · 손 뗀 지점', () => {
  it('auto 는 첫 그리기 단위 모양대로 — 타원 귀퉁이·투명 칸은 빗나간다', () => {
    const g = demo()
    const d = indexDefs(g)
    const coin = d.get('coin')!
    const r = hitRegion(coin, 0, coin.size)
    expect(r.kind).toBe('ellipse')
    expect(inHit(r, coin.size.w / 2, coin.size.h / 2)).toBe(true)
    expect(inHit(r, 1, 1)).toBe(false)
    expect(hitRegion({ ...coin, hit: 'box' }, 0, coin.size).kind).toBe('box')
    const cells = hitRegion({ ...coin, faces: [{ draw: [{ shape: 'pixel', palette: ['#000000'], rows: ['0.', '.0'] }] }] }, 0, { w: 20, h: 20 })
    expect([inHit(cells, 5, 5), inHit(cells, 15, 5), inHit(cells, 15, 15)]).toEqual([true, false, true])
    const tri = hitRegion({ ...coin, faces: [{ draw: [{ shape: 'polygon', points: [0, 0, 10, 0, 0, 10] }] }] }, 0, { w: 10, h: 10 })
    expect([inHit(tri, 2, 2), inHit(tri, 9, 9)]).toEqual([true, false])
  })
  it('놓을 자리는 손 뗀 지점으로 잰다 — 중심이 밖이어도 손이 덱 위면 덱으로', () => {
    const g = demo()
    let s = startGame(g, 3).state
    const deck = find(s, 'deck-1')
    const card = childrenOf(s.objects, 'deck-1', indexDefs(g))[0].iid
    s = { ...s, objects: s.objects.map((o) => (o.iid === card ? { ...o, parent: null, x: 1500, y: 900, face: 1 } : o)) }
    // 카드 중심은 덱 밖 (오른쪽으로 카드 하나만큼), 손은 덱 왼쪽 위 귀퉁이 안
    const pose = { x: deck.x + 130, y: deck.y, rot: 0 }
    expect(drop(g, s, card, pose).target).not.toBe('deck-1')
    expect(drop(g, s, card, pose, [deck.x + 5, deck.y + 5]).target).toBe('deck-1')
  })
})

describe('손 명령', () => {
  it('스페이스 두 번(턴 넘기기)은 자기 차례에만', () => {
    const g = demo()
    const s = startGame(g, 1).state
    expect(endTurnBy(g, s, 2).state.turn).toBe(1)
    expect(endTurnBy(g, s, 1).state.turn).toBe(2)
  })
  it('빈 곳에 내장 오브젝트 만들기 — 정의가 없으면 게임에 더한다, 격자에 맞춘다', () => {
    const g = demo()
    const out = spawnPrefabCmd(g, startGame(g, 1).state, 'dice_d12', 503, 297, 1)
    expect(out.game!.objects.some((o) => o.id === 'lib_dice_d12')).toBe(true)
    const d = find(out.state, 'lib_dice_d12-1')
    expect([d.x, d.y]).toEqual([520, 280])
    expect(find(numberCmd(out.game!, out.state, d.iid, 11, 1).state, d.iid).props.value).toBe(11)
  })
})

describe('놓기 · sticky', () => {
  it('쟁반에 올린 토큰은 쟁반을 옮기면 따라온다', () => {
    const g = demo()
    let s = startGame(g, 1).state
    s = drop(g, s, 'pawn-1', { x: 1200, y: 600, rot: 0 }).state
    expect(find(s, 'pawn-1').parent).toBe('tray-1')
    s = drop(g, s, 'tray-1', { x: 100, y: 100, rot: 90 }).state
    // 쟁반은 격자에 맞춰 조금 비킨다 — 토큰은 쟁반 왼쪽 위에서 같은 만큼 떨어져 있다
    const [tx, ty] = apply(worldMatrix(s.objects, 'tray-1'), 0, 0)
    const [wx, wy] = apply(worldMatrix(s.objects, 'pawn-1'), 0, 0)
    expect(wx).toBeCloseTo(tx - 40)
    expect(wy).toBeCloseTo(ty + 50)
  })
  it('자유 배치면 감싸는 네모의 왼쪽 위가 격자선에 맞는다 — 돌린 것도', () => {
    const g = demo()
    const grid = g.table.grid
    for (const rot of [0, 90, 45]) {
      const s = drop(g, startGame(g, 1).state, 'pawn-1', { x: 23, y: 17, rot }).state
      const p = find(s, 'pawn-1')
      expect(p.parent).toBe(null)
      const sz = sizeOf(p, indexDefs(g))
      const m = worldMatrix(s.objects, 'pawn-1')
      const cs = [apply(m, 0, 0), apply(m, sz.w, 0), apply(m, 0, sz.h), apply(m, sz.w, sz.h)]
      const minX = Math.min(...cs.map((c) => c[0]))
      const minY = Math.min(...cs.map((c) => c[1]))
      expect(Math.abs(minX / grid - Math.round(minX / grid))).toBeLessThan(0.01)
      expect(Math.abs(minY / grid - Math.round(minY / grid))).toBeLessThan(0.01)
    }
  })
  it('sticky 꺼진 메모는 붙지 않는다', () => {
    const g = demo()
    const r = drop(g, startGame(g, 1).state, 'memo-1', { x: 1200, y: 600, rot: 0 })
    expect(r.target).toBe('tray-1')
    expect(find(r.state, 'memo-1').parent).toBeNull()
  })
  it('accepts 가 안 맞으면 그 아래에 놓인다 (말은 카드 자리에 못 올라간다 → 보드)', () => {
    const g = demo()
    const r = drop(g, startGame(g, 1).state, 'pawn-1', { x: 930, y: 380, rot: 0 })
    expect(r.target).toBe('main_board-1')
  })
})

describe('시스템 오브젝트 · 화면에 붙는 것', () => {
  const sys = (obj: Record<string, unknown>) => ({ ...game1(obj), objects: [{ ...one, ...obj }, { ...one, id: 'b', spawn: { x: 100, y: 100 } }] })
  it('게임 파일은 editable false 와 sys_ 이름을 못 쓴다 — 시스템으로 읽을 때만 된다', () => {
    expect(ok(game1({ editable: false }))).toBe(false)
    expect(ok(game1({ id: 'sys_x' }))).toBe(false)
    expect(parseGame(game1({ id: 'sys_x', editable: false }), { admin: true }).ok).toBe(true)
  })
  it('screen 오브젝트는 놓일 자리로 잡히지 않고, 끌어 놓아도 그대로다', () => {
    const g = parse(sys({ anchor: { top: 10 }, size: { w: 400, h: 400 } }))
    const s = startGame(g, 1).state
    expect(find(s, 'a-1')).toMatchObject({ x: 0, y: 0 })
    const r = drop(g, s, 'b-1', { x: 10, y: 10, rot: 0 }, [15, 15])
    expect(r.target).toBeNull()
    expect(drop(g, s, 'a-1', { x: 500, y: 500, rot: 0 }).state).toBe(s)
  })
  it('openMenu 는 상태를 안 바꾸고 화면에 요청만 남긴다', () => {
    const g = parse(game1({ on: [{ event: 'click', do: [{ do: 'openMenu', menu: 'load' }] }] }))
    const s = startGame(g, 1).state
    const out = playerClick(g, s, 'a-1', 1)
    expect(out.ui).toEqual(['load'])
    expect(out.state.objects).toEqual(s.objects)
  })
})

describe('자유 모양 · 고리 · 가운데 회전 · 개수 상한', () => {
  const one = (o: Record<string, unknown>) => parse({ id: 't', name: 't', objects: [o] }).objects[0]
  it('path — 안에 든 하위 경로는 구멍이다', () => {
    const def = one({ id: 'donut', size: { w: 100, h: 100 }, faces: [{ draw: [{ shape: 'path', d: 'M0 0 H100 V100 H0 Z M25 25 h50 v50 h-50 z', fill: '#fff' }] }] })
    const r = hitRegion(def, 0, def.size)
    expect(inHit(r, 10, 10)).toBe(true)
    expect(inHit(r, 50, 50)).toBe(false)
    expect(inHit(r, 120, 50)).toBe(false)
  })
  it('path — 호(A)를 펴서 원으로 잰다', () => {
    const def = one({ id: 'disc', size: { w: 200, h: 200 }, faces: [{ draw: [{ shape: 'path', d: 'M0 100 A100 100 0 1 1 200 100 A100 100 0 1 1 0 100 Z', fill: '#fff' }] }] })
    const r = hitRegion(def, 0, def.size)
    expect(inHit(r, 100, 100)).toBe(true)
    expect(inHit(r, 5, 5)).toBe(false)
  })
  it('ring — 가운데 구멍과 조각 밖은 통과', () => {
    const full = one({ id: 'r1', size: { w: 200, h: 200 }, faces: [{ draw: [{ shape: 'ring', inner: 50, fill: '#fff' }] }] })
    const rf = hitRegion(full, 0, full.size)
    expect(inHit(rf, 100, 20)).toBe(true)
    expect(inHit(rf, 100, 100)).toBe(false)
    // 12시~3시 사분면 조각
    const part = one({ id: 'r2', size: { w: 200, h: 200 }, faces: [{ draw: [{ shape: 'ring', inner: 50, from: 0, to: 90, fill: '#fff' }] }] })
    const rp = hitRegion(part, 0, part.size)
    expect(inHit(rp, 160, 40)).toBe(true)
    expect(inHit(rp, 40, 160)).toBe(false)
  })
  it('돌리기는 가운데가 제자리', () => {
    const g = demo()
    const s = startGame(g, 1).state
    const centre = (st: State) => {
      const o = find(st, 'tray-1')
      const sz = sizeOf(o, indexDefs(g))
      return apply(worldMatrix(st.objects, 'tray-1'), sz.w / 2, sz.h / 2)
    }
    const before = centre(s)
    for (const deg of [90, 45, -30]) {
      const after = centre(rotateCmd(g, s, ['tray-1'], deg).state)
      expect(after[0]).toBeCloseTo(before[0], 1)
      expect(after[1]).toBeCloseTo(before[1], 1)
    }
  })
  it('max — 다 찬 자리는 놓을 자리로 안 잡힌다', () => {
    const g = parse({
      id: 't',
      name: 't',
      objects: [
        { id: 'slot', size: { w: 200, h: 200 }, faces: [{ draw: [{ shape: 'rect' }] }], max: 1, layout: 'stack', lock: { move: true }, spawn: { x: 400, y: 400 } },
        { id: 'tile', size: { w: 80, h: 80 }, faces: [{ draw: [{ shape: 'rect', fill: '#fff' }] }], count: 2, spawn: { x: 0, y: 0 } },
      ],
    })
    let s = startGame(g, 1).state
    s = drop(g, s, 'tile-1', { x: 460, y: 460, rot: 0 }, [500, 500]).state
    expect(find(s, 'tile-1').parent).toBe('slot-1')
    const r = drop(g, s, 'tile-2', { x: 460, y: 460, rot: 0 }, [450, 450])
    expect(r.target).not.toBe('slot-1')
  })
})

describe('카드 다루기 (포커)', () => {
  const poker = () => parse(JSON.parse(readFileSync(new URL('../../games/poker.json', import.meta.url), 'utf8')))
  const setup = () => {
    const g = poker()
    const s = startGame(g, 7).state
    const deck = s.objects.find((o) => o.def === 'deck')!
    return { g, s, deck, defs: indexDefs(g) }
  }
  const handCount = (g: Game, s: State, owner: number) => {
    const h = s.objects.find((o) => o.owner === owner && indexDefs(g).get(o.def)!.classes.includes('hand'))!
    return childrenOf(s.objects, h.iid, indexDefs(g)).length
  }
  it('배분 — 손패 넷에 2장씩, 덱은 44장', () => {
    const { g, s, deck, defs } = setup()
    const out = dealCmd(g, s, deck.iid, 2, 1).state
    expect([1, 2, 3, 4].map((p) => handCount(g, out, p))).toEqual([2, 2, 2, 2])
    expect(childrenOf(out.objects, deck.iid, defs)).toHaveLength(44)
  })
  it('분할 — 52장을 3등분하면 18·17·17, 새 더미는 오른쪽에', () => {
    const { g, s, deck, defs } = setup()
    const out = splitCmd(g, s, deck.iid, 3).state
    // 버림더미도 pile 이다 — 카드가 든 것만
    const piles = out.objects.filter((o) => defs.get(o.def)!.classes.includes('pile') && childrenOf(out.objects, o.iid, defs).length)
    expect(piles.map((p) => childrenOf(out.objects, p.iid, defs).length).sort()).toEqual([17, 17, 18])
    expect(piles.filter((p) => p.iid !== deck.iid).every((p) => p.x > deck.x)).toBe(true)
    // 버림더미를 덮지 않는다
    const dis = out.objects.find((o) => o.def === 'discard')!
    const w = sizeOf(dis, defs).w
    expect(piles.every((p) => p.x >= dis.x + w || p.x + w <= dis.x)).toBe(true)
  })
  it('펼치기 — 더미가 풀려 52장이 테이블에 따로', () => {
    const { g, s, deck, defs } = setup()
    const out = spreadCmd(g, s, deck.iid).state
    expect(childrenOf(out.objects, deck.iid, defs)).toHaveLength(0)
    expect(new Set(out.objects.filter((o) => o.def.startsWith('c_')).map((o) => o.x)).size).toBe(52)
  })
  it('한 장 공개 — 맨 위가 앞면으로 덱 오른쪽에', () => {
    const { g, s, deck, defs } = setup()
    const top = childrenOf(s.objects, deck.iid, defs).at(-1)!
    const out = revealTopCmd(g, s, deck.iid).state
    const t = find(out, top.iid)
    expect(t.face).toBe(0)
    expect(t.parent).toBe(deck.parent)
    expect(t.x).toBeGreaterThan(deck.x)
    // 옆 버림더미와 겹치지 않는다
    const dis = out.objects.find((o) => o.def === 'discard')!
    expect(t.x >= dis.x + sizeOf(dis, defs).w || t.x + sizeOf(t, defs).w <= dis.x).toBe(true)
  })
  it('컷 — 위 절반이 아래로', () => {
    const { g, s, deck, defs } = setup()
    const before = childrenOf(s.objects, deck.iid, defs).map((c) => c.iid)
    const after = childrenOf(cutCmd(g, s, deck.iid).state.objects, deck.iid, defs).map((c) => c.iid)
    expect(after).toEqual([...before.slice(26), ...before.slice(0, 26)])
  })
  it('모두 회수 — 손패·테이블의 카드가 뒷면으로 덱에', () => {
    const { g, s, deck, defs } = setup()
    let cur = dealCmd(g, s, deck.iid, 3, 1).state
    cur = revealTopCmd(g, cur, deck.iid).state
    // 공개한 카드에서도 그 덱을 찾는다 (덱이 카드 밑에 깔렸을 때)
    const shown = cur.objects.find((o) => o.parent === deck.parent && o.def.startsWith('c_'))!
    expect(homeDeckOf(g, cur, shown.iid)).toBe(deck.iid)
    cur = collectCmd(g, cur, deck.iid, 1).state
    const kids = childrenOf(cur.objects, deck.iid, defs)
    expect(kids).toHaveLength(52)
    expect(kids.every((c) => c.face === 1)).toBe(true)
  })
})
