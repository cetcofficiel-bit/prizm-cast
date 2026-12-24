"""Copies légères des images de maps (valorant-api.com, 3840x2160 en PNG -> 1920x1080 en WebP).
À relancer quand Riot ajoute ou refait une map : python outils/maps/maps.py (Pillow). La liste MAPS_LOCAL de core.js est affichée à la fin."""
import io, json, os, re, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'maps', '')
lire = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
def une(m):
    n = re.sub('[^a-z0-9]', '', m['displayName'].lower()); b = lire(m['splash'])
    Image.open(io.BytesIO(b)).convert('RGB').resize((1920, 1080), Image.LANCZOS).save(O + n + '.webp', quality=84, method=6)
    print(n, len(b) // 1024, 'Ko ->', os.path.getsize(O + n + '.webp') // 1024, 'Ko'); return n
if __name__ == '__main__':
    os.makedirs(O, exist_ok=True); L = [m for m in json.loads(lire('https://valorant-api.com/v1/maps'))['data'] if m['tacticalDescription'] and m['splash']]
    with ThreadPoolExecutor(3) as p: print(' '.join(sorted(p.map(une, L))))
