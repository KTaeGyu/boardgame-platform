/**
 * 내장 오브젝트 등록부 — 보드게임에 흔히 있는 부품의 기본 정의.
 *
 * 게임 JSON 에서 `"extends": "<id>"` 로 가져다 쓰고 필요한 필드만 덮어쓴다 (`parse.ts` 의 `expandPrefabs`).
 * 각 항목의 summary·notes·uses 가 설명서로 나간다 — 새 내장 오브젝트도 그 셋을 꼭 채운다.
 *
 * 덮어쓰기 규칙: 객체 필드(size·lock·spawn·props·actions)는 겹쳐 합치고, 배열은 갈아 끼운다.
 * 단 `classes` 는 합집합, `on` 은 내장 규칙 뒤에 덧붙인다 — 내장 동작을 잃지 않게.
 */

/** 내장 오브젝트 하나 */
export type Prefab = {
  /** `extends` 에 쓰는 이름 */
  id: string
  /** 한 줄 설명 */
  summary: string
  /** 동작 · 덮어쓸 때 주의 */
  notes: string
  /** 그대로 쓰는 예 (게임 JSON 의 objects[] 한 칸) */
  uses: Record<string, unknown>
  /** 기본 정의 (id 제외) */
  def: Record<string, unknown>
}

const label = (text: string, y: number, color = '#f5f5f5') => ({ shape: 'text', text, y, h: 24, fontSize: 15, color })
const cardBack = { draw: [{ shape: 'rect', fill: '#3a1d4a', stroke: '#c9a8e0', strokeWidth: 3, radius: 8 }, { shape: 'text', text: '?', fontSize: 48, color: '#c9a8e0' }] }

export const PREFABS: Prefab[] = [
  {
    id: 'board',
    summary: '보드 — 게임판. 고정되어 있고 무엇이든 올려놓을 수 있다.',
    notes: '배경으로 깔 때는 lock.pick: true 로 바꾸면 누르기가 통과한다. 그림은 faces 를 갈아 끼운다.',
    uses: { id: 'main_board', extends: 'board', spawn: { x: 160, y: 40 } },
    def: {
      name: '보드',
      classes: ['board'],
      size: { w: 1600, h: 760 },
      faces: [{ draw: [{ shape: 'rect', fill: '#3b5e45', stroke: '#2a4232', strokeWidth: 6, radius: 16 }] }],
      layer: -50,
      lock: { move: true },
    },
  },
  {
    id: 'zone',
    summary: '자리 — 카드·말을 놓는 칸(슬롯). 테두리만 있고 고정.',
    notes: '놓였을 때 무엇을 할지는 on 에 drop 규칙으로 덧붙인다. 받을 것은 accepts 로 거른다.',
    uses: {
      id: 'play_slot',
      extends: 'zone',
      name: '카드 사용',
      spawn: { x: 890, y: 300 },
      on: [{ event: 'drop', if: { has: 'card', of: '$dropped' }, do: [{ do: 'call', target: '$dropped', action: 'active' }] }],
    },
    def: {
      name: '자리',
      classes: ['zone'],
      size: { w: 140, h: 196 },
      faces: [{ draw: [{ shape: 'rect', stroke: '#f5f5f5', strokeWidth: 3, radius: 10 }, label('{self.name}', -28)] }],
      lock: { move: true },
    },
  },
  {
    id: 'card',
    summary: '카드 — 앞·뒤 두 면. 카드끼리 겹치면 더미가 된다 (같은 면끼리만, 다르면 옆에 비켜 놓인다).',
    notes: '앞면은 faces[0] 을 갈아 끼운다. 뒷면(마지막 면)은 손패에서 남에게 보이는 면이다. 덱에서 시작하려면 spawn: {on: 덱 id, face: 1}. 뒤집기·돌리기·손패로 가져오기는 단축키(f·q·e·숫자).',
    uses: { id: 'fireball', extends: 'card', name: '파이어볼', count: 3, spawn: { on: 'deck', face: 1 } },
    def: {
      name: '카드',
      classes: ['card'],
      size: { w: 120, h: 168 },
      faces: [
        { draw: [{ shape: 'rect', fill: '#fffaf0', stroke: '#444444', strokeWidth: 2, radius: 8 }, { shape: 'text', text: '{self.name}', y: 8, h: 24, fontSize: 16 }] },
        cardBack,
      ],
      layer: 10,
    },
  },
  {
    id: 'deck',
    summary: '덱 — 카드 더미. 시작할 때 섞인다. 숫자키로 맨 위 n 장을 손패로, r 로 섞기, 우클릭 → 검색.',
    notes: '크기는 카드와 같게 둔다(기본 120×168). 비어도 자리로 남는다 — 저절로 생긴 더미(pile)와 다른 점. 덱째로 끌어 옮길 수 있고, 맨 위 카드를 끌면 그 카드만 빠진다.',
    uses: { id: 'deck', extends: 'deck', spawn: { x: 600, y: 300 } },
    def: {
      name: '덱',
      classes: ['deck', 'pile'],
      size: { w: 120, h: 168 },
      faces: [{ draw: [{ shape: 'rect', fill: '#00000022', stroke: '#c9a8e0', strokeWidth: 2, radius: 8 }, label('{self.name} · {self.#children}장', -28)] }],
      layer: 5,
      accepts: ['card'],
      layout: 'stack',
      on: [{ event: 'start', do: [{ do: 'shuffle', select: { on: '$self' } }] }],
    },
  },
  {
    id: 'discard',
    summary: '버림더미 — 쓴 카드를 앞면으로 쌓는 곳.',
    notes: '카드를 버리는 행동: {"do":"move","to":{"def":"<버림더미 id>"}}. 덱으로 되돌리기: gather.',
    uses: { id: 'discard', extends: 'discard', spawn: { x: 1170, y: 300 } },
    def: {
      name: '버림더미',
      classes: ['discard', 'pile'],
      size: { w: 120, h: 168 },
      faces: [{ draw: [{ shape: 'rect', fill: '#00000022', stroke: '#888888', strokeWidth: 2, radius: 8 }, label('{self.name} · {self.#children}장', -28)] }],
      layer: 5,
      lock: { move: true },
      accepts: ['card'],
      layout: 'stack',
    },
  },
  {
    id: 'hand',
    summary: '손패 — 플레이어마다 하나. 주인만 앞면을 보고, 남은 뒷면과 장수만 본다.',
    notes: '카드든 말이든 무엇이든 넣을 수 있다. 가로로 늘어놓고, 넘치면 겹친다. $hand 는 «행동한 사람의 손패»다. 3명 이상이면 spawn 자리를 다시 잡는다.',
    uses: { id: 'hand', extends: 'hand' },
    def: {
      name: '손패',
      classes: ['hand'],
      size: { w: 900, h: 200 },
      faces: [{ draw: [{ shape: 'rect', fill: '#00000040', stroke: '#ffffff55', strokeWidth: 2, radius: 12 }, label('P{self.#owner} 손패 · {self.#children}장', -28)] }],
      lock: { move: true },
      layout: 'row',
      privacy: 'owner',
      spawn: { x: 40, y: 860, arrange: 'row', perPlayer: true },
    },
  },
  {
    id: 'screen_hand',
    summary: '화면 손패 — 플레이어마다 하나, 화면 아래 가운데에 붙는다. 스크롤·확대와 상관없이 늘 보이고, 주인만 앞면을 본다.',
    notes:
      '테이블 위 손패(hand)와 같은 손패(class hand · $hand · 숫자키)인데 자리가 화면이다. 화면에는 내 것만 그린다 — 남의 손패는 안 보인다(장수는 게임이 그 사람 판 위에 {ownerHand.#children} 글자로). 카드를 끌어 아래 손패 위에 놓으면 들어가고(앞면으로), 손패에서 끌어 테이블에 놓으면 나온다. 폭이 모자라면 겹친다. 장수 제한은 max. 테이블 위 손패와 함께 쓰지 않는다.',
    uses: { id: 'hand', extends: 'screen_hand', max: 7 },
    def: {
      name: '손패',
      classes: ['hand'],
      size: { w: 1100, h: 200 },
      faces: [{ draw: [{ shape: 'rect', fill: '#0b1020cc', stroke: '#ffffff55', strokeWidth: 2, radius: 14 }, label('내 손패 · {self.#children}장', -28)] }],
      lock: { move: true },
      layout: 'row',
      privacy: 'owner',
      anchor: { bottom: 8 },
      layer: 50,
      spawn: { perPlayer: true },
    },
  },
  {
    id: 'bag',
    summary: '주머니 — 안이 아무에게도 안 보인다. 숫자키로 무작위 n 개를 내 손패로 꺼낸다.',
    notes: '타일·토큰 무작위 뽑기에. 넣는 것은 끌어다 놓기 또는 move.',
    uses: { id: 'tile_bag', extends: 'bag', spawn: { x: 1700, y: 300 } },
    def: {
      name: '주머니',
      classes: ['bag', 'pile'],
      size: { w: 130, h: 150 },
      faces: [{ draw: [{ shape: 'ellipse', fill: '#7a5230', stroke: '#4a3018', strokeWidth: 4 }, { shape: 'text', text: '{self.name}\n{self.#children}개', fontSize: 15, color: '#f5e6d0' }] }],
      layout: 'stack',
      privacy: 'hidden',
    },
  },
  {
    id: 'dice',
    summary: '주사위(정육면체 d6) — r 로 굴리고, 숫자키로 그 눈을 맞춘다. 값은 props.value.',
    notes: '다른 규칙에서 {"get":"value","of":{"def":"<주사위 id>"}} 로 읽는다. 정사면체는 dice_d4, 정십이면체는 dice_d12.',
    uses: { id: 'd6', extends: 'dice', spawn: { x: 100, y: 100 } },
    def: {
      name: '주사위',
      classes: ['dice'],
      size: { w: 64, h: 64 },
      faces: [{ draw: [{ shape: 'rect', fill: '#ffffff', stroke: '#222222', strokeWidth: 3, radius: 12 }, { shape: 'text', text: '{self.value}', fontSize: 30, color: '#222222' }] }],
      layer: 20,
      props: { value: 1, sides: 6 },
    },
  },
  {
    id: 'dice_d4',
    summary: '주사위(정사면체 d4) — 1~4. r 로 굴리고, 숫자키로 맞춘다.',
    notes: '값은 props.value.',
    uses: { id: 'd4', extends: 'dice_d4', spawn: { x: 100, y: 180 } },
    def: {
      name: 'd4',
      classes: ['dice'],
      size: { w: 70, h: 64 },
      faces: [{ draw: [{ shape: 'polygon', points: [35, 2, 68, 62, 2, 62], fill: '#ffe7a8', stroke: '#7a5a00', strokeWidth: 3 }, { shape: 'text', text: '{self.value}', y: 18, h: 44, fontSize: 24, color: '#4a3800' }] }],
      layer: 20,
      props: { value: 1, sides: 4 },
    },
  },
  {
    id: 'dice_d12',
    summary: '주사위(정십이면체 d12) — 1~12. r 로 굴리고, 숫자키로 맞춘다 (11·12 는 두 자리를 0.7초 안에).',
    notes: '값은 props.value.',
    uses: { id: 'd12', extends: 'dice_d12', spawn: { x: 100, y: 260 } },
    def: {
      name: 'd12',
      classes: ['dice'],
      size: { w: 70, h: 68 },
      faces: [{ draw: [{ shape: 'polygon', points: [35, 2, 68, 26, 56, 66, 14, 66, 2, 26], fill: '#d9c8ff', stroke: '#4b2e8a', strokeWidth: 3 }, { shape: 'text', text: '{self.value}', y: 12, h: 50, fontSize: 24, color: '#2a1659' }] }],
      layer: 20,
      props: { value: 1, sides: 12 },
    },
  },
  {
    id: 'coin',
    summary: '동전 — r 로 던져 앞(0)·뒤(1) 중 하나, f 로 뒤집기.',
    notes: '결과는 {"field":"face"} 로 읽는다.',
    uses: { id: 'coin', extends: 'coin', spawn: { x: 200, y: 100 } },
    def: {
      name: '동전',
      classes: ['coin'],
      size: { w: 56, h: 56 },
      faces: [
        { draw: [{ shape: 'ellipse', fill: '#e6b422', stroke: '#6b5210', strokeWidth: 3 }, { shape: 'text', text: '앞', fontSize: 20, color: '#4a3800' }] },
        { draw: [{ shape: 'ellipse', fill: '#c0c0c0', stroke: '#555555', strokeWidth: 3 }, { shape: 'text', text: '뒤', fontSize: 20, color: '#333333' }] },
      ],
      layer: 20,
    },
  },
  {
    id: 'token',
    summary: '말·토큰 — 동그란 말. 놓인 곳에 붙어 함께 움직인다.',
    notes: '색은 faces 의 fill 을 바꾼다. 플레이어 말이면 owner 를 정한다(setOwner 또는 spawn.perPlayer).',
    uses: { id: 'pawn', extends: 'token', count: 4, spawn: { x: 300, y: 600, arrange: 'row' } },
    def: {
      name: '말',
      classes: ['token'],
      size: { w: 44, h: 44 },
      faces: [{ draw: [{ shape: 'ellipse', fill: '#d9443a', stroke: '#6e1a14', strokeWidth: 3 }] }],
      layer: 20,
    },
  },
  {
    id: 'counter',
    summary: '카운터 — 숫자 하나를 보이는 칸. 누르면 step 만큼 더한다.',
    notes: '체력·점수·자원에. 값은 props.value, 한 번에 더할 값은 props.step (빼려면 음수).',
    uses: { id: 'score', extends: 'counter', name: '점수', spawn: { x: 1700, y: 40 } },
    def: {
      name: '카운터',
      classes: ['counter'],
      size: { w: 100, h: 60 },
      faces: [{ draw: [{ shape: 'rect', fill: '#1e1e1e', stroke: '#888888', strokeWidth: 2, radius: 8 }, { shape: 'text', text: '{self.name}', y: 2, h: 20, fontSize: 12, color: '#aaaaaa' }, { shape: 'text', text: '{self.value}', y: 18, h: 40, fontSize: 26, color: '#ffffff' }] }],
      layer: 20,
      props: { value: 0, step: 1 },
      on: [{ event: 'click', do: [{ do: 'add', prop: 'value', amount: { get: 'step' } }] }],
    },
  },
  {
    id: 'end_turn_button',
    summary: '턴 종료 버튼 — 누르면 차례를 넘긴다. 자기 차례가 아니면 무시한다.',
    notes: '차례와 상관없이 넘기려면 on 을 덧붙이지 말고 새 정의로 만든다.',
    uses: { id: 'end_turn', extends: 'end_turn_button' },
    def: {
      name: '턴 종료',
      classes: ['button'],
      size: { w: 160, h: 56 },
      faces: [{ draw: [{ shape: 'rect', fill: '#3b82f6', radius: 10 }, { shape: 'text', text: '{self.name}', fontSize: 18, color: '#ffffff' }] }],
      layer: 30,
      lock: { move: true },
      // 화면 오른쪽 위에 고정 — 테이블을 옮기거나 확대해도 늘 보인다
      anchor: { top: 10, right: 12 },
      on: [
        {
          event: 'click',
          if: { op: '==', args: [{ field: 'actor', of: '$game' }, { field: 'turn', of: '$game' }] },
          do: [{ do: 'endTurn' }],
        },
      ],
    },
  },
  {
    id: 'turn_indicator',
    summary: '차례 표시 — 라운드와 지금 차례인 플레이어를 보인다.',
    notes: '글을 바꾸려면 faces 의 text 를 고친다 ({game.#round} · {game.#turn} · {game.<변수>}).',
    uses: { id: 'turn_info', extends: 'turn_indicator' },
    def: {
      name: '차례',
      classes: ['indicator'],
      size: { w: 280, h: 44 },
      faces: [{ draw: [{ shape: 'rect', fill: '#000000aa', radius: 8 }, { shape: 'text', text: '라운드 {game.#round} · P{game.#turn} 차례', fontSize: 18, color: '#ffffff' }] }],
      layer: 30,
      lock: { move: true },
      // 화면 왼쪽 위, 방 시점 버튼 아래에 고정
      anchor: { top: 56, left: 12 },
    },
  },
  {
    id: 'player_mat',
    summary: '개인판 — 플레이어마다 하나씩 앞에 놓는 판. 모두에게 보인다.',
    notes: '숨기고 싶은 것은 손패(hand)에 둔다. 자리는 spawn 으로 다시 잡는다.',
    uses: { id: 'mat', extends: 'player_mat' },
    def: {
      name: '개인판',
      classes: ['mat'],
      size: { w: 600, h: 260 },
      faces: [{ draw: [{ shape: 'rect', fill: '#2b3a4a', stroke: '#4d6680', strokeWidth: 3, radius: 14 }, label('P{self.#owner} {self.name}', 6)] }],
      layer: -40,
      lock: { move: true },
      spawn: { x: 40, y: 560, arrange: 'row', perPlayer: true },
    },
  },
  {
    id: 'note',
    summary: '메모 — 테이블에 붙이는 쪽지. 아래가 움직여도 따라가지 않는다.',
    notes: '글은 props.text 를 바꾼다.',
    uses: { id: 'rule_note', extends: 'note', props: { text: '카드를 슬롯에 놓으면 발동' }, spawn: { x: 1500, y: 300 } },
    def: {
      name: '메모',
      classes: ['note'],
      size: { w: 160, h: 90 },
      faces: [{ draw: [{ shape: 'rect', fill: '#fff59d' }, { shape: 'text', text: '{self.text}', fontSize: 13, color: '#5d4f00' }] }],
      layer: 30,
      sticky: false,
      props: { text: '메모' },
    },
  },
  {
    id: 'pile',
    summary: '더미 — 카드끼리 겹치면 엔진이 저절로 만든다. 한 장 이하가 되면 저절로 풀린다.',
    notes: '직접 쓸 일은 없다. 모든 게임에 id "pile" 로 들어가 있으니 그 id 는 쓰지 않는다. 자리를 두고 싶으면 deck 을 쓴다.',
    uses: { id: 'pile', extends: 'pile', count: 0 },
    def: {
      name: '더미',
      classes: ['pile'],
      size: { w: 120, h: 168 },
      faces: [{ draw: [{ shape: 'rect', fill: '#00000001' }, label('{self.#children}장', -24, '#dddddd')] }],
      layer: 10,
      accepts: ['card'],
      layout: 'stack',
    },
  },
]

/** 사람이 메뉴로 만들지 않는 것 (엔진 내부용) */
export const INTERNAL_PREFABS = new Set(['pile'])

export const PREFAB_IDS = PREFABS.map((p) => p.id) as [string, ...string[]]
const BY_ID = new Map(PREFABS.map((p) => [p.id, p]))

const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function merge(base: Record<string, unknown>, over: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = structuredClone(base)
  for (const [k, v] of Object.entries(over)) {
    if (k === 'classes' && Array.isArray(v) && Array.isArray(out.classes)) out.classes = [...new Set([...(out.classes as unknown[]), ...v])]
    else if (k === 'on' && Array.isArray(v) && Array.isArray(out.on)) out.on = [...(out.on as unknown[]), ...v]
    else if (isPlain(v) && isPlain(out[k])) out[k] = merge(out[k] as Record<string, unknown>, v)
    else out[k] = v
  }
  return out
}

/**
 * `extends` 가 있는 오브젝트를 내장 정의와 합쳐 펼친다. 모르는 이름은 그대로 두어 검사가 잡게 한다.
 * 입력은 검사 전 JSON 이라 모양을 믿지 않는다.
 */
export function expandPrefabs(raw: unknown): unknown {
  if (!isPlain(raw) || !Array.isArray(raw.objects)) return raw
  return {
    ...raw,
    objects: raw.objects.map((o: unknown) => {
      if (!isPlain(o) || typeof o.extends !== 'string') return o
      const p = BY_ID.get(o.extends)
      if (!p) return o
      const rest = { ...o }
      delete rest.extends
      return merge(p.def, rest)
    }),
  }
}
