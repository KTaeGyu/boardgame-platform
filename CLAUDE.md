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
| `src/engine/piles.ts` | 카드 더미 — 같은 면끼리 합치기 · 다른 면은 오른쪽(끝이면 아래)으로 비켜 놓기 · 통째 뒤집기 · 저절로 만든 더미 풀기 |
| `src/engine/commands.ts` | **손 명령** — 단축키·메뉴가 부르는 조작(뒤집기·돌리기·숫자·합치기·섞기·새 오브젝트·검색). 규칙(on)과 별개, 사람이 직접 하는 일 |
| `src/engine/drop.ts` · `state.ts` · `geometry.ts` | 놓기·sticky·layout·난수·좌표 — 순수 계산 |
| `src/engine/hit.ts` | 판정 모양 — 화면의 누르기와 엔진의 놓기가 같은 모양으로 잰다 |
| `src/table/` | Konva 테이블 화면 — `Table.tsx` 카메라·고르기·끌기·단축키 · `Overlays.tsx` 우클릭 메뉴·검색 드로어·Esc 메뉴 · `keys.ts` 단축키 표 |
| `src/auth/` | 로그인 — Supabase Auth(이메일+비밀번호 · 게스트=익명). 역할은 `profiles.role`, 바꾸는 것은 `supabase/snippets/make_admin.sql` 로만. 역할은 `admin`(관리자 — 나 하나, 시스템 오브젝트까지) · `dev`(게임 등록만) · `player` · `guest`. 기본 로그인은 탭마다 따로 · 2시간 쉬면 로그아웃, «로그인 유지» 면 로그아웃할 때까지(`lib/supabase.ts` 의 탭별 저장 자리). 로그아웃은 이 브라우저만. `.env.local` 이 없으면 더미 |
| `src/lib/supabase.ts` | Supabase 연결 하나 (`.env.local` 의 공개 키). `checkDb()` 는 연결·표 확인용(화면에는 안 띄운다) |
| `supabase/migrations/` | DB SQL — 번호 순서로 **사용자가** 대시보드 SQL Editor 에서 실행한다. 이미 돌린 파일은 고치지 않고 새 번호로 더한다. 새 표는 GRANT 를 함께 (이 프로젝트는 저절로 안 열린다) |
| `games/` | 게임 정의 JSON |
| `games/assets/` | 내장 그림 — 이름이 내용의 sha256. `npm run asset -- <파일>` 로 더하고 JSON 에는 `"asset": "sha256:…"` 로 쓴다(`npm run validate` 가 없는 에셋을 잡는다). 화면은 `src/table/assets.ts` 가 읽는다. 원작 그림은 쓰지 않고 직접 그린다 |
| `games/art/` | 그림 생성기(Python → SVG). 다시 찍으면 해시가 바뀌니 JSON 도 함께 바꾸고 안 쓰는 에셋은 지운다. **점·선·면만** — 필터(흐림·잡결·빛번짐)·그라데이션은 캔버스가 그릴 때마다 다시 계산해 판 하나에 0.5초씩 멈췄다(`flat()` 이 걷는다) |
| `docs/` · `schema/` | 자동 생성물 — 손으로 고치지 않는다 |

## 규칙

- **내장 기능에는 설명을 단다.** 설명서를 내려받아 AI 가 분석한다. 새 내장 행동은 `defineAction` 으로 만들고 `summary`·`notes`·각 매개변수 `.describe()`·`example` 을, 새 내장 오브젝트는 `summary`·`notes`·`uses` 를 채운다 — 그러면 설명서에 저절로 실린다. 엔진의 export 함수·타입에는 JSDoc 을 단다
- **상태를 바꾸는 길은 Runtime 하나.** 내장 행동은 `Runtime` 말고는 만지지 않는다. 난수는 상태의 씨앗으로만 — 화면마다 결과가 갈라지면 안 된다
- **기본 필드는 엄격, 사용자 확장은 자유.** 기본 필드에 모르는 키는 오류(AI 오타 방지). 사용자가 늘리는 자리는 `props`·`classes`·`actions`
- **화면은 웹사이트가 아니라 게임처럼.** 웹게임이지만 UI/UX 는 게임을 따른다 — 메인 화면은 타이틀 화면(배경 위 가운데에 제목·그림, 아래에 세로 버튼: 게임 시작·게임 만들기·옵션·나가기, 게임 시작은 방 찾기·방 만들기를 고르는 창), 별명·볼륨·탈퇴는 옵션 창에, 단축키, 도움말은 (?) 에. PC 는 가로폭 제한 없이 화면을 넓게 쓴다
- **시스템 오브젝트:** 방에 들어오면 어떤 게임이든 `src/room/system.ts` 의 것이 더해진다(지금은 화면 위 가운데 메뉴: 게임 불러오기 | 방 코드 | 나가기 → `openMenu` 행동. 방 코드는 늘 보이지 않고, 누르면 복사하고 창으로 보여 준다). `editable: false`(플레이어가 못 고침, 누르기만)와 `sys_` 이름은 관리자(admin) 몫이라 `parseGame` 이 막는다 — `{ admin: true }` 로 읽을 때만 허락. DB 게임이 생기면 올린 사람이 admin 인 게임만 그렇게 읽는다
- **`anchor`:** `"grid"` 테이블 위(기본) · `{ top, right, bottom, left, x, y }` 화면에 고정 — CSS absolute 처럼 가장자리에서 pt, 한 축에 둘 다 없으면 가운데, x·y 는 더 미는 값. 판별은 `engine/anchor.ts` 의 `screenAnchor`(schema 에 두면 순환 import), 배율은 화면 너비(1920 기준)에만 맞춘다. screen 은 아직 끌 수 없고 놓일 자리도 아니다
- 주소: `/` 메인 화면 · `/room/<코드>` 방(격자만 깔린 빈 테이블로 시작, Esc → 게임 불러오기). 새 화면은 `App.tsx` 의 Routes 에 더한다
- **테이블 좌표(pt)는 모든 사람에게 같다.** 화면 크기에 반응하는 것은 개인 영역(손패·HUD)에만 둔다
- 엔진(`src/engine`)은 DOM·Konva 를 import 하지 않는다 — node 스크립트와 테스트가 그대로 부른다. 같은 이유로 import 경로에 `.ts` 를 붙인다

## 보안 (기본)

- 비밀번호는 앱이 저장·기록하지 않는다 — Supabase Auth 가 bcrypt 해시로만 둔다. 앱에 들어가는 키는 공개용(publishable/anon) 하나
- 표는 모두 RLS. 화면이 고칠 수 있는 칸은 `profiles.nickname` 뿐(칸 단위 GRANT), 역할은 SQL Editor 로만. 게임 올린 사람(author)은 DB 가 정한다
- 새 표를 만들면 RLS·GRANT·함수 `search_path` 를 함께 — 대시보드 Advisors → Security 가 빈 경고여야 한다
- 사람 확인(Turnstile): 가입·로그인·게스트 입장에 `src/auth/Captcha.tsx`. 사이트 키는 `VITE_TURNSTILE_SITE_KEY`(공개값), 비밀 키는 Supabase Auth → Attack Protection 에만. 사이트 키가 없으면 건너뛴다
- 보안 헤더: `public/_headers`(CSP 등). `npm run preview` 가 같은 헤더로 뜨니 거기서 확인한다(`npm run dev` 에는 안 붙는다). **새 외부 주소를 쓰면 CSP 에 더한다** — 빠뜨리면 브라우저가 조용히 막는다
- **가입 동의:** 약관·처리방침·만 14세(`src/legal/texts.ts`). 동의 없는 가입은 DB 가 거절한다. 문구를 바꾸면 판(`TERMS_VERSION`·`PRIVACY_VERSION`)을 올리고 같은 값으로 `legal_current()` 를 고치는 migration 을 더한다 — 그러면 로그인 때 다시 묻고, 다시 동의할 때까지 등록 권한이 막힌다
- 게스트(익명)는 플레이만 — 등록 권한은 DB(`can_author`)가 막는다
- **탈퇴해도 올린 게임은 남는다** — `delete_account` 가 게임의 author 를 관리자(admin)로 넘기고 계정만 지운다(0007). author 는 화면(API)으로는 못 바꾸고 DB 소유자(탈퇴 함수 · SQL Editor)만 바꾼다
- 배포: Cloudflare Workers — https://boardgame-platform.gyutae.workers.dev (2026-12-03~). `main` push 가 곧 배포. `wrangler.jsonc` 가 `dist` 를 정적으로 올린다. `VITE_*` 는 대시보드 Build variables 에. Supabase Auth 의 Site URL 이 이 주소다
- **공개 저장소다.** 값은 `.env.local` 에만(틀은 `.env.example`). 받은 뒤 한 번 `git config core.hooksPath scripts/hooks` — 비밀 파일·키 모양이 커밋에 섞이면 `pre-commit` 이 막는다

## 조작 (사람)

| 키 | 하는 일 |
|---|---|
| 누르기 · Shift+누르기 · 빈 곳/보드 위 끌기 | 고르기 · 더하기·빼기 · 상자로 여럿 |
| 오른쪽 끌기 · 휠 | 스크롤 · 확대 (세로가 화면을 넘치면 휠 = 스크롤 · Ctrl+휠 = 확대) |
| F | 뒤집기 — 더미는 통째(순서 거꾸로) |
| Q · E | 돌리기 — 각도는 오른쪽 아래 15·30·45·90° |
| L · H · Del | 고정 · 숨기기(자리만 점선) · 지우기 |
| 숫자 (0.7초 안에 이어 누르면 여러 자리) | 카드·더미: 그만큼 내 손패로 · 주사위: 그 눈으로 (범위 밖 무시) |
| R | 더미 섞기 · 주사위 굴리기 · 동전 던지기 |
| G | 고른 카드들을 마우스 아래 카드·더미 위에 (면은 대상에 맞춤) |
| Space 두 번 (0.5초) | 턴 넘기기 — 자기 차례에만 |
| 우클릭 | 더미: 검색(드로어에서 끌어 꺼내기)·섞기 / 빈 곳·보드: 새 오브젝트 |
| Esc | 메뉴 — 볼륨·게임 불러오기(처음 상태로)·방 나가기·로그아웃·단축키 변경 |

고정된 것(보드 · L 로 고정한 것)은 고를 수 없다 — 누르면 빈 곳처럼 고르기가 풀리고, 상자에도 안 담기고, 고정하면 고른 목록에서 빠진다. 단축키(L 로 풀기 등)는 마우스 아래 것이라 그대로 먹는다.
단축키는 마우스 아래 것에 먹는다. 마우스 아래 것이 고른 것 중 하나면 고른 것 전부에.
고른 더미의 카드를 끌면 더미째, 안 고른 더미의 카드를 끌면 한 장만 빠진다.
손패는 «내 손패» 일 뿐 — 남의 손패 카드도 만질 수 있다(뒷면으로 보일 뿐).
놓을 자리는 «손을 뗀 지점» 으로 잰다(여럿을 함께 끌면 각자 같은 만큼 비킨 점). 누르기·놓기 범위는 `hit` — 기본 auto 는 첫 그리기 단위 모양대로(타원·다각형·path·ring·픽셀은 칠한 칸만 — path·ring 의 구멍은 통과, 나머지는 네모). 돌리기(단축키·규칙)는 늘 오브젝트 가운데가 축이다. 자리의 `max` 만큼 차면 놓을 자리로 안 잡힌다.

## 정한 것 · 아직인 것

정한 것: 2D 평면 · 테이블 가로 1920 고정 · 세로는 게임마다(기본 1080) · 가로폭은 기기 너비에 고정 · 세로는 자유(넘치면 스크롤) — PC·폰 같음 · 폰 세로는 안내만 · sticky 기본 켬(AI 가 판단해 끔) · 이미지 해시 이름·WebP·게임당 총량 상한

아직(순서 무관):
- Supabase **클라우드** — 연결됨(2026-12-03, `0001`·`0002` 실행). 로그인 붙임. 남은 것: 게임 정의 올리기 · 이미지 저장소 · Realtime 멀티플레이 (`.env*` 는 AI 가 읽지 않는다)
- 더 갱 계정 옮겨 오기 (첫 로그인 때 scrypt 해시 대조 → 새 계정)
- 개인 영역(손패를 화면 아래에 고정) · `layout` 의 wrap/grid/fan · 놓은 자리 순서대로 손패 끼워 넣기 · 끌 때 가장자리 자동 스크롤 · 길게 눌러 미리보기
- `hit: "alpha"`(이미지 투명 부분 통과) — 이미지 올리기 단계에서. 켠 오브젝트만 판정용 사본이 생겨 메모리가 든다
- 타이머 이벤트
- 플레이 인원 범위(`players` 가 지금은 한 숫자) — 궤도 탐사가 2~4인. 방에서 인원을 고르는 단계(멀티플레이)에서 최소·최대로
- 배경·음악·효과음 — 게임 틀(로비·방·테이블)을 잡은 뒤 한 번에. 볼륨은 값만 저장돼 있다. 화려한 이펙트(파티클 등)는 넣지 않는다
- **자리(seat)** — 빈자리는 아무나 앉는다. 방장은 조정한다(강퇴 · 자리 배정 · 자리 교환 등). 플레이어 = 자리 = 자기 권한의 오브젝트를 움직일 수 있음 · 자리 없이 방에 있는 사람 = 관전자 = 못 움직임. 지금 오른쪽 위 «P1 시점…» 은 시험용(`Room.tsx` 의 `seat-bar`)
- 방 참가(멀티플레이) · 게임 만들기 · «구독한 게임» (지금 방의 게임 목록은 `games/*.json` 전부)
- 크기조절 UI 와 `lock.rotate`·`lock.resize`
- 새 오브젝트 메뉴 · 게임 불러오기를 DB 의 «사람 ↔ 오브젝트·게임» 매핑으로
- 내장 행동만으로 안 되는 기능 — 스크립트(샌드박스) 허용 여부
