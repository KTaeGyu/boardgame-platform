import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { GameDef, type Game } from '../schema/game.ts'
import { drop } from './drop.ts'
import { dispatch, MAX_CALL_DEPTH } from './rules.ts'
import { spawn, worldMatrix } from './state.ts'
import { apply } from './geometry.ts'

const demo = (): Game => GameDef.parse(JSON.parse(readFileSync(new URL('../../games/demo.json', import.meta.url), 'utf8')))

const base = {
  id: 't',
  name: 't',
  objects: [{ id: 'a', size: { w: 10, h: 10 }, faces: [{ draw: [{ shape: 'rect' }] }] }],
}

describe('스키마', () => {
  it('데모 게임이 통과한다', () => {
    expect(() => demo()).not.toThrow()
  })

  it('기본 필드 오타는 오류다 (stiky)', () => {
    const bad = { ...base, objects: [{ ...base.objects[0], stiky: true }] }
    expect(GameDef.safeParse(bad).success).toBe(false)
  })

  it('사용자 특성(props)은 이름이 자유다', () => {
    const ok = { ...base, objects: [{ ...base.objects[0], props: { hp: 10, element: 'fire', 마나: 1, isBoss: true } }] }
    expect(GameDef.safeParse(ok).success).toBe(true)
    const bad = { ...base, objects: [{ ...base.objects[0], props: { 'a b': 1 } }] }
    expect(GameDef.safeParse(bad).success).toBe(false)
  })

  it('픽셀 줄 길이가 다르면 오류다', () => {
    const px = { shape: 'pixel', palette: ['#000'], rows: ['00', '0'] }
    const bad = { ...base, objects: [{ ...base.objects[0], faces: [{ draw: [px] }] }] }
    expect(GameDef.safeParse(bad).success).toBe(false)
  })

  it('없는 행동을 call 하면 오류다', () => {
    const o = { ...base.objects[0], on: [{ event: 'click', do: [{ do: 'call', target: '$self', action: 'nope' }] }] }
    expect(GameDef.safeParse({ ...base, objects: [o] }).success).toBe(false)
  })

  it('$dropped 는 drop 규칙 밖에서 못 쓴다', () => {
    const o = { ...base.objects[0], on: [{ event: 'click', do: [{ do: 'flip', target: '$dropped' }] }] }
    expect(GameDef.safeParse({ ...base, objects: [o] }).success).toBe(false)
  })
})

describe('놓기 · sticky', () => {
  it('카드를 슬롯에 놓으면 붙고 active 가 실행된다', () => {
    const g = demo()
    const s0 = spawn(g)
    // 슬롯은 (890,300) 140×196 — 카드 120×168 을 가운데에
    const r = drop(g, s0, 'fireball-1', { x: 900, y: 314, rot: 0 })
    expect(r.target).toBe('card_slot-1')
    const card = r.state.find((i) => i.iid === 'fireball-1')!
    expect(card.parent).toBe('card_slot-1')
    expect([card.x, card.y]).toEqual([10, 14])

    const out = dispatch(g, r.state, { type: 'drop', self: r.target!, dropped: 'fireball-1' })
    expect(out.logs[0]).toContain('파이어볼')
    expect(out.logs[0]).toContain('사용 1회')
    expect(out.state.find((i) => i.iid === 'fireball-1')!.props.uses).toBe(1)
  })

  it('쟁반에 올린 토큰은 쟁반을 옮기면 따라온다', () => {
    const g = demo()
    let s = drop(g, spawn(g), 'token-1', { x: 1400, y: 700, rot: 0 }).state
    expect(s.find((i) => i.iid === 'token-1')!.parent).toBe('tray-1')
    s = drop(g, s, 'tray-1', { x: 100, y: 100, rot: 90 }).state
    const [wx, wy] = apply(worldMatrix(s, 'token-1'), 0, 0)
    // 쟁반 기준 (60,60) → 90도 돌면 (-60,60) → 쟁반 위치 더해 (40,160)
    expect(wx).toBeCloseTo(40)
    expect(wy).toBeCloseTo(160)
  })

  it('sticky 꺼진 메모는 붙지 않는다', () => {
    const g = demo()
    const r = drop(g, spawn(g), 'memo-1', { x: 1400, y: 700, rot: 0 })
    expect(r.target).toBe('tray-1')
    expect(r.state.find((i) => i.iid === 'memo-1')!.parent).toBeNull()
  })

  it('배경(lock.pick)은 놓을 자리로 잡히지 않는다', () => {
    const g = demo()
    const r = drop(g, spawn(g), 'token-1', { x: 50, y: 50, rot: 0 })
    expect(r.target).toBeNull()
  })

  it('accepts 가 안 맞으면 그 아래에 놓인다', () => {
    const g = demo()
    // 쟁반을 슬롯 위로 — 슬롯은 card·token 만 받는다
    const r = drop(g, spawn(g), 'tray-1', { x: 750, y: 290, rot: 0 })
    expect(r.target).toBeNull()
  })
})

describe('규칙 실행기', () => {
  it('click 으로 면이 넘어간다', () => {
    const g = demo()
    const out = dispatch(g, spawn(g), { type: 'click', self: 'fireball-1' })
    expect(out.state.find((i) => i.iid === 'fireball-1')!.face).toBe(1)
  })

  it('서로 부르는 고리는 깊이 제한에서 멈춘다', () => {
    const loop = {
      ...base.objects[0],
      on: [{ event: 'click', do: [{ do: 'call', target: '$self', action: 'ping' }] }],
      actions: { ping: [{ do: 'add', prop: 'n', amount: 1 }, { do: 'call', target: '$self', action: 'ping' }] },
    }
    const g = GameDef.parse({ ...base, objects: [loop] })
    const out = dispatch(g, spawn(g), { type: 'click', self: 'a-1' })
    expect(out.logs.some((l) => l.includes('멈췄다'))).toBe(true)
    expect(out.state[0].props.n).toBe(MAX_CALL_DEPTH)
  })
})
