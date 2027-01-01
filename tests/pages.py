"""Opens the site at phone and laptop sizes, uses every page, and checks the numbers against a separate calculation.
Run: python3 tests/pages.py"""

import math, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from helpers import PROBE, URL, serve

ROOT = Path(__file__).resolve().parent.parent
PAGES = ['start', 'ctc', 'compare', 'parts', 'later', 'tax', 'itr']
# The words a letter uses. They belong in small text, after the everyday words.
OFFICIAL = re.compile(r'\b(PF|CTC|HRA|ESI|NPS|RSUs?|ESOPs?|TDS|LTA|80C|gratuity|regimes?|basic pay|fixed pay|joining bonus|professional tax|Form \d+)\b', re.I)


def tax(pay):  # separate calculation, new regime
    t = max(0, pay - 75000)
    if t <= 1200000:
        return 0
    st = [(4e5, 8e5, 5), (8e5, 12e5, 10), (12e5, 16e5, 15), (16e5, 20e5, 20), (20e5, 24e5, 25), (24e5, 1e12, 30)]
    f = lambda x: sum(max(0, min(x, b) - a) * r / 100 for a, b, r in st)
    due = f(t) if t <= 5e6 else min(f(t) * 1.1, f(5e6) + t - 5e6)
    return min(due, t - 1200000) * 1.04


def old(pay, ded):
    t = max(0, pay - 50000 - ded)
    if t <= 500000:
        return 0
    f = lambda x: sum(max(0, min(x, b) - a) * r / 100 for a, b, r in [(2.5e5, 5e5, 5), (5e5, 1e6, 20), (1e6, 1e12, 30)])
    return f(t) * 1.04


def law(pay, basic, nps=0, full=False):  # the 50% rule, all a month: wages, PF, ESI
    w = basic
    for _ in range(80):
        base = max(basic, min(w, 25000)) if full else min(w, 25000)
        pf = math.floor(base * 0.12 + 0.5)
        w = max(basic, (pay + pf + nps) / 2)
    return w, pf, (math.ceil(w * 0.0075 - 1e-6) if w <= 21000 else 0)


def hand(fixed, basic, full=False, pt=0, nps=0):  # a year in, a month out
    w, pf, esi = law(fixed / 12, basic / 12, nps / 12, full)
    return (fixed - (pf + esi) * 12 - tax(fixed) - pt) / 12


n = lambda t: int(re.sub(r'[^\d]', '', t) or 0)
fails = 0


def ok(name, c, x=''):
    global fails
    fails += not c
    print('ok  ' if c else 'FAIL', name, str(x)[:330])


def kept(paid, fixed, basic):  # everything paid in the first year, after tax and PF
    w, pf, esi = law(fixed / 12, basic / 12)
    return paid - tax(paid) - (pf + esi) * 12


with sync_playwright() as p:
    b = p.chromium.launch()
    errs, fetched = [], []

    def new(w=360, h=740, hash_='#ctc', scheme='light'):
        pg = b.new_context(viewport={'width': w, 'height': h}, color_scheme=scheme).new_page()
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        fetched.clear()
        pg.on('request', lambda r: fetched.append(r.url.split('/')[-1]))
        pg.route('**/*', serve)
        pg.goto(URL + hash_)
        pg.wait_for_timeout(400)
        return pg

    pg = new()
    T = lambda i: pg.inner_text('#' + i)
    V = lambda i: pg.is_visible('#' + i)
    box = lambda i: pg.locator('#' + i).bounding_box()

    def put(i, v):
        pg.fill('#' + i, v)
        pg.press('#' + i, 'Tab')

    go = lambda: (pg.click('#ask button[type=submit]'), pg.wait_for_timeout(60))

    def nav(n_):
        pg.click('#menuBtn')
        pg.click(f'nav a[href="#{n_}"]')
        pg.wait_for_timeout(80)

    print("--- Riya's story")
    f, gone = 500000, 0
    for _ in range(300):
        w, pf, _e = law(f / 12, f / 24)
        f = 600000 - 30000 - pf * 12 - w * 15 / 26
    bank, save, bonus = round(hand(f, f / 2)), pf * 2, 2500
    stay = 50000 - bank - save - bonus
    riya = [f'₹{x:,}' for x in (600000 // 100000, round(f / 12), round(f / 24), bank)][1:]  # also shown in the how-to video
    pg = new(360, 740, '')
    on = lambda: pg.inner_text('#tale .talk > .on')
    lit = lambda: pg.locator('#tiles i.in').count()
    at = lambda: pg.inner_text('#tCount')
    ok('the site opens on the story, with nothing to type', pg.is_visible('main[data-page=start]') and pg.locator('main[data-page=start]').locator('input, select').count() == 0)
    ok('1: a package and a guess', '₹6 lakh' in on() and 'every month' in on() and V('tHalf') and V('tLess') and not V('tNext'), on())
    pg.click('#tHalf')
    ok('2: what really came, and the guess is answered', f'₹{bank:,}' in on() and bank == 40819 and 'Most people' in on() and 'CTC' in on(), on())
    first = box('tNext')
    seen, fits = [on()], [first['y'] + first['height'] <= 740]
    same = []
    for number, lights, words in [
        (3, 41, [f'₹{50000 - bank:,}']),
        (4, 47, ['Savings in her name', f'₹{save:,}', 'PF']),
        (5, 49, ['bonus', '₹30,000', 'variable pay']),
        (6, 50, ['Thank-you money', f'₹{stay:,}', '5 years', 'gratuity']),
        (7, 50, ['₹0', '₹12.75 lakh', 'ITR']),
    ]:
        pg.click('#tNext')
        ok(f'{number}: {words[0]}', all(x in on() for x in words) and lit() == lights and at() == f'{number} of 8', f'{on()} | {lit()} {at()}')
        seen.append(on())
        b_ = box('tNext')
        fits.append(b_['y'] + b_['height'] <= 740)
        same.append(abs(b_['y'] - first['y']) <= 1)
    pg.click('#tNext')
    seen.append(on())
    ok('8: the four parts make the whole ₹50,000', all(f'₹{x:,}' in on() for x in (bank, save, bonus, stay, 50000)) and bank + save + bonus + stay == 50000, on())
    ok('one short idea on each screen', max(len(x.split()) for x in seen) <= 50, [len(x.split()) for x in seen])
    ok('small phone: the button is always on screen and never moves', all(fits) and all(same), (fits, same))
    pg.click('#tMine')
    pg.wait_for_timeout(100)
    ok('then your own salary', pg.is_visible('main[data-page=ctc]'))
    pg = new(360, 740, '')
    pg.click('#tLess')
    ok('the other guess gets its own answer', 'Good guess' in on() and 'Most people' not in on(), on())
    pg.click('#tNext')
    pg.click('#tBack')
    ok('Back works', at() == '2 of 8')
    pg.keyboard.press('ArrowRight')
    pg.keyboard.press('ArrowRight')
    ok('arrow keys work too', at() == '4 of 8')
    pg.click('#tSkip')
    pg.wait_for_timeout(100)
    ok('the story can be skipped', pg.is_visible('main[data-page=ctc]'))
    print('--- Your salary')
    ok(
        'starts with two questions and no number',
        not V('answer') and not V('rest') and not V('picture') and not V('lineByLine') and not V('payBox') and V('nest'),
    )
    go()
    ok('asks for the CTC', 'yearly package' in T('askNote'))
    put('ctcIn', '36')
    ok('CTC alone shows nothing', not V('answer'))
    go()
    ok('asks fixed or basic', 'which pay your letter shows' in T('askNote'))
    pg.check('#kFixed')
    go()
    ok('asks for the fixed pay', 'comes every month' in T('askNote'))
    put('payIn', '14')
    ok('36 lakh CTC, 14 lakh base', n(T('rHand')) == round(hand(1400000, 700000)) == 106842, T('rHand') + ' | ' + T('rShare'))
    ok('the explainer makes room for the answer', not V('nest'))
    form, ans, rest, pic = [pg.locator(q).bounding_box() for q in ('.ask', '#answer', '#rest', '#picture')]
    gap = ans['y'] - form['y'] - form['height']
    ok(
        'phone: the answer comes right after the two questions',
        0 <= gap <= 30 and rest['y'] > ans['y'] + ans['height'] and pic['y'] > rest['y'],
        [round(x['y']) for x in (form, ans, rest, pic)],
    )
    ok('phone: the boxes for the rest are short', rest['height'] < 520, rest['height'])
    ok('the rest is named', '22 lakh' in T('restHead'), T('restHead'))
    dashed = pg.evaluate(
        "()=>[...document.querySelectorAll('#map path[stroke-dasharray]')].map(e=>+e.getAttribute('stroke-width'))"
    )
    ok('the unexplained line is thin', dashed and max(dashed) <= 2, dashed)
    put('bonus', '2')
    put('joining', '3')
    put('stocks', '15')
    ok('parts filled in: month unchanged', n(T('rHand')) == 106842)
    grat = 718000 / 12 * 15 / 26
    ok('gratuity on half of the pay', abs(n(T('vGr')) - grat) <= 1, T('vGr'))
    ok('rest is not explained', abs(n(T('vGap')) - (3600000 - 2000000 - 1400000 - 36000 - grat)) <= 1, T('vGap'))
    left = 2000000 - (tax(3400000) - tax(1400000))
    ok('what is left of bonus and stocks', f'{left / 1e5:.2f}' in T('rExtra'), T('rExtra'))
    put('basicOpt', '4')
    ok(
        'low basic pay is explained, month unchanged',
        n(T('rHand')) == 106842 and '59,833' in T('rNotes') and abs(n(T('vGr')) - grat) <= 1,
        T('rNotes').replace('\n', ' / '),
    )
    put('basicOpt', '')
    pg.click('#more summary')
    pg.select_option('#state', 'KA')
    ok(
        'Karnataka: 2,500 a year',
        n(T('rHand')) == round(hand(1400000, 700000, pt=2500)) and V('rowPt'),
        T('vPt') + ' ' + T('sPt'),
    )
    pg.select_option('#state', 'BR')
    ok('Bihar: says the top rate was used', 'top rate' in T('rNotes'))
    pg.select_option('#state', '')
    put('npsIn', '98000')
    ok('company NPS: month unchanged, shown as its own line', n(T('rHand')) == 106842 and n(T('vNps')) == 98000, T('vNps'))
    bad = pg.evaluate(PROBE)['bad']
    ok('nothing spills over', not bad, bad or '')
    put('npsIn', '')
    nav('later')
    ok(
        'Money later takes both figures',
        pg.input_value('#basicLater') == '58,333' and pg.input_value('#payLater') == '1,16,667',
        T('laterWage'),
    )
    nav('tax')
    ok(
        "Save tax takes the year's pay, not the CTC",
        pg.input_value('#payTax') == '34,00,000' and n(T('tNew')) == round(tax(3400000)),
    )
    nav('ctc')
    pg.click('.seg label:has(#uMonth)')
    put('payIn', '116667')
    ok('the same pay typed as a month', abs(n(T('rHand')) - 106842) <= 1 and 'a month' in T('basicLabel'), T('basicLabel'))
    pg.click('.seg label:has(#uYear)')
    put('payIn', '40 lakh')
    go()
    ok('fixed above CTC is refused', 'more than your package' in T('askNote') and not V('answer') and V('rest'))
    put('payIn', '14,00,000')
    put('stocks', '30 lakh')
    go()
    ok(
        'parts above CTC are refused beside those boxes',
        'more than your package' in T('restNote')
        and not V('askNote')
        and pg.evaluate("document.activeElement.closest('#rest')!==null"),
    )
    pg = new()
    put('ctcIn', '4.2')
    pg.check('#kFixed')
    put('payIn', '3.6')
    put('basicOpt', '1.08')
    w, pf, esi = law(30000, 9000)
    ok(
        'small pay: PF and ESI on the wages',
        n(T('rHand')) == 30000 - pf - esi and n(T('vOwn')) == pf and n(T('vEsi')) == esi,
        f"{T('rHand')} PF {T('vOwn')} ESI {T('vEsi')}",
    )
    ok(
        'small pay: bonus by law and ESI are explained',
        '8.33%' in T('rNotes') and 'medical cover (ESI)' in T('rNotes'),
        T('rNotes').replace('\n', ' / '),
    )
    pg.click('#more summary')
    pg.check('#noEsi')
    ok('ESI can be switched off', n(T('rHand')) == 30000 - pf and not V('rowEsi'))
    ok('map labels fit', not pg.evaluate(PROBE)['bad'])
    pg = new()
    put('ctcIn', '12 lakh')
    pg.check('#kBasic')
    put('payIn', '5 lakh')
    ok(
        'basic pay alone: no number, and it asks for the rest',
        not V('answer') and V('rest') and V('noneRow') and not V('basicBox'),
    )
    go()
    ok('says why', "can't tell" in T('restNote'), T('restNote'))
    put('bonus', '1 lakh')
    g = 15 / 26 / 12
    wages = 1100000 / (2 + g)
    fx = 1100000 - 36000 - wages * g
    ok('basic pay route', abs(n(T('rHand')) - hand(fx, 500000)) <= 1, T('rHand'))
    ok('basic pay route: the rest comes before the answer', box('rest')['y'] < box('answer')['y'])
    put('bonus', '')
    ok('hidden again when the answer is removed', not V('answer'))
    pg.check('#none')
    ok('nothing else in the CTC', V('answer'))
    pg = new()
    put('ctcIn', '14')
    pg.check('#kFixed')
    put('payIn', '14')
    ok('fixed pay equal to CTC', abs(n(T('rHand')) - hand(1364000, 700000)) <= 1, T('rNotes').replace('\n', ' / '))
    put('basicOpt', '8.4 lakh')
    pg.click('#more summary')
    pg.select_option('#state', 'TG')
    pg.check('#pfFull')
    ok(
        'full PF and state tax',
        abs(n(T('rHand')) - hand(1400000 - 8400 * 12, 840000, True, 2400)) <= 1,
        T('rHand') + ' ' + T('sOwn'),
    )
    pg2 = pg
    pg = new()
    pg.click('#example')
    pg.wait_for_timeout(300)
    ok("Riya's offer gives the same number as her story", n(T('rHand')) == bank and 'owe no income tax' in T('rExtra') and 'left' not in T('rExtra'), T('rHand') + ' ' + T('rExtra'))
    print('--- How-to video')
    film, cover = ROOT / 'how-to.mp4', ROOT / 'how-to.jpg'
    size = [x.stat().st_size if x.exists() else 0 for x in (film, cover)]
    ok('the video and its cover are small enough for a phone', 0 < size[0] < 5e6 and 0 < size[1] < 1e5, size)
    told = film.read_bytes() if film.exists() else b''
    ok("the video has Riya's numbers of today. If not, film it again: python3 video/render.py", all(x.encode() in told for x in riya), riya)
    site, script = pg.content(), (ROOT / 'video' / 'film.html').read_text(encoding='utf8')
    same_words = ["What's your yearly package?", 'Which pay does your letter show?', 'Pay that comes every month', 'Only the main part of it', 'Show my pay', 'In your bank each month']
    ok('the video uses the same words as the page', all(x in site and x in script for x in same_words), [x for x in same_words if x not in site or x not in script])
    pg = new()
    state = lambda: pg.evaluate("()=>({open:how.open,paused:film.paused,at:film.currentTime,long:film.duration,size:[film.videoWidth,film.videoHeight],ready:film.readyState,error:film.error?.message,focus:document.activeElement.id})")
    low = lambda i: box(i)['y'] + box(i)['height']
    offered = V('watch') and low('watch') <= 740
    ok('the page offers it on the first screen', offered and 'Watch how' in T('watch') and not state()['open'], offered and state())
    ok('nobody downloads it before the tap', not [x for x in fetched if 'how-to' in x], [x for x in fetched if 'how-to' in x])
    if offered:
        ok('phone: the first box is still on the first screen', low('ctcIn') <= 740, low('ctcIn'))
        pg.click('#watch')
        pg.wait_for_timeout(1500)
        s = state()
        ok('a tap opens it and it plays', s['open'] and not s['paused'] and s['at'] > 0.3 and s['size'] == [1080, 1920] and not s['error'], s)
        ok('the tap brings the video and its cover', {'how-to.mp4', 'how-to.jpg'} <= set(fetched))
        ok('the button says how long it is', f"{round(s['long'] or 0)} seconds" in T('watch'), (s['long'], T('watch')))
        ok('the steps are there in words too', all(x in T('howSteps') for x in ('CTC', 'fixed pay, base pay or gross salary', 'Show my pay', 'HR')), T('howSteps'))
        pg.click('#howMine')
        pg.wait_for_timeout(100)
        s = state()
        ok('"Now try mine" closes it, stops it and goes to the first box', not s['open'] and s['paused'] and s['focus'] == 'ctcIn', s)
        pg.click('#watch')
        pg.wait_for_timeout(300)
        ok('it starts again from the beginning', state()['at'] < 1 and not state()['paused'], state())
        pg.keyboard.press('Escape')
        pg.wait_for_timeout(100)
        ok('Escape closes it and goes back to the button', not state()['open'] and state()['paused'] and state()['focus'] == 'watch', state())
        nav('parts')
        nav('ctc')
        pg.click('#watch')
        pg.go_back()
        pg.wait_for_timeout(200)
        ok('going back closes it, and the page still works', not state()['open'] and state()['paused'] and pg.is_visible('main[data-page=parts]'), state())
        nav('ctc')
        ok('and the menu too', pg.is_visible('main[data-page=ctc]'))
        for w, h in [(320, 568), (360, 640), (412, 915), (740, 360), (768, 1000), (1280, 720), (1440, 900)]:
            pg = new(w, h)
            pg.click('#watch')
            pg.wait_for_timeout(250)
            v, m = box('film'), box('howMine')
            inside = all(r['x'] >= 0 and r['y'] >= 0 and r['x'] + r['width'] <= w and r['y'] + r['height'] <= h for r in (v, m))
            ok(f'{w}x{h}: the whole video and the button under it are on the screen', inside and v['height'] > min(300, h * 0.7) and not pg.evaluate(PROBE)['bad'], (v, m, pg.evaluate(PROBE)['bad']))
    pg = pg2
    print('--- Compare offers')
    mine = n(T('rHand'))
    nav('compare')
    ok(
        'offer A starts as the offer from the first page',
        pg.input_value('#aCtc') == '14,00,000' and pg.input_value('#aPay') == '14,00,000' and V('aFrom') and not V('vsOut'),
    )
    put('bCtc', '12')
    put('bPay', '11')
    ok('and gives the same monthly pay, settings included', n(T('vsMonthA')) == mine, f"{T('vsMonthA')} {mine}")
    pg = new(360, 740, '#compare')
    ok('starts empty', not V('vsOut') and not V('aFrom') and pg.input_value('#aCtc') == '')
    cmp = lambda: (pg.click('#versus button[type=submit]'), pg.wait_for_timeout(60))
    cmp()
    ok(
        "asks for offer A's CTC",
        "offer A's package" in T('vsNote') and pg.evaluate('document.activeElement.id') == 'aCtc',
        T('vsNote'),
    )
    put('aCtc', '36')
    put('aPay', '14')
    cmp()
    ok('then for offer B', "offer B's package" in T('vsNote'))
    put('bCtc', '22')
    put('bPay', '20')
    A, B = hand(1400000, 700000), hand(2000000, 1000000)
    ok(
        'both monthly figures',
        n(T('vsMonthA')) == round(A) == 106842 and n(T('vsMonthB')) == round(B) == 147633,
        T('vsMonthA') + ' ' + T('vsMonthB'),
    )
    ok(
        'says which pays more each month, and by how much',
        f'Offer B pays ₹{round(B) - round(A):,} more' in T('vsSay'),
        T('vsSay'),
    )
    ok('says its CTC is smaller', '14 lakh smaller' in T('vsMore'), T('vsMore'))
    ok(
        'names no first-year winner while 21 lakh of offer A is unexplained',
        'depends on the ₹21.29 lakh of offer A' in T('vsMore') and 'gives' not in T('vsMore') and 'first-year' in T('vsNotes'),
        T('vsMore'),
    )
    put('aBonus', '2')
    put('aJoin', '3')
    put('aStock', '15')
    ok('bonus and stocks leave the month alone', n(T('vsMonthA')) == 106842)
    more = kept(3400000, 1400000, 700000) - kept(2000000, 2000000, 1000000)
    ok(
        'and count over the first year, after tax',
        f'₹{more / 1e5:.2f} lakh more' in T('vsMore') and 'offer A' in T('vsMore'),
        T('vsMore'),
    )
    ok(
        'warns about the one-time bonus and the stocks',
        'paid once' in T('vsNotes') and "aren't cash" in T('vsNotes'),
        T('vsNotes').replace('\n', ' / '),
    )
    ok('nothing spills over', not pg.evaluate(PROBE)['bad'], pg.evaluate(PROBE)['bad'])
    put('bPay', '166667')
    ok("a month's pay in a yearly box is caught", "one month's pay" in T('vsNote') and not V('vsOut'), T('vsNote'))
    put('bPay', '25')
    ok('fixed pay above the CTC is refused', 'more than its package' in T('vsNote') and not V('vsOut'), T('vsNote'))
    put('bPay', '20')
    put('bStock', '9')
    ok('parts above the CTC are refused', 'more than its package' in T('vsNote') and not V('vsOut'), T('vsNote'))
    put('bStock', '')
    put('bCtc', '36')
    put('bPay', '14')
    put('bBonus', '2')
    put('bJoin', '3')
    put('bStock', '15')
    ok('the same offer twice is level', 'the same' in T('vsSay'), T('vsSay'))
    pg = new(360, 740, '#compare')
    put('aCtc', '12')
    pg.check('#aBasic')
    put('aPay', '5')
    ok('basic pay is named', 'Basic pay' in T('aPayK') and 'Main part' in T('aPayL'))
    cmp()
    ok('basic pay alone needs the rest', "can't tell" in T('vsNote'), T('vsNote'))
    put('aBonus', '1')
    put('bCtc', '12')
    put('bPay', '11')
    ok('basic pay route matches the first page', abs(n(T('vsMonthA')) - hand(fx, 500000)) <= 1, T('vsMonthA'))
    pg = new(360, 740, '#compare')
    pg.click('#vsExample')
    pg.wait_for_timeout(500)
    ok('the example is marked', V('vsIsExample') and n(T('vsMonthB')) == 147633)
    put('bPay', '19')
    ok('mark goes when you type', not V('vsIsExample'))
    put('aPay', '13')
    nav('ctc')
    put('ctcIn', '18')
    pg.check('#kFixed')
    put('payIn', '15')
    nav('compare')
    ok('your typed offer A is not overwritten', pg.input_value('#aCtc') == '36,00,000')
    hands = [n(x) for x in pg.locator('#ways4 h3 output').all_inner_texts()]
    r = []
    for basic_share, bonus, full in [(0.5, 2e5, False), (1, 0, True), (0.5, 6e5, False)]:
        f = 1.5e6
        for _ in range(200):
            w, pf, _e = law(f / 12, f * basic_share / 12, 0, full)
            f = 2e6 - bonus - pf * 12 - w * 15 / 26
        r.append(round(hand(f, f * basic_share, full)))
    r.append(round(hand(1100000, 550000)))
    ok('four ways to pay 20 lakh', len(hands) == 4 and all(abs(x - y) <= 1 for x, y in zip(hands, r)), f'{hands} {r}')
    ok('eight questions for HR', pg.locator('#askHr .tick').count() == 8)
    pg.check('#q-1')
    pg = new(1280, 900)
    put('ctcIn', '36')
    pg.check('#kFixed')
    put('payIn', '14')
    pg.click('nav a[href="#compare"]')
    pg.wait_for_timeout(100)
    ok(
        'laptop: the two offer cards line up',
        V('aFrom')
        and [round(box('a' + i)['y']) for i in ('Ctc', 'Pay', 'Stock')]
        == [round(box('b' + i)['y']) for i in ('Ctc', 'Pay', 'Stock')],
        (box('aCtc')['y'], box('bCtc')['y']),
    )
    print('--- Pay parts')
    pg = new(360, 740, '#parts')
    ok(
        'starts with what comes every month',
        pg.locator('#partList .rows li').count() == 9
        and pg.locator('#partList .group').count() == 1
        and 'by the 7th' in T('partList'),
    )
    tagOf = lambda name: pg.inner_text(f'#partList li:has(> b:text-is("{name}")) .tag')
    ok('HRA is taxed in the new regime', tagOf('Help with rent') == 'Taxed')
    pg.click('.seg label:has(#regOld)')
    ok('and partly tax-free in the old', tagOf('Help with rent') == 'Partly taxed' and tagOf('Main part of your pay') == 'Taxed')
    for key, count in [('once', 9), ('shares', 4), ('later', 5), ('never', 8), ('all', 35)]:
        pg.click(f'.filters label:has(#w-{key})')
        ok(
            f'filter: {key}',
            pg.locator('#partList .rows li').count() == count
            and pg.locator('#partList .group').count() == (5 if key == 'all' else 1),
        )
    ok('the count is right', '35' in T('partCount'))
    print('--- Money later')
    pg = new(360, 740, '#later')
    ok('starts by asking', not V('laterOut'), T('laterAsk'))
    put('basicLater', '18000')
    ok('basic pay alone asks for fixed pay', V('laterOut') and 'Add all of your pay' in T('laterWage'))
    put('payLater', '60000')
    pg.evaluate("()=>{years.value=10;years.dispatchEvent(new Event('input',{bubbles:true}))}")
    ok(
        'published example: 10 years on 60,000 with 18,000 basic',
        '31,500' in T('laterWage') and '1.82' in T('grBig'),
        T('laterWage') + ' ' + T('grBig'),
    )
    ok('pension at 10 years', n(T('pnBig')) == round(25000 * 10 / 70), T('pnBig'))
    pg.evaluate("()=>{years.value=1;years.dispatchEvent(new Event('input',{bubbles:true}))}")
    ok('no gratuity after 1 year', n(T('grBig')) == 0)
    pg.check('#fixedTerm')
    ok('unless it is a fixed-term contract', n(T('grBig')) == round(31500 * 15 / 26), T('grBig') + ' ' + T('grSay'))
    put('basicLater', '70000')
    ok('basic above fixed is refused', not V('laterOut') and "can't be more" in T('laterAsk'))
    print('--- Save tax')
    pg = new(360, 740, '#tax')
    ok('starts with one question', not V('taxOut') and V('payTax') and not V('rent'))
    put('payTax', '9')
    ok('and works on its own', V('taxOut') and 'no income tax' in T('taxB'))
    ok(
        'phone: the answer is close to the question',
        box('taxOut')['y'] - box('payTax')['y'] < 330,
        box('taxOut')['y'] - box('payTax')['y'],
    )
    put('payTax', '62 lakh')
    ok('above 50 lakh', n(T('tNew')) == round(tax(6200000)))
    pg.click('#less summary')
    put('payTax', '20')
    put('basicTax', '80000')
    base = 36000
    ok('old regime with only PF', n(T('tOld')) == round(old(2000000, base)), T('tOld'))
    put('parents', '60000')
    put('allow', '36000')
    ok(
        'parents and allowances lower the old regime only',
        n(T('tOld')) == round(old(2000000, base + 50000 + 36000)) and n(T('tNew')) == round(tax(2000000)),
        T('tOld'),
    )
    print('--- File ITR')
    pg = new(360, 740, '#itr')
    ok('most people need ITR-1', T('formName') == 'ITR-1')
    pg.check('#f-esopWait')
    ok('ESOP tax put off means ITR-2', T('formName') == 'ITR-2' and '31 July 2027' in T('formBy'))
    pg.check('#f-business')
    ok('a business means ITR-3', T('formName') == 'ITR-3' and '31 August 2027' in T('formBy'))
    pg.uncheck('#f-esopWait')
    pg.check('#f-presumptive')
    ok('the simple scheme means ITR-4', T('formName') == 'ITR-4')
    ok(
        'four forms, seven steps, six dates',
        [pg.locator(q).count() for q in ('#forms > li', '.steps > li', '.when > li')] == [4, 7, 6],
    )
    for to in ('i-steps', 'i-dates', 'i-form'):
        pg.evaluate("scrollTo({top:0,behavior:'instant'})")
        pg.click(f'.jump [data-to={to}]')
        pg.wait_for_timeout(900)
        y = box(to)['y']
        ok(f'jumps to {to}', 50 <= y <= 200 or to == 'i-form' and y <= 420, y)
    print('--- every page')
    for w, h in [(320, 640), (360, 740), (768, 1000), (1000, 800), (1024, 768), (1280, 820), (1440, 900)]:
        pg = new(w, h)
        for page in PAGES:
            if w < 1000:
                pg.click('#menuBtn')
            pg.click(f'nav a[href="#{page}"]')
            pg.wait_for_timeout(60)
            r = pg.evaluate(PROBE)
            vis = pg.evaluate(
                "()=>[...document.querySelectorAll('main')].filter(m=>m.offsetParent!==null).map(m=>m.dataset.page)"
            )
            if (
                r['bad']
                or r['scroll'] > w
                or vis != [page]
                or pg.get_attribute(f'nav a[href="#{page}"]', 'aria-current') != 'page'
            ):
                ok(f'{w} {page}', False, (r['bad'], r['scroll'], vis))
        if w >= 1000:
            m = pg.evaluate(
                "()=>{const a=[...document.querySelectorAll('#head nav a')].map(e=>e.getBoundingClientRect()),t=head.getBoundingClientRect(),pad=parseFloat(getComputedStyle(head).paddingRight),nm=document.querySelector('.name').getBoundingClientRect();return {tops:new Set(a.map(r=>Math.round(r.top))).size,start:Math.round(a[0].left),name:Math.round(nm.right),end:Math.round(a.at(-1).right),edge:Math.round(t.right-pad)}}"
            )
            ok(f'{w}: menu fits on one line', m['tops'] == 1 and m['end'] <= m['edge'] and m['start'] >= m['name'], m)
    ok('all pages open at every size without spilling', True if not fails else 'see above')
    pg = new(390, 844)
    words = 0
    for page in PAGES:
        pg.evaluate(f"location.hash='{page}'")
        pg.wait_for_timeout(120)
        c, tall = pg.evaluate(
            "()=>[[...document.querySelectorAll('main')].find(m=>!m.hidden).innerText.split(/\\s+/).filter(Boolean).length,document.documentElement.scrollHeight/844]"
        )
        words += c
        ok(f'{page}: {tall:.1f} phone screens, {c} words', tall <= 7, tall)
    ok(f'about half of the old 6,165 words: {words}', words <= 3200, words)
    for was, now in {
        'companies': 'compare',
        'work': 'later',
        'form': 'itr',
        'file': 'itr',
        'dates': 'itr',
        'nonsense': 'start',
    }.items():
        q = new(390, 844, '#' + was)
        ok(
            f'old link #{was} opens {now}',
            q.evaluate("()=>[...document.querySelectorAll('main')].filter(m=>!m.hidden).map(m=>m.dataset.page).join()") == now,
        )
    pg.click('#w-all', force=True) if pg.is_visible('#w-all') else None
    big = pg.evaluate("""()=>{const out=[],words=e=>{const c=e.cloneNode(true);c.querySelectorAll('small,.aka,.hint,input,select,output,svg,ul,dl,p').forEach(x=>x.remove());return c.textContent.trim().replace(/\\s+/g,' ')};
      for(const e of document.querySelectorAll('main :is(h1,h2,h3,legend,label,thead th,tbody th,.rows li > b,.lines li,.facts b,.key li,.nest b,.chips span,.legend span,summary,#map text.n)')){if(e.closest('#words,#askHr,#forms,.sign'))continue;out.push(words(e))}return out.filter(Boolean)}""")
    wrong = sorted({x for x in big if OFFICIAL.search(x)})
    ok(f'everyday words come first in all {len(big)} headings, labels and rows', not wrong, wrong)
    small = pg.evaluate("()=>[...document.querySelectorAll('.aka')].map(e=>parseFloat(getComputedStyle(e).fontSize))")
    ok('the official words are there, in small text', len(small) > 25 and max(small) <= 15, (len(small), max(small or [0])))
    links = pg.evaluate("()=>[...document.querySelectorAll('a')].map(a=>a.getAttribute('href'))")
    inside = {l[1:] for l in links if l.startswith('#')}
    ok('inside links all lead to a page', inside <= set(PAGES), inside - set(PAGES))
    out = [l for l in links if not l.startswith('#')]
    ok('outside links are all https', all(l.startswith('https://') for l in out), len(set(out)))
    nxt = {q: pg.evaluate(f"()=>document.querySelector('main[data-page={q}] :is(.go a,#tMine)').getAttribute('href')") for q in PAGES}
    ok('the Next buttons walk through every page', [nxt[q] for q in PAGES[:-1]] == ['#' + q for q in PAGES[1:]], nxt)
    pg = new(1280, 900)
    pg.click('#example')
    pg.wait_for_timeout(700)
    ok('example is marked', pg.is_visible('#isExample'))
    ok(
        'laptop: question and answer side by side',
        box('answer')['x'] > pg.locator('.ask').bounding_box()['x'] + 300
        and abs(box('answer')['y'] - pg.locator('.intro').bounding_box()['y']) < 200,
    )
    pg.fill('#payIn', '18')
    pg.press('#payIn', 'Tab')
    ok('mark goes when you type', not pg.is_visible('#isExample'))
    ok('no script errors', not errs, errs[:3])
    b.close()
print('FAILS', fails)
sys.exit(bool(fails))
