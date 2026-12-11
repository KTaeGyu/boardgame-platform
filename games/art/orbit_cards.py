"""궤도 탐사(가칭) 카드 — 뒷면 한 장 + 앞면은 표(orbit_cards.csv) 한 줄에 한 장.
  python games/art/orbit_cards.py <출력 폴더>  →  card_back.svg · card_<id>.svg · cards.json(id 목록)
카드 120×168(상판 가운데 더미 · 개인보드 카드 칸과 같은 크기). 점·선·면만. 크기 pt, 파일 픽셀은 2배.
앞면: 왼쪽 위 = 보조 행동(탐사선 이동 1 / 명성 1 / 데이터 1 중 하나) · 오른쪽 위 = 신호(파/노/빨/검 — 구석 삼각형(대각선 + 오른쪽 세로) 안에 |||)
      위 절반 = 어울리는 그림 · 아래 절반 = 카드 효과 · 가운데 왼쪽(위아래 경계) = 비용(보통 크레딧, 외계인 카드는 에너지)
      오른쪽 아래 = 수입(수입으로 낼 때 1회 보상 + 라운드마다 돌아오는 보상 — 같은 것)
외계인 카드도 앞면 구성은 같다(뒷면만 외계인마다 따로 — 나중에 그린다). 157종쯤 — 값은 표로 받고 그림·효과 마크는 생성기에서 카드마다 더한다(지금 표는 예시)."""
import csv, json, math, os, random, sys
from orbit_marks import (CNT_S, SIGNAL, card_mark, count_num, credit_mark, data_mark, energy_mark, f, fame_mark,
                         income_mark, move_mark, text)

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = 120, 168
rnd = random.Random(7)

# 뒷면 — 밤하늘 아래 동산, 그 위에 하늘을 보는 큰 원판 레이더(접시 안테나)와 퍼지는 전파. 그라데이션 대신 띠
SKYB = [(0, '#070b1c'), (90, '#142451'), (130, '#24488a')]


def mix(c0, c1, t):
    a, b_ = [int(c0[i:i + 2], 16) for i in (1, 3, 5)], [int(c1[i:i + 2], 16) for i in (1, 3, 5)]
    return '#%02x%02x%02x' % tuple(round(a[i] + (b_[i] - a[i]) * t) for i in range(3))


b = '<defs><clipPath id="cb"><rect x="1" y="1" width="%d" height="%d" rx="9"/></clipPath></defs><g clip-path="url(#cb)">' % (W - 2, H - 2)
for y in range(0, H, 4):
    yy = y + 2
    c = SKYB[-1][1]
    for (y0, c0), (y1, c1) in zip(SKYB, SKYB[1:]):
        if yy <= y1:
            c = mix(c0, c1, max(0, (yy - y0) / (y1 - y0)))
            break
    b += '<rect x="0" y="%d" width="%d" height="5" fill="%s"/>' % (y, W, c)
for _ in range(30):   # 별 — 위쪽에만
    y = rnd.uniform(8, 90)
    b += '<circle cx="%s" cy="%s" r="%s" fill="#ffffff" opacity="%s"/>' % (f(rnd.uniform(8, W - 8)), f(y), rnd.choice([.4, .6, .9]), f(rnd.uniform(.3, .9) * (1 - y / 120)))
# 동산 — 둥근 언덕 둘(뒤 어둡게 · 앞 밝게)
b += '<path d="M0 %s Q%s %s %s %s V%s H0 Z" fill="#3f572a"/>' % (124, 30, 104, W, 132, H)
b += '<path d="M0 %s Q%s %s %s %s V%s H0 Z" fill="#5d7a3e"/>' % (150, 70, 112, W, 140, H)
# 레이더 — 언덕 꼭대기(70, 122)에 받침 + 기울어진 원판(오른쪽 위 하늘을 본다)
bx, by = 66, 124
b += '<path d="M%s %s L%s %s L%s %s Z" fill="#cfd6e6"/>' % (bx - 12, by, bx + 12, by, bx, by - 22)          # 받침 삼각대
b += '<rect x="%s" y="%s" width="18" height="5" rx="2" fill="#8e95a3"/>' % (bx - 9, by - 3)
cx, cy = bx + 2, by - 30
b += '<g transform="translate(%s %s) rotate(-35)">' % (f(cx), f(cy))
b += '<ellipse cx="0" cy="0" rx="30" ry="11" fill="#f4f6fa" stroke="#8e95a3" stroke-width="1.5"/>'       # 원판(접시 앞면)
b += '<ellipse cx="0" cy="2" rx="22" ry="7" fill="none" stroke="#cfd6e6" stroke-width="1"/>'
b += '<path d="M-30 0 Q0 26 30 0" fill="#cfd6e6" stroke="#8e95a3" stroke-width="1.2"/>'                 # 접시 뒤쪽 볼록
b += '<path d="M0 0 V-22" stroke="#f4f6fa" stroke-width="2"/><circle cy="-23" r="3" fill="#e9ad36"/>'   # 수신 막대
b += '</g>'
# 전파 — 수신점에서 오른쪽 위로 퍼지는 호 셋
rx_, ry_ = cx + 23 * math.sin(math.radians(35)), cy - 23 * math.cos(math.radians(35))
for k, r in enumerate((12, 22, 32)):
    b += '<path d="M%s %s A%s %s 0 0 1 %s %s" fill="none" stroke="#9fc0f0" stroke-width="2" stroke-linecap="round" opacity="%s" transform="rotate(-35 %s %s)"/>' % (
        f(rx_ - r * .7), f(ry_ - r * .7), r, r, f(rx_ + r * .7), f(ry_ - r * .7), f(.9 - k * .25), f(rx_), f(ry_))
b += '</g><rect x="1" y="1" width="%d" height="%d" rx="9" fill="none" stroke="#c9d3e8" stroke-width="2"/>' % (W - 2, H - 2)
b += '<rect x="6" y="6" width="%d" height="%d" rx="6" fill="none" stroke="#c9d3e8" stroke-opacity=".35" stroke-width="1"/>' % (W - 12, H - 12)

def svg(name, body):
    open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(
        '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>' % (W * 2, H * 2, W, H, body))


svg('card_back', b)

MID = 84                       # 위(그림) · 아래(효과) 경계
AUX = {'move': move_mark, 'fame': fame_mark, 'data': data_mark}
COST = {'credit': credit_mark, 'energy': energy_mark}
INCOME = {'credit': lambda s: credit_mark(s), 'energy': lambda s: energy_mark(s), 'card': lambda s: card_mark(s, True)}


def at(x, y, inner):
    return '<g transform="translate(%s %s)">%s</g>' % (f(x), f(y), inner)


def wrap(t, n=11):
    """효과 글 — n 글자마다 줄바꿈(한글 기준)"""
    return [t[i:i + n] for i in range(0, len(t), n)][:4]


def front(c):
    r = random.Random(c['id'])
    o = '<defs><clipPath id="cc"><rect x="1" y="1" width="%d" height="%d" rx="9"/></clipPath></defs><g clip-path="url(#cc)">' % (W - 2, H - 2)
    o += '<rect width="%d" height="%d" fill="#f4f6fa"/>' % (W, H)                        # 아래 절반 — 효과(밝은 바탕)
    o += '<rect width="%d" height="%d" fill="#1b2a52"/>' % (W, MID)                      # 위 절반 — 그림 자리(지금은 별만)
    for _ in range(14):
        o += '<circle cx="%s" cy="%s" r="%s" fill="#ffffff" opacity="%s"/>' % (
            f(r.uniform(6, W - 6)), f(r.uniform(6, MID - 6)), r.choice([.5, .8, 1.1]), f(r.uniform(.3, .9)))
    o += text(W / 2 + 6, MID / 2 + 14, '그림', 11, '#ffffff', 'middle', 700, 0, .35)
    # 오른쪽 위 — 신호: 구석 삼각형(\ 대각선 + | 오른쪽 가장자리) 안에 |||
    T = 40
    o += '<path d="M%s 0 H%s V%s Z" fill="%s"/>' % (W - T, W, T, SIGNAL[c['signal']])
    if c['signal'] == 'black':
        o += '<path d="M%s 0 L%s %s" stroke="#cfd6e6" stroke-width="1.5"/>' % (W - T, W, T)
    for dx, hh in ((-6, 4), (0, 6.5), (6, 4)):
        o += '<path d="M%s %sV%s" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>' % (f(W - 13 + dx), f(13 - hh), f(13 + hh))
    o += '</g>'
    # 왼쪽 위 — 보조 행동 1
    o += '<circle cx="17" cy="17" r="14" fill="#0b1126" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.5"/>'
    o += at(17, 17, AUX[c['aux']](10))
    # 가운데 왼쪽 — 비용(위아래 경계에 걸침)
    o += '<circle cx="19" cy="%s" r="15" fill="#0b1126" stroke="#ffffff" stroke-width="1.5"/>' % MID
    o += at(23, MID, COST[c['cost_kind']](10) + count_num(-11, 0, int(c['cost']), CNT_S))
    # 아래 절반 — 효과(지금은 글)
    for i, line in enumerate(wrap(c['effect'])):
        o += text(W / 2, MID + 26 + i * 14, line, 10, '#1b2a52', 'middle', 600, 0)
    # 오른쪽 아래 — 수입: 수입 마크 + 보상
    o += '<rect x="%s" y="%s" width="50" height="26" rx="13" fill="#0b1126"/>' % (W - 56, H - 32)
    o += at(W - 42, H - 19, income_mark(9)) + at(W - 19, H - 19, INCOME[c['income']](9))
    o += '<rect x="1" y="1" width="%d" height="%d" rx="9" fill="none" stroke="#0b1126" stroke-width="2"/>' % (W - 2, H - 2)
    return o


cards = list(csv.DictReader(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'orbit_cards.csv'), encoding='utf-8')))
for c in cards:
    svg('card_' + c['id'], front(c))
json.dump([c['id'] for c in cards], open(os.path.join(OUT, 'cards.json'), 'w', encoding='utf-8'))
print('cards', len(cards), W, H)
