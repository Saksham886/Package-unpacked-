"""Opens the site at phone and laptop sizes, uses every page, and checks the numbers against a separate calculation.
Run: python3 tests/pages.py"""

import math, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from helpers import PROBE, URL, serve

ROOT = Path(__file__).resolve().parent.parent
PAGES = ['start', 'ctc', 'compare', 'parts', 'later', 'tax', 'itr']
# Everyday nicknames for payroll terms, and words that make the introduction sound like a video. The site uses neither.
NICKNAMES = re.compile(r"package(?! unpacked)|thank-you money|welcome money|help with rent|savings in your name|main part|comes every month|small state tax|tax system|health cover|company shares|no sound|seconds", re.I)
SHORTENED = re.compile(r"\b\w+(n['’]t|['’](re|ll|ve|m))\b|\b(it|that|there|what|here|where)['’]s\b", re.I)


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
    errs = []

    def new(w=360, h=740, hash_='#ctc', scheme='light', clock=False):
        pg = b.new_context(viewport={'width': w, 'height': h}, color_scheme=scheme).new_page()
        if clock:  # then the test moves the time forward, not the wall clock
            pg.clock.install(time=0)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.route('**/*', serve)
        pg.goto(URL + hash_)
        pg.wait_for_timeout(400)
        if clock:
            pg.clock.pause_at(1000)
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

    print('--- Overview: the intro')
    f = 500000
    for _ in range(300):
        w, pf, _e = law(f / 12, f / 24)
        f = 600000 - 30000 - pf * 12 - w * 15 / 26
    bank = round(hand(f, f / 2))
    # The words and times agreed with the site's owner. Scene 3 has its words on the three cards, and keeps the line above from scene 2.
    SCRIPT = [
        (0, 1, 'Annual CTC: ₹6,00,000. Divided by 12, that is ₹50,000 a month. The in-hand salary is lower. Here is why.'),
        (4, 2, 'CTC (cost to company) is the total your employer spends on you. Some parts are not paid monthly.'),
        (7, 2, 'Variable pay, ₹2,500: paid once a year, based on performance. Employer PF, ₹2,783: credited to your PF and pension accounts. Gratuity, ₹1,115: usually payable after 5 years of service.'),
        (14, 4, 'Employee PF, ₹2,783, is deducted and credited to your PF account. Income tax is ₹0 at this level of pay under the new regime.'),
        (19, 5, 'In-hand salary: ₹40,819 a month. The other ₹9,181 is your variable pay, PF, pension and gratuity.'),
        (23, 6, 'To calculate yours, enter your annual CTC and your fixed pay or basic pay.'),
    ]
    END = 27
    CARDS = ['Variable pay ₹2,500 Paid once a year, based on performance', 'Employer PF ₹2,783 Credited to your PF and pension accounts', 'Gratuity ₹1,115 Usually payable after 5 years of service']
    seen = lambda: pg.evaluate("""()=>{const flat=e=>e.innerText.replace(/\\s+/g,' ').trim(),clear=e=>{for(;e&&e.id!=='begin';e=e.parentElement)if(+getComputedStyle(e).opacity<.9)return false;return true},on=id=>{const e=document.getElementById(id);return e&&clear(e)?flat(e):''},li=[...document.querySelectorAll('#bSteps li')];
      return{page:[...document.querySelectorAll('main')].filter(m=>!m.hidden).map(m=>m.dataset.page).join(),step:li.findIndex(e=>e.classList.contains('on'))+1,done:li.map(e=>+e.style.getPropertyValue('--p')),
        line:li.findIndex(e=>{const p=e.querySelector('p:not(.sr)');return p&&clear(p)})+1,cards:[...document.querySelectorAll('.slice')].filter(clear).map(flat),
        letter:on('sLetter'),sum:on('sDivide'),box:on('sBox'),note:on('sIn'),month:on('sMonthly'),slip:on('sSlip'),out:on('sOut'),rest:on('sRest'),form:on('sForm'),focus:document.activeElement.id||document.activeElement.tagName}}""")
    low = lambda i: box(i)['y'] + box(i)['height']
    clock = [0]

    def start(w=360, h=740):  # opens the intro with the time at exactly 0
        pg = new(w, h, '#ctc', clock=True)
        pg.evaluate("location.hash='start'")
        pg.wait_for_timeout(100)
        clock[0] = 0
        return pg

    def at(s):
        pg.clock.run_for(round(s * 1000) - clock[0])
        clock[0] = round(s * 1000)
        pg.wait_for_timeout(30)
        return seen()

    pg = new(360, 740, '', clock=True)
    page = pg.locator('main[data-page=start]')
    first = seen()
    ok('the site opens on the intro, which starts by itself', first['page'] == 'start' and first['step'] == 1 and first['done'][0] > 0, first)
    ready = pg.locator('#bSteps li').count() == 6 and pg.locator('#sSlip').count() == 1
    ok('it is part of the page, in six scenes: no video player, nothing to type', ready and pg.locator('video').count() == 0 and page.locator('input, select').count() == 0)
    if ready:
        words = pg.evaluate("[...document.querySelectorAll('#bSteps li')].map(l=>l.querySelector('p').textContent.replace(/\\s+/g,' ').trim())")
        ok('the words are the ones in the script', words == [w_ for _, _, w_ in SCRIPT], [w_ for w_, (_, _, x) in zip(words, SCRIPT) if w_ != x])
        cash = [bonus_, pf_, grat_] = [2500, round(law(f / 12, f / 24)[1]), round((600000 - 30000 - f) / 12 - law(f / 12, f / 24)[1])]
        ok('its amounts match a separate calculation, and add up', cash == [2500, 2783, 1115] and 50000 - sum(cash) == round(f / 12) == 43602 and 43602 - pf_ == bank == 40819 and 50000 - bank == 9181, (cash, round(f / 12), bank))
        pg = start()
        times = [(s, i) for i, (s, _, _) in enumerate(SCRIPT, 1)]
        shown, lines = [], []
        for s, i in times:
            end = times[i][0] if i < 6 else END
            for moment in (s + 0.06, end - 0.06):
                v = at(moment)
                shown.append((round(moment, 2), v['step'], i))
                lines.append((round(moment, 2), v['line'], SCRIPT[i - 1][1]))
        ok('each scene starts and ends when the script says', all(x == y for _, x, y in shown), [q for q in shown if q[1] != q[2]])
        ok('each scene shows its own line', all(x == y for _, x, y in lines), [q for q in lines if q[1] != q[2]])
        ok('the calculator opens by itself at the end', seen()['page'] == 'start' and at(END + 0.1)['page'] == 'ctc' and seen()['focus'] == 'H1' and pg.evaluate('scrollY') == 0, seen())
        at(70)
        ok('and stays open', seen()['page'] == 'ctc')
        put('ctcIn', '12 lakh')
        pg.click('#watch')
        pg.wait_for_timeout(100)  # the browser changes the page just after the tap
        pg.clock.run_for(1500)
        s = seen()
        ok('Watch demo plays it again from the start', s['page'] == 'start' and s['step'] == 1 and 0 < s['done'][0] < 0.5, s)
        pg.click('#bSteps li:nth-child(5) button')
        pg.clock.run_for(2500)
        s = seen()
        ok('a tap on a bar goes to that scene', s['step'] == 5 and '₹40,819' in s['out'] and s['done'][3] == 1, s)
        pg.click('#skip')
        pg.wait_for_timeout(100)
        pg.clock.run_for(200)
        ok('Skip opens the calculator, with what was typed still there', seen()['page'] == 'ctc' and pg.input_value('#ctcIn') == '12,00,000')

        pg = start()
        s = at(3.4)
        ok('1. the offer letter, and the CTC divided by 12', 'Annual CTC ₹6,00,000' in s['letter'] and s['sum'] == '₹6,00,000 ÷ 12 ₹50,000 a month', (s['letter'], s['sum']))
        s = at(6.5)
        ok('2. the box opens with ₹50,000, and says the amounts are per month', s['note'] == '₹50,000' and s['month'] == 'All amounts are per month' and not s['letter'], s)
        for moment, left, n_ in ((8.6, '₹47,500', 1), (10.8, '₹44,717', 2), (13.4, '₹43,602', 3)):
            s = at(moment)
            ok(f'3. {n_} of three parts out, {left} left in the box', s['cards'] == CARDS[:n_] and s['note'] == left, (s['cards'], s['note']))
        s = at(18.5)
        ok('4. the payslip', s['slip'] == 'Payslip Fixed pay ₹43,602 Employee PF − ₹2,783 Income tax ₹0 In-hand salary ₹40,819' and not s['box'] and not s['cards'], s['slip'])
        s = at(22.4)
        ok('5. the in-hand salary, with the other parts below it', s['out'] == 'Monthly in-hand salary ₹40,819' and s['rest'] == 'The other ₹9,181 Variable pay ₹2,500 Employer PF ₹2,783 Gratuity ₹1,115 Employee PF ₹2,783' and low('sOut') < box('sRest')['y'] + 1, (s['out'], s['rest']))
        ok('per month is said as long as the amounts are', s['month'] == 'All amounts are per month')
        s = at(26.4)
        ok('6. the sample figures are in the form', '6,00,000' in s['form'] and '43,602' in s['form'] and not s['month'] and not s['out'], s['form'])
        labels = ['Annual CTC', 'Pay stated in your offer letter', 'Fixed pay', 'Basic pay only', 'Yearly', 'Monthly', 'Calculate']
        odd = pg.evaluate("ws=>ws.filter(w=>!document.getElementById('sForm').textContent.includes(w)||!document.querySelector('main[data-page=ctc]').textContent.includes(w))", labels)
        ok('the form has the same labels as the calculator', not odd, odd)
        for w, h in [(320, 568), (360, 640), (375, 553), (412, 915), (740, 360), (768, 1000), (900, 700), (1280, 720), (1440, 900)]:
            pg = start(w, h)
            bad = []
            for moment in (1, 3.4, 5.6, 6.6, 8.6, 10.8, 13.4, 16, 18.5, 20.2, 22.4, 24.6, 26.4):
                at(moment)
                out = pg.evaluate("""()=>{const s=document.getElementById('stage').getBoundingClientRect(),clear=e=>{for(;e&&e.id!=='set';e=e.parentElement)if(+getComputedStyle(e).opacity<.9)return false;return true};
                  return[...document.querySelectorAll('#set .a')].filter(clear).map(e=>[e.id||e.className,e.getBoundingClientRect()]).filter(([,r])=>r.left<s.left-1||r.right>s.right+1||r.top<s.top-1||r.bottom>s.bottom+1).map(([id])=>id)
                    .concat([...document.querySelectorAll('#set .a *')].filter(e=>e.scrollWidth>e.clientWidth+1&&e.clientWidth&&getComputedStyle(e).display!=='inline').map(e=>'cut: '+e.textContent.slice(0,30)))}""")
                bad += [f'{moment}s {x}' for x in out + pg.evaluate(PROBE)['bad']]
            parts = [pg.locator(q).bounding_box() for q in ('#begin h1', '#bSteps', '#stage', '#skip')]
            fits = all(r['y'] >= 0 and r['y'] + r['height'] <= h + 1 and r['x'] >= 0 and r['x'] + r['width'] <= w for r in parts)
            ok(f'{w}x{h}: heading, words, picture and Skip all fit on the first screen', fits and not bad and parts[2]['height'] >= min(200, h * 0.5), ([(round(r['y']), round(r['height'])) for r in parts], bad))
    pg = new()
    print('--- In-hand salary')
    ok(
        'starts with two questions and no number',
        not V('answer') and not V('rest') and not V('picture') and not V('lineByLine') and not V('payBox') and V('nest'),
    )
    go()
    ok('asks for the CTC', 'annual CTC' in T('askNote'))
    put('ctcIn', '36')
    ok('CTC alone shows nothing', not V('answer'))
    go()
    ok('asks fixed or basic', 'pay stated in your offer letter' in T('askNote'))
    pg.check('#kFixed')
    go()
    ok('asks for the fixed pay', 'fixed pay' in T('askNote'))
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
    ok('Bihar: says the top rate was used', 'highest' in T('rNotes'))
    pg.select_option('#state', '')
    put('npsIn', '98000')
    ok('company NPS: month unchanged, shown as its own line', n(T('rHand')) == 106842 and n(T('vNps')) == 98000, T('vNps'))
    bad = pg.evaluate(PROBE)['bad']
    ok('nothing spills over', not bad, bad or '')
    put('npsIn', '')
    nav('later')
    ok(
        'PF and gratuity takes both figures',
        pg.input_value('#basicLater') == '58,333' and pg.input_value('#payLater') == '1,16,667',
        T('laterWage'),
    )
    nav('tax')
    ok(
        "Tax regimes takes the year's pay, not the CTC",
        pg.input_value('#payTax') == '34,00,000' and n(T('tNew')) == round(tax(3400000)),
    )
    nav('ctc')
    pg.click('.seg label:has(#uMonth)')
    put('payIn', '116667')
    ok('the same pay typed as a month', abs(n(T('rHand')) - 106842) <= 1 and 'month' in T('basicLabel'), T('basicLabel'))
    pg.click('.seg label:has(#uYear)')
    put('payIn', '40 lakh')
    go()
    ok('fixed above CTC is refused', 'exceeds the CTC' in T('askNote') and not V('answer') and V('rest'))
    put('payIn', '14,00,000')
    put('stocks', '30 lakh')
    go()
    ok(
        'parts above CTC are refused beside those boxes',
        'exceed the CTC' in T('restNote')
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
        '8.33%' in T('rNotes') and 'ESI of' in T('rNotes'),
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
    ok('says why', 'not enough' in T('restNote'), T('restNote'))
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
    ok('the sample figures give the same result as the intro', 'ample' in T('example') and n(T('rHand')) == bank and 'No income tax' in T('rExtra') and 'remains' not in T('rExtra'), T('rHand') + ' ' + T('rExtra'))
    pg = pg2
    print('--- Compare offers')
    mine = n(T('rHand'))
    nav('compare')
    ok(
        'offer A starts as the offer from the In-hand salary page',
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
        'annual CTC for offer A' in T('vsNote') and pg.evaluate('document.activeElement.id') == 'aCtc',
        T('vsNote'),
    )
    put('aCtc', '36')
    put('aPay', '14')
    cmp()
    ok('then for offer B', 'annual CTC for offer B' in T('vsNote'))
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
    ok('says its CTC is smaller', '14 lakh lower' in T('vsMore'), T('vsMore'))
    ok(
        'names no first-year winner while 21 lakh of offer A is unexplained',
        'depends on the ₹21.29 lakh of offer A' in T('vsMore') and 'worth' not in T('vsMore') and 'first-year' in T('vsNotes'),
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
        'paid once' in T('vsNotes') and 'not cash' in T('vsNotes'),
        T('vsNotes').replace('\n', ' / '),
    )
    ok('nothing spills over', not pg.evaluate(PROBE)['bad'], pg.evaluate(PROBE)['bad'])
    put('bPay', '166667')
    ok("a month's pay in a yearly box is caught", 'monthly figure' in T('vsNote') and not V('vsOut'), T('vsNote'))
    put('bPay', '25')
    ok('fixed pay above the CTC is refused', 'exceeds its CTC' in T('vsNote') and not V('vsOut'), T('vsNote'))
    put('bPay', '20')
    put('bStock', '9')
    ok('parts above the CTC are refused', 'exceed its CTC' in T('vsNote') and not V('vsOut'), T('vsNote'))
    put('bStock', '')
    put('bCtc', '36')
    put('bPay', '14')
    put('bBonus', '2')
    put('bJoin', '3')
    put('bStock', '15')
    ok('the same offer twice is level', 'equal' in T('vsSay'), T('vsSay'))
    pg = new(360, 740, '#compare')
    put('aCtc', '12')
    pg.check('#aBasic')
    put('aPay', '5')
    ok('basic pay is named', T('aPayL') == 'Basic pay')
    cmp()
    ok('basic pay alone needs the rest', 'not enough' in T('vsNote'), T('vsNote'))
    put('aBonus', '1')
    put('bCtc', '12')
    put('bPay', '11')
    ok('basic pay route matches the In-hand salary page', abs(n(T('vsMonthA')) - hand(fx, 500000)) <= 1, T('vsMonthA'))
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
    print('--- CTC components')
    pg = new(360, 740, '#parts')
    ok(
        'starts with what comes every month',
        pg.locator('#partList .rows li').count() == 9
        and pg.locator('#partList .group').count() == 1
        and 'by the 7th' in T('partList'),
    )
    tagOf = lambda name: pg.inner_text(f'#partList li:has(> b:text-is("{name}")) .tag')
    ok('HRA is taxed in the new regime', tagOf('House rent allowance (HRA)') == 'Taxable')
    pg.click('.seg label:has(#regOld)')
    ok('and partly tax-free in the old', tagOf('House rent allowance (HRA)') == 'Partly taxable' and tagOf('Basic pay') == 'Taxable')
    for key, count in [('once', 9), ('shares', 4), ('later', 5), ('never', 8), ('all', 35)]:
        pg.click(f'.filters label:has(#w-{key})')
        ok(
            f'filter: {key}',
            pg.locator('#partList .rows li').count() == count
            and pg.locator('#partList .group').count() == (5 if key == 'all' else 1),
        )
    ok('the count is right', '35' in T('partCount'))
    print('--- PF and gratuity')
    pg = new(360, 740, '#later')
    ok('starts by asking', not V('laterOut'), T('laterAsk'))
    put('basicLater', '18000')
    ok('basic pay alone asks for fixed pay', V('laterOut') and 'Enter fixed pay' in T('laterWage'))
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
    ok('basic above fixed is refused', not V('laterOut') and 'cannot exceed' in T('laterAsk'))
    print('--- Tax regimes')
    pg = new(360, 740, '#tax')
    ok('starts with one question', not V('taxOut') and V('payTax') and not V('rent'))
    put('payTax', '9')
    ok('and works on its own', V('taxOut') and 'no tax' in T('taxB'))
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
    print('--- ITR filing')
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
    said = []
    for page in PAGES:  # everything a page can show, hidden parts included, before and after sample figures
        said.append(pg.evaluate(f"document.querySelector('main[data-page={page}]').textContent + document.querySelector('footer').textContent + document.querySelector('#head').textContent"))
    pg.evaluate("location.hash='ctc'")
    pg.click('#example')
    pg.evaluate("location.hash='compare'")
    pg.click('#vsExample')
    for w_ in ('regOld', 'w-all'):
        pg.evaluate(f"document.getElementById('{w_}').click()")
    said += [pg.evaluate("[...document.querySelectorAll('main')].map(m=>m.textContent).join(' ')")]
    code = re.sub(r'https?://\S+|/\*.*?\*/|//[^\n]*', '', (ROOT / 'index.html').read_text(encoding='utf8'), flags=re.S)  # messages too, without links and comments
    nick = sorted({m.group(0) for t in [*said, code] for m in NICKNAMES.finditer(t.replace('Package Unpacked', ''))})
    ok('standard payroll terms, with no nicknames left', not nick, nick)
    short = sorted({m.group(0) for t in said for m in SHORTENED.finditer(t)})
    ok('formal wording: nothing like "it\'s" or "don\'t"', not short, short)
    names = pg.evaluate("[...document.querySelectorAll('#nav a')].map(a=>a.textContent)")
    ok('the menu uses professional names', names == ['Overview', 'In-hand salary', 'Compare offers', 'CTC components', 'PF and gratuity', 'Tax regimes', 'ITR filing'], names)
    links = pg.evaluate("()=>[...document.querySelectorAll('a')].map(a=>a.getAttribute('href'))")
    inside = {l[1:] for l in links if l.startswith('#')}
    ok('inside links all lead to a page', inside <= set(PAGES), inside - set(PAGES))
    out = [l for l in links if not l.startswith('#')]
    ok('outside links are all https', all(l.startswith('https://') for l in out), len(set(out)))
    nxt = {q: pg.evaluate(f"()=>document.querySelector('main[data-page={q}] :is(.go a,#skip)').getAttribute('href')") for q in PAGES}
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
