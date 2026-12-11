# 이어받기 — 궤도 탐사 (2026-12-11 닫힘)

> 먼저 읽을 것: 이 저장소 `CLAUDE.md` — 「아직」의 **궤도 탐사 개인보드** 줄(개인보드 · 화면 손패 · 카드 줄 · 카드 표)과 「조작」 표.
> 순서 원칙: 궤도 탐사는 **그림을 먼저 다 그리고 기능(보상 처리·자리)은 마지막에**.

## 끝난 것 — 다시 하지 말 것
- 개인보드 그림(`games/art/orbit_player.py`): 위 띠 수입·자원·손패 장수 · 카드 칸 · [주황][빨강] / [파랑 데이터 줄] · 작은 행동 육각형 · 색 바탕 판
- 내장: `spawn.cols/gap/scale/mine` + `seatView`(내 것 크게) · Alt 크게 보기 · 화면 손패 `screen_hand`(끌어 넣기/빼기, max) · 기호 `$ownerHand`
- 카드 줄: [덱][공개 3칸][버림 더미] · 카드 표 `games/art/orbit_cards.csv` → `python games/art/orbit_cards_apply.py` · 앞면 틀 · 레이더 뒷면
- 마지막 커밋 `769d6e8` (main, 다 push 됨)

## 남은 것 — 칠 순서
1. **사용자가 줄 예시 카드 10장**을 `orbit_cards.csv` 에 넣고(지금 8줄은 지어낸 예시 — 지운다) `orbit_cards_apply.py` → `npm run validate` → 크롬 확인 → push
   - 효과 칸 쓰는 법은 `orbit_cards.py` 머리 주석(`/` 줄바꿈 · `{move:2}` 마크)
2. 답 기다리는 것: 카드 크기(120×168)를 키울지 / Alt 로 충분한지
3. 그 뒤(사용자가 정한 순서대로): 157종 파일 · 외계인 카드 뒷면(사용자가 그림) · 파랑 칩·데이터 칸 기능

## 밟지 말 것
- 행동 육각형 옆 `>` 는 **스캔에만**(발사·궤도 탐사는 오른쪽 칸을 다 하지 않는다)
- 수입은 **숫자 없이 마크 개수**로(수입 2 = 마크 둘, 외계인 흔적도 같음)
- Konva 무대를 JS 로 직접 옮기면(stage.y) 화면 손패가 어긋나 보인다 — 확인은 휠 스크롤로
- `src/App.tsx` 의 `// TEMP-PREVIEW` 한 줄은 로컬 확인용(`/dev/room/<코드>` 로그인 없이) — **커밋하지 않는다.** push 전 `git diff src/App.tsx > 패치; git checkout src/App.tsx` → push 뒤 `git apply`
