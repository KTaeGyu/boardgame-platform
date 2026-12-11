"""포커 — 카드 조작(손패·끌기·뒤집기·메뉴)을 시험하는 판. 규칙은 넣지 않는다.
트럼프 52장을 games/poker.json 으로 찍는다. 그림 파일 없이 글자·사각형만.
python games/art/poker_cards.py → npm run validate -- poker"""
import json, pathlib

SUITS = [('S', '♠', '#111111'), ('H', '♥', '#c81e1e'), ('D', '♦', '#c81e1e'), ('C', '♣', '#111111')]
RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
W, H = 120, 168

BACK = {'draw': [
    {'shape': 'rect', 'fill': '#1e3a8a', 'stroke': '#ffffff', 'strokeWidth': 4, 'radius': 8},
    {'shape': 'rect', 'x': 12, 'y': 12, 'w': W - 24, 'h': H - 24, 'stroke': '#93c5fd', 'strokeWidth': 2, 'radius': 4},
    {'shape': 'text', 'text': '♠♥\n♦♣', 'fontSize': 26, 'color': '#93c5fd'},
]}

def front(rank, sym, color):
    return {'draw': [
        {'shape': 'rect', 'fill': '#ffffff', 'stroke': '#555555', 'strokeWidth': 2, 'radius': 8},
        {'shape': 'text', 'x': 8, 'y': 6, 'w': 40, 'h': 22, 'text': rank, 'fontSize': 20, 'color': color, 'align': 'left'},
        {'shape': 'text', 'x': 8, 'y': 28, 'w': 40, 'h': 20, 'text': sym, 'fontSize': 18, 'color': color, 'align': 'left'},
        {'shape': 'text', 'text': sym, 'fontSize': 60, 'color': color},
        {'shape': 'text', 'x': W - 48, 'y': H - 48, 'w': 40, 'h': 20, 'text': sym, 'fontSize': 18, 'color': color, 'align': 'right'},
        {'shape': 'text', 'x': W - 48, 'y': H - 28, 'w': 40, 'h': 22, 'text': rank, 'fontSize': 20, 'color': color, 'align': 'right'},
    ]}

objects = [
    {'id': 'felt', 'extends': 'board', 'name': '테이블', 'size': {'w': 1920, 'h': 1080}, 'spawn': {'x': 0, 'y': 0},
     'lock': {'pick': True},
     'faces': [{'draw': [{'shape': 'rect', 'fill': '#1f5f3a'}, {'shape': 'ellipse', 'x': 260, 'y': 140, 'w': 1400, 'h': 640, 'stroke': '#e5d08a55', 'strokeWidth': 4}]}]},
    {'id': 'deck', 'extends': 'deck', 'spawn': {'x': 780, 'y': 380}},
    {'id': 'discard', 'extends': 'discard', 'spawn': {'x': 1020, 'y': 380}},
    {'id': 'hand', 'extends': 'screen_hand'},
]
for code, sym, color in SUITS:
    for r in RANKS:
        objects.append({'id': f'c_{code.lower()}{r.lower()}', 'extends': 'card', 'name': f'{sym}{r}', 'classes': ['playing_card'],
                        'spawn': {'on': 'deck', 'face': 1}, 'faces': [front(r, sym, color), BACK]})

game = {'$schema': '../schema/game.schema.json', 'id': 'poker', 'name': '포커 — 카드 조작 시험판 (52장 · 규칙 없음)', 'players': 4, 'objects': objects}
out = pathlib.Path(__file__).resolve().parent.parent / 'poker.json'
out.write_text(json.dumps(game, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(out, len(objects) - 4, '장')
