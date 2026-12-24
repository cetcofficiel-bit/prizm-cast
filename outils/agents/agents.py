"""Copies légères des portraits d'agents (valorant-api.com, PNG de 1 à 3 Mo -> WebP transparent).
Même taille et même cadrage que l'original : l'overlay et les affiches recadrent sur le visage en pixels.
À relancer quand Riot ajoute ou refait un agent : python outils/agents/agents.py (Pillow). La liste AGENTS_LOCAL de core.js est affichée à la fin."""
import io, json, os, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'agents', '')
lire = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
def un(a):
    n = re.sub('[^a-z0-9]', '', a['displayName'].lower()); b = lire(a['fullPortrait']); i = Image.open(io.BytesIO(b)).convert('RGBA')
    i.save(O + n + '.webp', quality=82, alpha_quality=90, method=6)
    print(n, i.size, len(b) // 1024, 'Ko ->', os.path.getsize(O + n + '.webp') // 1024, 'Ko'); return n
if __name__ == '__main__':
    os.makedirs(O, exist_ok=True); L = [a for a in json.loads(lire('https://valorant-api.com/v1/agents?isPlayableCharacter=true'))['data'] if a['fullPortrait']]
    with ThreadPoolExecutor(4) as p: print(' '.join(sorted(p.map(un, L))))
