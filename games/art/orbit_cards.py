"""궤도 탐사(가칭) 카드 — 뒷면 한 장 + 앞면은 표(orbit_cards.csv) 한 줄에 한 장.
  python games/art/orbit_cards.py <출력 폴더>  →  card_back.svg · card_<id>.svg · cards.json(id 목록)
카드 120×168(상판 가운데 더미 · 개인보드 카드 칸과 같은 크기). 점·선·면만. 크기 pt, 파일 픽셀은 2배.
앞면: 왼쪽 위 = 보조 행동(탐사선 이동 1 / 명성 1 / 데이터 1 중 하나) · 오른쪽 위 = 신호(파/노/빨/검 — 구석 삼각형(대각선 + 오른쪽 세로) 안에 |||)
      위 절반 = 어울리는 그림 · 아래 절반 = 카드 효과 · 가운데 왼쪽(위아래 경계) = 비용(보통 크레딧, 외계인 카드는 에너지)
      오른쪽 아래 = 수입(수입으로 낼 때 1회 보상 + 라운드마다 돌아오는 보상 — 같은 것)
외계인 카드도 앞면 구성은 같다(뒷면만 외계인마다 따로 — 나중에 그린다). 157종쯤 — 값은 표로 받고 그림·효과 마크는 생성기에서 카드마다 더한다(지금 표는 예시)."""
import csv, json, math, os, random, sys
from orbit_marks import (CNT_S, CNT_X, SIGNAL, card_mark, count_num, credit_mark, data_mark, energy_mark, f, fame_mark,
                         hex_land_mark, income_mark, launch_mark, move_mark, orbiter_mark, reward_icon, text)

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


# 효과 — 표의 effect 칸: "/" 가 줄바꿈, {종류:값} 이 마크, 나머지는 글.
#   예) {move:2}/{land}/이번 행동으로 화성에 착륙했다면, {vp:2}
#   마크: move launch orbit land (탐사선 이동·발사·궤도·착륙) · vp fame data credit energy card pick income ·
#         sig:red|yellow|blue|black (색 신호) · trace:red|yellow|blue|any (외계인 흔적)
ES, TS = 9, 8          # 마크 크기 · 글 크기(효과 칸 안, 맞추기 전)


def mark(kind, v):
    """효과 마크 하나 — (그림, 폭). 원점 가운데"""
    n = int(v) if v and v.isdigit() else 0
    cnt = count_num(CNT_X * ES / 13.5, 0, n, CNT_S * ES / 13.5) if n else ''
    own = {'move': move_mark, 'launch': launch_mark, 'orbit': orbiter_mark, 'land': hex_land_mark}
    if kind in own:
        return own[kind](ES) + cnt, 2 * ES + (8 if n else 0) + 4
    k = {'sig': 'sig', 'trace': 'trace'}.get(kind, kind)
    val = v if kind in ('sig', 'trace') else (n or None)
    g = reward_icon(k, val, 0, 0)
    return '<g transform="scale(%s)">%s</g>' % (f(ES / 13.5), g), 2 * ES + (8 if n else 0) + 4


def tw(t):
    """글 폭 어림 — 한글·한자는 글 크기만큼, 나머지는 그 반쯤"""
    return sum(TS if ord(ch) > 0x2e80 else TS * .55 for ch in t)


def layout(spec, w):
    """효과를 폭 w 로 줄 나눔 — [[(그림, 폭, 높이)]]"""
    import re
    rows = []                                  # 한 줄 = [(그림, 폭, 높이)]
    for line in spec.split('/'):
        row, used = [], 0.0
        for part in re.split(r'(\{[^}]*\})', line.strip()):
            if not part:
                continue
            if part.startswith('{'):
                kind, _, v = part[1:-1].partition(':')
                g, gw = mark(kind.strip(), v.strip())
                if used + gw > w and row:
                    rows.append(row); row, used = [], 0.0
                row.append((g, gw, 2 * ES + 2)); used += gw
                continue
            buf = ''
            for ch in part:            # 글은 폭이 차면 줄을 바꾼다
                if used + tw(buf + ch) > w and (buf or row):
                    if buf:
                        row.append(('T' + buf, tw(buf), TS + 4))
                    rows.append(row); row, used, buf = [], 0.0, ''
                    if ch == ' ':
                        continue
                buf += ch
            if buf:
                row.append(('T' + buf, tw(buf), TS + 4)); used += tw(buf)
        if row:
            rows.append(row)
    return rows


def effect(spec, x0, y0, w, h, alt):
    """효과 칸 (x0, y0, w, h) 에 맞춰 그린다 — 넘치면 통째로 줄인다. alt = (x, y, w, h) 다른 칸(수입 알약 왼쪽으로 길게) 중 덜 줄어드는 쪽"""
    best = None
    for (ax, ay, aw, ah) in ((x0, y0, w, h), alt):
        rows = layout(spec, aw)
        bw = max(sum(it[1] for it in r) for r in rows)
        bh = sum(max(it[2] for it in r) for r in rows) + (len(rows) - 1)
        k = min(1, aw / bw, ah / bh)
        if not best or k > best[0] + .02:
            best = (k, rows, bw, bh, ax, ay, aw, ah)
    k, rows, bw, bh, x0, y0, w, h = best
    o = '<g transform="translate(%s %s) scale(%s)">' % (f(x0 + w / 2), f(y0 + (h - bh * k) / 2), f(k))
    y = 0
    for r in rows:
        rh = max(it[2] for it in r)
        x = -sum(it[1] for it in r) / 2
        for g, gw, _ in r:
            if g.startswith('T'):
                o += text(x + gw / 2, y + rh / 2 + TS * .36, g[1:], TS, '#1b2a52', 'middle', 600, 0)
            else:
                o += at(x + gw / 2 + (4 if 'count' in g or '<text' in g else 0), y + rh / 2, g)
            x += gw
        y += rh + 1
    return o + '</g>'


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
    # 아래 절반 — 효과(마크 + 글). 비용 원과 수입 알약을 피한다
    o += effect(c['effect'], 8, MID + 17, W - 16, H - 36 - (MID + 17), (8, MID + 17, W - 16 - 54, H - 8 - (MID + 17)))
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
