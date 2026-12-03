# 보드게임 플랫폼

오브젝트(모양·특성·규칙)를 JSON 으로 정의해 보드게임을 «코딩»하는 웹 플랫폼. 개인 프로젝트.
**오브젝트는 AI 가 만든다는 것이 기본 전제다** — 설명서와 검사기가 AI 의 작업 도구다.

## 명령

| | |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm test` | 엔진·스키마 테스트 (Vitest) |
| `npm run validate [-- <게임id>]` | `games/*.json` 검사 — 게임을 만들거나 고친 뒤 반드시 |
| `npm run docs` | `docs/manual.md`·`schema/game.schema.json` 재생성 — 스키마·내장 행동을 고친 뒤 반드시 |
| `npm run build` | 타입 검사 + 빌드 |

## 게임 만들기 (AI)

1. `docs/manual.md` 를 읽는다 (필드·그리기 단위·규칙·내장 행동 전부)
2. `games/<id>.json` 을 쓴다. 맨 위 `"$schema": "../schema/game.schema.json"`
3. `npm run validate -- <id>` 가 통과할 때까지 고친다

## 구조

| 자리 | 하는 일 |
|---|---|
| `src/schema/` | 게임 정의 스키마(Zod) — `game.ts` 필드 · `expr.ts` 값·대상·고르기. `.describe()` 가 곧 설명서 |
| `src/engine/actions.ts` | **내장 행동 등록부** — 이름·분류·설명·매개변수·예시·실행이 한 곳 |
| `src/engine/prefabs.ts` | **내장 오브젝트 등록부** — 보드·손패·덱… `extends` 로 가져다 쓴다 |
| `src/engine/parse.ts` | 게임 JSON 읽기 (`extends` 펼치기 → 검사). 어디서든 `parseGame` 하나로 |
| `src/engine/rules.ts` | 실행기 — 이벤트 → 규칙 → 행동, 문맥·깊이 제한·차례. `startGame`·`playerClick`·`playerDrop` |
| `src/engine/eval.ts` | 값 계산기 (대상·고르기·계산식·글 채우기) — 읽기만 |
| `src/engine/view.ts` | 보는 사람마다 다른 것 (손패 공개 범위 · 누르면 무엇을 누른 것인가) |
| `src/engine/drop.ts` · `state.ts` · `geometry.ts` | 놓기·sticky·layout·난수·좌표 — 순수 계산 |
| `src/table/` | Konva 테이블 화면 (카메라·끌기·확대) |
| `src/auth/session.ts` | 로그인 — **지금은 더미**. 진짜로 바꿀 때 이 파일만 |
| `games/` | 게임 정의 JSON |
| `docs/` · `schema/` | 자동 생성물 — 손으로 고치지 않는다 |

## 규칙

- **내장 기능에는 설명을 단다.** 설명서를 내려받아 AI 가 분석한다. 새 내장 행동은 `defineAction` 으로 만들고 `summary`·`notes`·각 매개변수 `.describe()`·`example` 을, 새 내장 오브젝트는 `summary`·`notes`·`uses` 를 채운다 — 그러면 설명서에 저절로 실린다. 엔진의 export 함수·타입에는 JSDoc 을 단다
- **상태를 바꾸는 길은 Runtime 하나.** 내장 행동은 `Runtime` 말고는 만지지 않는다. 난수는 상태의 씨앗으로만 — 화면마다 결과가 갈라지면 안 된다
- **기본 필드는 엄격, 사용자 확장은 자유.** 기본 필드에 모르는 키는 오류(AI 오타 방지). 사용자가 늘리는 자리는 `props`·`classes`·`actions`
- **테이블 좌표(pt)는 모든 사람에게 같다.** 화면 크기에 반응하는 것은 개인 영역(손패·HUD)에만 둔다
- 엔진(`src/engine`)은 DOM·Konva 를 import 하지 않는다 — node 스크립트와 테스트가 그대로 부른다. 같은 이유로 import 경로에 `.ts` 를 붙인다

## 정한 것 · 아직인 것

정한 것: 2D 평면 · 테이블 고정 크기(기본 1920×1080) · PC 전체 맞춤 / 폰 너비 맞춤 + 세로 스크롤 · 폰 세로는 안내만 · sticky 기본 켬(AI 가 판단해 끔) · 이미지 해시 이름·WebP·게임당 총량 상한

아직(순서 무관):
- Supabase **클라우드**(DB·로그인·이미지 저장소·Realtime) — 사용자가 프로젝트를 만들고 `.env.local` 에 `VITE_SUPABASE_URL`·`VITE_SUPABASE_ANON_KEY` 를 넣으면 붙인다 (`.env*` 는 AI 가 읽지 않는다)
- 더 갱 계정 옮겨 오기 (첫 로그인 때 scrypt 해시 대조 → 새 계정)
- 개인 영역(손패를 화면 아래에 고정) · `layout` 의 wrap/grid/fan · 놓은 자리 순서대로 손패 끼워 넣기 · 끌 때 가장자리 자동 스크롤 · 길게 눌러 미리보기
- 판정 모양 `hit`(box·ellipse·pixel·polygon·alpha)와 «손 뗀 지점» 기준 놓기 — 사용자 답 대기
- 타이머 이벤트 · 단축키(사용자가 지정 예정)
- 회전·크기조절 UI 와 `lock.rotate`·`lock.resize`
- 내장 행동만으로 안 되는 기능 — 스크립트(샌드박스) 허용 여부
