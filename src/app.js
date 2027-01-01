
/* Your CTC. o holds the offer once there are enough answers, and nothing is worked out from CTC alone. */
let o = null, example = false;
const answers = () => {
  const monthly = chosen('unit') === 'month', yearly = id => parseRupees($(id).value) ?? 0;
  const pay = id => (parseRupees($(id).value, { shortIsLakh: !monthly }) ?? 0) * (monthly ? 12 : 1);
  return { ctc: yearly('ctcIn'), know: chosen('know'), amount: pay('payIn'), also: pay('basicOpt'), none: $('none').checked,
    parts: { bonus: yearly('bonus'), joining: yearly('joining'), stocks: yearly('stocks'), nps: yearly('npsIn'), benefits: yearly('benefits') } };
};
const missing = a => {
  if (!(a.ctc >= 150000 && a.ctc <= 10000000)) return ['ctcIn', 'Enter a yearly CTC between ₹1.5 lakh and ₹1 crore.'];
  if (!a.know) return ['kFixed', 'Choose what your offer letter shows: fixed pay or basic pay.'];
  if (!a.amount) return ['payIn', `Enter the ${a.know} pay from your offer letter.`];
  if (a.know === 'basic' && !a.none && !Object.values(a.parts).some(Boolean)) return ['bonus', "Basic pay alone can't tell us your monthly pay. Fill in what else is in your CTC, or tick that there's nothing else."];
};
const WRONG = {
  fixedTooBig: ['payIn', () => 'Your fixed pay is more than your CTC. Check both figures, and whether the pay is for a year or a month.'],
  basicTooBig: ['basicOpt', () => 'Your basic pay is more than your fixed pay. Check both figures.'],
  over: ['bonus', r => `These parts come to ${big(r.over)} more than your CTC. Check the figures.`],
};
/* A message about one of the lower boxes is shown beside them, not up by the button. */
const say = (text = '', id = '') => {
  const beside = !!(text && $(id).closest('#rest'));
  put('askNote', beside ? '' : text); show('askNote', text && !beside);
  put('restNote', beside ? text : ''); show('restNote', beside);
};

const tell = asked => {
  const a = answers(), gap = missing(a), basicOnly = a.know === 'basic', ready = a.know && a.ctc && a.amount, left = a.ctc - a.amount;
  show('payBox', a.know); put('payLabel', basicOnly ? 'Basic pay in ₹' : 'Fixed pay in ₹');
  show('rest', ready); show('more', ready); show('basicBox', !basicOnly); show('noneRow', basicOnly);
  $('hero').classList.toggle('restFirst', basicOnly);   // basic pay needs the rest before there can be an answer
  put('restHead', basicOnly ? 'What else is in your CTC?' : left > 0 ? `The other ${big(left)} in your CTC` : 'The rest of your CTC');
  put('gap', basicOnly ? "Basic pay is only part of what you're paid each month, so we need the rest. Fill in what your letter shows, for one year."
    : "This part isn't monthly pay. Fill in what your letter shows, for one year, to complete the picture.");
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
  const cuts = [o.pfOwn && 'PF', o.esiOwn && 'ESI', (o.tax || o.profTax) && 'tax'].filter(Boolean), share = Math.round(o.fixed / o.ctc * 100);
  const state = $('state').value, mode = chosen('pf');
  put('rHand', inr(o.inHandMonth));
  put('rFrom', `From fixed pay of ${month(o.fixed)} a month${cuts.length ? `, after ${list(cuts)}` : ''}.`);
  put('rShare', `${share < 70 ? 'Only ' : ''}${big(o.fixed)} of your ${big(o.ctc)} CTC is paid to you every month. That's ${share}%.`);
  const notes = [
    a.know === 'basic' && `We worked out your fixed pay as ${big(o.fixed)} a year. That's what's left of your CTC after the other parts.`,
    o.guessed && `We took basic pay as ${big(o.basic)} a year, half of your fixed pay. Add the real figure if your letter shows it.`,
    o.lowBasic && `Your basic pay is less than half of your pay, so the law counts ${inr(o.wages / 12)} a month for PF and gratuity.`,
    o.pfAssumedInside && "We counted the company's PF as part of your fixed pay, because your figures only fit that way.",
    o.esiOwn && `ESI of ${month(o.esiOwn)} a month is cut, because your wages are up to ₹21,000 a month. If your company has fewer than 10 people, tick "I don't have ESI" in the settings.`,
    o.legalBonus && 'In a company with 20 or more people, the law also gives you a yearly bonus of at least 8.33% of wages.',
    o.profTaxMost && `We used the top rate of professional tax for ${PROF_TAX[state].name}. Yours may be a little lower.`,
    state === 'MH' && o.profTax && o.fixed <= 300000 && 'In Maharashtra, women earning up to ₹25,000 a month pay no professional tax.',
    o.taxed - o.payYear > 1 && `${big(o.taxed - o.payYear)} of the company's PF and NPS is taxed, because it's above the tax-free limits.`,
    o.unexplained > 1000 && `${big(o.unexplained)} of your CTC isn't explained yet. Fill it in, or ask HR what it is.`,
  ].filter(Boolean);
  fillNotes('rNotes', notes);
  put('vBasic', month(o.basic)); put('vAllow', month(o.fixed - o.basic)); put('vPay', month(o.fixed));
  put('vOwn', month(o.pfOwn)); put('vEsi', month(o.esiOwn)); put('vTax', month(o.tax)); put('vPt', month(o.profTax)); put('vHand', inr(o.inHandMonth));
  put('sOwn', `12% of ${mode === 'full' ? 'your full basic pay' : o.wages >= 300000 ? 'pay up to ₹25,000 a month' : `your wages of ${month(o.wages)}`}, saved in your own PF account.`);
  put('sPt', state === 'MH' || state === 'KA' ? "It's ₹200 a month and ₹300 in February. This is the monthly average." : state === 'TN' || state === 'KL' ? "It's cut twice a year. This is the monthly average." : 'A small tax your state takes.');
  put('sCo', `${inr(o.pension)} goes to your pension fund and ${inr(o.pfCompanySaved)} to your PF savings.`);
  for (const [row, out, v] of [['rowBonus', 'vBonus', o.bonus], ['rowJoin', 'vJoin', o.joining], ['rowStock', 'vStock', o.stocks], ['rowBen', 'vBen', o.benefits], ['rowNps', 'vNps', o.nps], ['rowCo', 'vCo', o.pfCompany], ['rowGr', 'vGr', o.gratuity], ['rowCoEsi', 'vCoEsi', o.esiCompany], ['rowGap', 'vGap', o.unexplained]]) { put(out, inr(v)); show(row, v > 1); }
  show('rowOwn', o.pfOwn); show('rowEsi', o.esiOwn); show('rowPt', o.profTax);
  const extra = o.bonus + o.joining + o.stocks, names = [o.bonus && 'bonus', o.joining && 'joining bonus', o.stocks && 'stocks'].filter(Boolean);
  show('rExtra', extra);
  put('rExtra', `Your ${list(names)} come${names.length > 1 || o.stocks ? '' : 's'} to ${big(extra)} before tax. ${names.length > 1 || o.stocks ? "They're" : "It's"} taxed along with your salary, so about ${big(extra - (o.taxYear - o.tax))} is left.`);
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
    { c: '--m-tax', v: cut, name: o.tax ? (o.profTax ? 'Taxes' : 'Income tax') : o.esiOwn ? (o.profTax ? 'ESI, state tax' : 'ESI') : o.profTax ? 'Professional tax' : 'Income tax', when: cut ? 'a year' : 'on monthly pay' },
    { c: '--m-once', v: o.bonus, name: 'Bonus', when: 'once a year' },
    { c: '--m-once', v: o.joining, name: 'Joining bonus', when: 'one time' },
    { c: '--ink', v: o.stocks, name: 'Stocks', when: 'in shares' },
    { c: '--soft', v: o.benefits + o.esiCompany, name: o.benefits ? 'Insurance, benefits' : "Company's ESI", when: 'spent on you' },
    { c: '--m-grat', v: o.gratuity, name: 'Gratuity', when: 'after 5 years' },
    { c: '--m-pf', v: o.pfOwn + o.pfCompanySaved, name: 'PF savings', when: 'on leaving' },
    { c: '--m-pen', v: o.pension, name: 'Pension fund', when: 'from age 58' },
    { c: '--m-pen', v: o.nps, name: 'NPS', when: 'at 60' },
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
    + `<text x="${end + 20}" y="31" class="s" font-size="14.5">Your CTC</text><text x="${end + 20}" y="51" class="n" font-size="17">${big(o.ctc)} a year</text>`;
  const svg = $('map'), H = y + 14;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px'; svg.innerHTML = out;
  svg.setAttribute('aria-label', `A CTC of ${big(o.ctc)} a year goes to: ` + flows.map(f => `${f.name} ${big(f.v)}, ${f.when}`).join('; ') + '.');
};

/* Compare offers. Both sides ask for the same figures, all for one year. */
const BOXES = ['Ctc', 'Pay', 'Bonus', 'Join', 'Stock'];
fillList('offers', [['a', '36,00,000', '14,00,000'], ['b', '22,00,000', '20,00,000']].map(([k, ctc, pay]) => {
  const K = k.toUpperCase(), box = (id, label, eg, cls = '') => `<label for="${k + id}"${cls}><span id="${k + id}L">${label}</span><input id="${k + id}" type="text" inputmode="decimal" autocomplete="off" placeholder="${eg}"></label>`;
  return `<fieldset aria-labelledby="${k}Name"><div class="top"><h2 id="${k}Name">Offer ${K}</h2><div class="seg" role="radiogroup" aria-label="What offer ${K} shows"><label><input type="radio" name="${k}Know" id="${k}Fixed" value="fixed" checked>Fixed pay</label><label><input type="radio" name="${k}Know" id="${k}Basic" value="basic">Only basic</label></div></div>
    <div class="pairs">${box('Ctc', 'CTC a year', `e.g. ${ctc}`, ' class="wide"')}${box('Pay', 'Fixed pay a year', pay)}${box('Bonus', 'Bonus a year', '0')}${box('Join', 'Joining bonus', '0')}${box('Stock', 'Stocks a year', '0')}</div>${k === 'a' ? '<p class="hint" id="aFrom" style="margin-top:10px" hidden>This came from the first page. You can change it.</p>' : ''}</fieldset>`;
}));
let carried = null, typedA = false, sample = false;   // carried: offer A as it came from the first page, with the parts not asked here
const setSide = (k, know, values) => { $(k + (know === 'basic' ? 'Basic' : 'Fixed')).checked = true; BOXES.forEach((id, i) => { $(k + id).value = values[i]; }); };
const carry = a => {
  if (!o || example || typedA) return;
  const { bonus, joining, stocks, nps, benefits } = a.parts, text = v => v ? plain(v) : '';
  if (sample) { setSide('b', 'fixed', ['', '', '', '', '']); sample = false; }
  setSide('a', a.know, [plain(a.ctc), plain(a.amount), text(bonus) || (a.know === 'basic' ? '0' : ''), text(joining), text(stocks)]);
  carried = { ctc: a.ctc, know: a.know, amount: Math.round(a.amount), more: { basic: a.also, nps, benefits, pfInFixed: $('pfInFixed').checked } };
};

/* One side: the offer worked out, or what is missing. soft means it's only empty so far, so we wait for the button. */
const weigh = k => {
  const v = id => parseRupees($(k + id).value) ?? 0, ctc = v('Ctc'), amount = v('Pay'), know = chosen(k + 'Know'), who = `offer ${k.toUpperCase()}`, Who = who.replace('o', 'O');
  put(k + 'PayL', know === 'basic' ? 'Basic pay a year' : 'Fixed pay a year');
  const ask = (id, text, soft = false) => ({ id: k + id, text, soft });
  if (!(ctc >= 150000 && ctc <= 10000000)) return ask('Ctc', `Enter ${who}'s CTC, between ₹1.5 lakh and ₹1 crore a year.`, !ctc);
  if (!amount) return ask('Pay', `Enter ${who}'s ${know} pay for the year.`, true);
  if (amount <= ctc / (know === 'fixed' ? 12 : 24)) return ask('Pay', `${inr(amount)} looks like one month's pay. Enter ${who}'s ${know} pay for the whole year.`);
  if (know === 'basic' && !['Bonus', 'Join', 'Stock'].some(id => $(k + id).value.trim())) return ask('Bonus', `Basic pay alone can't tell us the monthly pay. Enter ${who}'s bonus, joining bonus or stocks too, or 0 if there are none.`, true);
  const same = k === 'a' && carried && carried.ctc === ctc && carried.know === know && carried.amount === amount;
  const r = offer({ ctc, know, ...(same ? carried.more : {}), [know]: amount, bonus: v('Bonus'), joining: v('Join'), stocks: v('Stock'), pf: chosen('pf'), noEsi: $('noEsi').checked, state: $('state').value });
  if (r.problem === 'over') return ask('Bonus', `${Who}'s parts come to ${big(r.over)} more than its CTC. Check the figures.`);
  return r.problem ? ask('Pay', `${Who}'s fixed pay is more than its CTC. Check both figures.`) : { o: r, know };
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
    : [ctc < -1000 ? `Its CTC is ${big(-ctc)} smaller.` : ctc < 1000 ? 'The CTC is the same.' : '',
      unsure || (year > 1000 ? `Over the first year it gives ${big(year)} more, after tax.` : year < -1000 ? `But if every bonus and share comes in full, offer ${lose} gives ${big(-year)} more over the first year, after tax.` : '')].filter(Boolean).join(' '));
  const most = Math.max(A.ctc, B.ctc);
  fillList('vsBars', pair.map(([k, x]) => `<div><h3>Offer ${k}<output id="vsMonth${k}">${inr(x.inHandMonth)} a month</output></h3>${bar(x, most)}</div>`));
  legend('vsKey', [A, B]);
  fillList('vsRows', [
    ['In your bank', x => x.inHandYear], ['Bonus', x => x.bonus], ['Joining bonus', x => x.joining], ['Stocks', x => x.stocks],
    [pair.some(([, x]) => x.nps + x.benefits) ? 'PF, gratuity, benefits' : 'PF, gratuity', KEY[3][3]], ['Not explained', x => x.unexplained], ['First year, after tax', x => x.keptYear],
  ].filter(([, v]) => pair.some(([, x]) => v(x) > 1)).map(([name, v]) => `<tr><th scope="row">${name}</th>${pair.map(([, x]) => `<td${v(x) > 1 ? '' : ' class="no"'}>${v(x) > 1 ? big(v(x)) : '₹0'}</td>`).join('')}</tr>`));
  const has = f => pair.filter(([, x]) => f(x)).map(([k]) => k), joins = has(x => x.joining), gaps = pair.filter(([, x]) => x.unexplained > 1000);
  fillNotes('vsNotes', [
    ...sides.map((s, i) => s.know === 'basic' && `We worked out offer ${'AB'[i]}'s fixed pay as ${big(s.o.fixed)} a year, from what's left of its CTC.`),
    joins.length && (joins.length > 1 ? "Both joining bonuses are paid once, so they're gone in the second year." : `Offer ${joins[0]}'s joining bonus is paid once, so it's gone in the second year.`),
    has(x => x.bonus).length && 'A bonus usually depends on targets, so you may get less than the full amount.',
    has(x => x.stocks).length && "Stocks aren't cash. Their price can fall, and you lose the ones that haven't vested if you leave.",
    gaps.length && `${list(gaps.map(([k, x]) => `${big(x.unexplained)} of offer ${k}`))} ${gaps.length > 1 ? "aren't explained, so the first-year figures leave them out. Ask HR what they are." : "isn't explained, so the first-year figure leaves it out. Ask HR what it is."}`,
  ].filter(Boolean));
};
$('versus').addEventListener('submit', e => { e.preventDefault(); showCompare(true); if (!$('vsOut').hidden) $('vsOut').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
$('vsExample').addEventListener('click', () => {
  setSide('a', 'fixed', ['36,00,000', '14,00,000', '2,00,000', '3,00,000', '15,00,000']); setSide('b', 'fixed', ['22,00,000', '20,00,000', '', '', '']);
  carried = null; typedA = false; sample = true;
  showCompare(); $('vsOut').scrollIntoView({ block: 'start', behavior: 'smooth' });
});

/* Money later needs basic pay, and fixed pay to check the 50% rule. */
const showLater = () => {
  const years = +$('years').value, basicMonth = num('basicLater'), payMonth = num('payLater'), nps = o ? o.nps / 12 : 0;
  const wrong = payMonth && basicMonth > payMonth, any = (basicMonth || payMonth) && !wrong;
  put('yearsOut', years); fill($('years')); show('laterOut', any); show('laterWage', any); show('laterAsk', !any);
  put('laterAsk', wrong ? "Basic pay can't be more than fixed pay. Check both figures." : 'Type your basic pay and fixed pay to see your numbers. Both are on your payslip.');
  if (!any) return;
  const { wages, pf: m } = wagesOf({ payMonth, basicMonth, npsMonth: nps, pf: chosen('pf') }), p = pfGrowth({ ownMonth: m.own, companyMonth: m.saved, years });
  put('laterWage', !payMonth ? 'These sums use your basic pay. Add your fixed pay too, because the law counts at least half of your total pay.'
    : wages > basicMonth + 1 ? `The law counts ${inr(wages)} a month as your wages. That's half of your fixed pay${m.company ? ` and the company's PF${nps ? ' and NPS' : ''}` : ''}. These sums use it.`
    : "These sums use your basic pay, because it's at least half of your total pay.");
  put('pfBig', big(p.total)); show('pfParts', p.total);
  [p.own, p.company, p.interest].forEach((v, i) => { put('k' + (i + 1), inr(v)); $('b' + (i + 1)).style.width = (p.total ? v / p.total * 100 : 0) + '%'; });
  const g = gratuityDue({ wagesMonth: wages, years, fixedTerm: $('fixedTerm').checked });
  put('grBig', big(g));
  put('grSay', !g ? 'Nothing yet. You need 5 years in one company, or 1 year on a fixed-term contract.' : years === 1 ? 'For 1 year in the company.' : `If you spend all ${years} years in one company.`);
  const pn = m.pension ? pensionMonth({ wagesMonth: wages, years }) : 0;
  put('pnBig', pn ? `${inr(pn)} a month` : '₹0');
  put('pnSay', pn ? 'From age 58, for life.' : m.pension ? `Nothing yet. You need 10 years of PF service, so ${10 - years} more.` : "You don't have PF, so there's no pension from it.");
};

/* Save tax needs the year's pay and basic pay. */
const showTax = () => {
  const taxed = parseRupees($('payTax').value) ?? 0, ok = taxed > 0 && taxed <= 10000000;
  show('taxOut', ok); show('taxAsk', !ok);
  if (!ok) {
    put('taxA', 'Do you owe'); put('taxB', 'any income tax?');
    put('taxSay', 'Tax is worked out on what you are paid in the year, not on your CTC. In the new regime, pay up to ₹12.75 lakh is tax-free.');
    put('taxAsk', taxed ? 'This page covers pay up to ₹1 crore a year.' : 'Type your pay for the year to compare the two regimes.');
    return;
  }
  const basicYear = num('basicTax') * 12 || taxed / 2, mine = o && Math.round(o.payYear) === Math.round(taxed);   // still the pay from the first page
  const pay = { taxed: taxed + (mine ? o.perk : 0), basicYear, nps: mine ? o.nps : 0, profTax: profTax($('state').value, (mine ? o.fixed : taxed) / 12).year,
    pfOwn: mine ? o.pfOwn : wagesOf({ payMonth: taxed / 12, basicMonth: basicYear / 12, pf: chosen('pf') }).pf.own * 12 };
  const r = regimes({ ...pay, rentMonth: num('rent'), bigCity: $('bigCity').checked, save80C: num('save80C'), health: num('health'), parents: num('parents'), allowances: num('allow'), homeLoan: num('homeLoan'), ownNps: num('ownNps') }), t = r.newTax;
  put('taxA', t ? `On ${big(taxed)} of pay your tax is about` : `On ${big(taxed)} of pay you owe`); put('taxB', t ? `${big(t)} a year` : 'no income tax');
  put('taxSay', t ? `That's ${(t / taxed * 100).toFixed(1)}% of your pay, in the new regime. Two things can bring it down: picking the right regime, and NPS through your company.`
    : 'In the new regime, pay up to ₹12.75 lakh a year is tax-free. A policy or scheme bought only to save tax would save you nothing.');
  put('tNew', inr(t)); put('tOld', inr(r.oldTax));
  const top = Math.max(t, r.oldTax, 1);
  $('barNew').style.width = t / top * 100 + '%'; $('barOld').style.width = r.oldTax / top * 100 + '%';
  $('rowNew').classList.toggle('dim', t > r.oldTax); $('rowOld').classList.toggle('dim', r.oldTax > t);
  const need = breakEven(taxed), n = companyNps(pay);
  put('verdict', t === r.oldTax ? 'Both come to the same, so stay with the new regime.' : `The ${r.better} regime saves you ${inr(r.saving)}.`);
  put('verdictMore', need === null ? "The new regime already costs ₹0 on this pay, so the old one can't beat it."
    : `The old regime wins once your deductions pass about ${big(need)}. Yours add up to ${big(r.deductions)}.`);
  show('nps', t);
  put('nps', pay.nps ? `Your company puts ${big(pay.nps)} a year into NPS for you. That's tax-free up to 14% of basic pay in the new regime and 10% in the old.` : `If your company moves 14% of your basic pay, ${big(n.amount)} a year, from your CTC into NPS, your new regime tax falls by about ${inr(n.saved)}. That money is then locked in for retirement.`);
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
  for (const [id, v] of Object.entries({ ctcIn: '36,00,000', payIn: '14,00,000', basicOpt: '', bonus: '2,00,000', joining: '3,00,000', stocks: '15,00,000', npsIn: '', benefits: '' })) $(id).value = v;
  $('kFixed').checked = $('uYear').checked = example = true;
  tell(); $('answer').scrollIntoView({ block: 'start', behavior: 'smooth' });
});

/* Menu and pages. The word after # in the address picks the page, and what was typed carries over. Links to the nine older pages still work. */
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
  setMenu(false);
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
