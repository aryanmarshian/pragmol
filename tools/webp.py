"""Convert freshly rendered PNGs to webp in assets/art (only those that changed)."""
import glob, os, re, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
src = os.path.join(tempfile.gettempdir(), 'invite-art')
os.makedirs('assets/art', exist_ok=True)
newest = {}
for f in sorted(glob.glob(os.path.join(src, '*@*.png')), key=os.path.getmtime):
    name, w, h = re.match(r'(.+)@(\d+)x(\d+)\.png', os.path.basename(f)).groups()
    newest[name] = (f, int(w), int(h))
def convert(item):
    name, (f, w, h) = item
    out = f'assets/art/{name}.webp'
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(f):
        Image.open(f).convert('RGBA').crop((0, 0, w, h)).save(out, quality=80, method=4)
with ThreadPoolExecutor(4) as pool:
    list(pool.map(convert, newest.items()))
