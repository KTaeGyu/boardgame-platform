"""궤도 탐사(가칭) 하판 그림 — 상판 아래. 왼쪽부터 기술 개발 · 공전 · 명성(0~10).
  python games/art/orbit_lower.py <출력 폴더>  →  npm run asset -- <출력 폴더>/*.svg  →  games/orbit.json 의 해시를 바꾼다
기술 개발: 위 줄 빨강 4 · 주황 4, 아래 줄 파랑 4(빨강 아래). 칸은 기술 타일 더미(종마다 4장)가 놓일 자리(빈 틀).
  칸 위 가장자리에 걸친 작은 칸 = 2점 타일 자리 — 처음 그 기술을 개발한 사람이 기술과 함께 가져간다.
공전: 1·2·3링 칸 셋을 삼각형으로 — 공전 토큰이 반시계 방향으로 돈다(1 → 2 → 3 → 1). 공전판도 반시계로 돈다. 칸 색은 공전판 테두리 색.
명성: 0(아래) ~ 10(위) 세로 칸. 점·선·면만."""
import math, os, sys
from orbit_marks import MR, f, fame_mark, vp_mark

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = 1800, 540
LINE, PANEL = '#5d6880', '#141a2e'
TECH = {'red': ('#d9534f', '#3a1c22'), 'orange': ('#e8a23a', '#3a2a16'), 'blue': ('#4a7fd6', '#16233f')}
RINGC = {1: '#e9ad36', 2: '#d9534f', 3: '#4a7fd6'}   # 공전판 테두리 색과 같다 — 1 노랑 · 2 빨강 · 3 파랑


def label(x, y, s, size=12, fill='#aeb8d0', anchor='middle', spacing=3):
    return ('<text x="%s" y="%s" font-family="Bahnschrift, Arial, sans-serif" font-size="%s" font-weight="700" letter-spacing="%s" '
            'fill="%s" text-anchor="%s">%s</text>' % (f(x), f(y), f(size), spacing, fill, anchor, s))


o = '<rect x="3" y="3" width="%d" height="%d" rx="22" fill="%s" stroke="%s" stroke-width="2.5"/>' % (W - 6, H - 6, PANEL, LINE)

# ── 기술 개발 ─────────────────────────────────────────
TW, TH, TG = 120, 150, 16          # 타일 자리 너비·높이·사이
ROW = (95, 305)                    # 두 줄 위 y
X0 = 44


def tech_row(x, y, col):
    edge, bg = TECH[col]
    s = ''
    for i in range(4):
        xx = x + i * (TW + TG)
        s += '<rect x="%s" y="%s" width="%s" height="%s" rx="12" fill="%s" stroke="%s" stroke-width="2.5"/>' % (f(xx), f(y), TW, TH, bg, edge)
        s += '<rect x="%s" y="%s" width="%s" height="%s" rx="8" fill="none" stroke="%s" stroke-width="1.2" stroke-dasharray="5 4" opacity=".55"/>' % (
            f(xx + 10), f(y + 10), TW - 20, TH - 20, edge)
        # 2점 타일 자리 — 더미 위(칸 위 가장자리에 걸침)
        cx = xx + TW / 2
        s += '<rect x="%s" y="%s" width="46" height="46" rx="9" fill="#0a1022" stroke="%s" stroke-width="2"/>' % (f(cx - 23), f(y - 23), edge)
        s += vp_mark(cx, y, 2, 13)
    return s


RW = 4 * TW + 3 * TG               # 한 색 줄 폭
o += tech_row(X0, ROW[0], 'red') + tech_row(X0 + RW + 32, ROW[0], 'orange') + tech_row(X0, ROW[1], 'blue')
o += label(X0 + 4, ROW[0] - 40, 'TECH', 14, anchor='start', spacing=4)

# ── 공전 — 1·2·3링 칸 셋이 삼각형, 반시계 방향 화살표 ───────────────
OX = X0 + 2 * RW + 32 + 175        # 삼각형 가운데
OY = H / 2 + 10
OR = 112                           # 가운데에서 칸까지
CR = (MR + 14) * 1.5               # 칸 반지름 — 공전 토큰이 크다
ANG = {1: -90, 2: 150, 3: 30}      # 1 위 · 2 왼쪽 아래 · 3 오른쪽 아래 (화면 각, 반시계 방향으로 1→2→3)


def P(r, deg):
    return OX + r * math.cos(math.radians(deg)), OY + r * math.sin(math.radians(deg))


# 화살표 — 칸 사이를 같은 원 위로 반시계 방향(그리기는 다음 칸에서 이 칸 쪽으로 시계 호, 머리는 다음 칸 쪽 끝)
gap = math.degrees((CR + 26) / OR)   # 칸에서 넉넉히 떼어 화살표를 짧게
for n in (1, 2, 3):
    a1, a0 = ANG[n] - gap, ANG[n % 3 + 1] + gap   # a0(다음 칸 옆) ~ a1(이 칸 옆) 시계 호
    if a1 < a0:
        a1 += 360
    x0, y0 = P(OR, a0); x1, y1 = P(OR, a1)
    o += '<path d="M%s %s A%s %s 0 0 1 %s %s" fill="none" stroke="#9aa6bd" stroke-width="3" stroke-linecap="round"/>' % (f(x0), f(y0), OR, OR, f(x1), f(y1))
    t = math.radians(a0 - 90)       # 다음 칸 쪽 끝에서 반시계 진행 방향
    hx, hy = x0 + 4 * math.cos(t), y0 + 4 * math.sin(t)
    o += '<path d="M%s %s L%s %s L%s %s Z" fill="#9aa6bd"/>' % (
        f(hx + 7 * math.cos(t)), f(hy + 7 * math.sin(t)), f(hx + 7 * math.cos(t + 2.4)), f(hy + 7 * math.sin(t + 2.4)),
        f(hx + 7 * math.cos(t - 2.4)), f(hy + 7 * math.sin(t - 2.4)))


def ring_icon(n, r):
    """함께 도는 공전판을 위에서 본 동심원 — n 링이면 1~n 링 n 개가 모두 n 링 색(2링 = 2+1 · 3링 = 3+2+1 이 함께 돈다)"""
    s = ''
    for k in range(1, n + 1):
        s += '<circle r="%s" fill="none" stroke="%s" stroke-width="3.5"/>' % (f(r * k / 3), RINGC[n])
    return s + '<circle r="%s" fill="#ffd27a"/>' % f(r * .12)


for n in (1, 2, 3):
    x, y = P(OR, ANG[n])
    o += '<circle cx="%s" cy="%s" r="%s" fill="#0a1022"/>' % (f(x), f(y), CR)   # 칸 테두리 없이 — 링 표시만
    o += '<g transform="translate(%s %s)">%s</g>' % (f(x), f(y), ring_icon(n, CR - 8))
    lx, ly = P(OR + CR + 22, ANG[n])   # 링 번호 — 칸 바깥(토큰이 가리지 않게)
    o += label(lx, ly + 6, '%d' % n, 18, RINGC[n], spacing=0)
o += label(OX, ROW[0] - 40, 'ORBIT', 14, spacing=4)

# ── 명성 0~10 — 세로, 0 이 아래. 줄마다 왼쪽은 말 4개 자리(반투명 흰, 6 은 더 불투명, 왼쪽 끝 둥글게) · 오른쪽은 숫자(명성 갈색 바탕 흰 글씨, 왼쪽 < · 오른쪽 각지게) — 바로 붙인다
MW, NW = 4 * 38 + 8, 44            # 말 자리 폭 · 숫자 폭
FW = MW + NW
FX = W - 44 - FW
CH, RG = 40, 3                      # 줄 높이 · 줄 사이
FY1 = H - 34                        # 0 줄 아래
for v in range(11):
    y = FY1 - (v + 1) * CH + RG / 2
    hh = CH - RG
    r = hh / 2
    o += '<path d="M%s %s H%s V%s H%s A%s %s 0 0 1 %s %s Z" fill="#ffffff" fill-opacity="%s"/>' % (
        f(FX + r), f(y), f(FX + MW + 6), f(y + hh), f(FX + r), f(r), f(r), f(FX + r), f(y), .5 if v == 6 else .16)   # 숫자 칸 < 밑까지 — 틈 없이
    nx = FX + MW
    tip = 12                         # 숫자 칸 왼쪽은 < 모양 — 꼭짓점이 말 자리 쪽으로 튀어나온다
    o += '<path d="M%s %s L%s %s H%s V%s H%s Z" fill="#af543f"/>' % (
        f(nx - tip / 2), f(y + hh / 2), f(nx + tip / 2), f(y), f(nx + NW), f(y + hh), f(nx + tip / 2))
    o += label(nx + NW / 2 + 4, y + hh / 2 + 6, '%d' % v, 16, '#ffffff', spacing=0)
o += '<g transform="translate(%s %s)">%s</g>' % (f(FX + FW / 2), f(FY1 - 11 * CH - 26), fame_mark(18))

open(os.path.join(OUT, 'lower_board.svg'), 'w', encoding='utf-8').write(
    '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>' % (W * 2, H * 2, W, H, o))
print('ok')
