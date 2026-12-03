/**
 * 단축키 표 — 사람마다 바꿀 수 있다 (Esc 메뉴 → 단축키 변경). 이 브라우저의 localStorage 에 둔다.
 * 숫자(손패로 가져오기 · 주사위 눈)는 고정이라 표에 없다.
 */
import { useState } from 'react'

/** 바꿀 수 있는 명령 */
export const COMMANDS = {
  flip: '뒤집기',
  rotateLeft: '왼쪽으로 돌리기',
  rotateRight: '오른쪽으로 돌리기',
  lock: '고정 켜기·끄기',
  hide: '숨기기 켜기·끄기',
  destroy: '지우기',
  shuffle: '섞기 · 굴리기',
  gather: '합치기 (고른 것 → 마우스 아래)',
  endTurn: '턴 넘기기 (두 번 누름)',
} as const

export type Command = keyof typeof COMMANDS
export type KeyMap = Record<Command, string>

/** 기본 단축키 — KeyboardEvent.key 를 소문자로 */
export const DEFAULT_KEYS: KeyMap = {
  flip: 'f',
  rotateLeft: 'q',
  rotateRight: 'e',
  lock: 'l',
  hide: 'h',
  destroy: 'delete',
  shuffle: 'r',
  gather: 'g',
  endTurn: ' ',
}

const STORE = 'bgp:keys'

/** 키 이름을 사람이 읽는 글로 */
export const keyLabel = (k: string) => (k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1))

function load(): KeyMap {
  try {
    return { ...DEFAULT_KEYS, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') }
  } catch {
    return DEFAULT_KEYS
  }
}

/** 단축키 표와 바꾸는 함수. 이미 다른 명령에 쓰던 키면 그 명령과 맞바꾼다 */
export function useKeyMap(): [KeyMap, (cmd: Command, key: string) => void, () => void] {
  const [map, setMap] = useState<KeyMap>(load)
  const save = (m: KeyMap) => {
    localStorage.setItem(STORE, JSON.stringify(m))
    setMap(m)
  }
  const bind = (cmd: Command, key: string) => {
    const k = key.toLowerCase()
    const clash = (Object.keys(map) as Command[]).find((c) => c !== cmd && map[c] === k)
    save({ ...map, [cmd]: k, ...(clash ? { [clash]: map[cmd] } : {}) })
  }
  return [map, bind, () => save(DEFAULT_KEYS)]
}

/** 명령으로 못 쓰는 키 — 숫자는 손패 가져오기, Esc 는 메뉴 */
export const RESERVED = (k: string) => /^[0-9]$/.test(k) || k === 'escape'
