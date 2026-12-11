"""카드 표(orbit_cards.csv)를 게임에 넣는다 — 앞뒷면을 찍어 에셋으로 더하고 orbit.json 의 카드 정의(ocard_<id>)를 표대로 갈아 끼운다.
  python games/art/orbit_cards_apply.py      (저장소 루트에서 · 임시 폴더에 찍는다)
카드는 모두 카드 덱(card_deck) 위에서 뒷면으로 시작한다. 안 쓰게 된 카드 그림은 지운다. 다음은 npm run validate."""
import glob, hashlib, json, os, subprocess, sys, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
out = tempfile.mkdtemp()
subprocess.run([sys.executable, os.path.join(ROOT, 'games', 'art', 'orbit_cards.py'), out], check=True, cwd=os.path.join(ROOT, 'games', 'art'))


def add(path):
    h = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    r = subprocess.run(['node', 'scripts/add-asset.ts', path], capture_output=True, text=True, encoding='utf-8', cwd=ROOT)
    assert h in r.stdout, r.stdout + r.stderr
    return 'sha256:' + h


gp = os.path.join(ROOT, 'games', 'orbit.json')
g = json.loads(open(gp, encoding='utf-8').read())
old = {d['asset'][7:] for o in g['objects'] if o['id'].startswith('ocard_') or o['id'] == 'orbit_card'
       for fc in o.get('faces', []) for d in fc['draw'] if d.get('asset')}
keep = [o for o in g['objects'] if not (o['id'].startswith('ocard_') or o['id'] == 'orbit_card')]
back = add(os.path.join(out, 'card_back.svg'))
cards = [{'id': 'ocard_' + cid, 'extends': 'card', 'name': cid, 'spawn': {'on': 'card_deck', 'face': 1},
          'faces': [{'draw': [{'shape': 'image', 'asset': add(os.path.join(out, 'card_%s.svg' % cid))}]}, {'draw': [{'shape': 'image', 'asset': back}]}]}
         for cid in json.load(open(os.path.join(out, 'cards.json'), encoding='utf-8'))]
at = next(i for i, o in enumerate(keep) if o['id'] == 'card_open') + 1
g['objects'] = keep[:at] + cards + keep[at:]
js = json.dumps(g, ensure_ascii=False, indent=2) + '\n'
open(gp, 'w', encoding='utf-8', newline='').write(js)
for h in old:
    if h not in js:
        p = os.path.join(ROOT, 'games', 'assets', h + '.svg')
        if subprocess.run(['git', 'ls-files', '--error-unmatch', p], capture_output=True, cwd=ROOT).returncode == 0:
            subprocess.run(['git', 'rm', '-q', p], cwd=ROOT)
        elif os.path.exists(p):
            os.remove(p)
print('카드', len(cards), '장')
