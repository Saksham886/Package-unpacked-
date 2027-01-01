"""Opens the site at a pretend Vercel address and checks what the visitor counter is told: which page was opened, and never a figure.
Run: python3 tests/visits.py"""

import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from helpers import serve

PAGE = (Path(__file__).resolve().parent.parent / 'index.html').read_text(encoding='utf8')
VERCEL, GITHUB = 'https://package-unpacked.vercel.app/', 'https://someone.github.io/site/'
SCRIPT = VERCEL + '_vercel/insights/script.js'
# Takes the place of Vercel's script, which first goes through the calls made before it loaded, then takes new ones.
STAND_IN = 'window.told = []; window.va = (...call) => told.push(call); for (const call of window.vaq || []) window.va(...call);'
fails = 0


def ok(name, c, x=''):
    global fails
    fails += not c
    print('ok  ' if c else 'FAIL', name, str(x)[:330])


with sync_playwright() as p:
    b = p.chromium.launch()

    def visit(address, hash_='', blocked=False):
        pg = b.new_context(viewport={'width': 360, 'height': 740}).new_page()
        asked, errs = [], []

        def answer(route):
            url = route.request.url
            asked.append(url + ' ' + (route.request.post_data or ''))
            if url.split('#')[0] == address:
                return route.fulfill(body=PAGE, content_type='text/html; charset=utf-8')
            if url == SCRIPT and not blocked:
                return route.fulfill(body=STAND_IN, content_type='text/javascript')
            return serve(route)

        pg.route('**/*', answer)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(address + hash_)
        pg.wait_for_timeout(100)
        return pg, asked, errs

    told = lambda pg: pg.evaluate('window.told || []')
    shown = lambda pg: pg.evaluate("[...document.querySelectorAll('main')].filter(m => !m.hidden).map(m => m.dataset.page).join()")
    view = lambda *paths: [['pageview', {'path': path}] for path in paths]

    pg, asked, errs = visit(VERCEL)
    ok('the counter loads once on the Vercel site', len([a for a in asked if a.startswith(SCRIPT)]) == 1, asked)
    ok('opening the site counts the first page', told(pg) == view('/'), told(pg))
    pg.click('#skip')
    pg.wait_for_timeout(100)
    ok('skipping the introduction counts the calculator', told(pg) == view('/', '/ctc'), told(pg))
    for i, v in {'#ctcIn': '1234567', '#payIn': '1098765'}.items():
        if i == '#payIn':
            pg.check('#kFixed')
        pg.fill(i, v)
    pg.click('#ask button[type=submit]')
    pg.wait_for_timeout(100)
    answer_ = pg.inner_text('#answer')
    ok('the calculator answers', '₹' in answer_, answer_[:60])
    ok('typing and calculating count nothing', told(pg) == view('/', '/ctc'), told(pg))
    for page in ['compare', 'parts', 'later', 'tax', 'itr']:
        pg.evaluate(f"location.hash = '{page}'")
        pg.wait_for_timeout(60)
    ok('every page is counted under its own name', told(pg) == view('/', '/ctc', '/compare', '/parts', '/later', '/tax', '/itr'), told(pg))
    sent = json.dumps(told(pg)) + ' '.join(asked) + pg.url
    ok('no figure leaves the page', not any(f in sent.replace(',', '') for f in ('1234567', '1098765')), sent[:200])
    ok('nothing is kept in the browser', pg.evaluate('localStorage.length + sessionStorage.length + document.cookie.length') == 0)
    ok('no script errors', not errs, errs[:3])

    pg, asked, errs = visit(VERCEL, '#companies')
    ok('an old link counts the page it opens', told(pg) == view('/compare'), told(pg))

    pg, asked, errs = visit(VERCEL, blocked=True)
    pg.click('#skip')
    pg.wait_for_timeout(100)
    ok('the site works when a visitor blocks the counter', shown(pg) == 'ctc' and not errs, errs[:3])

    pg, asked, errs = visit(GITHUB)
    pg.click('#skip')
    pg.wait_for_timeout(100)
    ok('no counter anywhere else', shown(pg) == 'ctc' and not [a for a in asked if '_vercel' in a] and not pg.evaluate("'va' in window"), asked)

    text = pg.evaluate("document.body.textContent.replace(/\\s+/g, ' ')")
    ok('the label promises only what is true', 'No login, figures not stored' in text and 'no data stored' not in text)
    ok('visitors are told that visits are counted', 'Page visits are counted with Vercel Web Analytics, without cookies.' in text)
    b.close()
print('FAILS', fails)
sys.exit(bool(fails))
