import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Game } from '../schema/game.ts'
import { drop } from './drop.ts'
import { evaluate } from './eval.ts'
import { apply } from './geometry.ts'
import { parseGame } from './parse.ts'
import { dispatch, MAX_CALL_DEPTH, playerClick, playerDrop, startGame } from './rules.ts'
import { childrenOf, indexDefs, spawn, worldMatrix, type State } from './state.ts'
import { seenBy } from './view.ts'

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
    expect(c.on).toHaveLength(2)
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
})

describe('손패 · 공개 범위', () => {
  it('덱 위 카드를 눌러도 덱을 누른 것 — P1 손패로 앞면 1장', () => {
    const g = demo()
    const s0 = startGame(g, 1).state
    const top = childrenOf(s0.objects, 'deck-1', indexDefs(g)).at(-1)!
    const { state } = playerClick(g, s0, top.iid, 1)
    const inHand = state.objects.filter((o) => o.parent === 'hand-1')
    expect(inHand).toHaveLength(1)
    expect(inHand[0].face).toBe(0)
    expect(state.objects.filter((o) => o.parent === 'deck-1')).toHaveLength(5)
  })
  it('남의 손패 카드는 뒷면으로 보이고 못 만진다', () => {
    const g = demo()
    const defs = indexDefs(g)
    const s1 = playerClick(g, startGame(g, 1).state, 'deck-1', 1).state
    const card = s1.objects.find((o) => o.parent === 'hand-1')!
    expect(seenBy(s1.objects, defs, card.iid, 1)).toEqual({ visible: true, face: 0, interactive: true })
    expect(seenBy(s1.objects, defs, card.iid, 2)).toEqual({ visible: true, face: 1, interactive: false })
    // P2 가 눌러도 아무 일 없다
    expect(playerClick(g, s1, card.iid, 2).state).toBe(s1)
  })
  it('주머니 안은 아무도 못 본다', () => {
    const g = demo()
    const s = startGame(g, 1).state
    const gem = s.objects.find((o) => o.parent === 'tile_bag-1')!
    expect(seenBy(s.objects, indexDefs(g), gem.iid, 1).visible).toBe(false)
  })
  it('손패는 가로로 늘어놓는다', () => {
    const g = demo()
    let s = startGame(g, 1).state
    s = playerClick(g, s, 'deck-1', 1).state
    s = playerClick(g, s, 'deck-1', 1).state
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
    expect(playerClick(g, out.state, 'd6-1', 1).state).toBe(out.state)
  })
  it('주사위는 1~6, 같은 씨앗이면 같은 눈', () => {
    const g = demo()
    const roll = (seed: number) => find(playerClick(g, startGame(g, seed).state, 'd6-1', 1).state, 'd6-1').props.value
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

describe('놓기 · sticky', () => {
  it('쟁반에 올린 토큰은 쟁반을 옮기면 따라온다', () => {
    const g = demo()
    let s = startGame(g, 1).state
    s = drop(g, s, 'pawn-1', { x: 1200, y: 600, rot: 0 }).state
    expect(find(s, 'pawn-1').parent).toBe('tray-1')
    s = drop(g, s, 'tray-1', { x: 100, y: 100, rot: 90 }).state
    const [wx, wy] = apply(worldMatrix(s.objects, 'pawn-1'), 0, 0)
    expect(wx).toBeCloseTo(100 - 40)
    expect(wy).toBeCloseTo(100 + 50)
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
