"""궤도 탐사(가칭) 카드 — 뒷면 한 장(앞면은 아직 — 카드 내용 설명 대기).
  python games/art/orbit_cards.py <출력 폴더>  →  card_back.svg
카드 120×168(상판 가운데 더미 · 개인보드 카드 칸과 같은 크기). 점·선·면만. 크기 pt, 파일 픽셀은 2배."""
import math, os, random, sys
from orbit_marks import f

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = 120, 168
rnd = random.Random(7)

b = '<rect x="1" y="1" width="%d" height="%d" rx="9" fill="#0b1126" stroke="#c9d3e8" stroke-width="2"/>' % (W - 2, H - 2)
b += '<rect x="7" y="7" width="%d" height="%d" rx="6" fill="none" stroke="#4a7fd6" stroke-opacity=".6" stroke-width="1.2"/>' % (W - 14, H - 14)
for _ in range(40):   # 별
    b += '<circle cx="%s" cy="%s" r="%s" fill="#ffffff" opacity="%s"/>' % (
        f(rnd.uniform(12, W - 12)), f(rnd.uniform(12, H - 12)), rnd.choice([.4, .6, .8]), f(rnd.uniform(.3, .9)))
cx, cy = W / 2, H / 2
for r, col, a in ((44, '#4a7fd6', -20), (32, '#d23c64', 15), (20, '#e9ad36', -8)):   # 공전 궤도 셋 — 상판 공전판 색
    b += '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="none" stroke="%s" stroke-width="2" transform="rotate(%s %s %s)"/>' % (
        f(cx), f(cy), r, f(r * .55), col, a, f(cx), f(cy))
b += '<circle cx="%s" cy="%s" r="9" fill="#f6cf7e"/><circle cx="%s" cy="%s" r="5" fill="#fff4d6"/>' % (f(cx), f(cy), f(cx), f(cy))   # 해
for r, col, a, t in ((44, '#9fc0f0', -20, 40), (32, '#f08aa5', 15, 200), (20, '#f6cf7e', -8, 310)):   # 궤도 위 행성
    x, y = r * math.cos(math.radians(t)), r * .55 * math.sin(math.radians(t))
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    b += '<circle cx="%s" cy="%s" r="4" fill="%s"/>' % (f(cx + x * c - y * s), f(cy + x * s + y * c), col)

open(os.path.join(OUT, 'card_back.svg'), 'w', encoding='utf-8').write(
    '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>' % (W * 2, H * 2, W, H, b))
print('card_back', W, H)
