"""Shared by pages.py and looks.py."""

import os
from pathlib import Path

URL = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()

# The page loads its two fonts from Google. To test without internet, install the npm packages
# @fontsource-variable/plus-jakarta-sans and @fontsource-variable/jetbrains-mono, and set FONTS to their parent folder.
FONTS = os.environ.get('FONTS')
LATIN_EXT = 'U+0100-02BA,U+20A0-20AB,U+20AD-20C0'
LATIN = 'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2212'
FONT_CSS = ''.join(
    f"@font-face{{font-family:'{family}';font-weight:200 800;src:url(https://fonts.gstatic.com/{file}) format('woff2');unicode-range:{chars}}}"
    for family, file, chars in [
        ('Plus Jakarta Sans', 'plus-jakarta-sans-latin-ext-wght-normal.woff2', LATIN_EXT),
        ('Plus Jakarta Sans', 'plus-jakarta-sans-latin-wght-normal.woff2', LATIN),
        ('JetBrains Mono', 'jetbrains-mono-latin-wght-normal.woff2', LATIN),
    ]
)


def serve(route):
    """Lets the page and its fonts load, and nothing else."""
    url = route.request.url
    if url.startswith('file:'):
        return route.continue_()
    if 'fonts.googleapis.com' not in url and 'fonts.gstatic.com' not in url:
        return route.abort()
    if not FONTS:
        return route.continue_()
    if 'googleapis' in url:
        return route.fulfill(body=FONT_CSS, content_type='text/css')
    file = next(Path(FONTS).glob('*/files/' + url.split('/')[-1]))
    return route.fulfill(body=file.read_bytes(), content_type='font/woff2', headers={'access-control-allow-origin': '*'})


# What sticks out of the screen, and any label in the picture map that is cut off.
PROBE = """() => {
  const W = innerWidth, bad = [];
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('nav') || e.closest('svg') || e.closest('[hidden]')) continue;
    const r = e.getBoundingClientRect();
    if (r.width && (r.right > W + 1 || r.left < -1)) bad.push(e.tagName + '#' + e.id + '.' + e.className + ' ' + Math.round(r.left) + '-' + Math.round(r.right));
  }
  const svg = document.getElementById('map'), sw = svg.clientWidth;
  if (sw) for (const t of svg.querySelectorAll('text')) { const b = t.getBBox(); if (b.x + b.width > sw - 6) bad.push('map text "' + t.textContent + '" ends ' + Math.round(b.x + b.width) + ' of ' + sw); }
  return { scroll: document.scrollingElement.scrollWidth, W, bad: bad.slice(0, 12) };
}"""
