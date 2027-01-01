
/* Riya's story. One idea on each screen. Her numbers come from the same sums as the rest of the site. */
const RIYA = exampleOffer({ ctc: 600000, bonus: 30000 }), SCREENS = 8;
const riya = { bank: Math.round(RIYA.inHandMonth), save: Math.round((RIYA.pfOwn + RIYA.pfCompany) / 12), bonus: Math.round(RIYA.bonus / 12), year: RIYA.bonus };
riya.gone = RIYA.ctc / 12 - riya.bank; riya.stay = riya.gone - riya.save - riya.bonus;
for (const e of document.querySelectorAll('[data-riya]')) e.textContent = inr(riya[e.dataset.riya]);
fillList('tDash', Array(SCREENS).fill('<i></i>'));
/* 50 squares of ₹1,000 shared out between the four places. Whole squares first, then the biggest leftovers. */
const places = [['var(--pri)', riya.bank], ['var(--ok)', riya.save], ['#2cc5d3', riya.bonus], ['var(--mark)', riya.stay]].map(([colour, v]) => ({ colour, n: Math.floor(v / 1000), left: v % 1000 }));
for (const p of [...places].sort((a, b) => b.left - a.left).slice(0, 50 - places.reduce((n, p) => n + p.n, 0))) p.n++;
fillList('tiles', places.flatMap(({ colour, n }, k) => Array.from({ length: n }, (_, i) => `<i data-k="${k}" style="--c:${colour};--i:${i}"></i>`)));
const FOUND = [0, 0, 0, 1, 2, 3, 4, 4, 4];   // places found so far, by screen
let at = 1;
const showTale = n => {
  at = Math.min(SCREENS, Math.max(1, n));
  for (const e of document.querySelectorAll('#tale .talk > div')) e.classList.toggle('on', +e.dataset.n === at);
  for (const e of document.querySelectorAll('#tale .pics > div')) e.classList.toggle('on', e.dataset.on.split(' ').includes(String(at)));
  [...$('tDash').children].forEach((e, i) => e.classList.toggle('on', i < at));
  const finding = at > 3 && at < 7;
  $('tiles').classList.toggle('find', finding);
  for (const e of $('tiles').children) { e.classList.toggle('in', +e.dataset.k < FOUND[at]); e.classList.toggle('now', finding && +e.dataset.k === FOUND[at] - 1); }
  put('tCount', `${at} of ${SCREENS}`);
  show('tGuess', at === 1); show('tStep', at > 1 && at < SCREENS); show('tEnd', at === SCREENS); show('tSkip', at < SCREENS);
};
const turn = n => { showTale(n); put('tSay', document.querySelector('#tale .talk > .on').innerText); };
const guessed = half => { put('tReply', half ? "Most people guess ₹50,000, because that's ₹6 lakh divided by 12." : 'Good guess. ₹6 lakh divided by 12 is ₹50,000, but she got less.'); turn(2); $('tNext').focus({ preventScroll: true }); };
$('tHalf').addEventListener('click', () => guessed(true)); $('tLess').addEventListener('click', () => guessed(false));
$('tNext').addEventListener('click', () => { turn(at + 1); if (at === SCREENS) $('tMine').focus({ preventScroll: true }); });
$('tBack').addEventListener('click', () => turn(at - 1)); $('tAgain').addEventListener('click', () => turn(1));
document.addEventListener('keydown', e => {
  if (document.querySelector('main[data-page=start]').hidden || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight' && at > 1) turn(at + 1); else if (e.key === 'ArrowLeft') turn(at - 1);
});
showTale(1);

/* Your salary. o holds the offer once there are enough answers, and nothing is worked out from the package alone. */
let o = null, example = false;
const answers = () => {
  const monthly = chosen('unit') === 'month', yearly = id => parseRupees($(id).value) ?? 0;
  const pay = id => (parseRupees($(id).value, { shortIsLakh: !monthly }) ?? 0) * (monthly ? 12 : 1);
  return { ctc: yearly('ctcIn'), know: chosen('know'), amount: pay('payIn'), also: pay('basicOpt'), none: $('none').checked,
    parts: { bonus: yearly('bonus'), joining: yearly('joining'), stocks: yearly('stocks'), nps: yearly('npsIn'), benefits: yearly('benefits') } };
};
const missing = a => {
  if (!(a.ctc >= 150000 && a.ctc <= 10000000)) return ['ctcIn', 'Enter your yearly package, between ₹1.5 lakh and ₹1 crore.'];
  if (!a.know) return ['kFixed', 'Choose which pay your letter shows.'];
  if (!a.amount) return ['payIn', a.know === 'fixed' ? 'Enter the pay that comes every month. Your letter calls it fixed pay.' : 'Enter the main part of your pay. Your letter calls it basic pay.'];
  if (a.know === 'basic' && !a.none && !Object.values(a.parts).some(Boolean)) return ['bonus', "The main part alone can't tell us your monthly pay. Fill in what else is in your package, or tick that there's nothing else."];
};
const WRONG = {
  fixedTooBig: ['payIn', () => 'Your monthly pay adds up to more than your package. Check both figures, and whether the pay is for a year or a month.'],
  basicTooBig: ['basicOpt', () => 'The main part is more than all of your pay. Check both figures.'],
  over: ['bonus', r => `These parts come to ${big(r.over)} more than your package. Check the figures.`],
};
/* A message about one of the lower boxes is shown beside them, not up by the button. */
const say = (text = '', id = '') => {
  const beside = !!(text && $(id).closest('#rest'));
  put('askNote', beside ? '' : text); show('askNote', text && !beside);
  put('restNote', beside ? text : ''); show('restNote', beside);
};

const tell = asked => {
  const a = answers(), gap = missing(a), basicOnly = a.know === 'basic', ready = a.know && a.ctc && a.amount, left = a.ctc - a.amount;
  show('payBox', a.know); put('payLabel', basicOnly ? 'Basic pay' : 'Fixed pay, base pay or gross salary');
  show('rest', ready); show('more', ready); show('basicBox', !basicOnly); show('noneRow', basicOnly);
  $('hero').classList.toggle('restFirst', basicOnly);   // basic pay needs the rest before there can be an answer
  put('restHead', basicOnly ? 'What else is in your package?' : left > 0 ? `Where's the other ${big(left)}?` : 'The rest of your package');
  put('gap', basicOnly ? "That's only the main part of what you're paid each month, so we need the rest. Fill in what your letter shows, for one year."
    : "It isn't in your monthly pay. Fill in what your letter shows, for one year, to complete the picture.");
  put('basicLabel', `Basic pay a ${chosen('unit')}`);
  say(); o = null;
  if (gap) { if (asked) { say(gap[1], gap[0]); $(gap[0]).focus(); } }
  else {
    const r = offer({ ctc: a.ctc, know: a.know, fixed: basicOnly ? 0 : a.amount, basic: basicOnly ? a.amount : a.also, ...a.parts,
      pf: chosen('pf'), pfInFixed: $('pfInFixed').checked, noEsi: $('noEsi').checked, state: $('state').value });
    if (r.problem) { const [id, text] = WRONG[r.problem]; say(text(r), id); if (asked) $(id).focus(); } else o = r;
  }
  for (const id of ['answer', 'picture', 'lineByLine']) show(id, o);
  show('nest', !o); show('isExample', example && o);
  $('basicOpt').placeholder = o?.guessed ? plain(o.basic / (chosen('unit') === 'month' ? 12 : 1)) : '';
  if (o) {
    showOffer(a);
    $('basicLater').value = $('basicTax').value = plain(o.basic / 12); $('payLater').value = plain(o.fixed / 12); $('payTax').value = plain(o.payYear);
  }
  showLater(); showTax(); carry(a); showCompare();
};

const showOffer = a => {
  const cuts = [o.pfOwn && 'savings (PF)', o.esiOwn && 'medical cover (ESI)', (o.tax || o.profTax) && 'tax'].filter(Boolean), share = Math.round(o.fixed / o.ctc * 100);
  const state = $('state').value, mode = chosen('pf');
  put('rHand', inr(o.inHandMonth));
  put('rFrom', `That's ${month(o.fixed)} a month${cuts.length ? `, minus ${list(cuts)}` : ''}.`);
  put('rShare', `${share < 70 ? 'Only ' : ''}₹${share} of every ₹100 in your package is paid to you month by month.`);
  const notes = [
    a.know === 'basic' && `We worked out all of your monthly pay as ${big(o.fixed)} a year. That's what's left of your package after the other parts.`,
    o.guessed && `We took the main part (basic pay) as ${big(o.basic)} a year, half of your pay. Add the real figure if your letter shows it.`,
    o.lowBasic && `The main part (basic pay) is less than half of your pay, so the law counts ${inr(o.wages / 12)} a month for your savings and thank-you money.`,
    o.pfAssumedInside && "We counted the savings your company adds as part of your monthly pay, because your figures only fit that way.",
    o.esiOwn && `${month(o.esiOwn)} a month is cut for medical cover (ESI), because your wages are up to ₹21,000 a month. If your company has fewer than 10 people, switch it off in the settings.`,
    o.legalBonus && 'In a company with 20 or more people, the law also gives you a yearly bonus of at least 8.33% of wages.',
    o.profTaxMost && `We used the top rate of state tax for ${PROF_TAX[state].name}. Yours may be a little lower.`,
    state === 'MH' && o.profTax && o.fixed <= 300000 && 'In Maharashtra, women earning up to ₹25,000 a month pay no state tax.',
    o.taxed - o.payYear > 1 && `${big(o.taxed - o.payYear)} of the savings your company adds is taxed, because it's above the tax-free limits.`,
    o.unexplained > 1000 && `${big(o.unexplained)} of your package isn't explained yet. Fill it in, or ask HR what it is.`,
  ].filter(Boolean);
  fillNotes('rNotes', notes);
  put('vBasic', month(o.basic)); put('vAllow', month(o.fixed - o.basic)); put('vPay', month(o.fixed));
  put('vOwn', month(o.pfOwn)); put('vEsi', month(o.esiOwn)); put('vTax', month(o.tax)); put('vPt', month(o.profTax)); put('vHand', inr(o.inHandMonth));
  put('sOwn', `PF. 12% of ${mode === 'full' ? 'your full basic pay' : o.wages >= 300000 ? 'pay up to ₹25,000 a month' : `your wages of ${month(o.wages)}`}, saved in your own account.`);
  put('sPt', state === 'MH' || state === 'KA' ? "Professional tax. It's ₹200 a month and ₹300 in February. This is the monthly average." : state === 'TN' || state === 'KL' ? "Professional tax. It's cut twice a year. This is the monthly average." : 'Professional tax.');
  put('sCo', `Company's PF. ${inr(o.pension)} goes to your pension and ${inr(o.pfCompanySaved)} to your savings.`);
  for (const [row, out, v] of [['rowBonus', 'vBonus', o.bonus], ['rowJoin', 'vJoin', o.joining], ['rowStock', 'vStock', o.stocks], ['rowBen', 'vBen', o.benefits], ['rowNps', 'vNps', o.nps], ['rowCo', 'vCo', o.pfCompany], ['rowGr', 'vGr', o.gratuity], ['rowCoEsi', 'vCoEsi', o.esiCompany], ['rowGap', 'vGap', o.unexplained]]) { put(out, inr(v)); show(row, v > 1); }
  show('rowOwn', o.pfOwn); show('rowEsi', o.esiOwn); show('rowPt', o.profTax);
  const extra = o.bonus + o.joining + o.stocks, names = [o.bonus && 'bonus', o.joining && 'welcome money', o.stocks && 'shares'].filter(Boolean);
  show('rExtra', extra);
const many = names.length > 1 || o.stocks, cost = o.taxYear - o.tax;
  put('rExtra', `Your ${list(names)} ${many ? 'come' : 'comes'} to ${big(extra)} before tax. ` + (cost < 1 ? `At this pay, you owe no income tax on ${many ? 'them' : 'it'}.`
    : `${many ? "They're" : "It's"} taxed along with your salary, so about ${big(extra - cost)} is left.`));
  drawMap();
};
const fillNotes = (id, notes) => $(id).replaceChildren(...notes.map(t => Object.assign(document.createElement('li'), { textContent: t })));

/* The map. Every line's thickness is its share of the CTC, and they are in the order the money reaches you. */
const drawMap = () => {
  const W = $('mapBox').clientWidth;
  if (!W || !o) return;
  const wide = W > 520, T = wide ? 132 : 84, left = wide ? 28 : 18, top = 30, cut = o.tax + o.profTax + o.esiOwn;
  const flows = [
    { c: '--m-bank', v: o.inHandYear, name: 'Your bank', when: 'a year', main: true },
    { c: '--m-tax', v: cut, name: o.tax ? (o.profTax ? 'Taxes' : 'Income tax') : o.esiOwn ? (o.profTax ? 'Medical, state tax' : 'Medical cover') : o.profTax ? 'State tax' : 'Income tax', when: cut ? 'a year' : 'on monthly pay' },
    { c: '--m-once', v: o.bonus, name: 'Yearly bonus', when: 'once a year' },
    { c: '--m-once', v: o.joining, name: 'Welcome money', when: 'one time' },
    { c: '--ink', v: o.stocks, name: 'Company shares', when: 'not cash' },
    { c: '--soft', v: o.benefits + o.esiCompany, name: o.benefits ? 'Health cover' : 'Medical cover', when: 'spent on you' },
    { c: '--m-grat', v: o.gratuity, name: 'Thank-you money', when: 'after 5 years' },
    { c: '--m-pf', v: o.pfOwn + o.pfCompanySaved, name: 'Savings', when: 'for later' },
    { c: '--m-pen', v: o.pension, name: 'Pension', when: 'from age 58' },
    { c: '--m-pen', v: o.nps, name: 'Retirement savings', when: 'at 60' },
    { c: '--soft', v: o.unexplained, name: 'Not explained', when: 'ask HR', empty: true },
  ].filter((f, i) => f.v > 1 || i === 1);
  let x = left;
  for (const f of flows.slice().reverse()) { f.w = f.v > 1 ? Math.max(3, f.v / o.ctc * T) : 0; f.x = x + f.w / 2; if (f.w) x += f.w + 2; }
  const end = x - 2, base = end + (wide ? 36 : 26), step = wide ? Math.max(0, (W - base - 285) / Math.max(1, flows.length - 1)) : 0;
  const line = (d, c, w, more = '') => `<path d="${d}" fill="none" stroke="var(${c})" stroke-width="${w.toFixed(1)}" stroke-linejoin="round"${more}/>`;
  let y = top + 32, out = '';
  flows.forEach((f, i) => {
    const h = Math.max(wide ? 56 : 52, f.w + 16), bend = Math.max(16, f.w * 0.293 + 10), xs = base + i * step;
    y = Math.max(y + h / 2, i ? 0 : top + 8 + bend + f.w * 0.36);
    const d = `M${f.x},${top} V${y - bend} L${f.x + bend},${y} H${xs}`;
    if (f.main && f.w > 12) out += line(d, '--shadow', f.w + 3, ' transform="translate(0 3)"') + line(d, '--edge', f.w + 3);
    // Money nobody has explained is an empty track with a thin dashed line in it.
    if (f.w) out += f.empty ? line(d, '--line', f.w) + line(d, f.c, 1.8, ' stroke-dasharray="6 6"') : line(d, f.c, f.w);
    out += `<rect x="${xs - 10}" y="${y - 10}" width="20" height="20" rx="6" fill="${f.w ? `var(${f.c})` : 'var(--card)'}" stroke="var(--edge)" stroke-width="1.5"/>`
      + `<text x="${xs + 20}" y="${y - 2}" class="n" font-size="${wide ? 18 : 16}">${f.name}</text><text x="${xs + 20}" y="${y + 18}" class="s" font-size="${wide ? 15.5 : 14.5}"><tspan class="n">${big(f.v)}</tspan> ${f.when}</text>`;
    y += h / 2 + 2;
  });
  out += `<rect x="${left - 8}" y="22" width="${end - left + 16}" height="16" rx="7" fill="var(--card)" stroke="var(--edge)" stroke-width="1.5"/>`
    + `<text x="${end + 20}" y="31" class="s" font-size="14.5">Your package</text><text x="${end + 20}" y="51" class="n" font-size="17">${big(o.ctc)} a year</text>`;
  const svg = $('map'), H = y + 14;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px'; svg.innerHTML = out;
  svg.setAttribute('aria-label', `A package of ${big(o.ctc)} a year goes to: ` + flows.map(f => `${f.name} ${big(f.v)}, ${f.when}`).join('; ') + '.');
};

/* Compare offers. Both sides ask for the same figures, all for one year. */
const BOXES = ['Ctc', 'Pay', 'Bonus', 'Join', 'Stock'];
fillList('offers', [['a', '36,00,000', '14,00,000'], ['b', '22,00,000', '20,00,000']].map(([k, ctc, pay]) => {
  const K = k.toUpperCase(), box = (id, label, word, eg, cls = '') => `<label for="${k + id}"${cls}><span id="${k + id}L">${label}</span><span class="aka" id="${k + id}K">${word}</span><input id="${k + id}" type="text" inputmode="decimal" autocomplete="off" placeholder="${eg}"></label>`;
  return `<fieldset aria-labelledby="${k}Name"><h2 id="${k}Name">Offer ${K}</h2>
    <div class="pairs">${box('Ctc', 'Yearly package', 'CTC', `e.g. ${ctc}`, ' class="wide"')}${box('Pay', '', '', pay)}${box('Bonus', 'Yearly bonus', 'Variable pay', '0')}${box('Join', 'Welcome money', 'Joining bonus', '0')}${box('Stock', 'Company shares', 'RSU or ESOP, a year', '0')}</div>
    <label class="tick"><input type="checkbox" id="${k}Basic"><span>This letter shows only the main part<small>Basic pay</small></span></label>${k === 'a' ? '<p class="hint" id="aFrom" style="margin-top:10px" hidden>This came from the Your salary page. You can change it.</p>' : ''}</fieldset>`;
}));
let carried = null, typedA = false, sample = false;   // carried: offer A as it came from Your salary, with the parts not asked here
const setSide = (k, know, values) => { $(k + 'Basic').checked = know === 'basic'; BOXES.forEach((id, i) => { $(k + id).value = values[i]; }); };
const carry = a => {
  if (!o || example || typedA) return;
  const { bonus, joining, stocks, nps, benefits } = a.parts, text = v => v ? plain(v) : '';
  if (sample) { setSide('b', 'fixed', ['', '', '', '', '']); sample = false; }
  setSide('a', a.know, [plain(a.ctc), plain(a.amount), text(bonus) || (a.know === 'basic' ? '0' : ''), text(joining), text(stocks)]);
  carried = { ctc: a.ctc, know: a.know, amount: Math.round(a.amount), more: { basic: a.also, nps, benefits, pfInFixed: $('pfInFixed').checked } };
};

/* One side: the offer worked out, or what is missing. soft means it's only empty so far, so we wait for the button. */
const weigh = k => {
  const v = id => parseRupees($(k + id).value) ?? 0, ctc = v('Ctc'), amount = v('Pay'), know = $(k + 'Basic').checked ? 'basic' : 'fixed', who = `offer ${k.toUpperCase()}`, Who = who.replace('o', 'O');
  put(k + 'PayL', know === 'basic' ? 'Main part of pay' : 'Pay for the year'); put(k + 'PayK', know === 'basic' ? 'Basic pay a year' : 'Fixed pay, 12 months');
  const ask = (id, text, soft = false) => ({ id: k + id, text, soft });
  if (!(ctc >= 150000 && ctc <= 10000000)) return ask('Ctc', `Enter ${who}'s package, between ₹1.5 lakh and ₹1 crore a year.`, !ctc);
  if (!amount) return ask('Pay', `Enter ${who}'s ${know === 'fixed' ? 'monthly pay, added up for the year' : 'basic pay for the year'}.`, true);
  if (amount <= ctc / (know === 'fixed' ? 12 : 24)) return ask('Pay', `${inr(amount)} looks like one month's pay. Enter ${who}'s pay for the whole year.`);
  if (know === 'basic' && !['Bonus', 'Join', 'Stock'].some(id => $(k + id).value.trim())) return ask('Bonus', `The main part alone can't tell us the monthly pay. Enter ${who}'s bonus, welcome money or shares too, or 0 if there are none.`, true);
  const same = k === 'a' && carried && carried.ctc === ctc && carried.know === know && carried.amount === amount;
  const r = offer({ ctc, know, ...(same ? carried.more : {}), [know]: amount, bonus: v('Bonus'), joining: v('Join'), stocks: v('Stock'), pf: chosen('pf'), noEsi: $('noEsi').checked, state: $('state').value });
  if (r.problem === 'over') return ask('Bonus', `${Who}'s parts come to ${big(r.over)} more than its package. Check the figures.`);
  return r.problem ? ask('Pay', `${Who}'s pay for the year is more than its package. Check both figures.`) : { o: r, know };
};
const showCompare = asked => {
  const sides = ['a', 'b'].map(weigh), stop = sides.find(s => !s.o && (asked || !s.soft)), [A, B] = sides.map(s => s.o), both = A && B;
  put('vsNote', stop ? stop.text : ''); show('vsNote', stop); if (stop && asked) $(stop.id).focus();
  show('aFrom', carried && !typedA); show('vsOut', both); show('vsIsExample', sample);
  if (!both) return;
  const pair = [['A', A], ['B', B]], d = compareOffers(A, B), gap = Math.round(B.inHandMonth) - Math.round(A.inHandMonth), level = Math.abs(gap) < 50;
  const sign = gap > 0 ? 1 : -1, win = gap > 0 ? 'B' : 'A', lose = gap > 0 ? 'A' : 'B', ctc = d.ctc * sign, year = Math.round(d.firstYear * sign);
  put('vsSay', level ? 'Both pay the same' : `Offer ${win} pays ${inr(Math.abs(gap))} more`);
  const [late, behind] = d.firstYear > 0 ? pair[0] : pair[1], unsure = !d.sure && `For the whole first year, it depends on the ${big(behind.unexplained)} of offer ${late} that isn't explained.`;
  put('vsMore', level ? unsure || (Math.abs(year) < 1000 ? 'They also give the same over the first year.' : `Over the first year, offer ${d.firstYear > 0 ? 'B' : 'A'} gives ${big(Math.abs(year))} more after tax, if every bonus and share comes in full.`)
    : [ctc < -1000 ? `Its package is ${big(-ctc)} smaller.` : ctc < 1000 ? 'Both packages are the same size.' : '',
      unsure || (year > 1000 ? `Over the first year it gives ${big(year)} more, after tax.` : year < -1000 ? `But if every bonus and share comes in full, offer ${lose} gives ${big(-year)} more over the first year, after tax.` : '')].filter(Boolean).join(' '));
  const most = Math.max(A.ctc, B.ctc);
  fillList('vsBars', pair.map(([k, x]) => `<div><h3>Offer ${k}<output id="vsMonth${k}">${inr(x.inHandMonth)} a month</output></h3>${bar(x, most)}</div>`));
  legend('vsKey', [A, B]);
  fillList('vsRows', [
    ['In your bank', x => x.inHandYear], ['Yearly bonus', x => x.bonus], ['Welcome money', x => x.joining], ['Company shares', x => x.stocks],
    ['Savings and benefits', KEY[3][3]], ['Not explained', x => x.unexplained], ['First year, after tax', x => x.keptYear],
  ].filter(([, v]) => pair.some(([, x]) => v(x) > 1)).map(([name, v]) => `<tr><th scope="row">${name}</th>${pair.map(([, x]) => `<td${v(x) > 1 ? '' : ' class="no"'}>${v(x) > 1 ? big(v(x)) : '₹0'}</td>`).join('')}</tr>`));
  const has = f => pair.filter(([, x]) => f(x)).map(([k]) => k), joins = has(x => x.joining), gaps = pair.filter(([, x]) => x.unexplained > 1000);
  fillNotes('vsNotes', [
    ...sides.map((s, i) => s.know === 'basic' && `We worked out offer ${'AB'[i]}'s monthly pay as ${big(s.o.fixed)} a year, from what's left of its package.`),
    joins.length && (joins.length > 1 ? "Both offers' welcome money is paid once, so it's gone in the second year." : `Offer ${joins[0]}'s welcome money is paid once, so it's gone in the second year.`),
    has(x => x.bonus).length && 'A bonus usually depends on targets, so you may get less than the full amount.',
    has(x => x.stocks).length && "Shares aren't cash. Their price can fall, and if you leave, you lose the ones that aren't yours yet.",
    gaps.length && `${list(gaps.map(([k, x]) => `${big(x.unexplained)} of offer ${k}`))} ${gaps.length > 1 ? "aren't explained, so the first-year figures leave them out. Ask HR what they are." : "isn't explained, so the first-year figure leaves it out. Ask HR what it is."}`,
  ].filter(Boolean));
};
$('versus').addEventListener('submit', e => { e.preventDefault(); showCompare(true); if (!$('vsOut').hidden) $('vsOut').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
$('vsExample').addEventListener('click', () => {
  setSide('a', 'fixed', ['36,00,000', '14,00,000', '2,00,000', '3,00,000', '15,00,000']); setSide('b', 'fixed', ['22,00,000', '20,00,000', '', '', '']);
  carried = null; typedA = false; sample = true;
  showCompare(); $('vsOut').scrollIntoView({ block: 'start', behavior: 'smooth' });
});

/* Money later needs the main part of the pay, and all of it to check the 50% rule. */
const showLater = () => {
  const years = +$('years').value, basicMonth = num('basicLater'), payMonth = num('payLater'), nps = o ? o.nps / 12 : 0;
  const wrong = payMonth && basicMonth > payMonth, any = (basicMonth || payMonth) && !wrong;
  put('yearsOut', years); fill($('years')); show('laterOut', any); show('laterWage', any); show('laterAsk', !any);
  put('laterAsk', wrong ? "The main part can't be more than all of your pay. Check both figures." : 'Type both amounts to see your numbers. They are on your payslip.');
  if (!any) return;
  const { wages, pf: m } = wagesOf({ payMonth, basicMonth, npsMonth: nps, pf: chosen('pf') }), p = pfGrowth({ ownMonth: m.own, companyMonth: m.saved, years });
  put('laterWage', !payMonth ? 'These sums use only the main part of your pay. Add all of your pay too, because the law counts at least half of it.'
    : wages > basicMonth + 1 ? `The law counts ${inr(wages)} a month as your wages. That's half of your pay${m.company ? ' and the savings your company adds' : ''}. These sums use it.`
    : "These sums use the main part of your pay, because it's at least half of the total.");
  put('pfBig', big(p.total)); show('pfParts', p.total);
  [p.own, p.company, p.interest].forEach((v, i) => { put('k' + (i + 1), inr(v)); $('b' + (i + 1)).style.width = (p.total ? v / p.total * 100 : 0) + '%'; });
  const g = gratuityDue({ wagesMonth: wages, years, fixedTerm: $('fixedTerm').checked });
  put('grBig', big(g));
  put('grSay', !g ? 'Nothing yet. You need 5 years in one company, or 1 year if your job has an end date.' : years === 1 ? 'For 1 year in the company.' : `If you spend all ${years} years in one company.`);
  const pn = m.pension ? pensionMonth({ wagesMonth: wages, years }) : 0;
  put('pnBig', pn ? `${inr(pn)} a month` : '₹0');
  put('pnSay', pn ? 'From age 58, for life.' : m.pension ? `Nothing yet. You need 10 years of work, so ${10 - years} more.` : "You don't have PF savings, so there's no pension from them.");
};

/* Save tax needs the year's pay and basic pay. */
const showTax = () => {
  const taxed = parseRupees($('payTax').value) ?? 0, ok = taxed > 0 && taxed <= 10000000;
  show('taxOut', ok); show('taxAsk', !ok);
  if (!ok) {
    put('taxA', 'Do you owe'); put('taxB', 'any income tax?');
    put('taxSay', 'Tax is worked out on what you are paid in the year, not on your package. Pay up to ₹12.75 lakh is tax-free.');
    put('taxAsk', taxed ? 'This page covers pay up to ₹1 crore a year.' : 'Type your pay for the year to see your tax.');
    return;
  }
  const basicYear = num('basicTax') * 12 || taxed / 2, mine = o && Math.round(o.payYear) === Math.round(taxed);   // still the pay from Your salary
  const pay = { taxed: taxed + (mine ? o.perk : 0), basicYear, nps: mine ? o.nps : 0, profTax: profTax($('state').value, (mine ? o.fixed : taxed) / 12).year,
    pfOwn: mine ? o.pfOwn : wagesOf({ payMonth: taxed / 12, basicMonth: basicYear / 12, pf: chosen('pf') }).pf.own * 12 };
  const r = regimes({ ...pay, rentMonth: num('rent'), bigCity: $('bigCity').checked, save80C: num('save80C'), health: num('health'), parents: num('parents'), allowances: num('allow'), homeLoan: num('homeLoan'), ownNps: num('ownNps') }), t = r.newTax;
  put('taxA', t ? `On ${big(taxed)} of pay your tax is about` : `On ${big(taxed)} of pay you owe`); put('taxB', t ? `${big(t)} a year` : 'no income tax');
  put('taxSay', t ? `That's ${(t / taxed * 100).toFixed(1)}% of your pay, in the new tax system. Two things can bring it down: picking the right system, and retirement savings through your company.`
    : 'In the new tax system, pay up to ₹12.75 lakh a year is tax-free. A policy or scheme bought only to save tax would save you nothing.');
  put('tNew', inr(t)); put('tOld', inr(r.oldTax));
  const top = Math.max(t, r.oldTax, 1);
  $('barNew').style.width = t / top * 100 + '%'; $('barOld').style.width = r.oldTax / top * 100 + '%';
  $('rowNew').classList.toggle('dim', t > r.oldTax); $('rowOld').classList.toggle('dim', r.oldTax > t);
  const need = breakEven(taxed), n = companyNps(pay);
  put('verdict', t === r.oldTax ? 'Both come to the same, so stay with the new tax system.' : `The ${r.better} tax system saves you ${inr(r.saving)}.`);
  put('verdictMore', need === null ? "The new system already costs ₹0 on this pay, so the old one can't beat it."
    : `The old system wins once your rent, investments and other tax cuts pass about ${big(need)}. Yours add up to ${big(r.deductions)}.`);
  show('nps', t);
  put('nps', pay.nps ? `Your company puts ${big(pay.nps)} a year into retirement savings (NPS) for you. That's tax-free up to 14% of basic pay in the new system and 10% in the old.` : `If your company moves 14% of your basic pay, ${big(n.amount)} a year, into retirement savings (NPS), your tax in the new system falls by about ${inr(n.saved)}. That money is then locked until you retire.`);
};

const showForm = () => {
  const flags = {};
  for (const k of ['shares', 'foreign', 'bigIncome', 'houses', 'director', 'esopWait', 'losses', 'winnings', 'nri', 'business', 'presumptive']) flags[k] = $('f-' + k).checked;
  show('subRow', flags.business);
  const name = itrForm(flags), f = FORMS[name];
  put('formName', name); put('formSay', f.say); put('formBy', `File by ${f.by}`);
};

document.addEventListener('input', e => {
  const t = e.target;
  if (t.closest('#ask')) { if (e.isTrusted) example = false; if (t.type !== 'text') tell(); }
  else if (t.closest('#versus')) { if (e.isTrusted) { sample = false; if (t.id[0] === 'a') typedA = true; } if (t.type !== 'text') showCompare(); }
  else if (t.name === 'when' || t.name === 'regime') showParts();
  else if (['basicLater', 'payLater', 'years', 'fixedTerm'].includes(t.id)) showLater();
  else if (t.id.startsWith('f-')) showForm();
  else if (!t.id.startsWith('q-')) showTax();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.type !== 'text') return;
  const inMonths = ['basicLater', 'payLater', 'basicTax', 'rent', 'save80C', 'health', 'parents', 'allow', 'homeLoan', 'ownNps'].includes(t.id) || (chosen('unit') === 'month' && ['payIn', 'basicOpt'].includes(t.id));
  const n = parseRupees(t.value, { shortIsLakh: !inMonths });
  if (n !== null) t.value = plain(n);
  if (t.closest('#ask')) tell(); else if (t.closest('#versus')) showCompare(); else { showLater(); showTax(); }
});
$('ask').addEventListener('submit', e => { e.preventDefault(); tell(true); if (o) $('answer').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
$('example').addEventListener('click', () => {
  for (const [id, v] of Object.entries({ ctcIn: plain(RIYA.ctc), payIn: plain(RIYA.fixed), basicOpt: '', bonus: plain(RIYA.bonus), joining: '', stocks: '', npsIn: '', benefits: '' })) $(id).value = v;
  $('kFixed').checked = $('uYear').checked = example = true;
  tell(); $('answer').scrollIntoView({ block: 'start', behavior: 'smooth' });
});

/* The how-to video. Nothing is downloaded until someone opens it. */
const how = $('how'), film = $('film');
$('watch').addEventListener('click', () => { film.poster = 'how-to.jpg'; how.showModal(); film.currentTime = 0; film.play().catch(() => {}); });
$('howClose').addEventListener('click', () => how.close());
$('howMine').addEventListener('click', () => { how.close(); $('ctcIn').focus(); });
how.addEventListener('close', () => film.pause());

/* Menu and pages. The site opens on Riya's story. The word after # in the address picks the page, and what was typed carries over. Links to the nine older pages still work. */
const OLD = { companies: 'compare', work: 'later', form: 'itr', file: 'itr', dates: 'itr' };
const head = $('head'), setMenu = on => { head.classList.toggle('open', on); $('menuBtn').setAttribute('aria-expanded', on); };
$('menuBtn').addEventListener('click', () => setMenu(!head.classList.contains('open')));
document.addEventListener('click', e => { if (!head.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
for (const b of document.querySelectorAll('[data-to]')) b.addEventListener('click', () => $(b.dataset.to).scrollIntoView({ block: 'start', behavior: 'smooth' }));
const pages = [...document.querySelectorAll('main')], links = [...document.querySelectorAll('a.pill')];
const showPage = e => {
  const want = location.hash.slice(1), page = pages.find(p => p.dataset.page === (OLD[want] ?? want)) || pages[0];
  for (const p of pages) p.hidden = p !== page;
  for (const a of links) if (a.hash === '#' + page.dataset.page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  setMenu(false); how.close();   // going back with the video open must not leave the page locked
  if (!e) return;
  scrollTo(0, 0);
  const h = page.querySelector('h1'); h.tabIndex = -1; h.focus({ preventScroll: true });
};
addEventListener('hashchange', showPage);
for (const a of links) a.addEventListener('click', () => { if (a.hasAttribute('aria-current')) { setMenu(false); scrollTo(0, 0); } });
showPage();

let lastW = 0;
const ro = new ResizeObserver(() => { const w = $('mapBox').clientWidth; if (w !== lastW) { lastW = w; drawMap(); } });
ro.observe($('mapBox'));
$('state').insertAdjacentHTML('beforeend', Object.entries(PROF_TAX).map(([key, s]) => `<option value="${key}">${key === 'XX' ? 'Another state that takes it' : s.name}</option>`).join(''));
tell(); showForm(); showParts();
