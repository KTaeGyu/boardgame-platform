import type { ObjectDef, ScreenAnchor } from '../schema/game.ts'

/** 화면에 고정한 것이면 그 자리, 테이블 위면 null (schema 와 따로 둔다 — 값 import 가 돌면 순환) */
export const screenAnchor = (def: ObjectDef): ScreenAnchor | null => (def.anchor === 'grid' ? null : def.anchor)
