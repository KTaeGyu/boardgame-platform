/**
 * 방 동기화 — 같은 코드로 들어온 사람이 같은 테이블을 보고, 새로고침해도 남는다.
 * - 전달: Realtime Broadcast 채널 `room:<코드>` 의 `snap` — 바뀔 때마다 «게임 + 상태» 통째로 (마지막에 보낸 것이 이긴다)
 * - 저장: `rooms` 표에 마지막 모습 — 들어올 때 여기서 이어 받는다 (supabase/migrations/0008_rooms.sql)
 * 시스템 오브젝트(sys_)는 빼고 보내고, 받는 쪽이 `withSystem` 으로 다시 붙인다.
 * 받은 게임은 `parseGame`(관리자 아님)으로 다시 검사한다 — 남이 보낸 JSON 이라서.
 * 표가 없거나 로그인이 안 돼 있으면 저장 없이 혼자 쓰는 방으로 돈다.
 */
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useEffect, useRef, useState } from 'react'
import type { State } from '../engine/state.ts'
import { supabase } from '../lib/supabase.ts'
import type { Game } from '../schema/game.ts'
import { readSnap, stripSystem, type Snap } from './snap.ts'

/** 저장을 미루는 시간 — 연달아 움직일 때 마지막 것만 */
const SAVE_WAIT = 400

export type RoomSync = {
  /** 저장된 방을 읽는 중이면 true */
  loading: boolean
  /** 들어올 때 이어 받은 모습 (없으면 빈 테이블) */
  saved: Snap | null
  /** 다른 사람이 보낸 마지막 모습 — n 은 받을 때마다 하나씩 는다 */
  remote: (Snap & { n: number }) | null
  /** 저장이 되나 (표·로그인) */
  stored: boolean
  /** 내가 바꾼 모습을 보내고 저장한다 */
  push: (game: Game, state: State) => void
}

export function useRoomSync(code: string): RoomSync {
  const [loading, setLoading] = useState(!!supabase)
  const [saved, setSaved] = useState<Snap | null>(null)
  const [remote, setRemote] = useState<RoomSync['remote']>(null)
  const [stored, setStored] = useState(false)
  const chan = useRef<RealtimeChannel | null>(null)
  const timer = useRef(0)
  const pending = useRef<{ game: Game; state: State } | null>(null)
  /** 미뤄 둔 저장을 지금 — 표가 있을 때만 */
  const flush = useRef(() => {})

  useEffect(() => {
    if (!supabase) return
    const db = supabase
    let dead = false
    let n = 0
    let ok = false
    void db
      .from('rooms')
      .select('game, state')
      .eq('code', code)
      .maybeSingle()
      .then(({ data, error }) => {
        if (dead) return
        ok = !error
        setStored(!error)
        if (error) console.warn('[room] 저장 없이 연다:', error.message)
        if (data) setSaved(readSnap(data))
        setLoading(false)
      })
    const ch = db
      .channel(`room:${code}`)
      .on('broadcast', { event: 'snap' }, ({ payload }) => {
        const s = readSnap(payload)
        if (s) setRemote({ ...s, n: ++n })
      })
      .subscribe()
    chan.current = ch
    const save = () => {
      const p = pending.current
      if (!p || !ok) return
      pending.current = null
      void db
        .from('rooms')
        .upsert({ code, game: p.game, state: p.state }, { onConflict: 'code' })
        .then(({ error }) => error && console.warn('[room] 저장 실패:', error.message))
    }
    flush.current = save
    addEventListener('pagehide', save)
    return () => {
      dead = true
      clearTimeout(timer.current)
      save()
      removeEventListener('pagehide', save)
      flush.current = () => {}
      void db.removeChannel(ch)
      chan.current = null
    }
  }, [code])

  const push = (game: Game, state: State) => {
    const g = stripSystem(game)
    void chan.current?.send({ type: 'broadcast', event: 'snap', payload: { game: g, state } })
    pending.current = { game: g, state }
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => flush.current(), SAVE_WAIT)
  }

  return { loading, saved, remote, stored, push }
}
