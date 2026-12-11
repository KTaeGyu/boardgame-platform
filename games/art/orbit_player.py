"""궤도 탐사(가칭) 개인보드 — 1~4P 같은 그림, 모두 공개. 테이블 아래쪽에 2×2 로 놓는다.
  python games/art/orbit_player.py <출력 폴더>  →  player_board.svg
배치:  [내 수입      ][내 자원: 명성·데이터·크레딧·에너지·점수]
       [시작 자원 카드 ][주황 한 줄][빨강 한 줄]
       [고른 수입 카드 ][파랑: 데이터 저장소 3×2 ─ 칸 6 ─ 〈데이터 분석〉]
수입·자원 값은 그림이 아니라 판의 props 를 글자로 얹는다 — player_board.json(같은 폴더)의 texts 를 orbit.json 판 faces 에
내 것은 크게, 남의 것은 1/3 쯤으로 — orbit.json 의 spawn.mine · scale(화면이 보는 사람마다 자리를 돌린다)
작은 육각형 = 주요 행동(결과 마크 · 비용은 아래 꼭짓점에 반쯤 걸친 알약). 네모 = 기술 칩 자리(어두운 바탕 + 점선) — 개발 전 효과가
마크로 적혀 있고, 기술을 개발하면 그 칩(90×150, 상판과 같은 칩)이 칸을 덮어 효과가 바뀐다. 개발 전엔 없는 효과는 반투명.
기술이 필요 없는 효과는 네모 없이 색 판 위에 마크만. 색 판 바탕은 그 색(테두리 색).
점·선·면만(필터·그라데이션 없음). 크기 pt, 파일 픽셀은 2배."""
import math, os, sys
from orbit_marks import (DARK, DATA_BG, CNT_S, asteroid_mark, count_num, credit_mark, curved_arrow, data_mark, energy_mark, f,
                         hex_land_mark, launch_mark, moon_mark, orbiter_mark, rocket, signal_mark)
from orbit_marks import card_mark, fame_mark, income_mark, reward_icon, vp_mark
import json
from orbit_lower import TECH, TW, TH, desc_red, desc_orange, _at, _cost

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

G = 12                 # 칸 사이
PAD = 14               # 색 판 여백
HR = 22                # 육각형 반지름(꼭짓점이 위아래) — 폭 2·HR·cos30
HW = 2 * HR * math.cos(math.radians(30))
M = 22                 # 판 가장자리 여백
CV = 18                # > 폭
DR = 22                # 데이터 칸 반지름 — 마커(36)보다 조금 크게
LINE, PANEL = '#5d6880', '#141a2e'   # 상판 일반 테두리·바탕과 같게


def hexagon(cx, cy, col):
    """주요 행동 육각형(꼭짓점이 위아래) — 어두운 바탕 + 흰 테두리(색 판이 그 색이라)"""
    edge, bg = TECH[col]
    pts = ' '.join('%s,%s' % (f(cx + HR * math.cos(math.radians(60 * k + 30))), f(cy + HR * math.sin(math.radians(60 * k + 30)))) for k in range(6))
    return '<polygon points="%s" fill="%s" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round"/>' % (pts, bg)


def computer_mark(s):
    """데이터 분석 — 흰 모니터(화면에 0·1 줄) + 받침"""
    w, h = s * 1.5, s * 1.05
    o = '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#ffffff"/>' % (f(-w / 2), f(-h / 2 - s * .2), f(w), f(h), f(s * .12))
    o += '<rect x="%s" y="%s" width="%s" height="%s" fill="%s"/>' % (f(-w / 2 + s * .14), f(-h / 2 - s * .06), f(w - s * .28), f(h - s * .28), DATA_BG)
    for k in range(3):
        o += '<path d="M%s %s H%s" stroke="#ffffff" stroke-width="%s"/>' % (f(-w / 2 + s * .3), f(-h / 2 + s * (.12 + k * .22)), f(w / 2 - s * (.3 + .25 * (k % 2))), f(s * .09))
    o += '<path d="M%s %s L%s %s L%s %s L%s %s Z" fill="#ffffff"/>' % (f(-s * .14), f(h / 2 - s * .2), f(s * .14), f(h / 2 - s * .2), f(s * .3), f(h / 2 + s * .14), f(-s * .3), f(h / 2 + s * .14))
    return o


def costs(cx, y, items):
    """비용 줄 — [(마크 함수, 개수)] 를 가운데 맞춰 늘어놓는다. 숫자는 마크 왼쪽에 겹친다"""
    step = 30
    pw = step * len(items) + 8
    o = '<rect x="%s" y="%s" width="%s" height="26" rx="13" fill="#0a0e1c" stroke="#ffffff" stroke-opacity=".6" stroke-width="1.5"/>' % (f(cx - pw / 2), f(y - 13), f(pw))
    x0 = cx - (len(items) - 1) * step / 2 + 3
    return o + ''.join(_at(x0 + i * step, y, fn(10) + count_num(-10, 0, n, CNT_S * .8)) for i, (fn, n) in enumerate(items))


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


def action(x, y, col, mark, cost, cy=None):
    """주요 행동 — 작은 육각형(결과 마크) + 아래 꼭짓점에 반쯤 걸친 비용 알약. 칸 폭은 비용 알약 폭(AW)"""
    cx, cy = x + AW / 2, (y + TH / 2 - 8) if cy is None else cy
    o = hexagon(cx, cy, col) + _at(cx, cy, mark)
    if cost:
        o += costs(cx, cy + HR, cost)
    return o


def panel(x, y, w, h, col):
    """색 판 — 바탕이 그 색(테두리 색). 기술 칩 자리만 어둡게 뚫려 보인다"""
    edge, bg = TECH[col]
    return '<rect x="%s" y="%s" width="%s" height="%s" rx="14" fill="%s" stroke="%s" stroke-width="2"/>' % (
        f(x), f(y), f(w), f(h), edge, bg)


def row(x, y, col, items):
    """한 줄 — ('act', 마크, 비용) 또는 ('slot', 종류) 를 왼쪽부터"""
    o = ''
    for it in items:
        if it[0] == 'act':
            o += action(x, y, col, it[1], it[2])
            x += AW + G
        elif it[0] == 'chev':   # > — 왼쪽 행동이 오른쪽 칸을 모두 한다(반투명 = 아직 없는 것은 빼고)
            o += '<path d="M%s %s L%s %s L%s %s" fill="none" stroke="%s" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>' % (
                f(x), f(y + TH / 2 - 14), f(x + CV - 8), f(y + TH / 2), f(x), f(y + TH / 2 + 14), '#ffffff')
            x += CV + G
        elif it[0] == 'fixed':   # 처음부터 있는 효과 — 기술이 필요 없으니 네모 없이 색 판 위에 마크만
            o += _at(x + TW / 2, y + TH / 2 + 4, it[1])
            x += TW + G
        else:
            o += slot(x, y, col, it[1])
            x += TW + G
    return o


def row_w(items):
    return sum(AW if it[0] == 'act' else CV if it[0] == 'chev' else TW for it in items) + G * (len(items) - 1)


AW = 68                # 행동 칸 폭 — 비용 알약 둘(30·2+8)이 들어가게
ORANGE = [('act', launch_mark(11), [(credit_mark, 2)]), ('slot', 'probe1'), ('slot', 'asteroid2'),
          ('act', orbiter_mark(10), [(credit_mark, 1), (energy_mark, 1)]), ('slot', 'land'), ('slot', 'no_moon')]
# 스캔 — 오른쪽 칸을 모두 한다: 처음엔 지구로 신호 1 + 카드 오른쪽 위 신호 1(펼친 선택 카드 줄에서 한 장 골라 그 색으로)
RED = [('act', radar_mark(12), [(credit_mark, 1), (energy_mark, 2)]), ('chev',), ('slot', 'earth1'),
       ('fixed', card_signal_mark(24)), ('slot', 'red2'), ('slot', 'red1'), ('slot', 'red0')]
# 파랑 — [데이터 저장소 3×2]─[빈 기술]─[명성 1]─[빈 기술]─[수입]─[빈 기술]─[빈 기술]─〈데이터 분석〉
#  저장소는 왼쪽 위부터 찬다. 보조 행동으로 저장소의 데이터를 왼쪽 칸부터 하나씩 옮긴다(선이 잇는 차례).
#  〈데이터 분석〉(에너지 1)은 저장소를 뺀 칸의 데이터를 모두 쓰고 파랑 외계인 흔적을 얻는다.
#  빈 기술 칸 = 파랑 칩(위 2점 · 아래 명성2/카드1/크레딧1/에너지1) 자리. 개발 전엔 위 칸(데이터 자리)만 있다.
#  개발하면 빈 기술 칸 아무 데나 칩을 넣고, 위 칸(2점)을 채우면 아래 칸까지 채울 수 있다.
#  위 칸에 이미 데이터가 있어도 칩을 넣을 수 있다 — 위 보상은 못 얻고 데이터는 그대로 얹힌 채.
BLUE = ['slot', ('fixed', 'fame'), 'slot', ('fixed', 'income'), 'slot', 'slot']
SW = 3 * 2 * DR + 2 * 10 + 2 * 12      # 저장소 폭
BW_ROW = SW + G + len(BLUE) * (TW + G) + AW + 42   # + 분석 보상(흔적)

PH = TH + 2 * PAD                    # 색 판 높이(한 줄)
OW = row_w(ORANGE) + 2 * PAD
RW_ = row_w(RED) + 2 * PAD
BW = BW_ROW + 2 * PAD
CW, CHh = 120, 168                   # 카드(상판 가운데 더미와 같은 크기)
KW = 2 * CW + G + 2 * PAD            # 왼쪽 카드 칸 폭 — 시작 자원 카드 · 고른 수입 카드
TOP = 64                             # 위 띠 높이 — 수입 · 자원
TECH_H = PH + 20 + PH
X0 = M + KW + 20                     # 기술 판 왼쪽
W = int(math.ceil(X0 + max(OW + 20 + RW_, BW) + M))
Y0 = M + TOP + 16                    # 카드 칸 · 기술 판 위
H = int(math.ceil(Y0 + TECH_H + M))
TEXTS = []                           # 값 글자 자리 — orbit.json 의 판 faces 에 글자(text)로 얹는다(값은 판의 props)


def value(x, y, w, prop, size=22):
    """값 칸 — 어두운 알약 + 글자 자리. 글자는 이 그림이 아니라 게임 JSON 이 {self.prop} 으로 그린다"""
    TEXTS.append({'shape': 'text', 'x': round(x, 1), 'y': round(y - 16, 1), 'w': w, 'h': 32, 'text': prop if prop.startswith('{') else '{self.%s}' % prop,
                  'fontSize': size, 'color': '#ffffff', 'align': 'center'})
    return '<rect x="%s" y="%s" width="%s" height="32" rx="16" fill="#0a0e1c" stroke="#ffffff" stroke-opacity=".18"/>' % (f(x), f(y - 16), w)


def strip(x, y, w, items, lead='', lw=0, mo=30):
    """띠 — 앞머리 마크(lead, 폭 lw) 뒤로 [(마크, 특성)] 를 고르게: 마크 + 값 칸(마크에서 mo 만큼 오른쪽)"""
    o = '<rect x="%s" y="%s" width="%s" height="%s" rx="14" fill="#1a2036" stroke="%s" stroke-width="1.5" stroke-opacity=".8"/>' % (
        f(x), f(y), f(w), TOP, LINE)
    if lead:
        o += _at(x + lw / 2 + 4, y + TOP / 2, lead)
    step = (w - lw - 16) / len(items)
    vw = min(step - mo - 10, 96)     # 값 칸 폭
    cx = x + lw + 8 + (step - (mo + vw)) / 2   # 마크 + 값 칸 묶음을 제 몫 가운데에
    for mark, prop in items:
        o += _at(cx + mo / 2 - 3, y + TOP / 2, mark)
        o += value(cx + mo, y + TOP / 2, vw, prop, 22 if vw > 40 else 18)
        cx += step
    return o


# 바탕 — 위 하늘(상판 아래 끝과 이어지는 색) → 아래 땅. 그라데이션 대신 8pt 띠(점·선·면만), 둥근 판 모양으로 자른다
SKY = [(0, '#24488a'), (H * .55, '#6fa3d8'), (H - 70, '#a9d0ef')]


def _mix(c0, c1, t):
    a, b_ = [int(c0[i:i + 2], 16) for i in (1, 3, 5)], [int(c1[i:i + 2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(round(a[i] + (b_[i] - a[i]) * t) for i in range(3))


def sky(y):
    for (y0, c0), (y1, c1) in zip(SKY, SKY[1:]):
        if y <= y1:
            return _mix(c0, c1, max(0, (y - y0) / (y1 - y0)))
    return SKY[-1][1]


b = '<defs><clipPath id="pb"><rect x="1" y="1" width="%s" height="%s" rx="18"/></clipPath></defs><g clip-path="url(#pb)">' % (W - 2, H - 2)
for y in range(0, H, 8):
    b += '<rect x="0" y="%d" width="%d" height="9" fill="%s"/>' % (y, W, sky(y + 4))
for i, col in enumerate(('#5d7a3e', '#4d6833', '#3f572a')):   # 땅 — 가운데가 살짝 높은 지평선
    y = H - 46 + i * 16
    b += '<path d="M0 %s Q%s %s %s %s V%s H0 Z" fill="%s"/>' % (f(y + 14), f(W / 2), f(y - 14), W, f(y + 14), H, col)
b += '</g><rect x="1" y="1" width="%s" height="%s" rx="18" fill="none" stroke="%s" stroke-width="2"/>' % (W - 2, H - 2, LINE)
# 위 띠 — 왼쪽: 내 수입(카드 칸 위) · 오른쪽: 내 자원(기술 판 위)
b += strip(M, M, KW, [(credit_mark(11), 'income_credit'), (energy_mark(11), 'income_energy'), (card_mark(11), 'income_card'),
                      (fame_mark(11), 'income_fame')], income_mark(15), 34, 26)   # 카드 = 랜덤 카드 · 명성은 외계인·기업 카드로 생긴다
b += strip(X0, M, OW + 20 + RW_, [(fame_mark(14), 'fame'), (data_mark(14), 'data'), (credit_mark(14), 'credit'),
                                   (energy_mark(14), 'energy'), (vp_mark(0, 0, '', 13), 'vp'),
                                   (card_mark(14, False), '{ownerHand.#children}')])   # 손패 장수 — 보드 주인의 화면 손패(내용은 비공개, 장수만)
# 왼쪽 카드 칸 — 시작 자원 카드 · 고른 수입 카드(아래로 끼워 쌓는다)
b += '<rect x="%s" y="%s" width="%s" height="%s" rx="14" fill="#1a2036" stroke="%s" stroke-width="1.5" stroke-opacity=".8"/>' % (
    f(M), f(Y0), f(KW), f(TECH_H), LINE)
dash = 'fill="none" stroke="#c9d3e8" stroke-width="2" stroke-dasharray="6 5" opacity=".7"'
cx0 = M + PAD
b += '<rect x="%s" y="%s" width="%s" height="%s" rx="10" %s/>' % (f(cx0), f(Y0 + PAD), CW, CHh, dash)   # 시작 자원 카드
b += _at(cx0 + CW / 2, Y0 + PAD + CHh / 2, credit_mark(14) + _at(0, 34, energy_mark(14)))
ix = cx0 + CW + G
b += '<rect x="%s" y="%s" width="%s" height="%s" rx="10" %s/>' % (f(ix), f(Y0 + PAD), CW, f(TECH_H - 2 * PAD), dash)   # 수입 카드 — 아래로 끼운다
b += '<rect x="%s" y="%s" width="%s" height="%s" rx="10" fill="#ffffff" fill-opacity=".05"/>' % (f(ix), f(Y0 + PAD), CW, CHh)
b += _at(ix + CW / 2, Y0 + PAD + CHh / 2, income_mark(20))
for k in range(1, 5):   # 끼운 카드 윗단 자리
    yy = Y0 + PAD + CHh + k * 38
    if yy < Y0 + TECH_H - PAD - 6:
        b += '<path d="M%s %s H%s" stroke="#c9d3e8" stroke-opacity=".25" stroke-width="1.5" stroke-dasharray="4 4"/>' % (f(ix + 8), f(yy), f(ix + CW - 8))
# 주황 — 왼쪽 위 · 빨강 — 오른쪽 위 (색마다 한 줄)
ox, oy = X0, Y0
b += panel(ox, oy, OW, PH, 'orange') + row(ox + PAD, oy + PAD, 'orange', ORANGE)
rx = X0 + OW + 20
b += panel(rx, oy, RW_, PH, 'red') + row(rx + PAD, oy + PAD, 'red', RED)
# 파랑 — 아래 한 줄: 저장소 3×2 ─ 칸 6 ─ 〈데이터 분석〉
by = oy + PH + 20
b += panel(ox, by, BW, PH, 'blue')
x, y = ox + PAD, by + PAD
LY = y + TH / 4                     # 위 칸(데이터 자리) 줄 — 칩의 위 절반 가운데


def spot(cx, cy):
    return '<circle cx="%s" cy="%s" r="%s" fill="#0a0e1c" fill-opacity=".55" stroke="#ffffff" stroke-width="2" stroke-dasharray="5 4"/>' % (f(cx), f(cy), DR)


xs = [x + SW + G + k * (TW + G) + TW / 2 for k in range(len(BLUE))]
hx = x + SW + G + len(BLUE) * (TW + G) + AW / 2
b += '<path d="M%s %s H%s" stroke="#ffffff" stroke-width="4" stroke-opacity=".85"/>' % (f(x + SW - 14 - DR), f(LY), f(hx))   # 저장소 → 칸 → 분석
b += '<rect x="%s" y="%s" width="%s" height="%s" rx="12" fill="%s" stroke="#ffffff" stroke-opacity=".5" stroke-width="1.5"/>' % (
    f(x), f(y), SW, TH, TECH['blue'][1])
for r_ in range(2):                  # 저장소 — 왼쪽 위부터
    for c_ in range(3):
        b += spot(x + 12 + DR + c_ * (2 * DR + 10), LY + r_ * (2 * DR + 14))
for cx, it in zip(xs, BLUE):
    if it == 'slot':                 # 빈 기술 칸 — 파랑 칩이 덮는다(개발 전엔 위 칸만)
        b += slot(cx - TW / 2, y, 'blue', '')
    else:                            # 기술이 필요 없는 칸 — 네모 없이, 아래에 보상
        b += (_at(cx + 5, y + TH * .72, fame_mark(15) + count_num(-17, 0, 1, CNT_S)) if it[1] == 'fame'   # 명성 1
              else _at(cx, y + TH * .72, income_mark(18)))   # 수입 — 숫자 없음(수입 1번)
    b += spot(cx, LY)
b += action(hx - AW / 2, y, 'blue', computer_mark(11), [(energy_mark, 1)], LY)
b += '<circle cx="%s" cy="%s" r="19" fill="%s" stroke="#ffffff" stroke-opacity=".6" stroke-width="1.5"/>' % (f(hx + AW / 2 + 20), f(LY), TECH['blue'][1])
b += reward_icon('trace', 'blue', hx + AW / 2 + 20, LY)   # 데이터 분석 보상 — 파랑 외계인 흔적, 육각형 오른쪽(파랑 판 위라 어두운 원 위에)

open(os.path.join(OUT, 'player_board.svg'), 'w', encoding='utf-8').write(
    '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>' % (W * 2, H * 2, W, H, b))
json.dump({'size': {'w': W, 'h': H}, 'texts': TEXTS}, open(os.path.join(OUT, 'player_board.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('player_board', W, H)
