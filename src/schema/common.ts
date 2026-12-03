/**
 * 여러 스키마가 함께 쓰는 작은 값 형식.
 * 설명(describe)은 AI 가 읽는 설명서로 그대로 나간다 — 판단 기준까지 적는다.
 */
import { z } from 'zod'

/** 색. `#RGB` · `#RRGGBB` · `#RRGGBBAA`. */
export const Color = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, '색은 #RGB · #RRGGBB · #RRGGBBAA')
  .describe('색. #RGB · #RRGGBB · #RRGGBBAA')

/** 정의·클래스·행동 이름. 영소문자로 시작, 영소문자·숫자·`_`, 40자까지. */
export const Id = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,39}$/, '영소문자로 시작 · 영소문자·숫자·_ 만 · 40자까지')

/** 사용자 특성 이름. 한글 등 모든 글자·숫자·`_`. */
export const PropName = z
  .string()
  .regex(/^[\p{L}_][\p{L}\p{N}_]{0,39}$/u, '특성 이름은 글자·_ 로 시작 · 글자·숫자·_ 만 · 40자까지')
  .describe('사용자 특성 이름. 정의에 없던 이름이면 새로 생긴다')

/** 사용자 특성 값. 글자·숫자·참거짓. */
export const PropValue = z.union([z.string().max(200), z.number(), z.boolean()])
export type PropValue = z.output<typeof PropValue>
