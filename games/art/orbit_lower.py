"""궤도 탐사(가칭) 하판 부분 — 기술 개발 · 공전 · 명성(0~10). 따로 판이 아니라 상판(orbit_top.py)이 태양계 아래에 함께 그린다.
  lower(solar, keep, W) → (그림, 맨 아래 y). 좌표는 상판 좌표. 태양계 둘레(가운데 solar · 반지름 keep)를 피해 끼워 넣는다.
기술 개발: 파랑 4 는 왼쪽 아래 빈 곳(한 줄로, 들어가는 만큼만 위로) · 빨강 4 · 주황 4 는 그 아래 한 줄.
  칸 밑에 같은 색 정사각 설명 칸(어떤 기술인지 마크 — 아직 빈칸).
  칸은 기술 칩 더미(종마다 4개, 칸에 꼭 맞음)가 놓일 자리(빈 틀). 그 위 5번째로 2점 칩이 칩 위쪽에 작게(가운데 보상을 안 가리게) — 판에는 표시 없음.
  처음 그 기술을 개발한 사람이 기술과 함께 2점 칩을 가져간다.
공전: 1·2·3링 칸 셋을 삼각형으로 — 공전 토큰이 반시계 방향으로 돈다(1 → 2 → 3 → 1). 공전판도 반시계로 돈다. 링 색은 공전판 테두리 색.
명성: 오른쪽 아래 빈 곳, 0(아래) ~ 10(위) 세로 칸. 점·선·면만."""
import math
from orbit_marks import (MR, CNT_S, asteroid_mark, card_effect_mark, count_num, curved_arrow, down_chevron, earth_fan_mark,
                         energy_mark, f, fame_mark, hex_land_mark, launch_mark, moon_mark, move_mark, orbiter_mark, reward_icon,
                         rocket, text, vp_mark)

TECH = {'red': ('#d23c64', '#3a1628'),   # 빨강은 명성(벽돌 #af543f)과 갈리게 차가운 진홍
        'orange': ('#e8a23a', '#3a2a16'), 'blue': ('#4a7fd6', '#16233f')}
RINGC = {1: '#e9ad36', 2: '#d23c64', 3: '#4a7fd6'}   # 공전판 테두리 색과 같다 — 1 노랑 · 2 진홍(기술 빨강과 같음) · 3 파랑
TW, TH, TG = 90, 150, 12           # 칩 자리 너비·높이·사이 — 칩은 세로로 긴 플로피디스크 모양, 3:5
DH, DG = TW, 0                     # 칩 자리 밑 설명 칸(어떤 기술인지 마크) 높이(정사각 1:1) · 칩 자리와 사이(붙임)
TT = TH + DG + DH                  # 칩 자리 + 설명 칸
SPOT = 0                           # 칸 위로 튀어나온 것 없음(2점 칩은 더미 맨 위에 작게 얹는다 — 판에 표시 없음)
RW = 4 * TW + 3 * TG               # 한 색 줄 폭
MW, NW = 4 * 38 + 8, 44            # 명성: 말 자리 폭 · 숫자 폭
FW = MW + NW
CH, RG = 40, 3                     # 명성 줄 높이 · 줄 사이
OR = 112                           # 공전: 가운데에서 칸까지
CR = (MR + 14) * 1.5               # 공전 칸 반지름 — 공전 토큰이 크다
ANG = {1: -90, 2: 150, 3: 30}      # 1 위 · 2 왼쪽 아래 · 3 오른쪽 아래 (화면 각, 반시계 방향으로 1→2→3)
M = 44                             # 판 가장자리 여백


def label(x, y, s, size=12, fill='#aeb8d0', anchor='middle', spacing=3):
    return ('<text x="%s" y="%s" font-family="Bahnschrift, Arial, sans-serif" font-size="%s" font-weight="700" letter-spacing="%s" '
            'fill="%s" text-anchor="%s">%s</text>' % (f(x), f(y), f(size), spacing, fill, anchor, s))


# 기술 설명 칸 — 파랑: 위 2점 · 아래 보상(종류, 수). 빨강·주황: 기술 효과(desc_red · desc_orange)
TECH_DESC = {'blue': [('fame', 2), ('pick', 1), ('credit', 1), ('energy', 1)]}   # pick = 고르는 카드(빈 카드)


def _at(x, y, inner):
    return '<g transform="translate(%s %s)">%s</g>' % (f(x), f(y), inner)


def desc_red(i, x, y):
    """빨강 기술 설명 — (x, y) 칸 왼쪽 위, TW×DH 칸"""
    cx = x + TW / 2
    if i == 0:   # 에너지 1 소모 → 지구에서 탐사선 발사 | 탐사선 이동 1
        lx, rx = x + TW * .28, x + TW * .74
        o = _at(lx, y + DH * .2, energy_mark(10)) + _at(lx, y + DH * .47, down_chevron(5)) + _at(lx, y + DH * .76, launch_mark(12))
        o += '<path d="M%s %s V%s" stroke="#ffffff" stroke-opacity=".35" stroke-width="1.5"/>' % (f(x + TW * .52), f(y + DH * .14), f(y + DH * .86))
        return o + _at(rx + 3, y + DH / 2, move_mark(12) + count_num(-10, 0, 1, CNT_S * .85))
    if i == 1:   # 손패 카드의 오른쪽 위 효과를 쓴다
        return _at(cx - 3, y + DH / 2 - 2, card_effect_mark(24))
    if i == 2:   # 명성 1 소모 → 수성으로 신호
        return (_at(cx, y + DH * .21, fame_mark(13.5)) + _at(cx, y + DH * .47, down_chevron(5))
                + reward_icon('signal', 'mercury', cx - 2, y + DH * .76))
    if i == 3:   # 지구에서 신호 — 양쪽 구역 포함 세 구역 중 고른다
        return _at(cx, y + DH * .5, earth_fan_mark(26))
    return ''


def _cost(x, y, n):
    """«: n 에너지» — 쌍점 + 개수 숫자 + 에너지"""
    return text(x, y + 6, ':', 18, '#ffffff', 'middle', 800, 0) + _at(x + 26, y, energy_mark(10) + count_num(-10, 0, n, CNT_S * .8))


def desc_orange(i, x, y):
    """주황 기술 설명 — (x, y) 칸 왼쪽 위, TW×DH 칸"""
    cx = x + TW / 2
    if i == 0:   # 위성에도 착륙할 수 있다
        return _at(cx - 4, y + DH * .46, hex_land_mark(27)) + _at(cx + 20, y + DH * .73, moon_mark(10))
    if i == 1:   # 착륙 2 에너지(원래 3) · 궤도선이 있으면 1(원래 2)
        return (_at(x + TW * .26, y + DH * .3, hex_land_mark(14)) + _cost(x + TW * .48, y + DH * .3, 2)
                + _at(x + TW * .26, y + DH * .72, orbiter_mark(14)) + _cost(x + TW * .48, y + DH * .72, 1))
    if i == 2:   # 소행성에서 나갈 때 에너지 1(원래 2) · 소행성에 들어가면 명성
        o = _at(x + TW * .27, y + DH * .36, asteroid_mark(17))
        o += curved_arrow(x + TW * .46, y + DH * .36, x + TW * .86, y + DH * .5, 16, 6)
        o += _at(x + TW * .7, y + DH * .7, energy_mark(9) + count_num(-9, 0, 1, CNT_S * .75))
        return o + _at(x + TW * .24, y + DH * .76, fame_mark(13.5))
    if i == 3:   # 태양계에 탐사선 2개까지(원래 1)
        return _at(cx - 16, y + DH / 2, rocket(34)) + _at(cx + 16, y + DH / 2, rocket(34))
    return ''


def tech_slot(x, y, col, i=0):
    edge, bg = TECH[col]
    # 칩 자리(위, 바탕색) + 설명 칸(아래, 테두리 색으로 칠함)을 한 덩어리로 — 위 모서리만·아래 모서리만 둥글게
    R = 10
    s = '<path d="M%s %s V%s A%s %s 0 0 1 %s %s H%s A%s %s 0 0 1 %s %s V%s Z" fill="%s"/>' % (
        f(x), f(y + TH), f(y + R), R, R, f(x + R), f(y), f(x + TW - R), R, R, f(x + TW), f(y + R), f(y + TH), bg)
    s += '<path d="M%s %s H%s V%s A%s %s 0 0 1 %s %s H%s A%s %s 0 0 1 %s %s Z" fill="%s"/>' % (
        f(x), f(y + TH), f(x + TW), f(y + TT - R), R, R, f(x + TW - R), f(y + TT), f(x + R), R, R, f(x), f(y + TT - R), edge)
    s += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="none" stroke="%s" stroke-width="2.5"/>' % (f(x), f(y), TW, f(TT), R, edge)
    s += '<rect x="%s" y="%s" width="%s" height="%s" rx="8" fill="none" stroke="%s" stroke-width="1.2" stroke-dasharray="5 4" opacity=".55"/>' % (
        f(x + 8), f(y + 8), TW - 16, TH - 16, edge)
    if col in TECH_DESC:
        kind, v = TECH_DESC[col][i]
        dy = y + TH + DG
        s += vp_mark(x + TW / 2, dy + DH * .29, 2, 14) + reward_icon(kind, v, x + TW / 2 + 1.5, dy + DH * .71)   # 숫자(왼쪽에 겹침)까지 묶음 가운데를 칸 가운데에
    if col == 'red':
        s += desc_red(i, x, y + TH + DG)
    if col == 'orange':
        s += desc_orange(i, x, y + TH + DG)
    return s


PAD = 12                           # 기술 색별 바탕 판 여백
OBG = OR + CR + 40                 # 공전 검은 원 바탕 반지름(링 번호까지 안에)


def tech_panel(x, y, col):
    """색별 바탕 판 — 칩 자리 넷 + 설명 칸을 묶는다. 칩 자리 바탕보다 어둡게, 테두리는 그 색 흐리게"""
    edge, bg = TECH[col]
    dark = '#%02x%02x%02x' % tuple(int(bg[i:i + 2], 16) // 2 for i in (1, 3, 5))
    return '<rect x="%s" y="%s" width="%s" height="%s" rx="14" fill="%s" stroke="%s" stroke-width="1.5" stroke-opacity=".6"/>' % (
        f(x - PAD), f(y - PAD), f(RW + 2 * PAD), f(TT + 2 * PAD), dark, edge)


def ring_icon(n, r):
    """함께 도는 공전판을 위에서 본 동심원 — n 링이면 1~n 링 n 개가 모두 n 링 색(2링 = 2+1 · 3링 = 3+2+1 이 함께 돈다)"""
    s = ''
    for k in range(1, n + 1):
        s += '<circle r="%s" fill="none" stroke="%s" stroke-width="3.5"/>' % (f(r * k / 3), RINGC[n])
    return s + '<circle r="%s" fill="#ffd27a"/>' % f(r * .12)


def orbit(ox, oy):
    def P(r, deg):
        return ox + r * math.cos(math.radians(deg)), oy + r * math.sin(math.radians(deg))
    o = ''
    # 화살표 — 칸 사이를 같은 원 위로 반시계 방향(그리기는 다음 칸에서 이 칸 쪽으로 시계 호, 머리는 다음 칸 쪽 끝)
    gap = math.degrees((CR + 26) / OR)   # 칸에서 넉넉히 떼어 화살표를 짧게
    for n in (1, 2, 3):
        a1, a0 = ANG[n] - gap, ANG[n % 3 + 1] + gap
        if a1 < a0:
            a1 += 360
        x0, y0 = P(OR, a0); x1, y1 = P(OR, a1)
        o += '<path d="M%s %s A%s %s 0 0 1 %s %s" fill="none" stroke="#9aa6bd" stroke-width="3" stroke-linecap="round"/>' % (f(x0), f(y0), OR, OR, f(x1), f(y1))
        t = math.radians(a0 - 90)
        hx, hy = x0 + 4 * math.cos(t), y0 + 4 * math.sin(t)
        o += '<path d="M%s %s L%s %s L%s %s Z" fill="#9aa6bd"/>' % (
            f(hx + 7 * math.cos(t)), f(hy + 7 * math.sin(t)), f(hx + 7 * math.cos(t + 2.4)), f(hy + 7 * math.sin(t + 2.4)),
            f(hx + 7 * math.cos(t - 2.4)), f(hy + 7 * math.sin(t - 2.4)))
    for n in (1, 2, 3):
        x, y = P(OR, ANG[n])
        o += '<circle cx="%s" cy="%s" r="%s" fill="#0a1022"/>' % (f(x), f(y), f(CR))   # 칸 테두리 없이 — 링 표시만
        o += '<g transform="translate(%s %s)">%s</g>' % (f(x), f(y), ring_icon(n, CR - 8))
        lx, ly = P(OR + CR + 22, ANG[n])   # 링 번호 — 칸 바깥(토큰이 가리지 않게)
        o += label(lx, ly + 6, '%d' % n, 18, RINGC[n], spacing=0)
    return o


def fame(fx, fy1, k=1):
    """명성 0~10 — fx 왼쪽, fy1 0 줄 아래, k 배. 줄마다 왼쪽은 말 4개 자리(반투명 흰, 6 은 더 불투명, 왼쪽 끝 둥글게) · 오른쪽은 숫자(명성 갈색 바탕 흰 글씨, 왼쪽 < · 오른쪽 각지게) — 바로 붙인다.
    명성 마크는 숫자 칸 위"""
    o = ''
    mw, nw, ch, rg = MW * k, NW * k, CH * k, RG * k
    for v in range(11):
        y = fy1 - (v + 1) * ch + rg / 2
        hh = ch - rg
        r = hh / 2
        o += '<path d="M%s %s H%s V%s H%s A%s %s 0 0 1 %s %s Z" fill="#ffffff" fill-opacity="%s"/>' % (
            f(fx + r), f(y), f(fx + mw + 6 * k), f(y + hh), f(fx + r), f(r), f(r), f(fx + r), f(y), .5 if v == 6 else .16)   # 숫자 칸 < 밑까지 — 틈 없이
        nx = fx + mw
        tip = 12 * k
        o += '<path d="M%s %s L%s %s H%s V%s H%s Z" fill="#af543f"/>' % (
            f(nx - tip / 2), f(y + hh / 2), f(nx + tip / 2), f(y), f(nx + nw), f(y + hh), f(nx + tip / 2))
        o += label(nx + nw / 2 + 4 * k, y + hh / 2 + 6 * k, '%d' % v, 16 * k, '#ffffff', spacing=0)
    return o + '<g transform="translate(%s %s)">%s</g>' % (f(fx + mw + nw / 2 + 3 * k), f(fy1 - 11 * ch - 24 * k), fame_mark(18 * k))


def lower(solar, keep, W):
    """태양계 둘레(가운데 solar · 반지름 keep) 밖에 끼워 넣는다 → (그림, 맨 아래 y)"""
    sx, sy = solar

    def clear_y(x):   # x 에서 태양계 둘레 아래 끝(이 y 보다 아래면 겹치지 않는다)
        dx = abs(x - sx)
        return sy + math.sqrt(max(keep * keep - dx * dx, 0))

    o = ''
    # 파랑 — 왼쪽 아래, 한 줄로 묶어(바탕 판까지) 둘레에 닿지 않는 만큼만 올린다(둘레에 가장 가까운 것은 오른쪽 위 모서리)
    by = clear_y(M + RW + PAD) + PAD
    # 빨강 · 주황 — 파랑 아래 한 줄
    ry = by + TT + 2 * PAD + 12
    o += tech_panel(M, by, 'blue') + tech_panel(M, ry, 'red') + tech_panel(M + RW + 32, ry, 'orange')
    for i in range(4):
        x = M + i * (TW + TG)
        o += tech_slot(x, by, 'blue', i) + tech_slot(x, ry, 'red', i) + tech_slot(x + RW + 32, ry, 'orange', i)
    bottom = ry + TT
    # 명성 — 오른쪽 아래, 0 줄이 기술 줄 아래 끝과 같은 높이
    # 크기는 맨 윗줄 왼쪽 끝이 태양계 둘레 가까이 닿을 만큼 키운다
    k = 1
    while k < 2 and clear_y(W - M - FW * (k + .02)) + 14 < bottom - 11 * CH * (k + .02):
        k += .02
    fx = W - M - FW * k
    o += fame(fx, bottom, k)
    # 공전 — 주황과 명성 사이, 검은 원 바탕의 아래 끝이 기술 바탕 판 아래 끝과 같게
    ox = (M + 2 * RW + 32 + fx) / 2
    oy = bottom + PAD - OBG
    o += '<circle cx="%s" cy="%s" r="%s" fill="#05060a"/>' % (f(ox), f(oy), OBG)
    o += orbit(ox, oy)
    return o, bottom
