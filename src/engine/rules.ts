/**
 * 규칙 실행기 — 이벤트를 받아 그 오브젝트의 규칙(on)과 행동(actions)을 돌린다.
 * 내장 행동 자체는 `actions.ts` 등록부에 있다. 여기는 순서·조건·깊이 제한만 맡는다.
 */
import type { Game } from '../schema/game.ts'
import { runAction, type Action, type Ctx, type Runtime } from './actions.ts'
import { indexDefs, type Instance, type State } from './state.ts'

/** call 이 서로 부르는 고리를 끊는 깊이. AI 가 만든 규칙은 고리를 만들 수 있다. */
export const MAX_CALL_DEPTH = 16

/** 실행기가 받는 이벤트 */
export type GameEvent =
  /** `dropped` 가 `self` 위에 놓였다 */
  | { type: 'drop'; self: string; dropped: string }
  /** `self` 를 눌렀다 */
  | { type: 'click'; self: string }

/** 실행 결과 — 바뀐 상태와 기록 창에 남길 줄들 */
export type Outcome = { state: State; logs: string[] }

/**
 * 이벤트 하나를 처리한다. `self` 정의의 규칙 중 이벤트·조건이 맞는 것을 위에서부터 실행한다.
 * 상태는 바꾸지 않고 새 상태를 돌려준다.
 */
export function dispatch(game: Game, state: State, ev: GameEvent): Outcome {
  const defs = indexDefs(game)
  let cur: State = state
  const logs: string[] = []
  let overflowed = false
  const byId = (iid: string | undefined): Instance | undefined => (iid ? cur.find((i) => i.iid === iid) : undefined)

  const exec = (actions: readonly Action[], ctx: Ctx, depth: number) => {
    if (depth > MAX_CALL_DEPTH) {
      if (!overflowed) logs.push(`⚠ 행동 호출이 ${MAX_CALL_DEPTH}단을 넘어 멈췄다 — call 이 서로 부르는 고리인지 확인`)
      overflowed = true
      return
    }
    const rt: Runtime = {
      defs,
      ctx,
      resolve: (t) => byId(t === '$self' ? ctx.self : ctx.dropped),
      update: (iid, fn) => {
        cur = cur.map((i) => (i.iid === iid ? fn(i) : i))
      },
      log: (text) => logs.push(text),
      call: (target, name) => {
        const acts = defs.get(target.def)?.actions[name]
        if (!acts) {
          logs.push(`⚠ "${target.def}" 에 행동 "${name}" 이 없다`)
          return
        }
        exec(acts, { self: target.iid }, depth + 1)
      },
    }
    for (const a of actions) {
      if (overflowed) return
      runAction(a, rt)
    }
  }

  const self = byId(ev.self)
  if (!self) return { state, logs }
  for (const rule of defs.get(self.def)!.on) {
    if (rule.event !== ev.type) continue
    if (ev.type === 'drop' && rule.if?.class) {
      const d = byId(ev.dropped)
      if (!d || !defs.get(d.def)!.classes.includes(rule.if.class)) continue
    }
    exec(rule.do, ev.type === 'drop' ? { self: ev.self, dropped: ev.dropped } : { self: ev.self }, 0)
  }
  return { state: cur, logs }
}
