"""궤도 탐사(가칭) 개인보드 — 1~4P 같은 그림, 모두 공개. 테이블 아래쪽에 2×2 로 놓는다.
  python games/art/orbit_player.py <출력 폴더>  →  player_board.svg
배치:  [주황][빨강]
       [파랑][데이터 6]
육각형 = 주요 행동(결과 마크 + 아래 비용). 칸 = 기술 칩 자리 — 개발 전 효과가 마크로 적혀 있고,
기술을 개발하면 그 칩(90×150, 상판과 같은 칩)이 칸을 덮어 효과가 바뀐다. 개발 전엔 없는 효과는 반투명.
점·선·면만(필터·그라데이션 없음). 크기 pt, 파일 픽셀은 2배."""
import math, os, sys
from orbit_marks import (DARK, DATA_BG, CNT_S, asteroid_mark, count_num, credit_mark, curved_arrow, data_mark, energy_mark, f,
                         hex_land_mark, launch_mark, moon_mark, orbiter_mark, rocket, signal_mark)
from orbit_lower import TECH, TW, TH, desc_red, desc_orange, _at, _cost

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

G = 12                 # 칸 사이
PAD = 14               # 색 판 여백
HR = 64                # 육각형 반지름(꼭짓점이 위아래) — 폭 2·HR·cos30
HW = 2 * HR * math.cos(math.radians(30))
M = 22                 # 판 가장자리 여백
DR = 22                # 데이터 칸 반지름 — 마커(36)보다 조금 크게
LINE, PANEL = '#5d6880', '#141a2e'   # 상판 일반 테두리·바탕과 같게


def hexagon(cx, cy, col):
    """주요 행동 육각형 — 색 판보다 진한 바탕 + 그 색 테두리"""
    edge, bg = TECH[col]
    pts = ' '.join('%s,%s' % (f(cx + HR * math.cos(math.radians(60 * k + 30))), f(cy + HR * math.sin(math.radians(60 * k + 30)))) for k in range(6))
    return '<polygon points="%s" fill="%s" stroke="%s" stroke-width="3" stroke-linejoin="round"/>' % (pts, bg, edge)


def costs(cx, y, items):
    """비용 줄 — [(마크 함수, 개수)] 를 가운데 맞춰 늘어놓는다. 숫자는 마크 왼쪽에 겹친다"""
    step = 30
    x0 = cx - (len(items) - 1) * step / 2 + 3
    return ''.join(_at(x0 + i * step, y, fn(10) + count_num(-10, 0, n, CNT_S * .8)) for i, (fn, n) in enumerate(items))


def radar_mark(s):
    """레이더 — 비스듬히 하늘을 보는 흰 접시 안테나 + 받침 + 퍼지는 전파 호 둘"""
    o = '<g transform="rotate(-35)">'
    o += '<path d="M%s 0 A%s %s 0 0 0 %s 0 Z" fill="#ffffff"/>' % (f(-s * .62), f(s * .62), f(s * .5), f(s * .62))   # 접시(아래 반 타원)
    o += '<path d="M0 0 V%s" stroke="#ffffff" stroke-width="%s"/>' % (f(-s * .42), f(s * .08))   # 수신 막대
    o += '<circle cy="%s" r="%s" fill="#ffffff"/></g>' % (f(-s * .46), f(s * .1))
    o += '<path d="M%s %s L%s %s L%s %s Z" fill="#ffffff"/>' % (f(-s * .1), f(s * .2), f(-s * .34), f(s * .66), f(s * .14), f(s * .66))   # 받침
    for k, r in ((1, .5), (2, .78)):   # 전파
        o += '<path d="M%s %s A%s %s 0 0 1 %s %s" fill="none" stroke="#ffffff" stroke-width="%s" stroke-linecap="round" opacity="%s"/>' % (
            f(s * .3), f(-s * (.3 + r * .5)), f(r * s), f(r * s), f(s * (.3 + r * .5)), f(-s * .3), f(s * .08), f(1 - k * .25))
    return o


def card_signal_mark(s):
    """카드 오른쪽 위로 신호 — 흰 카드, 오른쪽 위 구석이 대각선으로 칠해짐(손 없음 = 펼친 카드) + 그 구석에서 나가는 신호"""
    w, h = s * .9, s * 1.26
    o = '<g transform="rotate(-8)"><rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#f4f6fa"/>' % (f(-w / 2), f(-h / 2), f(w), f(h), f(s * .1))
    c = w * .55
    o += '<path d="M%s %s H%s V%s Z" fill="#e8a23a"/>' % (f(w / 2 - c), f(-h / 2), f(w / 2), f(-h / 2 + c))
    o += '<path d="M%s %s L%s %s" stroke="#16171f" stroke-width="%s"/></g>' % (f(w / 2 - c), f(-h / 2), f(w / 2), f(-h / 2 + c), f(s * .05))
    return o + _at(s * .5, -s * .62, signal_mark('gray', s * .36))


def earth_one_mark(s):
    """지구에서 신호(개발 전) — 지구 위 1/8 조각 하나: 지구가 있는 구역에만"""
    r1, r2 = s * .62, s * 1.05
    a0, a1 = math.radians(-90 - 21), math.radians(-90 + 21)
    p = lambda r, a: '%s %s' % (f(r * math.cos(a)), f(s * .35 + r * math.sin(a)))
    o = '<path d="M%s A%s %s 0 0 1 %s L%s A%s %s 0 0 0 %s Z" fill="#ffffff"/>' % (p(r2, a0), f(r2), f(r2), p(r2, a1), p(r1, a1), f(r1), f(r1), p(r1, a0))
    o += '<circle cy="%s" r="%s" fill="#3f86c8" stroke="%s" stroke-width="1"/>' % (f(s * .35), f(s * .4), DARK)
    o += '<path d="M%s %s q%s %s %s %s q%s %s %s %s Z" fill="#4c9a52"/>' % (
        f(-s * .22), f(s * .22), f(s * .12), f(-s * .1), f(s * .22), f(0), f(-s * .02), f(s * .2), f(-s * .2), f(s * .24))
    return o


def no_mark(s):
    """안 됨 — 빨간 원 + 빗금"""
    return ('<circle r="%s" fill="none" stroke="#e5484d" stroke-width="%s"/>' % (f(s), f(s * .2)) +
            '<path d="M%s %s L%s %s" stroke="#e5484d" stroke-width="%s"/>' % (f(-s * .7), f(-s * .7), f(s * .7), f(s * .7), f(s * .2)))


# 개발 전 효과 — 칸(TW×TH) 가운데 정사각(TW×TW)에 그린다. 반투명 = 개발 전엔 못 하는 것
def before(kind, x, y):
    y += (TH - TW) / 2
    cx, cy = x + TW / 2, y + TW / 2
    if kind == 'probe1':      # 태양계에 탐사선 1개
        return _at(cx, cy, rocket(34))
    if kind == 'asteroid2':   # 소행성에서 나갈 때 에너지 2 · 명성 없음
        o = _at(x + TW * .3, y + TW * .36, asteroid_mark(17))
        o += curved_arrow(x + TW * .48, y + TW * .36, x + TW * .86, y + TW * .5, 16, 6)
        return o + _at(x + TW * .5, y + TW * .76, energy_mark(10) + count_num(-10, 0, 2, CNT_S * .8))
    if kind == 'land':        # 착륙 3 에너지 · 궤도선이 있으면 2
        return (_at(x + TW * .26, y + TW * .3, hex_land_mark(14)) + _cost(x + TW * .48, y + TW * .3, 3)
                + _at(x + TW * .26, y + TW * .72, orbiter_mark(14)) + _cost(x + TW * .48, y + TW * .72, 2))
    if kind == 'no_moon':     # 위성에는 착륙 못 함
        return _at(cx - 4, cy - 4, hex_land_mark(27)) + _at(cx + 20, cy + 22, moon_mark(10) + no_mark(13))
    if kind == 'earth1':      # 지구에서 신호 — 지구 구역 하나
        return _at(cx, cy, earth_one_mark(26))
    if kind.startswith('red'):   # 개발 후 효과를 반투명으로(개발 전엔 없음)
        return '<g opacity=".3">%s</g>' % desc_red(int(kind[3:]), x, y)
    return ''


def slot(x, y, col, kind):
    """기술 칩 자리 — 칩(TW×TH)이 꼭 맞게 덮는다"""
    edge, bg = TECH[col]
    o = '<rect x="%s" y="%s" width="%s" height="%s" rx="10" fill="%s" stroke="%s" stroke-width="2.5"/>' % (f(x), f(y), TW, TH, bg, edge)
    o += '<rect x="%s" y="%s" width="%s" height="%s" rx="7" fill="none" stroke="%s" stroke-width="1.2" stroke-dasharray="5 4" opacity=".5"/>' % (
        f(x + 6), f(y + 6), TW - 12, TH - 12, edge)
    return o + before(kind, x, y)


def action(x, y, col, mark, cost):
    """주요 행동 — 줄 높이(TH) 가운데 육각형. 위에 결과 마크, 아래에 비용"""
    cx, cy = x + HW / 2, y + TH / 2
    o = hexagon(cx, cy, col) + _at(cx, cy - 14, mark)
    if cost:
        o += '<path d="M%s %s H%s" stroke="#ffffff" stroke-opacity=".25" stroke-width="1.2"/>' % (f(cx - 30), f(cy + 14), f(cx + 30))
        o += costs(cx, cy + 32, cost)
    return o


def panel(x, y, w, h, col):
    edge, bg = TECH[col]
    dark = '#%02x%02x%02x' % tuple(int(bg[i:i + 2], 16) // 2 for i in (1, 3, 5))
    return '<rect x="%s" y="%s" width="%s" height="%s" rx="14" fill="%s" stroke="%s" stroke-width="1.5" stroke-opacity=".6"/>' % (
        f(x), f(y), f(w), f(h), dark, edge)


def row(x, y, col, items):
    """한 줄 — ('act', 마크, 비용) 또는 ('slot', 종류) 를 왼쪽부터"""
    o = ''
    for it in items:
        if it[0] == 'act':
            o += action(x, y, col, it[1], it[2])
            x += HW + G
        else:
            o += slot(x, y, col, it[1])
            x += TW + G
    return o


def row_w(items):
    return sum(HW if it[0] == 'act' else TW for it in items) + G * (len(items) - 1)


ORANGE = [[('act', launch_mark(24), [(credit_mark, 2)]), ('slot', 'probe1'), ('slot', 'asteroid2')],
          [('act', orbiter_mark(22), [(credit_mark, 1), (energy_mark, 1)]), ('slot', 'land'), ('slot', 'no_moon')]]
RED = [[('act', radar_mark(26), [(credit_mark, 1), (energy_mark, 2)]), ('slot', 'earth1')],
       [('act', card_signal_mark(24), None), ('slot', 'red2'), ('slot', 'red1'), ('slot', 'red0')]]
BLUE = [('slot', 'blue')] * 4   # 파랑 칩 자리 — 개발 전 효과 없음(빈 칸)

PH = 2 * TH + G + 2 * PAD            # 주황·빨강 판 높이
OW = max(row_w(r) for r in ORANGE) + 2 * PAD
RW_ = max(row_w(r) for r in RED) + 2 * PAD
BW = row_w(BLUE) + 2 * PAD
BH = TH + 2 * PAD
W = int(math.ceil(M + OW + 20 + RW_ + M))
H = int(math.ceil(M + PH + 20 + BH + M))

b = '<rect x="1" y="1" width="%s" height="%s" rx="18" fill="%s" stroke="%s" stroke-width="2"/>' % (W - 2, H - 2, PANEL, LINE)
# 주황 — 왼쪽 위
ox, oy = M, M
b += panel(ox, oy, OW, PH, 'orange')
for i, r in enumerate(ORANGE):
    b += row(ox + PAD, oy + PAD + i * (TH + G), 'orange', r)
# 빨강 — 오른쪽 위
rx = W - M - RW_
b += panel(rx, oy, RW_, PH, 'red')
for i, r in enumerate(RED):
    b += row(rx + PAD, oy + PAD + i * (TH + G), 'red', r)
# 파랑 — 왼쪽 아래
by = oy + PH + 20
b += panel(ox, by, BW, BH, 'blue')
b += row(ox + PAD, by + PAD, 'blue', BLUE)
# 데이터 6칸 — 파랑 옆, 3×2
dx0 = ox + BW + 20
dw = W - M - dx0
b += '<rect x="%s" y="%s" width="%s" height="%s" rx="14" fill="#1a2036" stroke="%s" stroke-width="1.5" stroke-opacity=".7"/>' % (
    f(dx0), f(by), f(dw), f(BH), DATA_BG)
b += _at(dx0 + 30, by + BH / 2, data_mark(18))
gx0 = dx0 + 70
gs = (dw - 70 - 10) / 3
for k in range(6):
    cx, cy = gx0 + gs * (k % 3 + .5), by + BH / 2 + (k // 3 - .5) * (2 * DR + 18)
    b += '<circle cx="%s" cy="%s" r="%s" fill="%s" fill-opacity=".25" stroke="%s" stroke-width="2" stroke-dasharray="5 4"/>' % (
        f(cx), f(cy), DR, DATA_BG, '#c9d3e8')

open(os.path.join(OUT, 'player_board.svg'), 'w', encoding='utf-8').write(
    '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>' % (W * 2, H * 2, W, H, b))
print('player_board', W, H)
