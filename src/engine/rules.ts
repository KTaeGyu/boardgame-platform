/**
 * 규칙 실행기 — 이벤트를 받아 규칙(on)과 행동을 돌린다.
 * 내장 행동 자체는 `actions.ts` 등록부에 있다. 여기는 순서·조건·문맥·깊이 제한·차례만 맡는다.
 *
 * 들어오는 길:
 * - `startGame` 첫 상태 + 모든 오브젝트에 start
 * - `playerClick` · `playerDrop` 사람이 한 일
 * - `dispatch` 이벤트 하나를 직접
 */
import type { Game } from '../schema/game.ts'
import { runAction, type AnyAction, type Ctx, type Runtime, type UiRequest } from './actions.ts'
import { drop, type WorldPose } from './drop.ts'
import { evaluate, fillTemplate, resolve, select, toBool, toNum, type View } from './eval.ts'
import { normalize } from './piles.ts'
import { indexDefs, nextRandom, paintOrder, spawn, type State } from './state.ts'
import { clickTarget, seenBy } from './view.ts'

/** call·emit·이벤트가 서로 부르는 고리를 끊는 깊이 */
export const MAX_CALL_DEPTH = 16
/** 이벤트 하나가 실행할 수 있는 행동 수 — 끝나지 않는 반복을 끊는다 */
export const MAX_STEPS = 10_000

/** 실행기가 받는 이벤트 */
export type GameEvent = {
  /** 이벤트 이름 (내장 또는 사용자 정의) */
  type: string
  /** 받는 오브젝트 */
  self: string
  /** 일으킨 플레이어 */
  actor?: number | null
  /** drop: 놓인 오브젝트 */
  dropped?: string
  /** land: 놓인 바닥 */
  target?: string | null
  /** 사용자 정의 이벤트: 보낸 오브젝트 */
  source?: string
}

/** 실행 결과 — 바뀐 상태와 기록 창에 남길 줄들, 그리고 누른 사람 화면에 띄울 것(openMenu) */
export type Outcome = { state: State; logs: string[]; ui?: UiRequest[] }

/** 게임을 시작한다: 첫 상태를 깔고 모든 오브젝트에 start 를 보낸다 */
export function startGame(game: Game, seed: number): Outcome {
  const run = createRun(game, spawn(game, seed))
  for (const iid of paintOrder(run.state().objects, run.defs)) run.fire({ type: 'start', self: iid, actor: null }, 0)
  return run.finish()
}

/** 이벤트 하나를 처리한다. 게임이 끝났으면 아무것도 하지 않는다 */
export function dispatch(game: Game, state: State, ev: GameEvent): Outcome {
  if (state.over) return { state, logs: [] }
  const run = createRun(game, state)
  run.fire(ev, 0)
  return run.finish()
}

/** 사람이 눌렀다 — 안 보이는 것은 무시하고, stack 그릇 위의 것은 그릇을 누른 것으로 친다 */
export function playerClick(game: Game, state: State, iid: string, actor: number | null): Outcome {
  const defs = indexDefs(game)
  if (!seenBy(state.objects, defs, iid, actor).interactive) return { state, logs: [] }
  return dispatch(game, state, { type: 'click', self: clickTarget(state.objects, defs, iid), actor })
}

/**
 * 행동 목록을 한 번 실행한다 — 단축키 명령이 내장 행동을 그대로 빌려 쓸 때.
 * @param self $self 로 볼 오브젝트
 */
export function runActions(game: Game, state: State, list: readonly AnyAction[], actor: number | null, self: string): Outcome {
  if (state.over) return { state, logs: [] }
  const run = createRun(game, state)
  run.run(list, actor, self)
  return run.finish()
}

/**
 * 차례를 넘긴다 (단축키). 자기 차례가 아니면 무시한다.
 * @param actor 누른 플레이어
 */
export function endTurnBy(game: Game, state: State, actor: number): Outcome {
  if (state.over) return { state, logs: [] }
  if (state.turn !== actor) return { state, logs: [`P${state.turn} 차례다 — 자기 차례에만 넘길 수 있다`] }
  const run = createRun(game, state)
  run.run([{ do: 'endTurn' }], actor, state.objects[0]?.iid ?? '')
  return run.finish()
}

/**
 * 사람이 끌어서 놓았다 — 붙이고(sticky), 놓인 것에 land, 바닥에 drop 을 보낸다
 * @param point 손을 뗀 지점(테이블 좌표). 없으면 오브젝트 중심
 * @param into 놓을 그릇을 화면이 정해 줄 때(화면에 붙은 손패) — `drop` 의 into
 */
export function playerDrop(game: Game, state: State, iid: string, pose: WorldPose, actor: number | null, point?: [number, number], into?: string): Outcome {
  if (state.over) return { state, logs: [] }
  const r = drop(game, state, iid, pose, point, into)
  const run = createRun(game, r.state)
  run.fire({ type: 'land', self: iid, target: r.target, actor }, 0)
  if (r.target) run.fire({ type: 'drop', self: r.target, dropped: iid, actor }, 0)
  return run.finish()
}

function createRun(game: Game, initial: State) {
  const defs = indexDefs(game)
  let cur: State = initial
  const logs: string[] = []
  const ui: UiRequest[] = []
  let steps = 0
  let halted = false
  const halt = (msg: string) => {
    if (!halted) logs.push(msg)
    halted = true
  }

  const random = () => {
    const [r, seed] = nextRandom(cur.seed)
    cur = { ...cur, seed }
    return r
  }
  const view = (ctx: Ctx): View => ({ game, defs, state: cur, ctx, random })
  const freshCtx = (patch: Partial<Ctx> & { self: string }): Ctx => ({ actor: null, vars: {}, frame: { stopped: false }, ...patch })

  function exec(list: readonly AnyAction[], ctx: Ctx, depth: number) {
    for (const a of list) {
      if (halted || ctx.frame.stopped || cur.over) return
      if (++steps > MAX_STEPS) return halt(`⚠ 행동이 ${MAX_STEPS}번을 넘어 멈췄다 — 끝나지 않는 반복인지 확인`)
      runAction(a, runtime(ctx, depth))
    }
  }

  function runtime(ctx: Ctx, depth: number): Runtime {
    return {
      game,
      defs,
      ctx,
      objects: () => cur.objects,
      resolve: (r) => resolve(view(ctx), r),
      select: (s) => select(view(ctx), s),
      eval: (e) => evaluate(view(ctx), e),
      num: (e) => toNum(evaluate(view(ctx), e)),
      bool: (e) => toBool(evaluate(view(ctx), e)),
      text: (t) => fillTemplate(view(ctx), t),
      update: (iid, fn) => {
        cur = { ...cur, objects: cur.objects.map((o) => (o.iid === iid ? fn(o) : o)) }
      },
      setObjects: (fn) => {
        cur = { ...cur, objects: fn(cur.objects) }
      },
      setGameVar: (name, v) => {
        const vars = { ...cur.vars }
        if (v === undefined) delete vars[name]
        else vars[name] = v
        cur = { ...cur, vars }
      },
      gameVar: (name) => cur.vars[name],
      setLocal: (name, v) => {
        ctx.vars[name] = v
      },
      exec: (list, patch) => exec(list, patch ? { ...ctx, ...patch } : ctx, depth),
      call: (t, name) => {
        const acts = defs.get(t.def)?.actions[name]
        if (!acts) {
          logs.push(`⚠ "${t.def}" 에 행동 "${name}" 이 없다`)
          return
        }
        if (depth + 1 > MAX_CALL_DEPTH) return halt(`⚠ 행동 호출이 ${MAX_CALL_DEPTH}단을 넘어 멈췄다 — call·emit 이 서로 부르는 고리인지 확인`)
        exec(acts, freshCtx({ self: t.iid, actor: ctx.actor }), depth + 1)
      },
      emit: (event, t) => fire({ type: event, self: t.iid, actor: ctx.actor, source: ctx.self }, depth + 1),
      fire: (event, t) => fire({ type: event, self: t.iid, actor: ctx.actor }, depth + 1),
      endTurn: () => {
        broadcast('turn_end', ctx.actor, depth + 1)
        const turn = (cur.turn % game.players) + 1
        cur = { ...cur, turn, round: turn === 1 ? cur.round + 1 : cur.round }
        broadcast('turn_start', ctx.actor, depth + 1)
      },
      endGame: (over) => {
        cur = { ...cur, over }
        logs.push(`🏁 ${over.message}`)
      },
      random,
      newIid: (def) => {
        const n = (cur.counters[def] ?? 0) + 1
        cur = { ...cur, counters: { ...cur.counters, [def]: n } }
        return `${def}-${n}`
      },
      log: (t) => logs.push(t),
      ui: (r) => ui.push(r),
    }
  }

  function fire(ev: GameEvent, depth: number) {
    if (halted || cur.over) return
    if (depth > MAX_CALL_DEPTH) return halt(`⚠ 이벤트가 ${MAX_CALL_DEPTH}단을 넘게 이어져 멈췄다 — emit 고리인지 확인`)
    const self = cur.objects.find((o) => o.iid === ev.self)
    if (!self) return
    for (const rule of defs.get(self.def)!.on) {
      if (rule.event !== ev.type) continue
      const ctx = freshCtx({
        self: ev.self,
        dropped: ev.dropped,
        target: ev.target ?? undefined,
        source: ev.source,
        actor: ev.actor ?? null,
      })
      if (rule.if !== undefined && !toBool(evaluate(view(ctx), rule.if))) continue
      exec(rule.do, ctx, depth)
      if (halted || cur.over) return
    }
  }

  function broadcast(type: string, actor: number | null, depth: number) {
    for (const iid of paintOrder(cur.objects, defs)) fire({ type, self: iid, actor }, depth)
  }

  return {
    defs,
    state: () => cur,
    fire,
    /** 행동 목록을 바로 실행한다 (단축키 명령용) */
    run: (list: readonly AnyAction[], actor: number | null, self: string) => exec(list, freshCtx({ self, actor }), 0),
    finish: (): Outcome => ({ state: normalize(cur, defs), logs, ui }),
  }
}
