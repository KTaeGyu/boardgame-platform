"""궤도 탐사(가칭) 상판 그림 — 상판 · 봉인 덮개 · 외계인 마크 · 흔적 토큰 셋 · 마커 · 세로로 긴 배경.
빛은 왼쪽 위 하나. 원작 없는 디자인. 크기 pt, 파일 픽셀은 2배.
  python games/art/orbit_top.py <출력 폴더>  →  npm run asset -- <출력 폴더>/*.svg  →  games/orbit.json 의 해시를 바꾼다
마커 자리(궤도·착륙 첫 칸, 위성, 흔적 칸)는 이 스크립트가 orbit.json 에 직접 다시 쓴다(write_spots, classes 'spot').
꼬리 자리는 아직 첫 칸(화성은 둘째 칸)뿐 — 정한 것: 궤도 5칸·착륙 4칸, 넘치면 마지막 칸에 쌓는다(구현은 나중).
외계인 자리(ALIEN)는 아직 손으로 — 바꾸면 orbit.json 의 alien_slot spawn 도 (상판 spawn + 좌표)로 맞춘다."""
import math, os, random, re as _re, sys

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = 1800, 1588
rnd = random.Random(7)

# 가운데 비워 둔 공간 — 카드(120×168) 더미 넷(위2·아래2) + 지름 54 토큰이 놓일 만큼. UI 없음
CENTER_SPACE = (736, 72, 328, 640)   # x, y, w, h (상판 좌표)
ALIEN = [(220, 60, 420, 700), (1160, 60, 420, 700)]   # 세로로 길게 — 외계인별 특징이 들어갈 자리
TRACE = [(175, 780, 510, 236), (1115, 780, 510, 236)]


def flat(defs, body):
    """점·선·면만 남긴다 — 화면이 SVG 를 그릴 때마다 다시 계산하는 효과를 걷는다.
    필터(흐림·잡결·빛번짐·안쪽 그림자)는 떼고, 그라데이션은 가운데 색 한 가지로,
    투명해지는 그라데이션(반사광·밤 그림자)과 그림자 사본·성운은 지운다."""
    src = defs + body
    solid, fade = {}, set()
    for m in _re.finditer(r'<(linear|radial)Gradient id="([^"]+)"[^>]*>(.*?)</(?:linear|radial)Gradient>', src, _re.S):
        stops = _re.findall(r'<stop[^>]*?stop-color="([^"]+)"([^>]*)/>', m.group(3))
        if any('stop-opacity' in a for _, a in stops):
            fade.add(m.group(2))
        else:
            solid[m.group(2)] = stops[len(stops) // 2][0]
    drop_f = r'url\(#(?:grain|brushed|haze|blur80|blur2)\)'

    def el(m):
        t = m.group(0)
        if _re.search(r'filter="' + drop_f + '"', t):
            return ''
        if _re.search(r'filter="url\(#soft\d\)"', t) and 'fill="#000"' in t:
            return ''   # 흐린 그림자 사본
        if any('url(#%s)' % g in t for g in fade):
            return ''
        t = _re.sub(r' filter="url\(#[^)]+\)"', '', t)
        return _re.sub(r'url\(#([^)]+)\)', lambda u: solid.get(u.group(1), u.group(0)), t)

    tag = r'<[a-zA-Z]+\b[^<>]*?/?>'
    defs = _re.sub(r'<filter\b.*?</filter>|<(?:linear|radial)Gradient\b.*?</(?:linear|radial)Gradient>', '', defs, flags=_re.S)
    body = _re.sub(r'<filter\b.*?</filter>|<(?:linear|radial)Gradient\b.*?</(?:linear|radial)Gradient>', '', body, flags=_re.S)
    return _re.sub(tag, el, defs), _re.sub(tag, el, body)


def svg(name, w, h, body, defs=''):
    defs, body = flat(defs, body)
    open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(
        '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><defs>%s</defs>%s</svg>'
        % (w * 2, h * 2, w, h, defs, body))


def f(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')


# ── 공통 재질 ────────────────────────────────────────────────
COMMON = '''
<filter id="grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .04 0"/>
  <feComposite in2="SourceGraphic" operator="in"/>
</filter>
<filter id="brushed" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency=".004 .9" numOctaves="3" seed="9" result="n"/>
  <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .08 -.03"/>
  <feComposite in2="SourceGraphic" operator="in"/>
</filter>
<filter id="inset" x="-5%" y="-5%" width="110%" height="110%">
  <feComponentTransfer in="SourceAlpha"><feFuncA type="table" tableValues="1 0"/></feComponentTransfer>
  <feGaussianBlur stdDeviation="7"/><feOffset dx="5" dy="7" result="s"/>
  <feFlood flood-color="#000" flood-opacity=".85"/><feComposite in2="s" operator="in"/>
  <feComposite in2="SourceAlpha" operator="in" result="sh"/>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="sh"/></feMerge>
</filter>
<filter id="drop" x="-10%" y="-10%" width="130%" height="140%">
  <feGaussianBlur in="SourceAlpha" stdDeviation="5"/><feOffset dx="4" dy="7"/>
  <feComponentTransfer><feFuncA type="linear" slope=".7"/></feComponentTransfer>
  <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
  <feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<filter id="haze" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="40"/></filter>
<filter id="soft2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="soft6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
<linearGradient id="steel" x1="0" y1="0" x2=".35" y2="1">
  <stop offset="0" stop-color="#e7ecf5"/><stop offset=".18" stop-color="#9aa6bd"/>
  <stop offset=".5" stop-color="#5d6880"/><stop offset=".78" stop-color="#3a4258"/><stop offset="1" stop-color="#232838"/>
</linearGradient>
<linearGradient id="steelEdge" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".45" stop-color="#ffffff" stop-opacity="0"/>
  <stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/>
</linearGradient>
<linearGradient id="gunmetal" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#4a5368"/><stop offset=".08" stop-color="#363d50"/><stop offset="1" stop-color="#1c2131"/>
</linearGradient>
<radialGradient id="rivet" cx="35%" cy="30%" r="75%">
  <stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="#c3cad8"/><stop offset=".7" stop-color="#5a6378"/><stop offset="1" stop-color="#20242f"/>
</radialGradient>
<linearGradient id="amber" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#c98a1c"/></linearGradient>
<pattern id="hazard" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
  <rect width="18" height="18" fill="#141210"/><rect width="9" height="18" fill="url(#amber)"/>
</pattern>
<pattern id="scan" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="1.3" fill="#000" opacity=".15"/></pattern>
<pattern id="mesh" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#7fe3ff" stroke-width=".5" opacity=".22"/></pattern>
'''


def rivet(x, y, r=4.2):
    return ('<circle cx="%s" cy="%s" r="%s" fill="#000" opacity=".55" filter="url(#soft2)" transform="translate(1.5 2)"/>'
            '<circle cx="%s" cy="%s" r="%s" fill="url(#rivet)"/>'
            '<path d="M%s %sh%s" stroke="#1a1e28" stroke-width="1.1" opacity=".7"/>'
            % (f(x), f(y), f(r), f(x), f(y), f(r), f(x - r * .6), f(y), f(r * 1.2)))


def plate(x, y, w, h, rx, fill='url(#steel)'):
    """돋을새김 금속판 — 아래 그림자 · 몸 · 결 · 빛 받는 모서리"""
    s = '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#000" opacity=".6" filter="url(#soft6)" transform="translate(5 8)"/>' % (f(x), f(y), f(w), f(h), f(rx))
    s += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s"/>' % (f(x), f(y), f(w), f(h), f(rx), fill)
    s += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#fff" filter="url(#brushed)"/>' % (f(x), f(y), f(w), f(h), f(rx))
    s += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="none" stroke="url(#steelEdge)" stroke-width="2"/>' % (f(x + 1), f(y + 1), f(w - 2), f(h - 2), f(rx - 1))
    return s


def well(x, y, w, h, rx, fill):
    """움푹 들어간 자리 — 안쪽 그림자 + 아래쪽 반사 모서리"""
    s = '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" filter="url(#inset)"/>' % (f(x), f(y), f(w), f(h), f(rx), fill)
    s += '<path d="M%s %s h%s a%s %s 0 0 0 %s %s v%s" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.5"/>' % (
        f(x + rx), f(y + h), f(w - 2 * rx), f(rx), f(rx), f(rx), f(-rx), f(-(h - 2 * rx)))
    return s


def text(x, y, s, size, fill='#c9d3e8', anchor='middle', weight=700, spacing=3, op=1):
    return ('<text x="%s" y="%s" text-anchor="%s" font-family="Bahnschrift, \'DIN Alternate\', \'Segoe UI\', sans-serif" '
            'font-size="%s" font-weight="%d" letter-spacing="%s" fill="%s" opacity="%s">%s</text>'
            % (f(x), f(y), anchor, f(size), weight, f(spacing), fill, f(op), s))


def engraved(x, y, s, size, anchor='middle', spacing=3):
    return text(x + .8, y + 1.2, s, size, '#fff', anchor, 700, spacing, .22) + text(x, y, s, size, '#10131c', anchor, 700, spacing, .85)



import re as _re

HEAD = 'M0 -28 C14 -28 24 -20 24 -8 C24 0 21 4 19 9 C16 17 8 25 3 28 Q0 29.5 -3 28 C-8 25 -16 17 -19 9 C-21 4 -24 0 -24 -8 C-24 -20 -14 -28 0 -28 Z'
EYE_L = 'M-4 -2 C-8 -10 -18 -12 -20 -7 C-20 -2 -13 3 -8 3 C-5 3 -3 1 -4 -2 Z'
NOSE = 'M-1.6 9 L-1.2 10.5 M1.6 9 L1.2 10.5'
MOUTH = 'M-3.5 17.5 Q0 18.5 3.5 17.5'


def _mirror(d):
    return _re.sub(r'-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?', lambda m: '%s %s' % (f(-float(m.group().split()[0])), m.group().split()[1]), d)


def _warp(d, turn):
    """3/4 돌린 얼굴 — 먼 쪽(x>0)은 좁히고 가까운 쪽은 조금 넓히고 이목구비를 먼 쪽으로 민다"""
    def m(mt):
        x, y = (float(v) for v in mt.group().split())
        x = x * (1 - turn * .45) if x > 0 else x * (1 + turn * .08)
        return '%s %s' % (f(x), f(y))
    return _re.sub(r'-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?', m, d)


def _shift(d, dx):
    return _re.sub(r'-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?', lambda mt: '%s %s' % (f(float(mt.group().split()[0]) + dx), mt.group().split()[1]), d)


# 외계인 마크 — 사용자 스케치(2026-12-05)를 옮김. 1000 칸 기준 · 흰 실루엣 · 눈은 뚫린 구멍(evenodd) · 코·입 없음
_EYE = 'M232 582 C282 570 362 612 388 672 C398 694 382 701 360 699 C300 695 240 652 226 608 C221 592 222 584 232 582 Z'
MARK = ('M500 80 C700 80 848 240 848 430 C848 560 762 700 662 810 C602 875 552 910 500 910 '
        'C448 910 398 875 338 810 C238 700 152 560 152 430 C152 240 300 80 500 80 Z ' + _EYE + ' ' +
        _re.sub(r'(?<![\d.])(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)', lambda m: '%s %s' % (f(1000 - float(m.group(1))), m.group(2)), _EYE))


def alien_mark(size, fill='#ffffff'):
    """원점 중심 외계인 마크 — size 는 머리 높이(pt)"""
    k = size / 830
    return '<path transform="scale(%s) translate(-500 -495)" fill="%s" fill-rule="evenodd" d="%s"/>' % (f(round(k, 4)) if k >= .1 else ('%.4f' % k), fill, MARK)


# 외계인 흔적 — 빨·노·파, 원색보다 부드럽게. 면마다 밝기만 다르게 (빛 왼쪽 위)
TRACE_COLORS = {
    'red':    ('#f4a3a3', '#e07a7a', '#c45e5e', '#9a4545'),
    'yellow': ('#f6cf7e', '#e9ad36', '#c98f22', '#9a6a14'),   # rgb(233,173,54)
    'blue':   ('#a9cbf2', '#7aa9e0', '#5d8bc4', '#43689a'),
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

TRACE_ICON = {'red': 'bars', 'yellow': 'mineral', 'blue': 'server'}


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


# ── 자리 오브젝트 — 그림과 같은 좌표에서 나온다 ───────────────────
# 판은 그림 한 장, 마커가 놓이는 곳은 그 위의 투명한 자리 오브젝트. 그림을 다시 찍을 때 자리도 함께 다시 쓴다(write_spots)
# — 좌표를 손으로 옮기다 어긋나는 일이 없게. 자리 id 는 이 스크립트가 만든 것만 classes 에 'spot' 을 단다.
KO = {'red': '빨강', 'yellow': '노랑', 'blue': '파랑', 'mercury': '수성', 'venus': '금성', 'mars': '화성', 'jupiter': '목성',
      'saturn': '토성', 'uranus': '천왕성', 'neptune': '해왕성', 'phobos': '포보스·데이모스', 'callisto': '칼리스토', 'ganymede': '가니메데',
      'europa': '유로파', 'io': '이오', 'titan': '타이탄', 'enceladus': '엔셀라두스', 'titania': '티타니아', 'triton': '트리톤'}
SPOTS = []


def spot_circle(id_, name, x, y):
    """마커 하나 놓는 원 자리 (상판 좌표 x, y 가운데)"""
    SPOTS.append(dict(id=id_, name=name, at=(x - MR, y - MR), size=(2 * MR, 2 * MR), max=1, layout='stack',
                      draw=dict(shape='ellipse', fill='#00000001')))


def spot_tri(id_, name, x, y, tri):
    """넘침 역삼각형 — 마커 셋"""
    xs = [p[0] for p in tri]; ys = [p[1] for p in tri]
    x0, y0 = min(xs), min(ys)
    SPOTS.append(dict(id=id_, name=name, at=(x + x0, y + y0), size=(max(xs) - x0, max(ys) - y0), max=3, layout='free',
                      draw=dict(shape='polygon', fill='#00000001', points=[round(v, 1) for px, py in tri for v in (px - x0, py - y0)])))


def write_spots():
    """games/orbit.json 의 자리(classes 에 spot)를 지금 그림의 좌표로 다시 쓴다 — 상판 spawn 만큼 민다"""
    import json
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'orbit.json')
    with open(path, encoding='utf-8') as fp:
        game = json.load(fp)
    objs = game['objects']
    board = next(o for o in objs if o['id'] == 'top_board')
    bx, by = board['spawn']['x'], board['spawn']['y']
    keep = [o for o in objs if 'spot' not in o.get('classes', [])]
    at = next(i for i, o in enumerate(keep) if o['id'] == 'top_board') + 1
    while at < len(keep) and keep[at]['id'].startswith('alien_slot'):
        at += 1
    made = [{
        'id': s['id'], 'name': s['name'], 'classes': ['spot'],
        'size': {'w': round(s['size'][0], 1), 'h': round(s['size'][1], 1)},
        'spawn': {'x': round(bx + s['at'][0], 1), 'y': round(by + s['at'][1], 1)},
        'layer': 0, 'lock': {'move': True}, 'accepts': ['marker'], 'max': s['max'], 'layout': s['layout'],
        'faces': [{'draw': [s['draw']]}],
    } for s in SPOTS]
    game['objects'] = keep[:at] + made + keep[at:]
    with open(path, 'w', encoding='utf-8', newline='\n') as fp:
        json.dump(game, fp, ensure_ascii=False, indent=2)
        fp.write('\n')


# ── 상판 ────────────────────────────────────────────────────
defs = COMMON + '''
<radialGradient id="deep" cx="45%" cy="35%" r="85%"><stop offset="0" stop-color="#18223f"/><stop offset=".6" stop-color="#0c1228"/><stop offset="1" stop-color="#05070f"/></radialGradient>
<linearGradient id="lane" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a16"/><stop offset="1" stop-color="#0d1430"/></linearGradient>
<radialGradient id="screen" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#0f4a57"/><stop offset=".7" stop-color="#06222c"/><stop offset="1" stop-color="#020b10"/></radialGradient>
<radialGradient id="pit" cx="50%" cy="40%" r="80%"><stop offset="0" stop-color="#1d1630"/><stop offset="1" stop-color="#07050d"/></radialGradient>
<radialGradient id="dish" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#f4f7fc"/><stop offset=".45" stop-color="#a9b4c9"/><stop offset="1" stop-color="#3e475d"/></radialGradient>
<radialGradient id="dishIn" cx="60%" cy="70%" r="70%"><stop offset="0" stop-color="#d7deea"/><stop offset="1" stop-color="#596379"/></radialGradient>
<radialGradient id="pad" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#2a3352"/><stop offset="1" stop-color="#0b0f1e"/></radialGradient>
'''

b = ''
# 바깥 금속 틀
b += plate(4, 4, W - 8, H - 8, 30)
for (x, y) in [(22, 22), (W - 22, 22), (22, H - 22), (W - 22, H - 22), (W / 2, 14), (W / 2, H - 14)]:
    b += rivet(x, y, 5)
# 안쪽 우주 판 (움푹)
b += '<clipPath id="inner"><rect x="34" y="34" width="%d" height="%d" rx="18"/></clipPath>' % (W - 68, H - 68)
b += well(34, 34, W - 68, H - 68, 18, 'url(#deep)')
b += '<g clip-path="url(#inner)">'
for cx, cy, r, col, op in [(330, 180, 260, '#4b2d8f', .45), (1500, 160, 300, '#1b5e7d', .42), (900, 560, 360, '#2b3f8f', .35),
                           (620, 420, 200, '#7a2a6a', .22), (1220, 470, 220, '#6a3a9a', .25)]:
    b += '<ellipse cx="%d" cy="%d" rx="%d" ry="%d" fill="%s" opacity="%s" filter="url(#haze)"/>' % (cx, cy, r, r * .6, col, op * .5)
for _ in range(180):
    x, y = rnd.uniform(40, W - 40), rnd.uniform(40, H - 40)
    r = rnd.choice([.35, .5, .5, .7, .9, 1.2])
    col = rnd.choice(['#ffffff', '#ffffff', '#cfe2ff', '#ffe7c4'])
    b += '<circle cx="%s" cy="%s" r="%s" fill="%s" opacity="%s"/>' % (f(x), f(y), f(r), col, f(rnd.uniform(.35, .95)))
for _ in range(3):  # 빛 갈래 있는 밝은 별
    x, y = rnd.uniform(60, W - 60), rnd.uniform(60, 380)
    L = rnd.uniform(7, 13)
    b += '<g transform="translate(%s %s)" opacity=".85"><circle r="1.6" fill="#fff" filter="url(#glow)"/><path d="M%s 0H%s M0 %sV%s" stroke="#fff" stroke-width=".7" opacity=".7"/></g>' % (f(x), f(y), f(-L), f(L), f(-L), f(L))
b += '<rect x="34" y="34" width="%d" height="%d" fill="#fff" filter="url(#grain)"/>' % (W - 68, H - 68)
b += '</g>'

# 가운데 — 그리지 않는다. 외계인이 공개되면 CENTER_SPACE 에 카드·카드 더미가 깔린다

# 외계인 숨은 칸 둘 + 흔적 화면 둘
for i, (x, y, w, h) in enumerate(ALIEN):
    tag = 'AB'[i]
    # 바깥 틀판 (해치 둘레)
    b += plate(x - 26, y - 26, w + 52, h + 52, 22)
    # 경고 띠 — 위아래 가장자리에만
    b += '<clipPath id="hz%d"><rect x="%d" y="%d" width="%d" height="%d" rx="16"/></clipPath>' % (i, x - 16, y - 16, w + 32, h + 32)
    b += '<rect x="%d" y="%d" width="%d" height="%d" rx="16" fill="none" stroke="#0b0e16" stroke-width="1.5"/>' % (x - 16, y - 16, w + 32, h + 32)
    # 해치 구멍
    b += well(x - 4, y - 4, w + 8, h + 8, 10, 'url(#pit)')
    for k, (rx_, ry_) in enumerate([(x - 16, y - 16), (x + w + 16, y - 16), (x - 16, y + h + 16), (x + w + 16, y + h + 16)]):
        b += rivet(rx_, ry_, 4.6)
    # 이름판
    px, py = x + w / 2 - 125, y - 46
    b += plate(px, py, 250, 26, 6, 'url(#gunmetal)')
    b += text(x + w / 2 + 8, py + 18, 'UNKNOWN SIGNAL · ' + tag, 12, '#ffd27a', spacing=4)
    b += '<circle cx="%d" cy="%d" r="3.5" fill="#ff5a4a" filter="url(#glow)"/>' % (px + 14, py + 13)
    # 관 — 해치에서 화면으로
    tx, ty, tw, th = TRACE[i]
    for dx in (-34, 34):
        xx = x + w / 2 + dx
        b += '<rect x="%d" y="%d" width="14" height="%d" rx="4" fill="#000" opacity=".5" filter="url(#soft2)" transform="translate(3 4)"/>' % (xx - 7, y + h + 26, ty - (y + h + 26) - 8)
        b += '<rect x="%d" y="%d" width="14" height="%d" rx="4" fill="url(#steel)" stroke="#0b0e16" stroke-width="1"/>' % (xx - 7, y + h + 26, ty - (y + h + 26) - 8)
        b += '<rect x="%d" y="%d" width="18" height="6" rx="2" fill="url(#gunmetal)" stroke="#0b0e16" stroke-width="1"/>' % (xx - 9, y + h + 34)
    # 흔적 화면 — 베젤 + 화면
    b += plate(tx - 14, ty - 10, tw + 28, th + 20, 14, 'url(#gunmetal)')
    b += well(tx, ty, tw, th, 8, 'url(#screen)')
    b += '<clipPath id="sc%d"><rect x="%d" y="%d" width="%d" height="%d" rx="8"/></clipPath><g clip-path="url(#sc%d)">' % (i, tx, ty, tw, th, i)
    b += '<rect x="%d" y="%d" width="%d" height="%d" fill="url(#scan)"/>' % (tx, ty, tw, th)
    b += '</g>'
    # 흔적 자리 셋 — 위: 마커 1개 원(안에 흔적 표시) · 아래: 넘칠 때 마커 3개 놓는 역삼각형(재사용 화살표 테두리)
    for k, col in enumerate(('red', 'yellow', 'blue')):
        hi, mid, lo, edge = TRACE_COLORS[col]
        sx = tx + tw * (k + .5) / 3
        cy1 = ty + 30 + MR
        b += '<circle cx="%s" cy="%s" r="%s" fill="#041419" filter="url(#inset)"/>' % (f(sx), f(cy1), f(MR))
        b += '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="2"/>' % (f(sx), f(cy1), f(MR), mid)
        b += '<g transform="translate(%s %s)">%s</g>' % (f(sx), f(cy1 + 2), gem(col, 10.5))
        oy2 = cy1 + MR + 16 + S3_TOP * S3
        tri = [(-S3, -S3_TOP * S3), (S3, -S3_TOP * S3), (0, S3_BOT * S3)]
        b += '<path transform="translate(%s %s)" d="%s" fill="%s" fill-opacity=".28"/>' % (f(sx), f(oy2), _round_poly(tri, S3 * .5), mid)
        b += '<g transform="translate(%s %s)" opacity=".9">%s</g>' % (f(sx), f(oy2), recycle_tri(S3, S3 * .5, mid, 3, 7, 9))
        spot_circle('trace_%d_%s' % (i + 1, col), '흔적 %s %d' % (KO[col], i + 1), sx, cy1)
        spot_tri('trace_%d_%s_more' % (i + 1, col), '흔적 %s %d 넘침' % (KO[col], i + 1), sx, oy2, tri)
    b += text(tx + 12, ty + 18, 'TRACE ' + tag, 10, '#7fe3ff', 'start', 700, 3, .8)
    b += text(tx + tw - 12, ty + 18, 'RX %s' % ('-12.4dB', '-9.8dB')[i], 10, '#7fe3ff', 'end', 500, 1.5, .6)

# 행성 줄 — 움푹한 띠
LY, LH = 1054, 500   # 행성 줄 — 지그재그(아래·위)라 두 층
b += well(60, LY, W - 120, LH, 16, 'url(#lane)')
b += '<path d="M76 %d H%d" stroke="#7fe3ff" stroke-width="1" opacity=".25"/>' % (LY + 22, W - 76)
b += text(86, LY + 16, 'SURVEY BELT', 10, '#7fe3ff', 'start', 700, 5, .55)

PLANETS = [
    # 태양계 일곱 — 크기는 순서만 맞춘 줄인 비율. 그림은 직접 그린 것
    dict(name='MERCURY', kind='rock', r=64, at=(175, 1420), slots=True, land=[('vp', 12), ('trace', 'yellow')], land_first=('data', 3), orbit_first=('vp', 3), orbit=[('card', 1), ('signal', 'mercury'), ('signal', 'mercury'), ('income', None)], c=['#c9c4bd', '#8d8780', '#3e3a36']),
    dict(name='VENUS', kind='veil', r=78, at=(390, 1220), slots=True, land=[('vp', 5), ('trace', 'yellow')], land_first=('data', 2), orbit_first=('vp', 3), orbit=[('vp', 6), ('income', None)], c=['#fbeac0', '#e2c27e', '#8a6a34', '#f6e2b0', '#d8b46a']),
    dict(name='MARS', kind='rock', r=78, at=(610, 1410), cap=True, slots=True, land=[('vp', 6), ('trace', 'yellow')], land_first=('data', 2), land_second=('data', 1), orbit_first=('vp', 3), orbit=[('pick', 1), ('signal', 'mars'), ('income', None)],
         moons=[dict(name='PHOBOS · DEIMOS', look='phobos', deg=40, items=[('vp', 8), ('income', None), ('income', None)])], c=['#f0a070', '#c0582c', '#5a2210']),
    dict(name='JUPITER', kind='gas', r=100, at=(870, 1240), slots=True, land=[('vp', 7), ('trace', 'yellow')], land_first=('data', 2), orbit_first=('vp', 3), orbit=[('data', 1), ('signal', 'jupiter'), ('income', None)],
         moons=[dict(name='CALLISTO', look='callisto', deg=116, items=[('vp', 13), ('data', 4)]),
                dict(name='GANYMEDE', look='ganymede', deg=80, items=[('vp', 12), ('fame', 5)]),
                dict(name='EUROPA', look='europa', deg=44, items=[('vp', 7), ('trace', 'yellow'), ('trace', 'yellow')]),
                dict(name='IO', look='io', deg=8, items=[('vp', 10), ('energy', 4)])],
         c=['#f3dcae', '#d39a5c', '#8a4d22', '#f6e7c8', '#b7743c']),
    dict(name='SATURN', kind='ringed', r=92, at=(1160, 1400), ring=-16, slots=True, land=[('vp', 8), ('trace', 'yellow')], land_first=('data', 2), orbit_first=('vp', 3), orbit=[('fame', 2), ('signal', 'saturn'), ('income', None)],
         moons=[dict(name='TITAN', look='titan', deg=20, items=[('vp', 7), ('trace', 'any'), ('trace', 'any')]),
                dict(name='ENCELADUS', look='enceladus', deg=54, items=[('vp', 12), ('sig', 'yellow'), ('sig', 'blue'), ('sig', 'red')])], c=['#f0e6c4', '#c9a866', '#6d5628', '#e8d9a8', '#a8874a']),
    dict(name='URANUS', kind='smooth', r=82, at=(1420, 1225), ring=-78, slots=True, land=[('vp', 9), ('trace', 'yellow')], land_first=('data', 3), orbit_first=('vp', 3), orbit=[('vp', 8), ('card', 3), ('sig', 'black')],
         moons=[dict(name='TITANIA', look='titania', deg=100, items=[('vp', 25)])], c=['#cdf3f4', '#8fd6dc', '#3f8f9a', '#bfe8ea', '#9fd4d8']),
    dict(name='NEPTUNE', kind='deep', r=80, at=(1600, 1400), slots=True, land=[('vp', 10), ('trace', 'yellow')], land_first=('data', 3), orbit_first=('vp', 3), orbit=[('vp', 7), ('data', 4), ('sig', 'black')],
         moons=[dict(name='TRITON', look='triton', deg=60, items=[('vp', 26)])], c=['#8fb4ff', '#3a64d8', '#13286e', '#6f95f0', '#2a4cb0']),
]


def planet(k, cx, cy, p):
    r = p['r']; c = p['c']; kind = p['kind']
    d = ''
    d += '<radialGradient id="b%d" cx="38%%" cy="34%%" r="78%%"><stop offset="0" stop-color="%s"/><stop offset=".55" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient>' % (k, c[0], c[1], c[2])
    d += '<radialGradient id="t%d" cx="30%%" cy="28%%" r="95%%"><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset=".78" stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000" stop-opacity=".92"/></radialGradient>' % k
    d += '<clipPath id="pc%d"><circle cx="%s" cy="%s" r="%s"/></clipPath>' % (k, f(cx), f(cy), f(r))
    g = ''
    slots = p.get('slots')   # 새 자리 디자인(궤도 꼬리 원 · 착륙 원) — 행성마다 하나씩 옮기는 중
    # 착륙 받침 — 판에 찍힌 원형 패드
    if not slots:
        g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="url(#pad)" stroke="#3b4668" stroke-width="1.5"/>' % (f(cx), f(cy + r * .95), f(r * 1.55), f(r * .32))
        g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="none" stroke="#7fe3ff" stroke-width="1" stroke-dasharray="2 4" opacity=".55"/>' % (f(cx), f(cy + r * .95), f(r * 1.35), f(r * .25))
        # 궤도선
        g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="none" stroke="#9fb4e0" stroke-width="1.2" opacity=".35" transform="rotate(-8 %s %s)"/>' % (f(cx), f(cy), f(r + 34), f((r + 34) * .3), f(cx), f(cy))
    ring = p.get('ring')
    if ring is not None:
        ra = ring
        rg = '<g transform="rotate(%s %s %s)">' % (f(ra), f(cx), f(cy))
        for rr, w_, col, op in ((((1.62, 7, c[3], .75), (1.46, 5, c[4], .8), (1.3, 3, c[3], .6)) if slots else ((2.05, 7, c[3], .75), (1.8, 5, c[4], .8), (1.55, 3, c[3], .6))) if kind == 'ringed' else (((1.17, 1.5, c[3], .7), (1.1, 1, c[4], .5)) if slots else ((1.6, 1.5, c[3], .7), (1.45, 1, c[4], .5)))):
            rg += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="none" stroke="%s" stroke-width="%s" opacity="%s"/>' % (f(cx), f(cy), f(r * rr), f(r * rr * .26), col, w_, op)
        rg += '</g>'
        d += '<clipPath id="rb%d"><rect x="%s" y="%s" width="%s" height="%s" transform="rotate(%s %s %s)"/></clipPath>' % (k, f(cx - r * 3), f(cy - r * 3), f(r * 6), f(r * 3), f(ra), f(cx), f(cy))
        d += '<clipPath id="rf%d"><rect x="%s" y="%s" width="%s" height="%s" transform="rotate(%s %s %s)"/></clipPath>' % (k, f(cx - r * 3), f(cy), f(r * 6), f(r * 3), f(ra), f(cx), f(cy))
        g += '<g clip-path="url(#rb%d)">%s</g>' % (k, rg)
    # 대기 테 · 그림자
    g += '<circle cx="%s" cy="%s" r="%s" fill="#000" opacity=".55" filter="url(#soft6)" transform="translate(5 7)"/>' % (f(cx), f(cy), f(r))
    atm = c[0]
    g += '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="5" opacity=".35" filter="url(#soft6)"/>' % (f(cx), f(cy), f(r + 1), atm)
    g += '<circle cx="%s" cy="%s" r="%s" fill="url(#b%d)"/>' % (f(cx), f(cy), f(r), k)
    g += '<g clip-path="url(#pc%d)">' % k
    pr = random.Random(100 + k)
    if kind in ('gas', 'ringed'):
        yy = cy - r
        while yy < cy + r:
            hh = pr.uniform(r * .06, r * .2)
            g += '<rect x="%s" y="%s" width="%s" height="%s" fill="%s" opacity="%s" filter="url(#soft2)" transform="rotate(-8 %s %s)"/>' % (
                f(cx - r * 1.2), f(yy), f(r * 2.4), f(hh), pr.choice(c[1:]), f(pr.uniform(.25, .6)), f(cx), f(cy))
            yy += hh + pr.uniform(0, r * .08)
        if kind == 'gas':  # 폭풍 눈
            g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" stroke="%s" stroke-width="1.5" opacity=".85" transform="rotate(-8 %s %s)"/>' % (
                f(cx + r * .25), f(cy + r * .28), f(r * .22), f(r * .1), c[2], c[3], f(cx), f(cy))
    if kind in ('veil', 'deep'):
        yy = cy - r
        while yy < cy + r:
            hh = pr.uniform(r * .1, r * .26)
            g += '<rect x="%s" y="%s" width="%s" height="%s" fill="%s" opacity="%s" transform="rotate(%s %s %s)"/>' % (
                f(cx - r * 1.2), f(yy), f(r * 2.4), f(hh), pr.choice(c[3:]), f(pr.uniform(.2, .45)), -14 if kind == 'veil' else 0, f(cx), f(cy))
            yy += hh + pr.uniform(r * .04, r * .14)
        if kind == 'deep':  # 어두운 폭풍
            g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" opacity=".8"/>' % (f(cx - r * .2), f(cy - r * .15), f(r * .2), f(r * .11), c[2])
    if kind == 'rock' and p.get('cap'):
        g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#fff4ee" opacity=".9"/>' % (f(cx), f(cy - r * .9), f(r * .38), f(r * .16))
    if kind == 'rock':
        for _ in range(16):
            a = pr.uniform(0, 2 * math.pi); dd = pr.uniform(0, r * .9); cr = pr.uniform(r * .04, r * .16)
            x, y = cx + dd * math.cos(a), cy + dd * math.sin(a)
            g += '<circle cx="%s" cy="%s" r="%s" fill="%s" opacity=".55"/><path d="M%s %s a%s %s 0 0 0 %s %s" fill="none" stroke="#ffe0c0" stroke-width="%s" opacity=".45"/>' % (
                f(x), f(y), f(cr), c[2], f(x + cr * .7), f(y - cr * .7), f(cr), f(cr), f(-cr * 1.4), f(cr * 1.4), f(max(.6, cr * .25)))
    if kind == 'ocean':
        for _ in range(5):  # 대륙
            a = pr.uniform(0, 2 * math.pi); dd = pr.uniform(0, r * .7)
            x, y = cx + dd * math.cos(a), cy + dd * math.sin(a)
            pts = ' '.join('%s,%s' % (f(x + pr.uniform(.5, 1) * r * .28 * math.cos(t / 9 * 2 * math.pi)), f(y + pr.uniform(.5, 1) * r * .2 * math.sin(t / 9 * 2 * math.pi))) for t in range(9))
            g += '<polygon points="%s" fill="#3f9a5a" opacity=".85" filter="url(#soft2)"/>' % pts
        for _ in range(7):  # 구름
            g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#fff" opacity=".55" filter="url(#soft2)" transform="rotate(-12 %s %s)"/>' % (
                f(cx + pr.uniform(-r, r)), f(cy + pr.uniform(-r, r)), f(pr.uniform(r * .2, r * .5)), f(r * .05), f(cx), f(cy))
    if kind == 'ice':
        for _ in range(9):
            x, y = cx + pr.uniform(-r, r), cy + pr.uniform(-r, r)
            pts = 'M%s %s' % (f(x), f(y))
            for _ in range(4):
                x += pr.uniform(-r * .3, r * .3); y += pr.uniform(-r * .2, r * .2)
                pts += ' L%s %s' % (f(x), f(y))
            g += '<path d="%s" fill="none" stroke="%s" stroke-width="1" opacity=".7"/>' % (pts, c[2])
        g += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#fff" opacity=".7" filter="url(#soft2)"/>' % (f(cx), f(cy - r * .92), f(r * .55), f(r * .18))
    if kind == 'lava':
        for _ in range(10):
            x, y = cx + pr.uniform(-r, r), cy + pr.uniform(-r, r)
            pts = 'M%s %s' % (f(x), f(y))
            for _ in range(5):
                x += pr.uniform(-r * .25, r * .25); y += pr.uniform(-r * .25, r * .25)
                pts += ' L%s %s' % (f(x), f(y))
            g += '<path d="%s" fill="none" stroke="%s" stroke-width="%s" filter="url(#glow)" opacity=".9"/>' % (pts, c[2], f(pr.uniform(1, 2.2)))
    # 밤 쪽 그림자 + 빛 반사
    g += '<circle cx="%s" cy="%s" r="%s" fill="url(#t%d)"/>' % (f(cx), f(cy), f(r), k)
    g += '<circle cx="%s" cy="%s" r="%s" fill="#fff" filter="url(#grain)"/>' % (f(cx), f(cy), f(r))
    g += '</g>'
    # 빛 받는 가장자리 초승달
    g += '<path d="M%s %s A%s %s 0 0 1 %s %s" fill="none" stroke="%s" stroke-width="1.6" opacity=".7"/>' % (
        f(cx - r * .94), f(cy + r * .3), f(r), f(r), f(cx + r * .3), f(cy - r * .94), atm)
    if ring is not None:
        g += '<g clip-path="url(#rf%d)">%s</g>' % (k, rg)
    if slots:
        # 궤도 탐사 구역(행성 바깥) · 착륙 구역(행성 안) — 같은 모양: 첫 칸 원 + 두 줄 꼬리
        pid = p['name'].lower()
        R1, R2 = r + MR + 16, r - MR - 10
        spot_circle('orbit_%s' % pid, '%s 궤도 첫 칸' % KO[pid], cx + R1 * math.cos(math.radians(210)), cy + R1 * math.sin(math.radians(210)))
        spot_circle('land_%s' % pid, '%s 착륙 첫 칸' % KO[pid], cx - R2, cy)
        if p.get('land_second'):
            a2 = math.pi + (2 * MR + 5) / R2
            spot_circle('land_%s_2' % pid, '%s 착륙 둘째 칸' % KO[pid], cx + R2 * math.cos(a2), cy + R2 * math.sin(a2))
        g += orbit_slot(cx, cy, r + MR + 16, start=210, sweep=120, bonus=p.get('orbit_first')) + orbit_slot(cx, cy, r - MR - 10, under=True, bonus=p.get('land_first'), bonus2=p.get('land_second'))
    if p.get('land'):
        g += land_reward(cx, cy, p['land'])
    if p.get('orbit'):   # 궤도 탐사 공통 보상 — 행성 위 가운데, 꼬리 바깥 원에 반쯤 걸친다
        g += orbit_reward(cx, cy - (r + MR + 16 + MR), p['orbit'])
    for m in p.get('moons', ()):   # 위성 — 궤도 원(궤도 길 가운데)의 아래쪽 반을 따라. 각도는 시계 방향(0=오른쪽, 90=아래)
        a = math.radians(m['deg']); R = r + MR + 16
        g += moon(cx + R * math.cos(a), cy + R * math.sin(a), m, a)
        mid_ = m['look']
        spot_circle('moon_%s' % mid_, '위성 %s' % KO[mid_], cx + R * math.cos(a), cy + R * math.sin(a))
    return d, g


MOON_R = 26   # 위성 크기 — 가운데 마커 자리(MR) 둘레로 조금 남는다
MOON_LOOK = {   # 바탕 · 어두운 점 · 밝은 테
    'phobos': ('#9a8576', '#5e4c40', '#c9b4a2'),
    'callisto': ('#6f6a63', '#3e3a36', '#d8d2c8'),
    'ganymede': ('#a39d92', '#6b655c', '#d9d3c8'),
    'europa': ('#ebdfc6', '#a8774c', '#fff8ea'),
    'io': ('#e8cf62', '#c46a2a', '#fff1b0'),
    'titan': ('#d9a24a', '#a8742a', '#f4d08a'),
    'enceladus': ('#e9eef2', '#9fb4c4', '#ffffff'),
    'titania': ('#b5aaa0', '#7a6f66', '#e2d8ce'),
    'triton': ('#e3cfc8', '#a88a82', '#fff4ef'),
}


def moon(x, y, m, a=math.pi / 2):
    """위성 — 작은 구 + 가운데 마커 자리(노란 원), 자리 안에 보상(보통의 2/3)"""
    base, dark, rim = MOON_LOOK[m['look']]
    pr = random.Random(m['name'])
    o = ''
    if m['look'] == 'phobos':   # 포보스·데이모스 — 위성 하나로 친다. 뒤에 작은 데이모스
        o += '<circle cx="%s" cy="%s" r="13" fill="#7d6a5c"/><circle cx="%s" cy="%s" r="2.4" fill="%s"/>' % (f(x + 26), f(y - 18), f(x + 29), f(y - 21), dark)
    o += '<circle cx="%s" cy="%s" r="%s" fill="%s"/>' % (f(x), f(y), MOON_R, base)
    for _ in range(7):
        t = pr.uniform(0, 2 * math.pi); dd = pr.uniform(MOON_R * .3, MOON_R * .85)
        if m['look'] == 'europa':   # 얼음 줄무늬
            o += '<path d="M%s %s l%s %s" stroke="%s" stroke-width="1.2" opacity=".7" stroke-linecap="round"/>' % (
                f(x + dd * math.cos(t)), f(y + dd * math.sin(t)), f(pr.uniform(-9, 9)), f(pr.uniform(-5, 5)), dark)
        else:
            o += '<circle cx="%s" cy="%s" r="%s" fill="%s" opacity=".8"/>' % (f(x + dd * math.cos(t)), f(y + dd * math.sin(t)), f(pr.uniform(1.6, 3.4)), dark)
    o += '<path d="M%s %s A%s %s 0 0 1 %s %s" fill="none" stroke="%s" stroke-width="1.6" opacity=".8"/>' % (
        f(x - MOON_R * .94), f(y + MOON_R * .3), MOON_R, MOON_R, f(x + MOON_R * .3), f(y - MOON_R * .94), rim)
    o += '<circle cx="%s" cy="%s" r="%s" fill="#0a1022" fill-opacity=".45" stroke="%s" stroke-width="2.5"/>' % (f(x), f(y), f(MR), SLOT)
    o += '<g transform="translate(%s %s) scale(.667)">%s</g>' % (f(x), f(y), reward_row(m['items']))
    o += name_tag(x, y, MOON_R, m['name'], 8, 2, below=True)
    return o


def name_tag(x, y, r, name, size, spacing, right=False, below=False):
    """이름표 — 반투명 검은 띠 위 글자. 원(반지름 r)의 왼쪽 아래(right 면 오른쪽 아래)에 살짝 걸친다"""
    w = len(name) * (size * .64 + spacing) + 12; h = size + 8
    ex, ey = x + r * .707 * (1 if right else -1), y + r * .707
    mx = ex + (w / 2 - 14) * (1 if right else -1); my = ey + h * .3
    if below:   # 원 바로 아래 가운데에 걸친다 — 이웃한 위성 쪽으로 번지지 않게
        mx, my = x, y + r + h * .1
    o = '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="#000000" fill-opacity=".55"/>' % (f(mx - w / 2), f(my - h / 2), f(w), f(h), f(h / 2))
    return o + text(mx + spacing / 2, my + size * .36, name, size, '#c9d3e8', 'middle', 700, spacing, .9)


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


RW = 38   # 착륙 보상 한 칸 간격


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


def land_reward(cx, cy, items):
    """착륙 공통 보상 — 첫 칸(점수)이 행성 한가운데, 다음 보상은 오른쪽으로 이어진다"""
    o = ''
    for n, (kind, v) in enumerate(items):
        x = cx + RW * n
        o += reward_icon(kind, v, x, cy)
    return o


OW = 34   # 궤도 탐사 보상 한 칸 간격


def orbit_reward(cx, y, items):
    """궤도 탐사 공통 보상 — 가운데 정렬 한 줄"""
    xs, x = [], 0
    for i, (kind, v) in enumerate(items):   # 개수 숫자가 붙는 칸은 왼쪽에 자리를 더 둔다
        if i:
            x += OW + (10 if kind in COUNTED and v else 0)
        xs.append(x)
    mid = (xs[0] + xs[-1]) / 2
    return ''.join(reward_icon(kind, v, cx + xx - mid, y) for xx, (kind, v) in zip(xs, items))


def reward_icon(kind, v, x, y):
    """보상 표시 하나 — (x, y) 가운데"""
    t = lambda inner: '<g transform="translate(%s %s)">%s</g>' % (f(x), f(y), inner)
    if kind == 'vp':
        return vp_mark(x, y, v)
    if kind == 'trace':
        return '<g transform="translate(%s %s)">%s</g>' % (f(x), f(y - 1.5), gem_any(15) if v == 'any' else gem(v, 15))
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


SIGNAL = {'gray': '#8e95a3', 'red': '#d9534f', 'blue': '#4a7fd6', 'yellow': '#e9ad36', 'black': '#1c1c22'}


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


SLOT = '#ffd27a'   # 궤도·착륙 자리(원·꼬리) 색 — 노랑


def orbit_slot(cx, cy, R, start=180, sweep=185, under=False, bonus=None, bonus2=None):
    """궤도 자리 — 첫 칸(선점 보너스 자리, 마커 원) + 그 원에서 시계 방향으로 도는 두 줄 꼬리.
    두 줄 사이가 두 번째 이후 탐사선이 끝없이 들어오는 길이다 — 끝은 옅어지며 열려 있다"""
    half = MR                          # 길 너비의 절반 = 마커 반지름 — 첫 칸 원이 길 머리에 딱 맞는다
    a0 = math.radians(start)
    n = 40
    o = ''
    for rr in (R - half, R + half):
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            b0, b1 = a0 + math.radians(sweep) * t0, a0 + math.radians(sweep) * t1
            op = 1 if t0 < .6 else max(.05, 1 - (t0 - .6) / .4)
            seg = 'M%s %s A%s %s 0 0 1 %s %s' % (
                f(cx + rr * math.cos(b0)), f(cy + rr * math.sin(b0)), f(rr), f(rr), f(cx + rr * math.cos(b1)), f(cy + rr * math.sin(b1)))
            if under:   # 행성 표면 위 — 어두운 밑줄로 떼어 낸다
                o += '<path d="%s" fill="none" stroke="#0a1022" stroke-width="5" opacity="%s"/>' % (seg, f(op * .45))
            o += '<path d="%s" fill="none" stroke="%s" stroke-width="2" opacity="%s"/>' % (seg, SLOT, f(op * (1 if under else .8)))
    # 첫 칸 — 길 머리에 지름을 맞춘 마커 원(두 줄이 원의 양옆에서 이어진다)
    sx, sy = cx + R * math.cos(a0), cy + R * math.sin(a0)
    o += '<circle cx="%s" cy="%s" r="%s" fill="#0a1022" fill-opacity=".45" stroke="%s" stroke-width="2.5"/>' % (f(sx), f(sy), f(MR), SLOT)
    if bonus:   # 선점 보너스 — 첫 칸 원 안에
        o += '<g transform="translate(%s %s)">%s</g>' % (f(sx), f(sy), bonus_icon(*bonus))
    if bonus2:   # 두 번째 탐사선 보너스 — 첫 칸 바로 다음, 길 위에 같은 원
        a2 = a0 + (2 * MR + 5) / R
        sx, sy = cx + R * math.cos(a2), cy + R * math.sin(a2)
        o += '<circle cx="%s" cy="%s" r="%s" fill="#0a1022" fill-opacity=".45" stroke="%s" stroke-width="2.5"/>' % (f(sx), f(sy), f(MR), SLOT)
        o += '<g transform="translate(%s %s)">%s</g>' % (f(sx), f(sy), bonus_icon(*bonus2))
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


def bonus_icon(kind, n):
    """첫 칸 원(반지름 MR) 안에 들어가는 보너스 표시 — 원점 중심. 개수는 마크 왼쪽(9시) 숫자"""
    if kind == 'data':
        return '<g transform="translate(3 0)">%s</g>' % data_mark(13.5) + count_num(CNT_X + 3, 0, n, CNT_S)   # 숫자가 마크 왼쪽 끝에 겹친다
    if kind == 'vp':     # 점수 — 착륙 보상과 같은 표시
        return vp_mark(0, 0, n)
    return ''


for k, p in enumerate(PLANETS):   # 자리는 행성마다 손으로(at) — 크기가 달라 줄 맞춤 대신 빈 곳에 맞춘다
    cx, cy = p['at']
    d_, g_ = planet(k, cx, cy, p)
    defs += d_
    b += g_
    b += name_tag(cx, cy, p['r'], p['name'], 10, 3)

svg('top_board', W, H, b, defs)
write_spots()

# ── 외계인 덮개 — 금속 셔터 ──────────────────────────────────
w, h = 420, 700
defs = COMMON + '''
<linearGradient id="slat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e6290"/><stop offset=".12" stop-color="#4a3f6a"/><stop offset=".85" stop-color="#2a2342"/><stop offset="1" stop-color="#15111f"/></linearGradient>
<radialGradient id="core" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#e6d6ff"/><stop offset=".35" stop-color="#9a6cff"/><stop offset="1" stop-color="#2a1660"/></radialGradient>
<linearGradient id="seam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b18cff" stop-opacity="0"/><stop offset=".5" stop-color="#d9c8ff"/><stop offset="1" stop-color="#b18cff" stop-opacity="0"/></linearGradient>
'''
b = '<rect x="0" y="0" width="%d" height="%d" rx="9" fill="#120e1c"/>' % (w, h)
b += '<clipPath id="cv"><rect x="3" y="3" width="%d" height="%d" rx="7"/></clipPath><g clip-path="url(#cv)">' % (w - 6, h - 6)
n = round((h - 6) / 28)   # 차폐막 판자 — 한 장 28pt 안팎
sh = (h - 6) / n
for k in range(n):
    yy = 3 + k * sh
    b += '<rect x="3" y="%s" width="%d" height="%s" fill="url(#slat)"/>' % (f(yy), w - 6, f(sh))
    b += '<path d="M3 %sH%d" stroke="#fff" stroke-opacity=".28" stroke-width="1"/>' % (f(yy + 1), w - 3)
b += '<rect x="3" y="3" width="%d" height="%d" fill="#fff" filter="url(#brushed)"/>' % (w - 6, h - 6)
b += '<rect x="%s" y="3" width="3" height="%d" fill="url(#seam)" opacity=".0"/>' % (f(w / 2 - 1.5), h - 6)
b += '<path d="M%s 3V%d" stroke="#0a0812" stroke-width="3"/><path d="M%s 3V%d" stroke="#b18cff" stroke-width="1" opacity=".75" filter="url(#glow)"/>' % (f(w / 2), h - 3, f(w / 2), h - 3)
b += '</g>'
b += '<rect x="1.5" y="1.5" width="%d" height="%d" rx="8" fill="none" stroke="url(#steelEdge)" stroke-width="2.5"/>' % (w - 3, h - 3)
# 가운데 — 둥근 창 안의 외계인 마크
cx, cy = w / 2, h / 2
b += '<circle cx="%s" cy="%s" r="74" fill="#000" opacity=".6" filter="url(#soft6)" transform="translate(4 6)"/>' % (f(cx), f(cy))
b += '<circle cx="%s" cy="%s" r="72" fill="url(#steel)"/><circle cx="%s" cy="%s" r="72" fill="#fff" filter="url(#brushed)"/>' % (f(cx), f(cy), f(cx), f(cy))
b += '<circle cx="%s" cy="%s" r="71" fill="none" stroke="url(#steelEdge)" stroke-width="2"/>' % (f(cx), f(cy))
for k in range(8):
    a = k / 8 * 2 * math.pi + math.pi / 8
    b += rivet(cx + 62 * math.cos(a), cy + 62 * math.sin(a), 3.6)
b += '<circle cx="%s" cy="%s" r="53" fill="#0c0916" filter="url(#inset)"/>' % (f(cx), f(cy))
b += '<g transform="translate(%s %s)">%s</g>' % (f(cx), f(cy + 2), alien_mark(72))
b += text(cx, h - 26, 'SEALED', 13, '#d9c8ff', spacing=8, op=.85)
for (x, y) in [(14, 14), (w - 14, 14), (14, h - 14), (w - 14, h - 14)]:
    b += rivet(x, y, 4)
svg('alien_sealed', w, h, b, defs)
# 자원용 외계인 아이콘 — 64pt 정사각, 선만
svg('alien_icon', 64, 64, '<g transform="translate(32 32)">' + alien_mark(58) + '</g>')
# 세로로 긴 테이블 배경 — 1920×3200 (상판·중앙판·하판을 위아래로 쌓고 스크롤)
BW, BH = 1920, 3200
br = random.Random(21)
d = ('<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d1430"/>'
     '<stop offset=".5" stop-color="#0a0f24"/><stop offset="1" stop-color="#05070f"/></linearGradient>'
     '<filter id="blur80" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="80"/></filter>'
     '<filter id="blur2"><feGaussianBlur stdDeviation="1.2"/></filter>')
g = '<rect width="%d" height="%d" fill="url(#sky)"/>' % (BW, BH)
for _ in range(9):
    g += '<ellipse cx="%d" cy="%d" rx="%d" ry="%d" fill="%s" opacity="%s" filter="url(#blur80)"/>' % (
        br.uniform(0, BW), br.uniform(0, BH), br.uniform(300, 500), br.uniform(160, 280),
        br.choice(['#4b2d8f', '#1b5e7d', '#2b3f8f']), f(br.uniform(.12, .22)))
for _ in range(900):
    g += '<circle cx="%s" cy="%s" r="%s" fill="#fff" opacity="%s"/>' % (
        f(br.uniform(0, BW)), f(br.uniform(0, BH)), br.choice([.6, .8, 1, 1.3]), f(br.uniform(.3, .85)))
for _ in range(10):
    g += '<g transform="translate(%d %d)" opacity=".75"><circle r="4" fill="#cfe3ff" filter="url(#blur2)"/><circle r="1.6" fill="#fff"/></g>' % (
        br.uniform(0, BW), br.uniform(0, BH))
svg('bg_tall', BW, BH, g, d)
for col in TRACE_COLORS:
    svg('gem_' + col, 64, 64, '<g transform="translate(32 30)" filter="url(#gs)">%s</g>' % gem(col, 26),
        '<filter id="gs" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="1.5" dy="2.5" stdDeviation="1.5" flood-opacity=".45"/></filter>')
# 플레이어 마커 — 네 색. 테두리와 가운데 점은 같은 색, 면은 그보다 아주 조금 옅게
PLAYER_COLORS = {'white': '#e6eaf2', 'purple': '#8a5fcf', 'green': '#3fa66b', 'orange': '#e8843a'}


def _lighten(hx, t):
    r, g, b = (int(hx[i:i + 2], 16) for i in (1, 3, 5))
    return '#%02x%02x%02x' % tuple(round(c + (255 - c) * t) for c in (r, g, b))


for name, c in PLAYER_COLORS.items():
    svg('marker_' + name, 36, 36,
        f'<circle cx="18" cy="18" r="15.5" fill="{_lighten(c, .22)}" stroke="{c}" stroke-width="3"/>'
        f'<circle cx="18" cy="18" r="4.5" fill="{c}"/>')
print('ok')
