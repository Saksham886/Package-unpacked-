"""The site is dark only: no theme button, no light look whatever the phone or an old saved choice says, and readable on every page.
Run: python3 tests/looks.py"""

import sys
from playwright.sync_api import sync_playwright
from helpers import URL, serve

PAGES = 'start ctc compare parts later tax itr'.split()
fails = []


def ok(what, good, seen=''):
    print('ok  ' if good else 'FAIL', what, '' if good else seen)
    if not good:
        fails.append(what)


# Every piece of text on show, against the first solid colour behind it. Large or bold-large text needs 3, the rest 4.5.
CONTRAST = """() => {
  const rgb = c => { const m = c.match(/[\\d.]+/g).map(Number); return m.length > 3 && m[3] === 0 ? null : m.slice(0, 3); };
  const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const weak = new Set(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let seen = 0;
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement, words = walk.currentNode.data.trim();
    if (!words || !e.checkVisibility() || e.closest('script,style,option')) continue;
    const s = getComputedStyle(e), ink = rgb(e.closest('svg') ? s.fill : s.color); let b = e, back = null;
    while (b && !(back = rgb(getComputedStyle(b).backgroundColor))) b = b.parentElement;
    const [x, y] = [lum(ink), lum(back || [255, 255, 255])].sort((p, q) => q - p), ratio = (x + .05) / (y + .05), size = parseFloat(s.fontSize);
    seen++; if (ratio < (size >= 24 || size >= 18.66 && s.fontWeight >= 700 ? 3 : 4.5)) weak.add(ratio.toFixed(1) + ' ' + words.slice(0, 40));
  }
  return { seen, weak: [...weak].slice(0, 8) };
}"""
GROUND = "() => getComputedStyle(document.body).backgroundColor + ' ' + getComputedStyle(document.documentElement).colorScheme"

with sync_playwright() as p:
    b = p.chromium.launch()
    errs = []

    def new(w, h, scheme, saved=None):
        c = b.new_context(viewport={'width': w, 'height': h}, color_scheme=scheme, device_scale_factor=1.5 if w < 500 else 1)
        if saved:
            c.add_init_script(f"try{{localStorage.setItem('theme','{saved}')}}catch{{}}")
        pg = c.new_page()
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route('**/*', serve)
        pg.goto(URL)
        pg.wait_for_timeout(250)
        return pg

    dark = 'rgb(13, 15, 20) dark'
    pg = new(390, 844, 'light', 'light')
    ok(
        'named Package Unpacked in the tab and the top bar',
        pg.title() == pg.inner_text('#head .name') == 'Package Unpacked' and 'route map' not in pg.content().lower(),
        pg.title() + ' / ' + pg.inner_text('#head .name'),
    )
    logo = "()=>{const s=document.querySelector('#head .name svg');if(!s)return null;const r=s.getBoundingClientRect();return[r.width,r.height,Math.round(r.left-document.querySelector('#head .name').getBoundingClientRect().left),s.getAttribute('aria-hidden'),s.querySelectorAll('.out').length]}"
    ok('logo in front of the name, not read aloud', pg.evaluate(logo) == [32, 32, 0, 'true', 3], pg.evaluate(logo))
    pg.wait_for_timeout(1300)
    ok(
        'it unpacks once, then rests',
        pg.evaluate("document.getAnimations().length") == 0
        and pg.evaluate(
            "[...document.querySelectorAll('.out')].map(e=>{const m=new DOMMatrix(getComputedStyle(e).transform);return[m.e,m.f,m.a]}).join()"
        )
        == '0,0,1,0,0,1,0,0,1',
    )
    shared = pg.evaluate(
        "()=>[document.querySelector('link[rel=icon]')?.href.slice(0,18),document.querySelector('meta[name=description]')?.content.length>60,document.querySelector('meta[property=\"og:title\"]')?.content]"
    )
    ok('has a tab icon, and a title and description for sharing', shared == ['data:image/svg+xml', True, 'Package Unpacked'], shared)
    ok('no theme button', pg.locator('#theme').count() == 0 and pg.get_by_text('Theme', exact=True).count() == 0)
    ok('dark on a phone set to light, with light saved earlier', pg.evaluate(GROUND) == dark, pg.evaluate(GROUND))
    pg.evaluate("document.documentElement.dataset.theme = 'light'")
    ok('dark when the app around it asks for light', pg.evaluate(GROUND) == dark, pg.evaluate(GROUND))
    pg.evaluate("localStorage.clear();location.hash='ctc'")
    pg.click('#example')
    pg.wait_for_timeout(500)
    ok('the sums still work', pg.inner_text('#rHand') == '₹40,819', pg.inner_text('#rHand'))
    for page in PAGES:
        pg.evaluate(f"location.hash = '{page}'")
        pg.wait_for_timeout(60)
        r = pg.evaluate(CONTRAST)
        ok(f'{page}: {r["seen"]} pieces of text easy to read', not r['weak'] and r['seen'] > 5, r['weak'])
    ok('nothing is saved in the browser', pg.evaluate("localStorage.length") == 0)
    for w in (320, 360, 1000, 1440):
        pg = new(w, 800, 'light')
        m = pg.evaluate(
            "()=>{const h=head.getBoundingClientRect(),pad=parseFloat(getComputedStyle(head).paddingRight),a=[...head.querySelectorAll(innerWidth<1000?'#menuBtn,.name':'nav a')].map(e=>e.getBoundingClientRect());return{lines:new Set(a.map(r=>Math.round(r.top+r.height/2))).size,end:Math.round(a.at(-1).right),edge:Math.round(h.right-pad)}}"
        )
        ok(f'{w}: top bar on one line, inside the edge', m['lines'] == 1 and m['end'] <= m['edge'], m)
    still = b.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='reduce').new_page()
    still.route('**/*', serve)
    still.goto(URL)
    ok(
        'no movement for people who turn it off',
        still.locator('.out').count() == 3 and still.evaluate("document.getAnimations().length") == 0
        and still.locator('#sLetter').count() == 1,
    )
    if still.locator('#sLetter').count():
        look = "()=>[document.getElementById('sLetter').style.cssText,document.getElementById('sOut').style.opacity,location.hash].join()"
        was = still.evaluate(look)
        still.wait_for_timeout(700)
        same = still.evaluate(look) == was
        still.click('#bSteps li:nth-child(5) button')
        ok('for them the intro is a still picture of each scene, and never moves on by itself', same and still.evaluate("document.getElementById('sOut').style.opacity") == '1' and still.evaluate('location.hash') == '', was)
    ok('no script errors', not errs, errs[:3])
    b.close()
print('FAILS', len(fails))
sys.exit(bool(fails))
