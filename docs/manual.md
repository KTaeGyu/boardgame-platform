# 게임 정의 설명서
> 자동 생성 — `npm run docs`. 손으로 고치지 않는다.
> 게임 하나 = `games/<id>.json` 하나. 만든 뒤 `npm run validate -- <id>` 로 검사한다.
## 큰 그림
- 테이블 위에는 **오브젝트만** 있다. 배경·보드·슬롯·카드·토큰·버튼이 모두 같은 틀이다.
- **정의**(틀, `objects[]`) 하나가 테이블에 `count` 개의 **배치**(실물)로 깔린다. 배치 이름은 `{id}-{번호}`.
- 흔한 부품은 **내장 오브젝트**를 `"extends"` 로 가져다 쓰고 필요한 것만 덮어쓴다 (아래 목록).
- 좌표 단위는 **pt**. 테이블은 모든 사람에게 같은 크기다(기본 1920×1080). `size` 상자는 그려지지 않고 보이는 것은 `faces` 뿐이다.
- 그릇 오브젝트는 위에 붙은 것을 `layout` 으로 늘어놓고, `privacy` 로 누가 볼지 정한다 (손패·주머니).
- 사용자가 자유롭게 늘리는 자리: `props`(특성) · `classes`(분류) · `actions`(새 기능) · `vars`(게임 변수) · 사용자 정의 이벤트. 나머지 필드는 **모르는 키를 오류로** 본다(오타 방지).
- 기능은 **규칙**(`on`: 이벤트 → 조건 → 행동)과 **이름 붙은 행동**(`actions`)으로 만든다. 행동은 아래 내장 행동을 조합한다.
- 한도: 배치 합계 2000 · call·emit 깊이 16 · 이벤트 하나의 행동 수 10000.
- 난수(주사위·섞기)는 상태에 든 씨앗으로 만든다 — 같은 상태와 같은 이벤트면 어느 화면에서나 같은 결과다.

## 게임 (맨 바깥)
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `$schema` | string | 선택 | 편집기 자동완성용 스키마 경로. 무시된다 |
| `id` | string | 필수 | 게임 이름 (파일 이름과 같게) |
| `name` | string | 필수 | 사람이 읽는 게임 이름 |
| `players` | 정수 | 기본 `1` | 플레이어 수 |
| `table` | object | 기본 `{"w":1920,"h":1080,"grid":40}` | 공용 테이블 크기 pt. 모든 사람에게 같다. 가로는 1920 고정, 세로는 자유 — 격자도 같은 크기로 그어진다 |
| `vars` | { 이름: string \| number \| boolean } | 기본 `{}` | 게임 변수 첫 값. $game 으로 읽고 바꾼다 (예: 점수, 단계) |
`objects`: 오브젝트 정의 목록 (아래).

## 오브젝트 정의 (`objects[]`)
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `id` | string | 필수 | 게임 안에서 유일한 이름 |
| `name` | string | 선택 | 사람이 읽는 이름. {self.name} 으로 쓴다 |
| `classes` | string[] | 기본 `[]` | 분류. 조건의 has·select 의 class·accepts 가 본다. 자유롭게 짓는다 (예: card, token). hand 는 $hand 가 찾는 이름 |
| `count` | 정수 | 기본 `1` | 이 정의로 테이블에 깔리는 개수 (perPlayer 면 플레이어마다). 0 이면 정의만 두고 나중에 spawn 으로 만든다. 그림은 하나만 받는다 |
| `size` | object | 필수 | 크기 pt. 테이블 가로 1920pt 기준 — 카드는 120×168 안팎. 화면에 그려지지 않는 틀이고 보이는 것은 faces 뿐 |
| `faces` | object[] | 필수 | 면. 0번이 처음 보이는 면. 카드는 [앞, 뒤] — 남에게 숨길 때는 «마지막 면»을 보인다 |
| `layer` | 정수 | 기본 `0` | 클수록 위에 그린다. 권장: 배경 -100 · 보드 -50 · 그릇·슬롯 0 · 카드 10 · 토큰 20 · 버튼 30 |
| `lock` | object | 기본 `{"move":false,"pick":false}` | 고정. 정의에 둔 값이 모든 배치의 기본이다 (배치 하나만은 lock 행동으로) |
| `editable` | boolean | 기본 `true` | 플레이어가 고칠 수 있나. false 면 고르기·옮기기·뒤집기·돌리기·고정·숨기기·지우기·숫자 같은 손 명령이 안 먹고 누르기(click 규칙)만 된다. 관리자(admin)만 쓴다(방 메뉴 등) — 개발자(dev)의 게임 파일에서는 false 로 둘 수 없다 |
| `anchor` | "grid" \| object | 기본 `"grid"` | 어디에 붙나. "grid": 테이블 위 — 스크롤·확대를 따라가고 놓으면 격자에 맞춘다 (대부분). { top, right, bottom, left, x, y }: 화면에 고정 — 스크롤·확대와 상관없이 그 자리 (메뉴·점수판). 예) { top: 10 } 위 가운데 · { bottom: 0, right: 12 } 오른쪽 아래 · { top: 10, x: -80 } 위 가운데에서 왼쪽으로. pt 는 화면 너비에 맞춰 함께 커지고 작아진다. spawn 의 x·y 는 안 쓴다. 아직 끌어 옮길 수 없고, 다른 것이 놓일 자리로도 잡히지 않는다 |
| `hit` | "auto" \| "box" | 기본 `"auto"` | 누르기·놓기가 걸리는 범위. auto: 지금 면의 첫 그리기 단위 모양대로 — ellipse 는 타원, polygon 은 다각형, pixel 은 칠한 칸만(투명 칸은 아래로 통과), rect·text·image 는 오브젝트 네모. box: 늘 오브젝트 네모. 모양이 작거나 가늘어 누르기 힘들면 box |
| `sticky` | boolean | 기본 `true` | true: 다른 오브젝트 위에 놓이면 거기 붙어 함께 움직이고 함께 돈다 (카드·토큰·마커). false: 겹쳐 보이기만 하고 아래가 움직여도 제자리 (테이블에 따로 노는 메모 등). 대부분 true |
| `accepts` | string[] | 선택 | 이 위에 놓일 수 있는 클래스. 생략하면 전부. 안 맞는 것은 이 아래 오브젝트에 놓인다 |
| `max` | 정수 | 선택 | 이 위에 바로 붙을 수 있는 개수. 생략하면 끝없음. 다 차면 놓을 자리로 안 잡히고 이 아래 오브젝트에 놓인다 — 한 칸에 하나(max: 1)인 자리·끼우는 판에 |
| `layout` | "free" \| "stack" \| "row" | 기본 `"free"` | 그릇일 때 위에 붙은 것의 자리: free 놓인 그대로 · stack 가운데에 쌓기(덱) · row 가로로 늘어놓기(손패) |
| `privacy` | "public" \| "owner" \| "hidden" | 기본 `"public"` | 그릇일 때 위에 붙은 것을 누가 보나: public 모두 · owner 주인만 앞면, 남은 마지막 면(뒷면)만 보고 못 만짐(손패) · hidden 아무도 못 봄(주머니) |
| `spawn` | object | 선택 | 처음 놓이는 자리. 생략하면 테이블 가운데 |
| `props` | { 이름: string \| number \| boolean } | 기본 `{}` | 사용자 특성. 이름·값 자유 (예: hp, cost, 속성). 배치마다 복사되고 set·add 행동으로 바뀐다 |
| `on` | object[] | 기본 `[]` | 이벤트 규칙 |
| `actions` | { 이름: Action[] } | 기본 `{}` | 이름 붙은 행동 = 사용자가 만드는 새 기능. call 로 부른다 (예: active) |
`extends`: 내장 오브젝트 이름. 그러면 id 말고는 생략할 수 있고, 준 필드만 덮어쓴다. 객체 필드는 겹쳐 합치고 배열은 갈아 끼우되 `classes` 는 합치고 `on` 은 내장 규칙 뒤에 덧붙인다.

## 내장 오브젝트 (`extends`)

### `board` — 보드 — 게임판. 고정되어 있고 무엇이든 올려놓을 수 있다.
배경으로 깔 때는 lock.pick: true 로 바꾸면 누르기가 통과한다. 그림은 faces 를 갈아 끼운다.
```json
{"id":"main_board","extends":"board","spawn":{"x":160,"y":40}}
```

### `zone` — 자리 — 카드·말을 놓는 칸(슬롯). 테두리만 있고 고정.
놓였을 때 무엇을 할지는 on 에 drop 규칙으로 덧붙인다. 받을 것은 accepts 로 거른다.
```json
{"id":"play_slot","extends":"zone","name":"카드 사용","spawn":{"x":890,"y":300},"on":[{"event":"drop","if":{"has":"card","of":"$dropped"},"do":[{"do":"call","target":"$dropped","action":"active"}]}]}
```

### `card` — 카드 — 앞·뒤 두 면. 카드끼리 겹치면 더미가 된다 (같은 면끼리만, 다르면 옆에 비켜 놓인다).
앞면은 faces[0] 을 갈아 끼운다. 뒷면(마지막 면)은 손패에서 남에게 보이는 면이다. 덱에서 시작하려면 spawn: {on: 덱 id, face: 1}. 뒤집기·돌리기·손패로 가져오기는 단축키(f·q·e·숫자).
```json
{"id":"fireball","extends":"card","name":"파이어볼","count":3,"spawn":{"on":"deck","face":1}}
```

### `deck` — 덱 — 카드 더미. 시작할 때 섞인다. 숫자키로 맨 위 n 장을 손패로, r 로 섞기, 우클릭 → 검색.
크기는 카드와 같게 둔다(기본 120×168). 비어도 자리로 남는다 — 저절로 생긴 더미(pile)와 다른 점. 덱째로 끌어 옮길 수 있고, 맨 위 카드를 끌면 그 카드만 빠진다.
```json
{"id":"deck","extends":"deck","spawn":{"x":600,"y":300}}
```

### `discard` — 버림더미 — 쓴 카드를 앞면으로 쌓는 곳.
카드를 버리는 행동: {"do":"move","to":{"def":"<버림더미 id>"}}. 덱으로 되돌리기: gather.
```json
{"id":"discard","extends":"discard","spawn":{"x":1170,"y":300}}
```

### `hand` — 손패 — 플레이어마다 하나. 주인만 앞면을 보고, 남은 뒷면과 장수만 본다.
카드든 말이든 무엇이든 넣을 수 있다. 가로로 늘어놓고, 넘치면 겹친다. $hand 는 «행동한 사람의 손패»다. 3명 이상이면 spawn 자리를 다시 잡는다.
```json
{"id":"hand","extends":"hand"}
```

### `screen_hand` — 화면 손패 — 플레이어마다 하나, 화면 아래 가운데에 붙는다. 스크롤·확대와 상관없이 늘 보이고, 주인만 앞면을 본다.
테이블 위 손패(hand)와 같은 손패(class hand · $hand · 숫자키)인데 자리가 화면이다. 화면에는 내 것만 그린다 — 남의 손패는 안 보인다(장수는 게임이 그 사람 판 위에 {ownerHand.#children} 글자로). 카드를 끌어 아래 손패 위에 놓으면 들어가고(앞면으로), 손패에서 끌어 테이블에 놓으면 나온다. 폭이 모자라면 겹친다. 장수 제한은 max. 테이블 위 손패와 함께 쓰지 않는다.
```json
{"id":"hand","extends":"screen_hand","max":7}
```

### `bag` — 주머니 — 안이 아무에게도 안 보인다. 숫자키로 무작위 n 개를 내 손패로 꺼낸다.
타일·토큰 무작위 뽑기에. 넣는 것은 끌어다 놓기 또는 move.
```json
{"id":"tile_bag","extends":"bag","spawn":{"x":1700,"y":300}}
```

### `dice` — 주사위(정육면체 d6) — r 로 굴리고, 숫자키로 그 눈을 맞춘다. 값은 props.value.
다른 규칙에서 {"get":"value","of":{"def":"<주사위 id>"}} 로 읽는다. 정사면체는 dice_d4, 정십이면체는 dice_d12.
```json
{"id":"d6","extends":"dice","spawn":{"x":100,"y":100}}
```

### `dice_d4` — 주사위(정사면체 d4) — 1~4. r 로 굴리고, 숫자키로 맞춘다.
값은 props.value.
```json
{"id":"d4","extends":"dice_d4","spawn":{"x":100,"y":180}}
```

### `dice_d12` — 주사위(정십이면체 d12) — 1~12. r 로 굴리고, 숫자키로 맞춘다 (11·12 는 두 자리를 0.7초 안에).
값은 props.value.
```json
{"id":"d12","extends":"dice_d12","spawn":{"x":100,"y":260}}
```

### `coin` — 동전 — r 로 던져 앞(0)·뒤(1) 중 하나, f 로 뒤집기.
결과는 {"field":"face"} 로 읽는다.
```json
{"id":"coin","extends":"coin","spawn":{"x":200,"y":100}}
```

### `token` — 말·토큰 — 동그란 말. 놓인 곳에 붙어 함께 움직인다.
색은 faces 의 fill 을 바꾼다. 플레이어 말이면 owner 를 정한다(setOwner 또는 spawn.perPlayer).
```json
{"id":"pawn","extends":"token","count":4,"spawn":{"x":300,"y":600,"arrange":"row"}}
```

### `counter` — 카운터 — 숫자 하나를 보이는 칸. 누르면 step 만큼 더한다.
체력·점수·자원에. 값은 props.value, 한 번에 더할 값은 props.step (빼려면 음수).
```json
{"id":"score","extends":"counter","name":"점수","spawn":{"x":1700,"y":40}}
```

### `end_turn_button` — 턴 종료 버튼 — 누르면 차례를 넘긴다. 자기 차례가 아니면 무시한다.
차례와 상관없이 넘기려면 on 을 덧붙이지 말고 새 정의로 만든다.
```json
{"id":"end_turn","extends":"end_turn_button"}
```

### `turn_indicator` — 차례 표시 — 라운드와 지금 차례인 플레이어를 보인다.
글을 바꾸려면 faces 의 text 를 고친다 ({game.#round} · {game.#turn} · {game.<변수>}).
```json
{"id":"turn_info","extends":"turn_indicator"}
```

### `player_mat` — 개인판 — 플레이어마다 하나씩 앞에 놓는 판. 모두에게 보인다.
숨기고 싶은 것은 손패(hand)에 둔다. 자리는 spawn 으로 다시 잡는다.
```json
{"id":"mat","extends":"player_mat"}
```

### `note` — 메모 — 테이블에 붙이는 쪽지. 아래가 움직여도 따라가지 않는다.
글은 props.text 를 바꾼다.
```json
{"id":"rule_note","extends":"note","props":{"text":"카드를 슬롯에 놓으면 발동"},"spawn":{"x":1500,"y":300}}
```

### `pile` — 더미 — 카드끼리 겹치면 엔진이 저절로 만든다. 한 장 이하가 되면 저절로 풀린다.
직접 쓸 일은 없다. 모든 게임에 id "pile" 로 들어가 있으니 그 id 는 쓰지 않는다. 자리를 두고 싶으면 deck 을 쓴다.
```json
{"id":"pile","extends":"pile","count":0}
```

## 면 (`faces[]`)
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `draw` | object \| object \| object \| object \| object \| object \| object \| object[] | 필수 | 아래부터 위로 그린다 |

## 그리기 단위 (`faces[].draw[]`)
`shape` 값으로 갈린다. text 의 글에는 아래 «글 채우기»를 쓸 수 있다.

### `rect` — 사각형
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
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
| `fill` | string | 선택 | 채우기 색. 생략하면 비움 |
| `stroke` | string | 선택 | 테두리 색. 생략하면 테두리 없음 |
| `strokeWidth` | number | 선택 | 테두리 두께 pt |
| `points` | number[] | 필수 | [x1,y1, x2,y2, …] 오브젝트 왼쪽 위 기준 pt. 마지막 점은 첫 점과 자동으로 이어진다 |

### `path` — 자유 모양 (SVG 경로). 곡선·구멍·들쭉날쭉한 가장자리를 그린다. 칠하기는 짝홀 규칙 — 하위 경로(M) 안에 든 하위 경로는 구멍이 된다. 첫 그리기 단위면 누르기·놓기도 이 모양대로(구멍은 통과)
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `fill` | string | 선택 | 채우기 색. 생략하면 비움 |
| `stroke` | string | 선택 | 테두리 색. 생략하면 테두리 없음 |
| `strokeWidth` | number | 선택 | 테두리 두께 pt |
| `d` | string | 필수 | SVG 경로 글 (M·L·H·V·C·S·Q·T·A·Z, 소문자는 상대 좌표). 오브젝트 왼쪽 위 기준 pt |

### `ring` — 고리·고리 조각·부채꼴 — 도는 원판과 그 칸을 그릴 때. 첫 그리기 단위면 누르기·놓기도 이 모양대로(가운데 구멍은 통과)
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `fill` | string | 선택 | 채우기 색. 생략하면 비움 |
| `stroke` | string | 선택 | 테두리 색. 생략하면 테두리 없음 |
| `strokeWidth` | number | 선택 | 테두리 두께 pt |
| `cx` | number | 선택 | 중심 x pt. 생략하면 오브젝트 가운데 |
| `cy` | number | 선택 | 중심 y pt. 생략하면 오브젝트 가운데 |
| `r` | number | 선택 | 바깥 반지름 pt. 생략하면 오브젝트 짧은 변의 절반 |
| `inner` | number | 기본 `0` | 안쪽 반지름 pt — 0 이면 가운데가 찬 원·부채꼴 |
| `from` | number | 기본 `0` | 시작 각도 — 12시가 0, 시계방향 도 |
| `to` | number | 기본 `360` | 끝 각도 — from 보다 크게. from+360 이상이면 한 바퀴 |

### `text` — 글자 (상자 안 세로 가운데)
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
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
| `x` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `y` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `w` | number | 선택 | 너비 pt. 생략하면 오브젝트 너비 |
| `h` | number | 선택 | 높이 pt. 생략하면 오브젝트 높이 |
| `asset` | string | 필수 | 올린 이미지의 해시 이름 |

### `pixel` — 픽셀아트 (확대해도 번지지 않는다)
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `x` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `y` | number | 선택 | 오브젝트 왼쪽 위 기준 pt. 생략하면 0 |
| `w` | number | 선택 | 너비 pt. 생략하면 오브젝트 너비 |
| `h` | number | 선택 | 높이 pt. 생략하면 오브젝트 높이 |
| `palette` | string[] | 필수 | 팔레트. rows 의 글자 0-9a-f 가 이 배열의 번호다 |
| `rows` | string[] | 필수 | 도트를 한 줄씩. 글자 하나가 한 칸: 0-9a-f 는 palette 번호, "." 은 투명. 모든 줄 길이가 같아야 하고 64칸까지 |

## 규칙 (`on[]`)
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `event` | string | 필수 | 이벤트 이름 — 내장(click·drop·land·start·spawn·turn_start·turn_end) 또는 emit 으로 보내는 사용자 정의 이름 |
| `if` | Expr | 선택 | 조건. 생략하면 늘 실행. 예: {"has": "card", "of": "$dropped"} |
| `do` | Action[] | 필수 | 차례로 실행할 행동 |

### 이벤트
| 이름 | 언제 |
|---|---|
| `click` | 이 오브젝트를 눌렀다 (끌기는 아님) |
| `drop` | 다른 오브젝트가 이 위에 놓였다 ($dropped) |
| `land` | 이 오브젝트가 어딘가에 놓였다 ($target = 바닥, 테이블이면 없음) |
| `start` | 게임이 시작됐다 (모든 오브젝트에 한 번) |
| `spawn` | spawn 행동으로 이 오브젝트가 막 만들어졌다 |
| `turn_start` | 누군가의 차례가 시작됐다 (모든 오브젝트에) |
| `turn_end` | 누군가의 차례가 끝났다 (모든 오브젝트에) |
그 밖의 이름은 사용자 정의 이벤트 — `emit` 행동으로 보낸다. 받는 쪽에서 `$source` 가 보낸 오브젝트다.

## 대상 (`target` 등)
기호 하나, 또는 `{"def": 정의 id}` (그 정의의 첫 배치) · `{"iid": 배치 이름}` · `{"first": 고르기}`.
| 기호 | 뜻 |
|---|---|
| `$self` | 이 규칙·행동을 가진 오브젝트 |
| `$dropped` | drop 규칙에서, 이 위에 놓인 오브젝트 |
| `$target` | land 규칙에서, 내가 놓인 바닥 오브젝트 (테이블에 놓였으면 없음) |
| `$source` | 사용자 정의 이벤트 규칙에서, emit 한 오브젝트 |
| `$parent` | 내가 붙어 있는 바닥 오브젝트 (없으면 없음) |
| `$it` | forEach 안에서 지금 차례의 오브젝트 · select 의 where 안에서 검사 중인 오브젝트 |
| `$spawned` | 방금 spawn 으로 만든 오브젝트 (여럿이면 마지막) |
| `$hand` | 이벤트를 일으킨 사람(행동한 사람)의 손패 — classes 에 hand 가 있고 owner 가 그 사람인 오브젝트 |
| `$ownerHand` | 이 오브젝트 주인(owner)의 손패 — 개인보드에 남의 손패 장수를 띄울 때 `{ownerHand.#children}` (주인이 없으면 없음) |
| `$game` | 게임 전체. set·add·unset·toggle 로 게임 변수를, field 로 turn·round·players·actor 를 읽는다 |

## 고르기 (`select` 등)
조건을 모두 만족하는 오브젝트들. 기본 순서는 그리는 순서(아래부터).
| 필드 | 뜻 |
|---|---|
| def | 이 정의의 배치만 |
| class | 이 클래스를 가진 것만 |
| on | 이 대상 바로 위에 붙은 것만 (예: 덱 위 카드 = {"on": "$self"}) |
| owner | 주인이 이 번호인 것만 |
| where | 조건이 참인 것만 — 안에서 $it 이 검사 중인 오브젝트 |
| order | bottom(기본) · top · random |
| limit | 최대 개수 |

## 값 (`Expr`)
그냥 값(숫자·글·참거짓)이거나 아래 객체 하나. 조건(if·cond·where)도 값이다 — 0·빈 글·false 만 거짓.
| 모양 | 뜻 |
|---|---|
| {"get": 특성, "of": 대상} | 사용자 특성 (of 생략 = $self, of: "$game" = 게임 변수). 없으면 0 |
| {"field": 칸, "of": 대상} | 내장 칸 (아래 표) |
| {"var": 이름} | let 으로 만든 지역 변수 |
| {"op": 연산, "args": [값…]} | 계산 (아래 표) |
| {"count": 고르기} | 개수 |
| {"sum": 특성, "over": 고르기} | 특성 합 |
| {"random": {"min": 값, "max": 값}} | min 이상 max 이하 정수 |
| {"has": 클래스, "of": 대상} | 그 클래스를 가졌나 |
| {"exists": 대상} | 대상이 있나 |
### 연산
| 묶음 | 연산 |
|---|---|
| arithmetic | + - * / % min max — 숫자 (0으로 나누면 0). abs floor ceil round — 인자 하나 |
| compare | == != < <= > >= — 인자 둘, 참거짓 |
| logic | and or — 인자 여럿 · not — 하나 · if — [조건, 참일 때, 거짓일 때] |
| text | concat — 글자로 이어 붙인다 |
### 내장 칸 (`field`)
| 칸 | 뜻 |
|---|---|
| `face` | 보이는 면 번호 (0부터) |
| `owner` | 주인 플레이어 번호 (1부터, 없으면 0) |
| `x` | 부모 기준 x pt |
| `y` | 부모 기준 y pt |
| `rot` | 부모 기준 회전(도) |
| `def` | 정의 id |
| `iid` | 배치 이름 |
| `name` | 정의의 name (없으면 id) |
| `children` | 바로 위에 붙은 오브젝트 수 |
| `parent` | 붙어 있는 바닥의 iid (없으면 빈 글) |
| `hidden` | 숨김 여부 |
| `turn` | [$game] 지금 차례인 플레이어 번호 (1부터) |
| `round` | [$game] 라운드 (1부터, 모두 한 번씩 하면 +1) |
| `players` | [$game] 플레이어 수 |
| `actor` | [$game] 이 이벤트를 일으킨 플레이어 번호 (없으면 0) |

## 글 채우기
`text` 그리기 단위와 `log`·`endGame` 의 글 속 `{누구.무엇}` 은 값으로 바뀐다.
| 쓰기 | 뜻 |
|---|---|
| {self.hp} | 사용자 특성 (누구: self · dropped · target · source · parent · it · spawned · hand) |
| {self.name} | 이름 |
| {self.#children} | 내장 칸 — # 를 붙인다 |
| {game.kills} | 게임 변수 |
| {game.#turn} | 게임 내장 칸 (turn · round · players · actor) |
| {var.i} | 지역 변수 |

## 내장 행동 (`do`)
규칙의 `do` 와 `actions` 의 값에 쓴다. 대상(target)을 생략하면 대개 $self.

### 흐름

#### `if` — 조건이 참이면 then, 아니면 else 를 실행한다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `cond` | Expr | 필수 | 조건 |
| `then` | Action[] | 필수 | 참일 때 |
| `else` | Action[] | 선택 | 거짓일 때 |
```json
{"do":"if","cond":{"op":"<=","args":[{"get":"hp"},0]},"then":[{"do":"destroy"}]}
```

#### `forEach` — 고른 오브젝트마다 each 를 실행한다. 그 안에서 $it 이 지금 오브젝트다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `select` | Select | 필수 | 고르기 |
| `each` | Action[] | 필수 | 하나마다 실행할 행동 |
```json
{"do":"forEach","select":{"class":"enemy"},"each":[{"do":"add","target":"$it","prop":"hp","amount":-1}]}
```

#### `repeat` — body 를 times 번 실행한다. 몇 번째인지(0부터)는 지역 변수 as 에 담긴다.
한 번에 1000번까지.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `times` | Expr | 필수 | 횟수 |
| `as` | string | 기본 `"i"` | 번호를 담을 지역 변수 이름 |
| `body` | Action[] | 필수 | 반복할 행동 |
```json
{"do":"repeat","times":3,"body":[{"do":"spawn","def":"coin"}]}
```

#### `let` — 지역 변수를 만든다. 같은 규칙(또는 같은 call) 안에서 {var: 이름} 으로 읽는다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `name` | string | 필수 |  |
| `value` | Expr | 필수 |  |
```json
{"do":"let","name":"dmg","value":{"op":"*","args":[{"get":"power"},2]}}
```

#### `stop` — 이 규칙(또는 이 call)의 남은 행동을 건너뛴다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
```json
{"do":"stop"}
```

#### `call` — 대상 오브젝트의 이름 붙은 행동(actions)을 실행한다.
실행되는 동안 $self 는 대상 오브젝트, 지역 변수는 새로 시작한다. 서로 부르는 고리는 깊이 제한에서 멈춘다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 필수 |  |
| `action` | string | 필수 | 대상 정의의 actions 이름 |
```json
{"do":"call","target":"$dropped","action":"active"}
```

#### `emit` — 대상에 사용자 정의 이벤트를 보낸다. 대상의 on 규칙 중 event 가 같은 것이 실행된다.
받는 쪽에서 $source 가 보낸 오브젝트다. 여럿에게 보내려면 forEach 안에서 target: "$it".
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `event` | string | 필수 | 이벤트 이름 (내장 이벤트 이름은 피한다) |
| `target` | Target | 기본 `"$self"` |  |
```json
{"do":"emit","event":"explode","target":{"first":{"class":"bomb"}}}
```

#### `log` — 기록 창에 한 줄 남긴다.
글 속 {self.hp} · {dropped.name} · {self.#face} · {game.#turn} · {game.score} · {var.i} 는 값으로 바뀐다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `text` | string | 필수 | 남길 글 |
```json
{"do":"log","text":"{self.name} 사용 — 피해 {self.damage}"}
```

### 값

#### `set` — 대상의 사용자 특성 하나를 값으로 정한다. 대상이 $game 이면 게임 변수.
없던 특성이면 새로 생긴다. 정의가 아닌 «그 배치 하나»만 바뀐다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `prop` | string | 필수 | 사용자 특성 이름. 정의에 없던 이름이면 새로 생긴다 |
| `value` | Expr | 필수 | 새 값 |
```json
{"do":"set","target":"$game","prop":"phase","value":"battle"}
```

#### `add` — 대상의 숫자 특성에 값을 더한다 (빼려면 음수).
특성이 없거나 숫자가 아니면 0 에서 시작한다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `prop` | string | 필수 | 사용자 특성 이름. 정의에 없던 이름이면 새로 생긴다 |
| `amount` | Expr | 필수 | 더할 값 |
```json
{"do":"add","target":"$dropped","prop":"hp","amount":-3}
```

#### `toggle` — 대상의 참거짓 특성을 뒤집는다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `prop` | string | 필수 | 사용자 특성 이름. 정의에 없던 이름이면 새로 생긴다 |
```json
{"do":"toggle","prop":"tapped"}
```

#### `unset` — 대상의 특성 하나를 지운다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `prop` | string | 필수 | 사용자 특성 이름. 정의에 없던 이름이면 새로 생긴다 |
```json
{"do":"unset","prop":"poison"}
```

### 오브젝트

#### `flip` — 대상의 면을 다음 면으로 넘긴다 (앞 ↔ 뒤).
면이 하나뿐인 오브젝트는 그대로다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
```json
{"do":"flip"}
```

#### `setFace` — 대상의 면을 정한다 (0 = 앞면).
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `face` | Expr | 필수 | 면 번호 |
```json
{"do":"setFace","target":"$it","face":1}
```

#### `rotate` — 대상을 가운데를 축으로 돌린다 (시계방향 +, 도). 붙은 것은 함께 돈다.
카드를 눕히는(탭) 것은 by: 90.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `by` | Expr | 기본 `90` | 돌릴 각도 |
```json
{"do":"rotate","by":90}
```

#### `setRotation` — 대상의 회전을 정한다 (도). 가운데를 축으로 돈다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `to` | Expr | 필수 | 각도 |
```json
{"do":"setRotation","to":0}
```

#### `move` — 대상을 다른 오브젝트 위로(붙는다) 또는 테이블 좌표로 옮긴다. 붙은 것은 함께 간다.
sticky 와 상관없이 붙는다. 이벤트(drop·land)는 일어나지 않는다 — 필요하면 emit.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `to` | Target \| object | 필수 | 목적지: 대상 하나 또는 {x, y} |
```json
{"do":"move","target":"$self","to":{"def":"discard"}}
```

#### `moveBy` — 대상을 지금 자리에서 dx, dy 만큼 옮긴다 (부모 기준 pt).
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `dx` | Expr | 기본 `0` |  |
| `dy` | Expr | 기본 `0` |  |
```json
{"do":"moveBy","dx":0,"dy":-60}
```

#### `spawn` — 정의로 새 오브젝트를 만든다. 만든 것은 $spawned 로 가리킨다.
만든 것마다 spawn 이벤트가 일어난다. at 을 생략하면 정의의 spawn 자리 (없으면 테이블 가운데).
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `def` | string | 필수 | 만들 정의 id |
| `at` | Target \| object | 선택 | 놓을 곳: 대상 하나(그 위에 붙는다) 또는 {x, y} |
| `count` | Expr | 기본 `1` | 개수 (100까지) |
| `owner` | Expr | 선택 | 주인 번호 (0 = 없음) |
```json
{"do":"spawn","def":"coin","at":"$hand","count":2}
```

#### `destroy` — 대상을 없앤다. 그 위에 붙은 것도 함께 없어진다.
붙은 것을 남기려면 먼저 move 로 옮긴다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
```json
{"do":"destroy","target":"$dropped"}
```

#### `bringToFront` — 대상을 같은 층 맨 위로 올린다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
```json
{"do":"bringToFront"}
```

#### `lock` — 대상 하나만 끌기 고정을 켜거나 끈다. null 이면 정의의 lock.move 로 돌아간다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `move` | boolean \| null | 필수 | true 고정 · false 풀기 · null 정의대로 |
```json
{"do":"lock","target":"$dropped","move":true}
```

#### `setVisible` — 대상을 숨기거나 보인다. 숨긴 것은 그리지도 누르지도 않는다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `visible` | Expr | 필수 | 참이면 보임 |
```json
{"do":"setVisible","target":{"def":"secret_door"},"visible":true}
```

#### `setOwner` — 대상의 주인을 정한다 (플레이어 번호, 0 = 없음).
손패처럼 privacy: owner 인 그릇은 주인에게만 앞면을 보인다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `target` | Target | 기본 `"$self"` |  |
| `player` | Expr | 필수 | 플레이어 번호 |
```json
{"do":"setOwner","player":{"field":"actor","of":"$game"}}
```

### 모으기·섞기

#### `shuffle` — 고른 오브젝트들의 자리와 쌓인 순서를 무작위로 섞는다.
덱을 섞을 때: select: {on: "$self"}. 난수는 상태의 씨앗을 써서 모든 화면에서 같다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `select` | Select | 필수 | 섞을 것 |
```json
{"do":"shuffle","select":{"on":"$self"}}
```

#### `draw` — from 위에 쌓인 것 중 맨 위 count 개를 to 위로 옮긴다 (덱에서 뽑기).
face 를 주면 옮긴 것의 면을 그것으로 정한다 (덱은 뒷면, 손패는 앞면). 뽑을 것이 모자라면 있는 만큼.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `from` | Target | 기본 `"$self"` | 가져올 곳 |
| `to` | Target | 필수 | 보낼 곳 |
| `count` | Expr | 기본 `1` |  |
| `face` | Expr | 선택 | 옮긴 뒤 면 번호 |
| `random` | boolean | 기본 `false` | 맨 위 대신 무작위로 (주머니) |
```json
{"do":"draw","from":"$self","to":"$hand","count":1,"face":0}
```

#### `gather` — 고른 오브젝트들을 모두 to 위로 모은다 (버림더미를 덱으로 되돌리기 등).
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `select` | Select | 필수 |  |
| `to` | Target | 필수 |  |
| `face` | Expr | 선택 | 모은 뒤 면 번호 |
```json
{"do":"gather","select":{"on":{"def":"discard"}},"to":"$self","face":1}
```

### 게임

#### `endTurn` — 차례를 다음 플레이어에게 넘긴다. 모두 한 번씩 하면 라운드 +1.
모든 오브젝트에 turn_end → (차례 넘김) → turn_start 이벤트가 간다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
```json
{"do":"endTurn"}
```

#### `endGame` — 게임을 끝낸다. 이후 이벤트는 처리하지 않는다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `message` | string | 필수 | 끝 문구 ({...} 채움) |
| `winner` | Expr | 선택 | 이긴 플레이어 번호 |
```json
{"do":"endGame","message":"{self.name} 파괴 — 승리!","winner":{"field":"actor","of":"$game"}}
```

#### `openMenu` — 누른 사람의 화면에 메뉴를 띄운다 — load: 게임 불러오기 · code: 방 코드 복사 · leave: 방 나가기.
상태는 바뀌지 않고 그 화면에만 일어난다. 방 위쪽 메뉴의 버튼이 이것을 쓴다.
| 필드 | 형식 | 필수·기본 | 설명 |
|---|---|---|---|
| `menu` | "load" \| "code" \| "leave" | 필수 | 띄울 것 |
```json
{"do":"openMenu","menu":"load"}
```
