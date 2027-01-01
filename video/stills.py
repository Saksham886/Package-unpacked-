"""Draws moments of the film side by side in video/stills.png, to look at before filming.
Run: python3 video/stills.py, or with your own seconds: python3 video/stills.py 2 6 10"""
import sys
from io import BytesIO
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'tests'))
from helpers import serve

times = [float(x) for x in sys.argv[1:]] or [2, 6, 10, 13.4, 15, 19.5, 23, 25.5, 28.6, 33.5, 39, 43.5]
with sync_playwright() as p:
    page = p.chromium.launch().new_context(viewport={'width': 540, 'height': 960}).new_page()
    page.on('pageerror', lambda e: print('ERROR', e))
    page.route('**/*', serve)
    page.goto((HERE / 'film.html').as_uri())
    page.wait_for_function('window.ready')
    shots = []
    for t in times:
        page.evaluate('t => draw(t)', t)
        shots.append(Image.open(BytesIO(page.screenshot())).convert('RGB'))
cols = 6
sheet = Image.new('RGB', (cols * 552, -(-len(shots) // cols) * 972), (95, 95, 95))
for i, shot in enumerate(shots):
    sheet.paste(shot, (i % cols * 552, i // cols * 972))
sheet.save(HERE / 'stills.png')
print(len(shots), 'moments in video/stills.png')
