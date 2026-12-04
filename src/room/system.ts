/**
 * 시스템 오브젝트 — 방에 들어오면(만들든 참가하든) 어떤 게임이 깔려도 늘 있는 것. 운영자가 정한다.
 * 플레이어는 고칠 수 없고(editable: false) 화면에 붙어 있다(anchor: screen).
 * 게임 파일은 `sys_` 이름과 editable: false 를 쓸 수 없다(`parseGame` 이 막는다).
 */
import { parseGame } from '../engine/parse.ts'
import type { Game } from '../schema/game.ts'

const button = (id: string, name: string, x: number, menu: 'load' | 'leave') => ({
  id,
  name,
  classes: ['button', 'system'],
  size: { w: 150, h: 40 },
  faces: [
    {
      draw: [
        { shape: 'rect', fill: '#1d1430dd', stroke: '#8b6fd6', strokeWidth: 2, radius: 10 },
        { shape: 'text', text: '{self.name}', fontSize: 17, color: '#f5e6c8' },
      ],
    },
  ],
  layer: 1000,
  editable: false,
  anchor: 'screen',
  spawn: { at: 'top', x, y: 10 },
  on: [{ event: 'click', do: [{ do: 'openMenu', menu }] }],
})

/** 화면 위 가운데 메뉴: 게임 불러오기 | 나가기 */
const SYSTEM_OBJECTS = (() => {
  const r = parseGame(
    {
      id: 'system',
      name: '시스템',
      objects: [button('sys_menu_load', '게임 불러오기', -80, 'load'), button('sys_menu_leave', '나가기', 80, 'leave')],
    },
    { system: true },
  )
  if (!r.ok) throw new Error(r.error)
  return r.game.objects.filter((o) => o.id.startsWith('sys_'))
})()

/** 게임에 시스템 오브젝트를 더한다 — 방이 테이블에 깔기 직전에 */
export function withSystem(game: Game): Game {
  return { ...game, objects: [...game.objects, ...SYSTEM_OBJECTS] }
}
