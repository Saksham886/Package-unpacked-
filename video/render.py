"""Films film.html into how-to.mp4 and its cover picture, how-to.jpg. Needs Playwright and ffmpeg. Run: python3 video/render.py"""
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(ROOT / 'tests'))
FPS, PARTS = 30, 2
# Everyone who opens the site downloads the film, so it's kept near 2 MB.
# Colours are converted from the pictures' JPEG range to the one video players expect.
VIDEO = (
    '-vf scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=pc:out_range=tv,format=yuv420p -c:v libx264 -preset slow -crf 25 '
    '-tune animation -g 150 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -movflags +faststart'
).split()


def open_film(p):
    from helpers import serve

    page = p.chromium.launch().new_context(viewport={'width': 540, 'height': 960}, device_scale_factor=2).new_page()
    page.route('**/*', serve)
    page.goto((HERE / 'film.html').as_uri())
    page.wait_for_function('window.ready')
    return page


def film(part, first, last):
    """Films frames first to last. A frame that looks the same as the one before isn't drawn again."""
    from playwright.sync_api import sync_playwright

    out, temp = HERE / f'part{part}.mp4', HERE / f'part{part}.tmp.mp4'
    with sync_playwright() as p:
        page = open_film(p)
        coder = subprocess.Popen(
            ['ffmpeg', '-y', '-v', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-', *VIDEO, str(temp)], stdin=subprocess.PIPE
        )
        before, picture, drawn = None, None, 0
        for frame in range(first, last):
            now = page.evaluate('t => draw(t)', frame / FPS)
            if now != before:
                picture, before, drawn = page.screenshot(type='jpeg', quality=92), now, drawn + 1
            coder.stdin.write(picture)
        coder.stdin.close()
        assert coder.wait() == 0, 'ffmpeg failed'
    temp.rename(out)
    return f'part {part}: {last - first} frames, {drawn} drawn'


if __name__ == '__main__':
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        page = open_film(p)
        total = round(page.evaluate('LENGTH') * FPS)
        told = page.evaluate('NUMBERS')
        page.screenshot(type='jpeg', quality=60, path=ROOT / 'how-to.jpg')
    # Every part starts with a full picture, so they join without a seam.
    cuts = [total * i // PARTS for i in range(PARTS)] + [total]
    with ProcessPoolExecutor(PARTS) as pool:
        for line in pool.map(film, range(PARTS), cuts[:-1], cuts[1:]):
            print(line)
    parts = [HERE / f'part{i}.mp4' for i in range(PARTS)]
    (HERE / 'parts.txt').write_text(''.join(f"file '{x}'\n" for x in parts))
    subprocess.run(
        ['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(HERE / 'parts.txt'), '-c', 'copy', '-movflags', '+faststart',
         '-metadata', 'title=How to see your real salary', '-metadata', 'comment=' + told, str(ROOT / 'how-to.mp4')],
        check=True,
    )
    for x in [*parts, HERE / 'parts.txt']:
        x.unlink()
    print('how-to.mp4:', round((ROOT / 'how-to.mp4').stat().st_size / 1e6, 2), 'MB')
