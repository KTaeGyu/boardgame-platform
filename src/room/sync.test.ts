import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseGame } from '../engine/parse.ts'
import { startGame } from '../engine/rules.ts'
import type { Game } from '../schema/game.ts'
import { readSnap, stripSystem } from './snap.ts'
import { withSystem } from './system.ts'

const load = (f: string): Game => {
  const r = parseGame(JSON.parse(readFileSync(new URL(`../../games/${f}`, import.meta.url), 'utf8')))
  if (!r.ok) throw new Error(r.error)
  return r.game
}

describe('방 동기화', () => {
  it('보낸 게임·상태를 JSON 으로 오가도 그대로 읽는다 (시스템 오브젝트는 빼고 보낸다)', () => {
    for (const f of ['orbit.json', 'demo.json', 'showcase.json']) {
      const g = withSystem(load(f))
      const { state } = startGame(g, 7)
      const wire = JSON.parse(JSON.stringify({ game: stripSystem(g), state }))
      expect(wire.game.objects.some((o: { id: string }) => o.id.startsWith('sys_'))).toBe(false)
      const back = readSnap(wire)
      expect(back).not.toBeNull()
      expect(back!.game.id).toBe(g.id)
      expect(withSystem(back!.game).objects.length).toBe(g.objects.length)
      expect(back!.state).toEqual(state)
    }
  })

  it('남이 시스템 오브젝트를 끼워 보내면 받지 않는다', () => {
    const g = withSystem(load('demo.json'))
    const { state } = startGame(g, 1)
    expect(readSnap(JSON.parse(JSON.stringify({ game: g, state })))).toBeNull()
  })

  it('모양이 틀린 것은 받지 않는다', () => {
    expect(readSnap(null)).toBeNull()
    expect(readSnap({ game: stripSystem(load('demo.json')), state: { objects: 'x' } })).toBeNull()
  })
})
