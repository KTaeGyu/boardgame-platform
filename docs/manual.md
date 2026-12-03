# 게임 정의 설명서

> 자동 생성 — `npm run docs`. 손으로 고치지 않는다.
> 게임 하나 = `games/<id>.json` 하나. 만든 뒤 `npm run validate -- <id>` 로 검사한다.

## 큰 그림

- 테이블 위에는 **오브젝트만** 있다. 배경·보드·슬롯·카드·토큰이 모두 같은 틀이다.
- **정의**(틀, `objects[]`) 하나가 테이블에 `count` 개의 **배치**(실물)로 깔린다. 배치 이름은 `{id}-{번호}`.
- 좌표 단위는 **pt**. 테이블은 모든 사람에게 같은 크기다(기본 1920×1080).
- 사용자가 자유롭게 늘리는 자리: `props`(특성) · `classes`(분류) · `actions`(새 기능). 나머지 필드는 **모르는 키를 오류로** 본다(오타 방지).
- 기능은 **규칙**(`on`: 이벤트 → 조건 → 행동)과 **이름 붙은 행동**(`actions`)으로 만든다. 행동은 아래 내장 행동을 조합한다.
- 한 판 배치 합계는 2000개까지. call 이 서로 부르는 고리는 16단에서 멈춘다.

## 게임 (`games/*.json` 맨 바깥)

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `$schema` | string | 선택 | 편집기 자동완성용 스키마 경로. 무시된다 |
| `id` | string | 필수 | 게임 이름 (파일 이름과 같게) |
| `name` | string | 필수 | 사람이 읽는 게임 이름 |
| `table` | object | 기본 `{"w":1920,"h":1080}` | 공용 테이블 크기 pt. 모든 사람에게 같다. 가로 1920 이 기본, 판이 크면 세로를 늘린다 |
| `objects` | object[] | 필수 | 오브젝트 정의 목록 |

## 오브젝트 정의 (`objects[]`)

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `id` | string | 필수 | 게임 안에서 유일한 이름 |
| `name` | string | 선택 | 사람이 읽는 이름. {self.name} 으로 쓴다 |
| `classes` | string[] | 기본 `[]` | 분류. 규칙의 if.class 와 accepts 가 본다. 자유롭게 짓는다 (예: card, token, slot) |
| `count` | 정수 | 기본 `1` | 이 정의로 테이블에 깔리는 개수. 그림은 하나만 받는다 |
| `size` | object | 필수 | 크기 pt. 테이블 가로 1920pt 기준 — 카드는 120×168 안팎 |
| `faces` | object[] | 필수 | 면. 0번이 처음 보이는 면. 카드는 [앞, 뒤] |
| `layer` | 정수 | 기본 `0` | 클수록 위에 그린다. 권장: 배경 -100 · 보드·슬롯 0 · 카드 10 · 토큰 20 |
| `lock` | object | 기본 `{"move":false,"pick":false}` | 고정. 정의에 둔 값이 모든 배치의 기본이다 |
| `sticky` | boolean | 기본 `true` | true: 다른 오브젝트 위에 놓이면 거기 붙어 함께 움직이고 함께 돈다 (카드·토큰·마커). false: 겹쳐 보이기만 하고 아래가 움직여도 제자리 (테이블에 따로 노는 메모 등). 대부분 true |
| `accepts` | string[] | 선택 | 이 위에 놓일 수 있는 클래스. 생략하면 전부. 안 맞는 것은 이 아래 오브젝트에 놓인다 |
| `spawn` | object | 선택 | 처음 놓이는 자리. 생략하면 테이블 가운데 |
| `props` | { 이름: string \| number \| boolean } | 기본 `{}` | 사용자 특성. 이름·값 자유 (예: hp, cost, element). 배치마다 복사되고 set·add 행동으로 바뀐다 |
| `on` | object[] | 기본 `[]` | 이벤트 규칙 |
| `actions` | { 이름: object \| object \| object \| object \| object[] } | 기본 `{}` | 이름 붙은 행동 = 사용자가 만드는 새 기능. 다른 오브젝트가 call 로 부른다 (예: active) |

## 면 (`faces[]`)

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `draw` | object \| object \| object \| object \| object \| object[] | 필수 | 아래부터 위로 그린다 |

## 그리기 단위 (`faces[].draw[]`)

`shape` 값으로 갈린다.

### `rect` — 사각형

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `shape` | "rect" | 필수 |  |
| `x` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `y` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `w` | number | 선택 | 너비 pt. 생략하면 오브젝트 너비 |
| `h` | number | 선택 | 높이 pt. 생략하면 오브젝트 높이 |
| `fill` | string | 선택 | 채우기 색. 생략하면 비움 |
| `stroke` | string | 선택 | 테두리 색. 생략하면 테두리 없음 |
| `strokeWidth` | number | 선택 | 테두리 두께 pt |
| `radius` | number | 선택 | 모서리 둥글기 pt |

### `ellipse` — 타원 (상자에 꽉 차게)

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `shape` | "ellipse" | 필수 |  |
| `x` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `y` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `w` | number | 선택 | 너비 pt. 생략하면 오브젝트 너비 |
| `h` | number | 선택 | 높이 pt. 생략하면 오브젝트 높이 |
| `fill` | string | 선택 | 채우기 색. 생략하면 비움 |
| `stroke` | string | 선택 | 테두리 색. 생략하면 테두리 없음 |
| `strokeWidth` | number | 선택 | 테두리 두께 pt |

### `polygon` — 다각형

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `shape` | "polygon" | 필수 |  |
| `fill` | string | 선택 | 채우기 색. 생략하면 비움 |
| `stroke` | string | 선택 | 테두리 색. 생략하면 테두리 없음 |
| `strokeWidth` | number | 선택 | 테두리 두께 pt |
| `points` | number[] | 필수 | [x1,y1, x2,y2, …] 오브젝트 왼쪽 위 기준 pt. 마지막 점은 첫 점과 자동으로 이어진다 |

### `text` — 글자 (상자 안 세로 가운데)

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `shape` | "text" | 필수 |  |
| `x` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `y` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `w` | number | 선택 | 너비 pt. 생략하면 오브젝트 너비 |
| `h` | number | 선택 | 높이 pt. 생략하면 오브젝트 높이 |
| `text` | string | 필수 | 보일 글. {self.특성} 은 값으로 바뀐다 |
| `fontSize` | number | 기본 `16` | 글자 크기 pt |
| `color` | string | 기본 `"#000000"` | 색. #RGB · #RRGGBB · #RRGGBBAA |
| `align` | "left" \| "center" \| "right" | 기본 `"center"` |  |

### `image` — 이미지 (저장소 연결 전에는 회색 자리표시로 보인다)

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `shape` | "image" | 필수 |  |
| `x` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `y` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `w` | number | 선택 | 너비 pt. 생략하면 오브젝트 너비 |
| `h` | number | 선택 | 높이 pt. 생략하면 오브젝트 높이 |
| `asset` | string | 필수 | 올린 이미지의 해시 이름 |

### `pixel` — 픽셀아트 (확대해도 번지지 않는다)

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `shape` | "pixel" | 필수 |  |
| `x` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `y` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `w` | number | 선택 | 너비 pt. 생략하면 오브젝트 너비 |
| `h` | number | 선택 | 높이 pt. 생략하면 오브젝트 높이 |
| `palette` | string[] | 필수 | 팔레트. rows 의 글자 0-9a-f 가 이 배열의 번호다 |
| `rows` | string[] | 필수 | 도트를 한 줄씩. 글자 하나가 한 칸: 0-9a-f 는 palette 번호, "." 은 투명. 모든 줄 길이가 같아야 하고 64칸까지 |

## 규칙 (`on[]`)

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `event` | "drop" \| "click" | 필수 | drop: 다른 오브젝트가 이 위에 놓였다 · click: 이 오브젝트를 눌렀다(끌기는 아님) |
| `if` | object | 선택 | 조건. 생략하면 늘 실행 |
| `do` | object \| object \| object \| object \| object[] | 필수 | 차례로 실행할 행동 |

### 대상 (`target`)

$self: 이 규칙·행동을 가진 오브젝트 · $dropped: drop 규칙에서 이 위에 놓인 오브젝트 (drop 규칙 안에서만)

## 내장 행동 (`do`)

규칙의 `do` 와 `actions` 의 값에 쓴다.

### `log` — 기록 창에 한 줄 남긴다.

글 속 {self.특성}·{dropped.특성}·{self.name} 은 값으로 바뀐다.

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `do` | "log" | 필수 |  |
| `text` | string | 필수 | 남길 글 |

```json
{"do":"log","text":"{self.name} 사용 — 피해 {self.damage}"}
```

### `flip` — 대상의 면을 다음 면으로 넘긴다 (앞 ↔ 뒤).

면이 하나뿐인 오브젝트는 그대로다.

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `do` | "flip" | 필수 |  |
| `target` | "$self" \| "$dropped" | 기본 `"$self"` | $self: 이 규칙·행동을 가진 오브젝트 · $dropped: drop 규칙에서 이 위에 놓인 오브젝트 (drop 규칙 안에서만) |

```json
{"do":"flip","target":"$self"}
```

### `call` — 대상 오브젝트의 이름 붙은 행동(actions)을 실행한다.

실행되는 동안 $self 는 대상 오브젝트로 바뀐다. 서로 부르는 고리는 16단에서 멈춘다.

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `do` | "call" | 필수 |  |
| `target` | "$self" \| "$dropped" | 필수 | $self: 이 규칙·행동을 가진 오브젝트 · $dropped: drop 규칙에서 이 위에 놓인 오브젝트 (drop 규칙 안에서만) |
| `action` | string | 필수 | 대상 오브젝트 정의의 actions 이름 |

```json
{"do":"call","target":"$dropped","action":"active"}
```

### `set` — 대상의 사용자 특성 하나를 값으로 정한다.

없던 특성이면 새로 생긴다. 정의가 아닌 «그 배치 하나»만 바뀐다.

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `do` | "set" | 필수 |  |
| `target` | "$self" \| "$dropped" | 기본 `"$self"` | $self: 이 규칙·행동을 가진 오브젝트 · $dropped: drop 규칙에서 이 위에 놓인 오브젝트 (drop 규칙 안에서만) |
| `prop` | string | 필수 | 사용자 특성 이름. 정의에 없던 이름이면 새로 생긴다 |
| `value` | string \| number \| boolean | 필수 | 새 값 (글자·숫자·참거짓) |

```json
{"do":"set","target":"$self","prop":"used","value":true}
```

### `add` — 대상의 숫자 특성에 값을 더한다 (빼려면 음수).

특성이 없거나 숫자가 아니면 0 에서 시작한다.

| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `do` | "add" | 필수 |  |
| `target` | "$self" \| "$dropped" | 기본 `"$self"` | $self: 이 규칙·행동을 가진 오브젝트 · $dropped: drop 규칙에서 이 위에 놓인 오브젝트 (drop 규칙 안에서만) |
| `prop` | string | 필수 | 사용자 특성 이름. 정의에 없던 이름이면 새로 생긴다 |
| `amount` | number | 필수 | 더할 값 |

```json
{"do":"add","target":"$dropped","prop":"hp","amount":-3}
```
