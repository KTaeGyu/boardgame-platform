"""궤도 탐사(가칭) 마크 — 점수·데이터·카드·신호·수입·명성·에너지·외계인 흔적. 상판(orbit_top)과 태양계(orbit_solar)가 함께 쓴다."""
import math


def f(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')


def text(x, y, s, size, fill='#c9d3e8', anchor='middle', weight=700, spacing=3, op=1):
    return ('<text x="%s" y="%s" text-anchor="%s" font-family="Bahnschrift, \'DIN Alternate\', \'Segoe UI\', sans-serif" '
            'font-size="%s" font-weight="%d" letter-spacing="%s" fill="%s" opacity="%s">%s</text>'
            % (f(x), f(y), anchor, f(size), weight, f(spacing), fill, f(op), s))


# 외계인 흔적 — 빨·노·파, 원색보다 부드럽게. 면마다 밝기만 다르게 (빛 왼쪽 위)
TRACE_COLORS = {
    'red':    ('#f08aa5', '#d23c64', '#a82d4f', '#7d2039'),   # 기술 개발 빨강(진홍)과 같은 계열
    'yellow': ('#f6cf7e', '#e9ad36', '#c98f22', '#9a6a14'),   # rgb(233,173,54)
    'blue':   ('#9fc0f0', '#4a7fd6', '#3a66b0', '#2b4c85'),   # 기술 개발 파랑과 같은 계열
}


def _round_poly(pts, r):
    """꼭짓점을 반지름 r 만큼 둥글린 다각형 경로"""
    n = len(pts); d = ''
    for k in range(n):
        p0, p1, p2 = pts[k - 1], pts[k], pts[(k + 1) % n]
        def toward(a, b_):
            L = math.hypot(b_[0] - a[0], b_[1] - a[1]); return (a[0] + (b_[0] - a[0]) * r / L, a[1] + (b_[1] - a[1]) * r / L)
        s0, s1 = toward(p1, p0), toward(p1, p2)
        d += ('M' if k == 0 else 'L') + '%s %s Q%s %s %s %s ' % (f(s0[0]), f(s0[1]), f(p1[0]), f(p1[1]), f(s1[0]), f(s1[1]))
    return d + 'Z'


def _icon(kind, u):
    """흔적 안쪽 흰 표시 — 원점 중심, 크기 약 2u"""
    sw = f(u * .17)
    o = '<g fill="none" stroke="#fff" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round">' % sw
    if kind == 'bars':   # ||| — 가운데 줄이 길다
        for x, h in ((-.62, .55), (0, .9), (.62, .55)):
            o += '<path d="M%s %sV%s"/>' % (f(x * u), f(-h * u), f(h * u))
        o = o.replace('stroke-width="%s"' % sw, 'stroke-width="%s"' % f(u * .24), 1)
    elif kind == 'nh3':   # NH3 분자 — 가운데 원(N)에서 막대 셋이 원 셋(H)으로. 역삼각형 꼭짓점 쪽(왼위·오위·아래)으로 뻗는다
        o = o.replace('stroke-width="%s"' % sw, 'stroke-width="%s"' % f(u * .2), 1)
        cy = .1 * u
        for deg in (210, 330, 90):
            a = math.radians(deg)
            x, y = .95 * u * math.cos(a), cy + .95 * u * math.sin(a)
            o += '<path d="M0 %s L%s %s"/>' % (f(cy), f(x), f(y))
            o += '<circle cx="%s" cy="%s" r="%s" fill="#fff" stroke="none"/>' % (f(x), f(y), f(u * .27))
        o += '<circle cx="0" cy="%s" r="%s" fill="#fff" stroke="none"/>' % (f(cy), f(u * .36))
    elif kind == 'wifi':
        cy = .55 * u
        for r in (.45, .9, 1.35):
            R = r * u; dx, dy = R * math.sin(math.pi / 4), R * math.cos(math.pi / 4)
            o += '<path d="M%s %s A%s %s 0 0 1 %s %s"/>' % (f(-dx), f(cy - dy), f(R), f(R), f(dx), f(cy - dy))
        o += '<circle cx="0" cy="%s" r="%s" fill="#fff" stroke="none"/>' % (f(cy), f(u * .14))
    elif kind == 'mineral':   # 광석 — 둥글지만 울퉁불퉁한 덩어리 + 작은 결
        R = [1.0, .74, .96, .66, 1.0, .78, .9, .64, .95]
        n = len(R)
        pts = [(R[i] * u * math.cos(2 * math.pi * i / n - 1.4) * 1.1, R[i] * u * .92 * math.sin(2 * math.pi * i / n - 1.4)) for i in range(n)]
        mid = lambda p0, p1: ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
        m0 = mid(pts[-1], pts[0])
        d = 'M%s %s' % (f(m0[0]), f(m0[1]))
        for i in range(n):
            m = mid(pts[i], pts[(i + 1) % n])
            d += ' Q%s %s %s %s' % (f(pts[i][0]), f(pts[i][1]), f(m[0]), f(m[1]))
        o += '<path d="%s Z"/>' % d
        o += '<path d="M%s %s L%s %s L%s %s M%s %s L%s %s"/>' % (   # 깨진 결 — 가장자리에서 Y 자로
            f(-.75 * u), f(.1 * u), f(-.15 * u), f(0), f(.35 * u), f(-.45 * u), f(-.15 * u), f(0), f(.2 * u), f(.55 * u))
    elif kind == 'server':
        for y0 in (-.9, .1):
            o += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s"/>' % (f(-.85 * u), f(y0 * u), f(1.7 * u), f(.8 * u), f(.15 * u))
            o += '<circle cx="%s" cy="%s" r="%s" fill="#fff" stroke="none"/>' % (f(.5 * u), f((y0 + .4) * u), f(.1 * u))
            o += '<path d="M%s %sH%s"/>' % (f(-.55 * u), f((y0 + .4) * u), f(.1 * u))
    return o + '</g>'


# 마커 — 지름 36pt
MR = 18


S3 = 76          # 넘침 역삼각형 — 마커 3개(위2·아래1)가 12pt 간격으로 들어간다 (너비 152)


S3_TOP, S3_BOT = .72, 1.04   # 넘침 역삼각형 — 위 변·아래 꼭짓점 (너비 2s 대비 세로로 조금 길게)


def recycle_tri(s, rc, col, sw, gap, head):
    """재사용 화살표 테두리 — 둥근 역삼각형 둘레를 꼭짓점마다 한 토막씩, 시계 방향 화살표 셋"""
    V = [(-s, -S3_TOP * s), (s, -S3_TOP * s), (0, S3_BOT * s)]
    def lerp(a, b_, t): return (a[0] + (b_[0] - a[0]) * t, a[1] + (b_[1] - a[1]) * t)
    def toward(a, b_, d):
        L = math.hypot(b_[0] - a[0], b_[1] - a[1]); return lerp(a, b_, d / L)
    o = ''
    for k in range(3):
        P0, P1, P2 = V[k - 1], V[k], V[(k + 1) % 3]
        m0, m1 = lerp(P0, P1, .5), lerp(P1, P2, .5)
        e, x = toward(P1, P0, rc), toward(P1, P2, rc)
        pts = [lerp(m0, e, t / 10) for t in range(11)]
        pts += [((1 - t) ** 2 * e[0] + 2 * (1 - t) * t * P1[0] + t * t * x[0], (1 - t) ** 2 * e[1] + 2 * (1 - t) * t * P1[1] + t * t * x[1]) for t in [q / 16 for q in range(1, 17)]]
        pts += [lerp(x, m1, t / 10) for t in range(1, 11)]
        # 길이로 앞 gap · 뒤 gap+head 만큼 잘라낸다
        cum = [0.0]
        for a, b_ in zip(pts, pts[1:]): cum.append(cum[-1] + math.dist(a, b_))
        L = cum[-1]
        def at(d):
            for n in range(1, len(cum)):
                if cum[n] >= d:
                    t = (d - cum[n - 1]) / (cum[n] - cum[n - 1] or 1); return lerp(pts[n - 1], pts[n], t)
            return pts[-1]
        d0, d1 = gap, L - gap
        line = [at(d0)] + [p for p, c in zip(pts, cum) if d0 < c < d1] + [at(d1)]
        # 머리 — 바깥쪽 한 가닥만 (시계 방향으로 돌 때 바깥 = 진행 방향의 왼쪽)
        tip, base = at(d1), at(d1 - head)
        ux, uy = (tip[0] - base[0]) / head, (tip[1] - base[1]) / head
        barb = (base[0] + uy * head * .8, base[1] - ux * head * .8)
        o += '<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"/>' % (
            ' '.join('%s,%s' % (f(px), f(py)) for px, py in line + [barb]), col, f(sw))
    return o


TRACE_ICON = {'red': 'nh3', 'yellow': 'mineral', 'blue': 'server'}


def gem(color, s, op=1.0):
    """외계인 흔적 — 모서리 둥근 역삼각형(너비 2s) + 안쪽 흰 표시"""
    hi, mid, lo, edge = TRACE_COLORS[color]
    tri = [(-s, -.8 * s), (s, -.8 * s), (0, .98 * s)]   # 위 변을 올려 안쪽 표시 위에 여백
    path = _round_poly(tri, s * .5)
    o = '<g opacity="%s">' % f(op)
    o += '<path d="%s" fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>' % (path, mid, edge, f(s * .06))
    o += '<g transform="translate(0 %s)">%s</g>' % (f(-.14 * s), _icon(TRACE_ICON[color], s * .38))
    return o + '</g>'


_ANY = [0]


def gem_any(s):
    """아무 색 외계인 흔적 — 역삼각형을 우상향 대각선 둘로 세 구역(왼쪽부터 빨강·노랑·파랑), 구역마다 작은 표시"""
    _ANY[0] += 1
    cid = 'anyc%d' % _ANY[0]
    tri = [(-s, -.8 * s), (s, -.8 * s), (0, .98 * s)]
    path = _round_poly(tri, s * .5)
    k, y0, cs = 2.4, -.15 * s, (-.4 * s, .14 * s)   # 대각선 — (c, y0) 를 지나고 x 가 1 늘 때 y 가 k 줄어든다
    xl = lambda c, y: c - (y - y0) / k
    edges = (-9 * s,) + cs + (9 * s,)
    o = '<clipPath id="%s"><path d="%s"/></clipPath><g clip-path="url(#%s)">' % (cid, path, cid)
    for i, col in enumerate(('red', 'yellow', 'blue')):
        a, b_ = edges[i], edges[i + 1]
        o += '<path d="M%s %s L%s %s L%s %s L%s %s Z" fill="%s"/>' % (
            f(xl(a, -2 * s)), f(-2 * s), f(xl(b_, -2 * s)), f(-2 * s), f(xl(b_, 2 * s)), f(2 * s), f(xl(a, 2 * s)), f(2 * s), TRACE_COLORS[col][1])
    for c in cs:
        o += '<path d="M%s %s L%s %s" stroke="#ffffff" stroke-width="%s"/>' % (f(xl(c, -2 * s)), f(-2 * s), f(xl(c, 2 * s)), f(2 * s), f(s * .07))
    o += '</g><path d="%s" fill="none" stroke="#3a3f52" stroke-width="%s" stroke-linejoin="round"/>' % (path, f(s * .06))
    # 구역마다 표시 — 그 구역이 삼각형 안에서 차지하는 곳의 무게중심에
    def inside(x, y):
        (x0, y0_), (x1, y1), (x2, y2) = tri
        d = lambda ax, ay, bx, by, cx_, cy_: (ax - cx_) * (by - cy_) - (bx - cx_) * (ay - cy_)
        d1, d2, d3 = d(x, y, x0, y0_, x1, y1), d(x, y, x1, y1, x2, y2), d(x, y, x2, y2, x0, y0_)
        return not ((d1 < 0 or d2 < 0 or d3 < 0) and (d1 > 0 or d2 > 0 or d3 > 0))
    acc = [[0, 0, 0] for _ in range(3)]
    for i in range(41):
        for j in range(41):
            x, y = -s + 2 * s * i / 40, -.8 * s + 1.78 * s * j / 40
            if not inside(x, y): continue
            band = sum(1 for c in cs if x > xl(c, y))
            acc[band][0] += x; acc[band][1] += y; acc[band][2] += 1
    for band, col in enumerate(('red', 'yellow', 'blue')):
        sx, sy, n = acc[band]
        o += '<g transform="translate(%s %s)">%s</g>' % (f(sx / n), f(sy / n), _icon(TRACE_ICON[col], s * .17))
    return o


COUNTED = ('data', 'card', 'pick', 'fame', 'energy')


def reward_row(items, step=30):
    """보상 한 줄 — 원점 가운데. 개수 숫자가 붙는 것은 왼쪽에 자리를 더 둔다. 셋이면 삼각(위 하나 · 아래 둘)"""
    if len(items) == 3:
        return ''.join(reward_icon(kind, v, dx, dy) for (dx, dy), (kind, v) in zip(((0, -13), (-15, 12), (15, 12)), items))
    if len(items) == 4:   # 다이아몬드 — 위 · 왼쪽 · 오른쪽 · 아래
        return ''.join(reward_icon(kind, v, dx, dy) for (dx, dy), (kind, v) in zip(((0, -17), (-17, 0), (17, 0), (0, 17)), items))
    xs, x = [], 0
    for i, (kind, v) in enumerate(items):
        if i:
            x += step + (10 if kind in COUNTED and v else 0)
        xs.append(x)
    mid = (xs[0] + xs[-1]) / 2
    return ''.join(reward_icon(kind, v, xx - mid, 0) for xx, (kind, v) in zip(xs, items))


WING = [(-6, 16), (-3, 14.5), (0, 13), (3, 11.5), (6, 10)]   # 날개 — 가로줄 다섯 (높이, 원 중심에서 끝까지). 숫자 뒤에서 나와 원을 살짝 벗어난다 · 아래로 갈수록 짧다


def vp_mark(x, y, n, r=12):   # 날개 끝(16·r/13)이 첫 칸 원(MR) 안쪽에 들도록
    """점수 — 청록 원 · 숫자 뒤로 지나가는 날개 줄 · 숫자"""
    k = r / 13; t = 2 * k
    o = '<circle cx="%s" cy="%s" r="%s" fill="#538176"/>' % (f(x), f(y), f(r))
    o += '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="#cfe6df" stroke-width="%s" opacity=".8"/>' % (f(x), f(y), f(r * .8), f(.6 * k))   # 안쪽 얇은 원
    for py, L in WING:
        o += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#d6ebe5" stroke="#1e3631" stroke-width=".7"/>' % (
            f(x - L * k), f(y + py * k - t / 2), f(2 * L * k), f(t), f(t / 2))
    return o + text(x, y + r * .41, str(n), r * 1.15, '#ffffff', 'middle', 800, 0).replace(
        '<text ', '<text stroke="#24413a" stroke-width="%s" paint-order="stroke" ' % f(3 * k), 1)


def reward_icon(kind, v, x, y):
    """보상 표시 하나 — (x, y) 가운데"""
    t = lambda inner: '<g transform="translate(%s %s)">%s</g>' % (f(x), f(y), inner)
    if kind == 'vp':
        return vp_mark(x, y, v)
    if kind == 'trace':   # 역삼각형은 무게중심이 위로 뜬다(-0.2s) — 3 내려 무게중심을 (x, y) 에
        return '<g transform="translate(%s %s)">%s</g>' % (f(x), f(y + 3), gem_any(15) if v == 'any' else gem(v, 15))
    if kind == 'data':
        return t(data_mark(13.5) + (count_num(CNT_X, 0, v, CNT_S) if v else ''))
    if kind in ('card', 'pick'):
        return t(card_mark(14, kind == 'card') + (count_num(CNT_X, 0, v, CNT_S) if v else ''))
    if kind == 'fame':
        return t(fame_mark(13.5) + (count_num(CNT_X, 0, v, CNT_S) if v else ''))
    if kind == 'energy':
        return t(energy_mark(13.5) + (count_num(CNT_X, 0, v, CNT_S) if v else ''))
    if kind == 'signal':   # 어느 행성으로 보내는 신호 — 회색 + 작은 행성
        return t(signal_mark('gray', 12) + (mini_planet(v) if v else ''))
    if kind == 'sig':      # 색 신호
        return t(signal_mark(v, 12))
    if kind == 'income':
        return t(income_mark(14))
    if kind == 'credit':
        return t(credit_mark(13.5) + (count_num(CNT_X, 0, v, CNT_S) if v else ''))
    return ''


DARK = '#1e2233'


def card_mark(s, random_=True):
    """카드 — 검은 마름모 안 카드 한 장. 랜덤 카드는 카드에 물음표, 선택 카드는 빈 카드"""
    o = '<path d="M0 %s L%s 0 L0 %s L%s 0 Z" fill="#16171f" stroke="#ffffff" stroke-opacity=".25" stroke-width=".8"/>' % (f(-s), f(s), f(s), f(-s))
    w, h = s * .62, s * .86
    o += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#f4f6fa" transform="rotate(-8)"/>' % (f(-w / 2), f(-h / 2), f(w), f(h), f(s * .08))
    if random_:
        o += '<text x="0" y="%s" text-anchor="middle" font-family="Bahnschrift, sans-serif" font-size="%s" font-weight="800" fill="#16171f" transform="rotate(-8)">?</text>' % (f(s * .24), f(s * .66))
    return o


def diamond(s, fill):
    return '<path d="M0 %s L%s 0 L0 %s L%s 0 Z" fill="%s"/>' % (f(-s), f(s), f(s), f(-s), fill)


def fame_mark(s):
    """명성 — 주황 마름모 안 흰 마이크"""
    o = diamond(s, '#af543f')
    w = s * .3
    o += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#ffffff"/>' % (f(-w / 2), f(-s * .5), f(w), f(s * .56), f(w / 2))
    o += '<path d="M%s %s A%s %s 0 0 0 %s %s" fill="none" stroke="#ffffff" stroke-width="%s" stroke-linecap="round"/>' % (
        f(-s * .26), f(-s * .08), f(s * .26), f(s * .26), f(s * .26), f(-s * .08), f(s * .08))
    o += '<path d="M0 %sV%s M%s %sH%s" stroke="#ffffff" stroke-width="%s" stroke-linecap="round"/>' % (
        f(s * .18), f(s * .38), f(-s * .16), f(s * .4), f(s * .16), f(s * .08))
    return o


def energy_mark(s):
    """에너지 — 초록 마름모 안 흰 번개"""
    pts = [(.1, -.58), (-.26, .06), (-.02, .06), (-.12, .58), (.26, -.1), (.02, -.1)]
    return diamond(s, '#9baa40') + '<path d="M%s Z" fill="#ffffff" stroke="#ffffff" stroke-width="%s" stroke-linejoin="round"/>' % (
        ' L'.join('%s %s' % (f(a * s), f(b * s)) for a, b in pts), f(s * .04))


def credit_mark(s):
    """크레딧 — 금색 마름모 안 흰 «각진 C»: 두꺼운 < 의 두 끝에 네모가 달렸다"""
    o = diamond(s, '#c8962e')
    k = s * .68   # 글자는 마름모 안쪽 여백에 들게 줄인다
    w = k * .2
    o += '<path d="M%s %s L%s 0 L%s %s" fill="none" stroke="#ffffff" stroke-width="%s" stroke-linejoin="miter"/>' % (
        f(k * .24), f(-k * .4), f(-k * .3), f(k * .24), f(k * .4), f(w))
    for sy in (-1, 1):
        o += '<rect x="%s" y="%s" width="%s" height="%s" fill="#ffffff"/>' % (f(k * .14), f(sy * k * .42 - k * .13), f(k * .26), f(k * .26))
    return o


# 탐사선 관련 마크 — 모두 주황 계열, 서로 다른 색
PROBE = {'launch': '#f08a24', 'move': '#d9a01c', 'land': '#8f4416', 'orbit': '#d1462f'}


def rocket(s, col='#ffffff', window=DARK):
    """우주선 실루엣 — 위를 향함, s 는 반 높이쯤"""
    o = '<path d="M0 %s C%s %s %s %s %s %s L%s %s C%s %s %s %s 0 %s Z" fill="%s"/>' % (
        f(-s * .62), f(s * .24), f(-s * .4), f(s * .2), f(s * .1), f(s * .15), f(s * .32), f(-s * .15), f(s * .32),
        f(-s * .2), f(s * .1), f(-s * .24), f(-s * .4), f(-s * .62), col)
    for sx in (-1, 1):   # 날개
        o += '<path d="M%s %s L%s %s L%s %s Z" fill="%s"/>' % (
            f(sx * s * .14), f(s * .02), f(sx * s * .34), f(s * .42), f(sx * s * .14), f(s * .32), col)
    o += '<path d="M%s %s L0 %s L%s %s Z" fill="%s"/>' % (f(-s * .1), f(s * .36), f(s * .58), f(s * .1), f(s * .36), col)   # 불꽃
    return o + '<circle cy="%s" r="%s" fill="%s"/>' % (f(-s * .2), f(s * .1), window)


def launch_mark(s):
    """발사 — 주황 마름모 안 흰 우주선(위로)"""
    return diamond(s, PROBE['launch']) + rocket(s * .78, window=PROBE['launch'])


def move_mark(s):
    """탐사선 이동 — 호박색 마름모 안 비스듬히 나는 흰 우주선 + 뒤로 속도 줄 둘"""
    o = diamond(s, PROBE['move'])
    o += '<g transform="rotate(45)">' + rocket(s * .7, window=PROBE['move']) + '</g>'
    for k in (-1, 1):
        x0, y0 = -s * .2 + k * s * .14, s * .2 + k * s * .14
        o += '<path d="M%s %s L%s %s" stroke="#ffffff" stroke-width="%s" stroke-linecap="round" opacity=".8"/>' % (
            f(x0 - s * .12), f(y0 + s * .12), f(x0 - s * .3), f(y0 + s * .3), f(s * .07))
    return o


def down_chevron(s, col='#cfd6e6'):
    """아래로 꺾인 쐐기 — «소모해서 → 얻는다»"""
    return '<path d="M%s %s L0 %s L%s %s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"/>' % (
        f(-s), f(-s * .45), f(s * .45), f(s), f(-s * .45), col, f(s * .42))


def card_effect_mark(s):
    """카드 효과 — 검은 마름모 안 빈 카드, 카드 오른쪽 위 구석이 대각선으로 칠해짐(오른쪽 위 효과) + 오른쪽 아래에 카드를 쥔 손(손패의 카드)"""
    o = '<path d="M0 %s L%s 0 L0 %s L%s 0 Z" fill="#16171f" stroke="#ffffff" stroke-opacity=".25" stroke-width=".8"/>' % (f(-s), f(s), f(s), f(-s))
    w, h = s * .62, s * .86
    o += '<g transform="rotate(-8)"><rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#f4f6fa"/>' % (f(-w / 2), f(-h / 2), f(w), f(h), f(s * .08))
    c = w * .55
    o += '<path d="M%s %s H%s V%s Z" fill="#e8a23a"/>' % (f(w / 2 - c), f(-h / 2), f(w / 2), f(-h / 2 + c))   # 오른쪽 위 구석
    o += '<path d="M%s %s L%s %s" stroke="#16171f" stroke-width="%s"/></g>' % (f(w / 2 - c), f(-h / 2), f(w / 2), f(-h / 2 + c), f(s * .04))
    # 손 — 오른쪽 아래에서 카드 모서리를 쥔다: 손바닥 + 엄지(카드 위로 겹침)
    hx, hy = s * .38, s * .5
    o += '<g transform="translate(%s %s) rotate(-30)">' % (f(hx), f(hy))
    o += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#f2c9a0" stroke="#16171f" stroke-width="%s"/>' % (
        f(-s * .26), f(-s * .1), f(s * .52), f(s * .4), f(s * .14), f(s * .05))
    for i in range(3):   # 손가락 마디
        o += '<path d="M%s %s V%s" stroke="#16171f" stroke-width="%s" stroke-linecap="round"/>' % (
            f(-s * .1 + i * s * .12), f(s * .12), f(s * .28), f(s * .04))
    o += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#f2c9a0" stroke="#16171f" stroke-width="%s" transform="rotate(-50 %s %s)"/>' % (
        f(-s * .3), f(-s * .26), f(s * .14), f(s * .3), f(s * .07), f(s * .05), f(-s * .23), f(-s * .1))   # 엄지
    return o + '</g>'


def earth_fan_mark(s):
    """지구에서 신호 — 작은 지구 위로 1/8 조각 셋(흰 부채꼴 띠): 양쪽 구역 포함 세 구역 중 고른다"""
    o = ''
    r1, r2 = s * .62, s * 1.05
    for k in (-1, 0, 1):
        a0, a1 = math.radians(-90 + k * 45 - 21), math.radians(-90 + k * 45 + 21)
        p = lambda r, a: '%s %s' % (f(r * math.cos(a)), f(s * .35 + r * math.sin(a)))
        o += '<path d="M%s A%s %s 0 0 1 %s L%s A%s %s 0 0 0 %s Z" fill="#ffffff"/>' % (
            p(r2, a0), f(r2), f(r2), p(r2, a1), p(r1, a1), f(r1), f(r1), p(r1, a0))
    o += '<circle cy="%s" r="%s" fill="#3f86c8" stroke="%s" stroke-width="1"/>' % (f(s * .35), f(s * .4), DARK)
    o += '<path d="M%s %s q%s %s %s %s q%s %s %s %s Z" fill="#4c9a52"/>' % (
        f(-s * .22), f(s * .22), f(s * .12), f(-s * .1), f(s * .22), f(0), f(-s * .02), f(s * .2), f(-s * .2), f(s * .24))
    return o


def lander(s, col='#ffffff'):
    """착륙선 — 둥근 머리 + 몸통 + 벌린 다리 둘(발판)"""
    o = '<path d="M%s %s A%s %s 0 0 1 %s %s Z" fill="%s"/>' % (f(-s * .32), f(-s * .1), f(s * .32), f(s * .32), f(s * .32), f(-s * .1), col)
    o += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/>' % (f(-s * .4), f(-s * .1), f(s * .8), f(s * .26), f(s * .05), col)
    for k in (-1, 1):
        o += '<path d="M%s %s L%s %s M%s %s H%s" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (
            f(k * s * .26), f(s * .16), f(k * s * .5), f(s * .5), f(k * s * .4), f(s * .5), f(k * s * .6), col, f(s * .1))
    return o


def hex_land_mark(s):
    """착륙 — 짙은 적갈색 육각형 안 흰 착륙선(주황 판 위에서 묻히지 않게 같은 계열 어두운 색)"""
    pts = ' '.join('%s,%s' % (f(s * math.cos(math.radians(60 * k))), f(s * math.sin(math.radians(60 * k)))) for k in range(6))
    return '<polygon points="%s" fill="%s" stroke="#ffe2b8" stroke-width="%s" stroke-linejoin="round"/>' % (pts, PROBE['land'], f(s * .06)) + \
        '<g transform="translate(0 %s)">%s</g>' % (f(-s * .05), lander(s * .72))


def moon_mark(s):
    """위성 — 회색 원 + 구덩이"""
    o = '<circle r="%s" fill="#b9bcc4" stroke="%s" stroke-width="1"/>' % (f(s), DARK)
    return o + '<circle cx="%s" cy="%s" r="%s" fill="#80848f"/><circle cx="%s" cy="%s" r="%s" fill="#80848f"/>' % (
        f(-s * .3), f(-s * .2), f(s * .24), f(s * .35), f(s * .3), f(s * .17))


def orbiter_mark(s):
    """궤도선 — 다홍 원 바탕 + 흰 비스듬한 궤도 고리 + 옅은 작은 행성 + 고리 위 위성(몸통 + 태양판)"""
    o = '<circle r="%s" fill="%s" stroke="#ffe2b8" stroke-width="%s"/>' % (f(s), PROBE['orbit'], f(s * .06))
    o += '<ellipse rx="%s" ry="%s" fill="none" stroke="#ffffff" stroke-width="%s" transform="rotate(-20)"/>' % (f(s * .74), f(s * .3), f(s * .07))
    o += '<circle r="%s" fill="#ffe2c4"/>' % f(s * .3)
    x, y = s * .74 * math.cos(math.radians(-55)), s * .3 * math.sin(math.radians(-55)) - s * .2
    o += '<g transform="translate(%s %s) rotate(-20)">' % (f(x), f(y))
    o += '<rect x="%s" y="%s" width="%s" height="%s" fill="#ffffff"/>' % (f(-s * .09), f(-s * .09), f(s * .18), f(s * .18))
    for dx in (-.4, .16):
        o += '<rect x="%s" y="%s" width="%s" height="%s" fill="#ffffff"/>' % (f(dx * s), f(-s * .05), f(s * .24), f(s * .1))
    return o + '</g>'


def asteroid_mark(s):
    """소행성 — 울퉁불퉁한 회갈색 돌 셋"""
    o = ''
    for cx, cy, r in ((-.3, .1, .46), (.36, -.18, .34), (.3, .42, .22)):
        pts = []
        for k in range(9):
            a = math.radians(40 * k + 13)
            rr = r * s * (1 + .16 * math.sin(k * 2.3 + cx * 7))
            pts.append('%s,%s' % (f(cx * s + rr * math.cos(a)), f(cy * s + rr * math.sin(a))))
        o += '<polygon points="%s" fill="#9a8f80" stroke="%s" stroke-width="1" stroke-linejoin="round"/>' % (' '.join(pts), DARK)
    return o


def curved_arrow(x0, y0, x1, y1, bend, w, col='#ffffff'):
    """두꺼운 곡선 화살표 — (x0,y0) 에서 (x1,y1) 로, bend 만큼 위로 휜다"""
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2 - bend
    ang = math.atan2(y1 - my, x1 - mx)
    hx, hy = x1 - w * 1.1 * math.cos(ang), y1 - w * 1.1 * math.sin(ang)
    o = '<path d="M%s %s Q%s %s %s %s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round"/>' % (
        f(x0), f(y0), f(mx), f(my), f(hx), f(hy), col, f(w))
    nx, ny = -math.sin(ang), math.cos(ang)
    return o + '<path d="M%s %s L%s %s L%s %s Z" fill="%s"/>' % (
        f(x1 + w * .4 * math.cos(ang)), f(y1 + w * .4 * math.sin(ang)), f(hx + nx * w * 1.1), f(hy + ny * w * 1.1), f(hx - nx * w * 1.1), f(hy - ny * w * 1.1), col)


# 신호 색 = 구역 색(orbit_solar 의 STAR)과 같게 — 빨·파·노·검
SIGNAL = {'gray': '#8e95a3', 'red': '#dc3a3a', 'blue': '#4a7fd6', 'yellow': '#e9ad36', 'black': '#1c1c22'}


def signal_mark(color, r):
    """신호 — 색 원 안 흰 세로줄 셋(가운데가 길다)"""
    o = '<circle r="%s" fill="%s"/>' % (f(r), SIGNAL[color])
    if color == 'black':   # 어두운 판 위에서 묻히지 않게 밝은 테
        o = '<circle r="%s" fill="%s" stroke="#cfd6e6" stroke-width="%s"/>' % (f(r - r * .05), SIGNAL[color], f(r * .1))
    for dx, hh in ((-.4, .28), (0, .46), (.4, .28)):
        o += '<path d="M%s %sV%s" stroke="#ffffff" stroke-width="%s" stroke-linecap="round"/>' % (f(dx * r), f(-hh * r), f(hh * r), f(r * .24))
    return o


def mini_planet(name):
    """신호 마크 오른쪽 아래에 붙는 아주 작은 행성 — 어느 행성으로 보내는 신호인지"""
    if name == 'mercury':
        o = '<circle cx="9" cy="9" r="5" fill="#a8a29a" stroke="%s" stroke-width="1"/>' % DARK
        o += '<circle cx="7.6" cy="8" r="1.1" fill="#5e5952"/><circle cx="10.4" cy="10.6" r=".8" fill="#5e5952"/>'
        return o
    if name == 'mars':   # 붉은 바탕 + 흰 극관
        o = '<circle cx="9" cy="9" r="5" fill="#c0582c" stroke="%s" stroke-width="1"/>' % DARK
        o += '<path d="M6.6 5.6 Q9 4.6 11.4 5.6" stroke="#fff4ee" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="10.2" cy="10" r=".9" fill="#5a2210"/>'
        return o
    if name == 'saturn':   # 고리 한 줄
        o = '<ellipse cx="9" cy="9" rx="8" ry="2.2" fill="none" stroke="%s" stroke-width="2.6" transform="rotate(-16 9 9)"/>' % DARK
        o += '<circle cx="9" cy="9" r="4.6" fill="#e3cf98" stroke="%s" stroke-width="1"/>' % DARK
        o += '<ellipse cx="9" cy="9" rx="8" ry="2.2" fill="none" stroke="#c9a866" stroke-width="1.2" transform="rotate(-16 9 9)"/>'
        return o
    if name == 'jupiter':   # 띠 두 줄
        o = '<circle cx="9" cy="9" r="5" fill="#e6c48e" stroke="%s" stroke-width="1"/>' % DARK
        o += '<path d="M4.6 7.6H13.4 M4.4 10.6H13.6" stroke="#a5642c" stroke-width="1.1"/>'
        return o
    return ''


def income_mark(s):
    """수입 — 흰 마름모 안 점점 커지는 막대 셋 + 우상향으로 꺾인 화살표"""
    o = '<path d="M0 %s L%s 0 L0 %s L%s 0 Z" fill="#f4f6fa"/>' % (f(-s), f(s), f(s), f(-s))
    base = s * .42
    for i, hh in enumerate((.22, .36, .5)):
        bx = (-.36 + i * .25) * s
        o += '<rect x="%s" y="%s" width="%s" height="%s" fill="%s"/>' % (f(bx), f(base - hh * s), f(s * .17), f(hh * s), DARK if i == 0 else '#e8892c')
    pts = [(-.48, -.02), (-.2, -.24), (-.02, -.12), (.34, -.44)]
    o += '<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linecap="round" stroke-linejoin="round"/>' % (
        ' '.join('%s,%s' % (f(a * s), f(b * s)) for a, b in pts), DARK, f(s * .1))
    tx, ty = .34 * s, -.44 * s
    o += '<path d="M%s %s L%s %s L%s %s Z" fill="%s"/>' % (f(tx + s * .06), f(ty - s * .06), f(tx - s * .2), f(ty - s * .02), f(tx + s * .02), f(ty + s * .2), DARK)
    return o


DATA_BG = '#7581ab'   # 데이터 — 회청색 바탕 · 흰 글자·테두리 두 색만


def data_mark(s):
    """데이터 — 하늘색 마름모(반대각선 s, 바깥 테두리 없음) 안 흰 원, 원 안에 흰 0101/1010/0101. 원점 중심"""
    fs = s * .22
    o = '<path d="M0 %s L%s 0 L0 %s L%s 0 Z" fill="%s"/>' % (f(-s), f(s), f(s), f(-s), DATA_BG)
    o += '<circle r="%s" fill="%s" stroke="#ffffff" stroke-width="%s"/>' % (f(s * .55), DATA_BG, f(s * .07))
    for n, row in enumerate(('0101', '1010', '0101', '1010')):   # 네 줄 · 줄 간격 좁게
        o += '<text x="0" y="%s" text-anchor="middle" font-family="Consolas, monospace" font-size="%s" font-weight="700" fill="#ffffff">%s</text>' % (
            f((n - 1.5) * fs * .88 + fs * .36), f(fs), row)
    return o


CNT_X, CNT_S = -11, 17.5   # 개수 숫자 — 마름모(반대각선 13.5~14) 왼쪽 끝에 절반 넘게 겹친다


def count_num(x, y, n, size=11):
    """개수 — 바탕 없이 테두리 두른 숫자 (x, y 는 숫자 가운데)"""
    return text(x, y + size * .36, str(n), size, '#ffffff', 'middle', 800, 0).replace(
        '<text ', '<text stroke="#0a1022" stroke-width="2.6" paint-order="stroke" ', 1)


import re as _re

# 외계인 마크 — 사용자 스케치(2026-12-05)를 옮김. 1000 칸 기준 · 흰 실루엣 · 눈은 뚫린 구멍(evenodd) · 코·입 없음
_EYE = 'M232 582 C282 570 362 612 388 672 C398 694 382 701 360 699 C300 695 240 652 226 608 C221 592 222 584 232 582 Z'
MARK = ('M500 80 C700 80 848 240 848 430 C848 560 762 700 662 810 C602 875 552 910 500 910 '
        'C448 910 398 875 338 810 C238 700 152 560 152 430 C152 240 300 80 500 80 Z ' + _EYE + ' ' +
        _re.sub(r'(?<![\d.])(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)', lambda m: '%s %s' % (f(1000 - float(m.group(1))), m.group(2)), _EYE))


def alien_mark(size, fill='#ffffff'):
    """원점 중심 외계인 마크 — size 는 머리 높이(pt)"""
    k = size / 830
    return '<path transform="scale(%s) translate(-500 -495)" fill="%s" fill-rule="evenodd" d="%s"/>' % (f(round(k, 4)) if k >= .1 else ('%.4f' % k), fill, MARK)
