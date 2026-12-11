"""궤도 탐사(가칭) 태양계 보드 — 고정 원판 하나 + 공전판 셋(3링·2링·1링). 원작 없는 디자인, 점·선·면만.
  python games/art/orbit_solar.py <출력 폴더>  →  npm run asset -- <출력 폴더>/*.svg  →  games/orbit.json 의 해시를 바꾼다
점수 트랙(1~100, 맨 바깥 고리) · 구역 타일(바깥 도넛) — 1/4 도넛 네 장, 장마다 두 구역(별·색·데이터 칸·보상). 순서·자리(45° 단위)는 섞는다 — 시작할 때 무작위(기능은 나중).
구역 1~8 = 12시 선에서 시계 방향으로 45°씩. 링 1 이 태양 쪽.
공전판은 그림마다 가운데가 원판 가운데와 같아서, 오브젝트를 제자리에서 45°씩 돌리면 된다(공전은 반시계).
칸: 없는 칸 = 이빨 나간 곳(투명, 아래 판이 보인다) · 'empty' = 빈칸(판은 있고 그림 없음)."""
import math, os, random, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orbit_marks import MR, SIGNAL, alien_mark, count_num, fame_mark, reward_icon, reward_row   # noqa: E402

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

RING = [110, 215, 320, 425, 530]   # 링 경계 반지름 — 0~110 은 태양
RIM = 552                          # 원판 테두리 바깥
PAD = 6                            # 공전판 그림 여백


def f(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')


def save(name, size, body):
    open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(
        '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>'
        % (size * 2, size * 2, size, size, body))


def pt(c, R, deg):   # 12시 = 0°, 시계 방향
    a = math.radians(deg)
    return c + R * math.sin(a), c - R * math.cos(a)


def cell_path(c, r1, r2, s):
    a0, a1 = 45 * (s - 1), 45 * s
    x0, y0 = pt(c, r2, a0); x1, y1 = pt(c, r2, a1); x2, y2 = pt(c, r1, a1); x3, y3 = pt(c, r1, a0)
    return 'M%s %s A%s %s 0 0 1 %s %s L%s %s A%s %s 0 0 0 %s %s Z' % (
        f(x0), f(y0), f(r2), f(r2), f(x1), f(y1), f(x2), f(y2), f(r1), f(r1), f(x3), f(y3))


def arc(c, R, a0, a1):
    x0, y0 = pt(c, R, a0); x1, y1 = pt(c, R, a1)
    return 'M%s %s A%s %s 0 0 1 %s %s' % (f(x0), f(y0), f(R), f(R), f(x1), f(y1))


def radial(c, r1, r2, a):
    x0, y0 = pt(c, r1, a); x1, y1 = pt(c, r2, a)
    return 'M%s %s L%s %s' % (f(x0), f(y0), f(x1), f(y1))


# ── 칸 안 그림 — 칸 가운데 기준, 위(-y)가 바깥(태양 반대쪽) ──────────────
PLANET = {   # 반지름 · 종류 · 색(밝은·바탕·어두운·띠1·띠2)
    'earth':   (25, 'ocean', ['#bfe2ff', '#3a7fd0', '#173a7a']),
    'mercury': (17, 'rock', ['#c9c4bd', '#8d8780', '#3e3a36']),
    'venus':   (23, 'veil', ['#fbeac0', '#e2c27e', '#8a6a34', '#f6e2b0', '#d8b46a']),
    'mars':    (20, 'rock', ['#f0a070', '#c0582c', '#5a2210']),
    'jupiter': (36, 'gas', ['#f3dcae', '#d39a5c', '#8a4d22', '#f6e7c8', '#b7743c']),
    'saturn':  (28, 'ringed', ['#f0e6c4', '#c9a866', '#6d5628', '#e8d9a8', '#a8874a']),
    'uranus':  (27, 'smooth', ['#cdf3f4', '#8fd6dc', '#3f8f9a', '#bfe8ea', '#9fd4d8']),
    'neptune': (27, 'deep', ['#8fb4ff', '#3a64d8', '#13286e', '#6f95f0', '#2a4cb0']),
}
_clip = [0]


def planet(name):
    r, kind, c = PLANET[name]
    pr = random.Random(name)
    _clip[0] += 1
    cid = 'pc%d' % _clip[0]
    s = '<defs><clipPath id="%s"><circle r="%s"/></clipPath></defs>' % (cid, f(r))
    if kind == 'ringed':   # 고리 뒤쪽
        s += '<ellipse rx="%s" ry="%s" fill="none" stroke="%s" stroke-width="5" opacity=".8" transform="rotate(-16)"/>' % (f(r * 1.6), f(r * .42), c[3])
    s += '<circle r="%s" fill="%s"/>' % (f(r), c[1])
    s += '<g clip-path="url(#%s)">' % cid
    if kind in ('gas', 'ringed', 'veil', 'deep'):
        y = -r
        while y < r:
            h = pr.uniform(r * .08, r * .22)
            s += '<rect x="%s" y="%s" width="%s" height="%s" fill="%s" opacity="%s" transform="rotate(-8)"/>' % (
                f(-r * 1.3), f(y), f(r * 2.6), f(h), pr.choice(c[3:] if kind in ('veil', 'deep') else c[1:]), f(pr.uniform(.3, .6)))
            y += h + pr.uniform(r * .03, r * .12)
    if kind == 'gas':
        s += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" stroke="%s" stroke-width="1.2" transform="rotate(-8)"/>' % (
            f(r * .28), f(r * .3), f(r * .22), f(r * .11), c[2], c[3])
    if kind == 'deep':
        s += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" opacity=".85"/>' % (f(-r * .2), f(-r * .15), f(r * .22), f(r * .12), c[2])
    if kind == 'rock':
        for _ in range(9):
            a = pr.uniform(0, 2 * math.pi); d = pr.uniform(0, r * .85); cr = pr.uniform(r * .07, r * .18)
            s += '<circle cx="%s" cy="%s" r="%s" fill="%s" opacity=".55"/>' % (f(d * math.cos(a)), f(d * math.sin(a)), f(cr), c[2])
        if name == 'mars':
            s += '<ellipse cy="%s" rx="%s" ry="%s" fill="#fff4ee" opacity=".9"/>' % (f(-r * .9), f(r * .4), f(r * .16))
    if kind == 'ocean':
        for _ in range(4):
            a = pr.uniform(0, 2 * math.pi); d = pr.uniform(0, r * .6)
            x, y = d * math.cos(a), d * math.sin(a)
            pts = ' '.join('%s,%s' % (f(x + pr.uniform(.5, 1) * r * .32 * math.cos(t / 9 * 2 * math.pi)), f(y + pr.uniform(.5, 1) * r * .24 * math.sin(t / 9 * 2 * math.pi))) for t in range(9))
            s += '<polygon points="%s" fill="#3f9a5a"/>' % pts
        for _ in range(4):
            s += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="#fff" opacity=".6" transform="rotate(-12)"/>' % (
                f(pr.uniform(-r, r)), f(pr.uniform(-r, r)), f(pr.uniform(r * .25, r * .5)), f(r * .07))
    # 밤 쪽 — 오른쪽 아래 초승달 그늘
    s += '<circle cx="%s" cy="%s" r="%s" fill="#000" opacity=".28"/>' % (f(r * .45), f(r * .45), f(r * 1.05))
    s += '</g>'
    s += '<path d="M%s %s A%s %s 0 0 1 %s %s" fill="none" stroke="%s" stroke-width="1.4" opacity=".8"/>' % (
        f(-r * .94), f(r * .3), f(r), f(r), f(r * .3), f(-r * .94), c[0])
    if kind == 'ringed':   # 고리 앞쪽
        s += '<path d="M%s 0 A%s %s 0 0 0 %s 0" fill="none" stroke="%s" stroke-width="5" opacity=".9" transform="rotate(-16)"/>' % (
            f(-r * 1.6), f(r * 1.6), f(r * .42), f(r * 1.6), c[3])
        s += '<path d="M%s 0 A%s %s 0 0 0 %s 0" fill="none" stroke="%s" stroke-width="2" opacity=".9" transform="rotate(-16)"/>' % (
            f(-r * 1.36), f(r * 1.36), f(r * .34), f(r * 1.36), c[4])
    return s, r


def name_tag(y, label):
    w = len(label) * 7.6 + 12
    return ('<rect x="%s" y="%s" width="%s" height="14" rx="7" fill="#000" fill-opacity=".55"/>'
            '<text x="0" y="%s" font-family="Arial, sans-serif" font-size="9" font-weight="700" letter-spacing="2" fill="#e6ecf7" text-anchor="middle">%s</text>'
            % (f(-w / 2), f(y - 7), f(w), f(y + 3.3), label))


def asteroids(seed):
    pr = random.Random(seed)
    s = ''
    for _ in range(6):
        x, y = pr.uniform(-30, 30), pr.uniform(-24, 24)
        rr = pr.uniform(5, 11)
        pts = ' '.join('%s,%s' % (f(x + rr * pr.uniform(.7, 1.1) * math.cos(t / 8 * 2 * math.pi)), f(y + rr * pr.uniform(.7, 1.1) * math.sin(t / 8 * 2 * math.pi))) for t in range(8))
        s += '<polygon points="%s" fill="%s" stroke="#c9bba9" stroke-width=".9" stroke-opacity=".6"/>' % (pts, pr.choice(['#8a7f74', '#766b61', '#9a8e80']))
        s += '<circle cx="%s" cy="%s" r="%s" fill="#4e463f" opacity=".7"/>' % (f(x + rr * .25), f(y + rr * .2), f(rr * .25))
    for _ in range(7):   # 부스러기
        s += '<circle cx="%s" cy="%s" r="%s" fill="#a89a8a" opacity=".7"/>' % (f(pr.uniform(-38, 38)), f(pr.uniform(-30, 30)), f(pr.uniform(1, 2)))
    return s


def comet():
    """혜성 — 꼬리는 시계 방향(칸의 +x). 위로 그린 것을 90° 돌리고 머리~꼬리 끝이 칸 가운데에 오게 민다.
    꼬리는 머리에서 끝으로 넓어지고(끝 폭 40) 끝은 흐리게 — 흐림 필터 대신 띠를 잘게 나눠 끝으로 갈수록 옅게, 폭 다른 꼬리를 겹쳐 가장자리를 부드럽게"""
    s = '<g transform="translate(-10 0) rotate(90)">'
    y0, L, N = 12, 84, 24          # 꼬리 시작 y · 길이 · 흐려지는 띠 수

    def cone(k, col, op, ln=1.0):   # ln — 길이 비율. 겹친 꼬리마다 끝을 어긋나게 해 끝 경계가 한 줄로 서지 않게
        hw = lambda u: k * (7 + 13 * u)
        y = lambda u: y0 - L * ln * u
        quad = lambda u0, u1, a: '<path d="M%s %s L%s %s L%s %s L%s %s Z" fill="%s" opacity="%s"/>' % (
            f(-hw(u0)), f(y(u0)), f(-hw(u1)), f(y(u1)), f(hw(u1)), f(y(u1)), f(hw(u0)), f(y(u0)), col, f(a))
        o = quad(0, .5, op)                     # 앞 절반은 한 장
        for i in range(N):                      # 뒤 절반은 잘게 나눠 끝으로 갈수록 옅게
            u0, u1 = .5 + .5 * i / N, .5 + .5 * (i + 1) / N
            o += quad(u0, u1, op * (1 - (i + .5) / N))
        return o
    s += cone(1, '#bfe6ff', .16, .86) + cone(.72, '#bfe6ff', .2, 1) + cone(.42, '#e6f6ff', .3, .93) + cone(.16, '#ffffff', .45, .8)
    s += '<circle cy="14" r="11" fill="#9fd4ff" opacity=".45"/>'
    s += '<circle cy="14" r="6" fill="#f2fbff"/>'
    return s + '</g>'


def content(kind, seed):
    if kind == 'asteroid':
        return asteroids(seed)
    if kind == 'comet':   # 명성 마크 — 머리 위(바깥 쪽). 뜻: 탐사선이 이 칸을 지나가면 명성 +1
        return comet() + '<g transform="translate(-24 -22)">%s</g>' % fame_mark(10)
    if kind in PLANET:
        s, r = planet(kind)
        s += name_tag(r + 4, kind.upper())
        if kind != 'earth':   # 명성 마크 — 행성 오른쪽 위(지구 빼고). 뜻: 탐사선이 이 칸을 지나가면 명성 +1
            s += '<g transform="translate(%s %s)">%s</g>' % (f(r * .8 + 6), f(-r * .8 - 6), fame_mark(10))
        return s
    return ''


# ── 판 그리기 ───────────────────────────────────────────────
def board(cells, c, fill, edge, upright=False, tab=None):
    """cells = {(링, 구역): 내용}. 있는 칸만 그린다 — 칸 사이는 옅은 선, 없는 칸과 맞닿은 가장자리는 밝은 선.
    tab = 링 번호 — 그 링의 빈칸 중 반시계 쪽 이웃이 칸인 곳마다, 빈칸의 왼쪽 위(바깥 · 반시계 쪽) 구석에 작은 판 조각을 더한다.
    조각은 이웃 칸에 붙고 오른쪽(시계 쪽) 끝이 둥글며, 안에 < (판이 도는 반시계 방향) 표시"""
    s = ''
    holes = []
    if tab:
        tr1, tr2 = RING[tab - 1], RING[tab]
        trt = tr2 - (tr2 - tr1) * .25         # 조각 안쪽 반지름(깊이 ≈ 링 폭의 1/4)
        th = tr2 - trt
        tda = math.degrees((28 - th / 2) / tr2)   # 둥근 끝 앞까지의 너비(전체 ≈ 28)
        holes = [h for h in range(1, 9) if (tab, h) not in cells and (tab, (h - 2) % 8 + 1) in cells]
    for (ring, sec) in cells:
        s += '<path d="%s" fill="%s"/>' % (cell_path(c, RING[ring - 1], RING[ring], sec), fill[ring % 2])
    lines, edges = '', ''
    for (ring, sec) in cells:
        r1, r2 = RING[ring - 1], RING[ring]
        a0, a1 = 45 * (sec - 1), 45 * sec
        for nb, path in (((ring - 1, sec), arc(c, r1, a0, a1)), ((ring + 1, sec), arc(c, r2, a0, a1)),
                         ((ring, sec % 8 + 1), radial(c, r1, r2, a1)), ((ring, (sec - 2) % 8 + 1), radial(c, r1, r2, a0))):
            if nb in cells:
                if nb > (ring, sec):   # 맞닿은 선은 한 번만
                    lines += '<path d="%s"/>' % path
            else:
                if ring == tab and nb[1] in holes and nb[1] == sec % 8 + 1:   # 조각이 붙는 쪽 — 조각 높이만큼 선을 비운다
                    path = radial(c, r1, trt, a1)
                edges += '<path d="%s"/>' % path
    for h in holes:
        A = 45 * (h - 1)                      # 빈칸의 반시계 쪽 경계 — 여기에 붙는다
        x0, y0 = pt(c, tr2, A); x1, y1 = pt(c, tr2, A + tda); x2, y2 = pt(c, trt, A + tda); x3, y3 = pt(c, trt, A)
        d = 'M%s %s A%s %s 0 0 1 %s %s A%s %s 0 0 1 %s %s A%s %s 0 0 0 %s %s' % (
            f(x0), f(y0), f(tr2), f(tr2), f(x1), f(y1), f(th / 2), f(th / 2), f(x2), f(y2), f(trt), f(trt), f(x3), f(y3))
        s += '<path d="%s Z" fill="%s"/>' % (d, fill[tab % 2])
        edges += '<path d="%s"/>' % d
    s += '<g fill="none" stroke="#0b0f1c" stroke-width="1.6" opacity=".55">%s</g>' % lines
    s += '<g fill="none" stroke="#04060d" stroke-width="7" stroke-linecap="round" opacity=".55">%s</g>' % edges   # 판 두께 그늘
    s += '<g fill="none" stroke="%s" stroke-width="2.6" stroke-linecap="round">%s</g>' % (edge, edges)
    for (ring, sec), kind in cells.items():
        if kind == 'empty':
            continue
        mid = 45 * sec - 22.5
        x, y = pt(c, (RING[ring - 1] + RING[ring]) / 2, mid)
        rot = mid + (180 if upright and 90 < mid < 270 and kind != 'comet' else 0)   # 혜성은 뒤집지 않는다 — 꼬리가 늘 시계 방향
        s += '<g transform="translate(%s %s) rotate(%s)">%s</g>' % (f(x), f(y), f(rot), content(kind, '%d-%d-%s' % (ring, sec, kind)))
    for h in holes:   # < — 반시계(판이 도는 방향). 조각 가운데, 위가 바깥
        mid = 45 * (h - 1) + math.degrees(14 / tr2)
        x, y = pt(c, (trt + tr2) / 2, mid)
        u = th * .15
        s += '<g transform="translate(%s %s) rotate(%s)"><path d="M%s %s L%s 0 L%s %s" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>' % (
            f(x), f(y), f(mid), f(u * .6), f(-u), f(-u * .6), f(u * .6), f(u))
    return s


def parse(rows):
    out = {}
    for ring, row in rows.items():
        for sec, kind in row.items():
            out[(ring, sec)] = kind
    return out


E = 'empty'
BASE = parse({   # 원판 — 이빨 없음, 안 적은 칸은 빈칸
    4: {1: E, 2: 'comet', 3: 'uranus', 4: E, 5: E, 6: 'neptune', 7: E, 8: 'comet'},
    3: {1: E, 2: 'asteroid', 3: E, 4: 'asteroid', 5: 'comet', 6: 'asteroid', 7: 'asteroid', 8: E},
    2: {1: 'asteroid', 2: E, 3: E, 4: 'comet', 5: 'asteroid', 6: E, 7: 'comet', 8: E},
    1: {1: 'comet', 2: 'comet', 3: 'asteroid', 4: 'comet', 5: E, 6: 'asteroid', 7: 'asteroid', 8: E},
})
DISC3 = parse({
    3: {1: 'saturn', 4: E, 5: 'jupiter', 6: E},
    2: {1: 'asteroid', 2: 'comet', 4: E, 6: 'asteroid', 7: E},
    1: {1: 'asteroid', 2: E, 3: 'comet', 4: 'asteroid', 7: E, 8: 'asteroid'},
})
DISC2 = parse({
    2: {1: 'mars', 4: E, 5: 'asteroid'},
    1: {1: E, 2: 'asteroid', 3: E, 4: 'asteroid', 5: E},
})
DISC1 = parse({
    1: {1: 'earth', 2: E, 5: 'mercury', 6: E, 7: 'venus'},
})


# 원판 — 테두리(일반 선) · 링 · 태양
S = RIM * 2
c = RIM
g = '<circle cx="%d" cy="%d" r="%s" fill="#0e1222" stroke="#5d6880" stroke-width="2.5"/>' % (c, c, f(RIM - 1.25))
g += '<circle cx="%d" cy="%d" r="%d" fill="#120f1c"/>' % (c, c, RING[0])
g += board(BASE, c, ('#1a2139', '#1e2742'), '#4a5578', upright=True)
# 태양 — 장식
g += '<circle cx="%d" cy="%d" r="104" fill="#f6a33a" opacity=".16"/>' % (c, c)
g += '<circle cx="%d" cy="%d" r="90" fill="#f6a33a" opacity=".22"/>' % (c, c)
for k in range(24):
    a = k * 15
    x0, y0 = pt(c, 74, a); x1, y1 = pt(c, 86 if k % 2 else 96, a)
    g += '<path d="M%s %s L%s %s" stroke="#ffb53a" stroke-width="%s" stroke-linecap="round"/>' % (f(x0), f(y0), f(x1), f(y1), '3' if k % 2 else '4.5')
g += '<circle cx="%d" cy="%d" r="70" fill="#f39a2a"/>' % (c, c)
g += '<circle cx="%d" cy="%d" r="62" fill="#ffc94a"/>' % (c, c)
g += '<circle cx="%d" cy="%d" r="46" fill="#ffe27a"/>' % (c, c)
sr = random.Random(3)
for _ in range(7):
    a = sr.uniform(0, 360); d = sr.uniform(10, 54)
    x, y = pt(c, d, a)
    g += '<circle cx="%s" cy="%s" r="%s" fill="#f39a2a" opacity=".55"/>' % (f(x), f(y), f(sr.uniform(2.5, 6)))
g += '<path d="%s" fill="none" stroke="#fff6c8" stroke-width="2" opacity=".8"/>' % arc(c, 66, 250, 340)
save('solar_base', S, g)

# 공전판 셋 — 위로 갈수록 조금 밝다 · 테두리 색으로 판을 가른다(1링 노랑 · 2링 빨강 · 3링 파랑)
for name, cells, rings, fill, edge in (
        ('solar_disc3', DISC3, 3, ('#27375e', '#2b3c66'), '#4a7fd6'),
        ('solar_disc2', DISC2, 2, ('#364c80', '#3a5287'), '#d9534f'),
        ('solar_disc1', DISC1, 1, ('#4866a6', '#4c6bad'), '#e9ad36')):
    R = RING[rings]
    size = (R + PAD) * 2
    save(name, size, board(cells, R + PAD, fill, edge, tab=rings))


# ── 구역 보드 — 원판 바깥 도넛. 두 구역씩 한 조각(조각 k = 구역 2k-1·2k) ────────────
SR1, SR2 = 560, 780          # 구역 보드 안·밖 반지름
SPAD = 8
STAR = {'yellow': '#e9ad36', 'red': '#d9534f', 'blue': '#4a7fd6', 'black': '#1c1c22'}
SECTORS = [   # 구역 1~8 — 이름 · 색 · 데이터 칸 · 첫 보상 · 이후 보상(None = 매번 같음)
    ('KEPLER-22', 'yellow', 5, [('trace', 'red')], [('vp', 3)]),
    ('PROXIMA CENTAURI', 'red', 6, [('trace', 'red')], None),
    ('61 VIRGINIS', 'yellow', 6, [('trace', 'red')], None),
    ('BETA PICTORIS', 'black', 5, [('vp', 3), ('trace', 'red')], [('trace', 'red')]),
    ('PROCYON', 'blue', 5, [('trace', 'red')], [('vp', 3)]),
    ('VEGA', 'black', 4, [('vp', 2), ('trace', 'red')], [('vp', 5)]),
    ('SIRIUS A', 'blue', 6, [('trace', 'red')], None),
    ("BARNARD'S STAR", 'red', 5, [('trace', 'red')], [('vp', 3)]),
]


def label(x, y, s, size=9, fill='#aeb8d0', anchor='middle'):
    return ('<text x="%s" y="%s" font-family="Bahnschrift, Arial, sans-serif" font-size="%s" font-weight="700" letter-spacing="2" '
            'fill="%s" text-anchor="%s">%s</text>' % (f(x), f(y), f(size), fill, anchor, s))


def people(s=1):
    """참여한 사람 모두 — 머리·어깨 둘"""
    o = ''
    for dx, op in ((-4.5, .7), (3.5, 1)):
        o += '<circle cx="%s" cy="-4" r="3.6" fill="#e6ecf7" opacity="%s"/>' % (f(dx * s), op)
        o += '<path d="M%s 6 Q%s -2 %s 6 Z" fill="#e6ecf7" opacity="%s"/>' % (f((dx - 6.5) * s), f(dx * s), f((dx + 6.5) * s), op)
    return o


def sector_content(name, col, n, first, after):
    """구역 하나 — 원점이 구역 가운데, 위(-y)가 바깥. 태양은 (0, RC).
    바깥부터: 보상 줄(첫 보상 원 · 이후 보상 알약) → 데이터 알약 → 이름. 참여자 보상은 왼쪽 위 모서리"""
    ring = STAR[col] if col != 'black' else '#cfd6e6'
    RC = (SR1 + SR2) / 2
    w = MR + 4                    # 알약 두께의 절반 — 마커 원 + 여유

    def P(rr, t):                 # t = 위(바깥)에서 시계 방향 각(라디안)
        return rr * math.sin(t), RC - rr * math.cos(t)

    def pill(R, t0, k, stroke, sw=2.5):
        """태양 둘레로 굽은 알약 — 원 k 개 자리, 첫 원 가운데 각 t0. 원 가운데 각 목록도 돌려준다"""
        step = (2 * MR + 5) / R
        t1 = t0 + step * (k - 1)
        a0, a1, b1, b0 = P(R + w, t0), P(R + w, t1), P(R - w, t1), P(R - w, t0)
        d = 'M%s %s A%s %s 0 0 1 %s %s A%s %s 0 0 1 %s %s A%s %s 0 0 0 %s %s A%s %s 0 0 1 %s %s Z' % (
            f(a0[0]), f(a0[1]), f(R + w), f(R + w), f(a1[0]), f(a1[1]), f(w), f(w), f(b1[0]), f(b1[1]),
            f(R - w), f(R - w), f(b0[0]), f(b0[1]), f(w), f(w), f(a0[0]), f(a0[1]))
        return '<path d="%s" fill="#0a1022" stroke="%s" stroke-width="%s"/>' % (d, stroke, sw), [t0 + step * i for i in range(k)]

    def tail(R, t0, m, stroke, t1, sw=2):
        """오른쪽이 열린 길 — 왼쪽은 반원으로 막고 두 줄이 시계 방향으로 뻗다 옅어진다(행성 궤도 꼬리처럼). 보상 m 개 자리 각을 돌려준다"""
        step = (2 * MR + 5) / R
        a0, b0 = P(R + w, t0), P(R - w, t0)
        o = '<path d="M%s %s A%s %s 0 0 0 %s %s" fill="none" stroke="%s" stroke-width="%s"/>' % (
            f(a0[0]), f(a0[1]), f(w), f(w), f(b0[0]), f(b0[1]), stroke, sw)
        n_ = 24
        for rr in (R - w, R + w):
            for i in range(n_):
                u0, u1 = i / n_, (i + 1) / n_
                op = 1 if u0 < .55 else max(.05, 1 - (u0 - .55) / .45)
                p0, p1 = P(rr, t0 + (t1 - t0) * u0), P(rr, t0 + (t1 - t0) * u1)
                o += '<path d="M%s %s A%s %s 0 0 1 %s %s" fill="none" stroke="%s" stroke-width="%s" opacity="%s"/>' % (
                    f(p0[0]), f(p0[1]), f(rr), f(rr), f(p1[0]), f(p1[1]), stroke, sw, f(op))
        return o, [t0 + step * i for i in range(m)]

    def icons(R, ts, items):
        o = ''
        for t, (kind, v) in zip(ts, items):
            x, y = P(R, t)
            o += '<g transform="translate(%s %s) rotate(%s)">%s</g>' % (f(x), f(y), f(math.degrees(t)), reward_icon(kind, v, 0, 0))
        return o

    def span(R, k):
        return (2 * MR + 5) / R * (k - 1)

    o = ''
    # 보상 줄 — 첫 보상은 마커 크기 원, 추가 칸은 그 오른쪽에 열린 길. 매번 같으면 열린 길 하나
    RR = SR2 - 72                 # 바깥 색 띠가 위 여백을 먹으니 전체를 안쪽으로 조금 내린다
    gap = (2 * w + 8) / RR
    R = RC - 34                   # 데이터 알약 가운데 반지름
    OV = 8                        # 데이터 알약과 넘침 칸 사이
    lim = (span(R, n) * R + 2 * w + OV + 2 * w + 6) / R / 2   # 데이터 알약 + 넘침 칸 양 끝 각 — 보상 줄(원 + 꼬리)이 이 길이를 채운다
    if after:   # 첫 보상은 마커 크기 원 한 칸(보상이 둘이면 위성처럼 작게 나란히) + 오른쪽에 열린 추가 칸 길
        m = len(after)
        t0 = -lim + w / RR    # 원 왼쪽 끝 = 데이터 알약 왼쪽 끝
        x_, y_ = P(RR, t0)
        p1 = '<circle cx="%s" cy="%s" r="%s" fill="#0a1022" stroke="#e6ecf7" stroke-width="2.5"/>' % (f(x_), f(y_), f(w))
        if len(first) == 1:
            inner = reward_icon(*first[0], 0, 0)
        else:
            inner = '<g transform="scale(.667)">%s</g>' % reward_row(first)
        p1 += '<g transform="translate(%s %s) rotate(%s)">%s</g>' % (f(x_), f(y_), f(math.degrees(t0)), inner)
        p2, ts2 = tail(RR, t0 + gap, m, '#9aa6bd', lim)
        o += p1 + p2 + icons(RR + w, ts2, after)   # 마크는 바깥 줄에 반쯤 걸친다 — 토큰이 올라와도 보이게
    else:       # 매번 같은 보상 — 열린 길 하나
        m = len(first)
        p2, ts2 = tail(RR, -lim + w / RR, m, '#9aa6bd', lim)
        o += p2 + icons(RR + w, ts2, first)
    # 데이터 칸 — 굽은 알약에 마커 크기 원 n 개
    p, ts = pill(R, -lim + w / R, n, ring)
    o += p
    # 넘침 칸 — 데이터 알약 뒤에 마커 하나 자리. 점선 · 데이터 쪽(왼쪽)이 열림 = 이 구역에 신호를 한 번 넘쳐 넣을 수 있다
    ts_ = ts[-1] + (w + OV) / R          # 열린 왼쪽 끝
    tc = ts_ + (w + 6) / R               # 오른쪽 반원 가운데
    a0, b0 = P(R + w, tc), P(R - w, tc)
    dash = 'fill="none" stroke="%s" stroke-width="2" stroke-dasharray="5 4" opacity=".85"' % ring
    o += '<path d="M%s %s A%s %s 0 0 1 %s %s" %s/>' % (f(a0[0]), f(a0[1]), f(w), f(w), f(b0[0]), f(b0[1]), dash)
    for rr in (R - w, R + w):
        p0, p1_ = P(rr, ts_), P(rr, tc)
        o += '<path d="M%s %s A%s %s 0 0 1 %s %s" %s/>' % (f(p0[0]), f(p0[1]), f(rr), f(rr), f(p1_[0]), f(p1_[1]), dash)
    xo, yo = P(R, tc)   # 토큰 자리 — 데이터 칸 원과 같은 크기, 점선
    o += '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="1.6" stroke-dasharray="4 3" opacity=".6"/>' % (f(xo), f(yo), MR, ring)
    for t in ts:
        x, y = P(R, t)
        o += '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="%s" stroke-width="1.6" opacity=".55"/>' % (f(x), f(y), MR, ring)
    # 이름 — 안쪽
    o += label(0, 86, name, 13, '#e6ecf7', 'middle')
    # 참여자 보상 — 왼쪽 위 모서리(완료하면 참여한 사람 모두 명성 1)
    t = -math.radians(22.5) + 46 / RR
    x, y = P(RR - 8, t)   # 위 구역 표시의 체크와 겹치지 않게 조금 안쪽
    o += '<g transform="translate(%s %s) rotate(%s)">%s<g transform="translate(34 0)">%s%s</g></g>' % (
        f(x), f(y), f(math.degrees(t)), people(), fame_mark(13.5), count_num(-11, 0, 1, 17.5))
    # 그 위 — 구역 표시: 바움쿠헨 한 조각(구역 색) 안에 신호의 세로줄 셋. 조각 자체 좌표(가운데 원점, 위가 바깥)로 그린다
    tg = t + 18 / RR                       # 참여자 보상 묶음 가운데
    r1, r2 = RR + 13, RR + 37
    Rv = 52                                # 조각의 곡률 반지름(가운데 기준) — 판보다 훨씬 작아 위아래가 더 휜다
    ro, ri = Rv + 12, Rv - 12
    do, di = 28 / ro, 17 / ri              # 바깥 너비 56 · 안쪽 34 — 양옆이 안쪽으로 기운다
    Q = lambda r_, a_: (r_ * math.sin(a_), Rv - r_ * math.cos(a_))
    q = [Q(ro, -do), Q(ro, do), Q(ri, di), Q(ri, -di)]
    fill = STAR[col]
    piece = '<path d="M%s %s A%s %s 0 0 1 %s %s L%s %s A%s %s 0 0 0 %s %s Z" fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>' % (
        f(q[0][0]), f(q[0][1]), f(ro), f(ro), f(q[1][0]), f(q[1][1]), f(q[2][0]), f(q[2][1]), f(ri), f(ri), f(q[3][0]), f(q[3][1]),
        fill, '#cfd6e6' if col == 'black' else fill, 2 if col == 'black' else 4)
    cx_, cy_ = P((r1 + r2) / 2, tg)
    bars = ''.join('<path d="M%s %sV%s" stroke="#ffffff" stroke-width="3.1" stroke-linecap="round"/>' % (f(dx), f(-hh), f(hh))
                   for dx, hh in ((-5.6, 3.8), (0, 6.2), (5.6, 3.8)))
    # 오른쪽 아래 체크 — 이 색 구역을 완료했다
    chk = ('<circle cx="25" cy="10" r="8" fill="#10131c" stroke="#ffffff" stroke-width="1.6"/>'
           '<path d="M21.2 10.2 L24 13 L29 7.4" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>')
    o += '<g transform="translate(%s %s) rotate(%s)">%s%s%s</g>' % (f(cx_), f(cy_), f(math.degrees(tg)), piece, bars, chk)
    return o


def sector_board(c, k):
    """구역 타일 k(0~3) — 1/4 도넛. 늘 12시~3시 자리(구역 1·2)에 그린다. 판 위 자리는 오브젝트 회전(90°·45° 단위)으로 정한다
    — 그림이 도넛 전체 크기라 가운데가 원판 가운데와 같아서, 제자리 회전 = 태양 둘레를 도는 것.
    조각 사이는 틈, 조각 안 두 구역 사이는 얇은 선. 어디에 놓일지 모르니 글자는 뒤집지 않는다(바깥이 위)"""
    o = ''
    gap = math.degrees(3 / SR1)   # 조각 사이 틈 ≈ 3pt
    a0, a1 = gap, 90 - gap
    x0, y0 = pt(c, SR2, a0); x1, y1 = pt(c, SR2, a1); x2, y2 = pt(c, SR1, a1); x3, y3 = pt(c, SR1, a0)
    o += '<path d="M%s %s A%s %s 0 0 1 %s %s L%s %s A%s %s 0 0 0 %s %s Z" fill="#141a2e" stroke="#5d6880" stroke-width="2.5"/>' % (
        f(x0), f(y0), SR2, SR2, f(x1), f(y1), f(x2), f(y2), SR1, SR1, f(x3), f(y3))
    for j in (0, 1):
        name, col, n, first, after = SECTORS[2 * k + j]
        a0, a1 = 45 * j, 45 * (j + 1)
        # 별 색 띠 — 바깥 가장자리
        band = arc(c, SR2 - 9, a0 + (1.2 if j == 0 else .3), a1 - (.3 if j == 0 else 1.2))
        if col == 'black':   # 검정 — 어두운 판에 묻히지 않게 밝은 테
            o += '<path d="%s" fill="none" stroke="#cfd6e6" stroke-width="11"/>' % band
            o += '<path d="%s" fill="none" stroke="%s" stroke-width="7"/>' % (band, STAR[col])
        else:
            o += '<path d="%s" fill="none" stroke="%s" stroke-width="9" opacity=".9"/>' % (band, STAR[col])
        if j == 1:
            o += '<path d="%s" stroke="#3a4462" stroke-width="1.5"/>' % radial(c, SR1 + 6, SR2 - 16, a0)
        mid = a0 + 22.5
        x, y = pt(c, (SR1 + SR2) / 2, mid)
        o += '<g transform="translate(%s %s) rotate(%s)">%s</g>' % (f(x), f(y), f(mid), sector_content(name, col, n, first, after))
    return o


SC = SR2 + SPAD   # 구역 타일 그림 = 도넛 전체 크기(2·SC) — 가운데가 원판 가운데
for k in range(4):
    save('sector_%d' % (k + 1), SC * 2, sector_board(SC, k))


GOLD = (25, 50, 70)   # 노란 바탕·검은 글씨 칸
ALIEN_CELL = (20, 30)   # 외계인 칸 — 감춰진 외계인 덮개 바탕색 + 외계인 마크
ALIEN_BG = '#0b1024'


# ── 점수 트랙 — 구역 타일 바깥 고리. 1~100, 12시 바로 오른쪽이 1 · 시계 방향 ──────────
TR1, TR2 = 792, 870
TPAD = 8


def score_track(c):
    o = '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="#5d6880" stroke-width="%s"/>' % (f(c), f(c), f((TR1 + TR2) / 2), TR2 - TR1 + 4)
    for n in range(1, 101):
        a0, a1 = 3.6 * (n - 1), 3.6 * n
        x0, y0 = pt(c, TR2, a0); x1, y1 = pt(c, TR2, a1); x2, y2 = pt(c, TR1, a1); x3, y3 = pt(c, TR1, a0)
        gold = n in GOLD
        alien = n in ALIEN_CELL
        fill = ALIEN_BG if alien else '#ffd27a' if gold else '#4a5888' if n % 10 == 0 else '#34406a' if n % 5 == 0 else '#273154'
        o += '<path d="M%s %s A%s %s 0 0 1 %s %s L%s %s A%s %s 0 0 0 %s %s Z" fill="%s" stroke="#5d6880" stroke-width="1.4"/>' % (
            f(x0), f(y0), TR2, TR2, f(x1), f(y1), f(x2), f(y2), TR1, TR1, f(x3), f(y3), fill)
        mid = a0 + 1.8
        x, y = pt(c, TR2 - 15, mid)
        rot = mid + (180 if 90 < mid < 270 else 0)   # 판은 돌지 않으니 아래쪽 숫자는 뒤집어 바로 읽히게
        big = n % 10 == 0
        o += '<text x="0" y="%s" transform="translate(%s %s) rotate(%s)" font-family="Bahnschrift, Arial, sans-serif" font-size="%s" font-weight="%s" fill="%s" text-anchor="middle">%d</text>' % (
            f(4.5 if not big else 5), f(x), f(y), f(rot), 15 if big else 12, 800 if big or gold else 700, '#10131c' if gold else '#ffffff' if alien else '#ffd27a' if big else '#c9d3e8', n)
        if alien:
            mx, my = pt(c, TR1 + 22, mid)
            o += '<g transform="translate(%s %s) rotate(%s)">%s</g>' % (f(mx), f(my), f(mid), alien_mark(24))   # 얼굴은 늘 바깥쪽(숫자처럼 뒤집지 않음)
    o += '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="#9aa6bd" stroke-width="2"/>' % (f(c), f(c), TR2)
    o += '<circle cx="%s" cy="%s" r="%s" fill="none" stroke="#9aa6bd" stroke-width="2"/>' % (f(c), f(c), TR1)
    return o


TC = TR2 + TPAD
save('score_track', TC * 2, score_track(TC))
print('ok')
