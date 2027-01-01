
/* In-hand salary. o holds the offer once there are enough answers, and nothing is worked out from CTC alone. */
let o = null, example = false;
const answers = () => {
  const monthly = chosen('unit') === 'month', yearly = id => parseRupees($(id).value) ?? 0;
  const pay = id => (parseRupees($(id).value, { shortIsLakh: !monthly }) ?? 0) * (monthly ? 12 : 1);
  return { ctc: yearly('ctcIn'), know: chosen('know'), amount: pay('payIn'), also: pay('basicOpt'), none: $('none').checked,
    parts: { bonus: yearly('bonus'), joining: yearly('joining'), stocks: yearly('stocks'), nps: yearly('npsIn'), benefits: yearly('benefits') } };
};
const missing = a => {
  if (!(a.ctc >= 150000 && a.ctc <= 10000000)) return ['ctcIn', 'Enter your annual CTC, between ₹1.5 lakh and ₹1 crore.'];
  if (!a.know) return ['kFixed', 'Select the pay stated in your offer letter.'];
  if (!a.amount) return ['payIn', `Enter the ${a.know} pay from your offer letter.`];
  if (a.know === 'basic' && !a.none && !Object.values(a.parts).some(Boolean)) return ['bonus', 'Basic pay alone is not enough to derive monthly pay. Enter the other components, or confirm that there are none.'];
};
const WRONG = {
  fixedTooBig: ['payIn', () => 'Fixed pay exceeds the CTC. Check both figures, and whether the pay is yearly or monthly.'],
  basicTooBig: ['basicOpt', () => 'Basic pay exceeds fixed pay. Check both figures.'],
  over: ['bonus', r => `These components exceed the CTC by ${big(r.over)}. Check the figures.`],
};
/* A message about one of the lower boxes is shown beside them, not up by the button. */
const say = (text = '', id = '') => {
  const beside = !!(text && $(id).closest('#rest'));
  put('askNote', beside ? '' : text); show('askNote', text && !beside);
  put('restNote', beside ? text : ''); show('restNote', beside);
};

const tell = asked => {
  const a = answers(), gap = missing(a), basicOnly = a.know === 'basic', ready = a.know && a.ctc && a.amount, left = a.ctc - a.amount;
  show('payBox', a.know); put('payLabel', basicOnly ? 'Basic pay' : 'Fixed pay');
  show('rest', ready); show('more', ready); show('basicBox', !basicOnly); show('noneRow', basicOnly);
  $('hero').classList.toggle('restFirst', basicOnly);   // basic pay needs the rest before there can be an answer
  put('restHead', basicOnly ? 'Other components of your CTC' : left > 0 ? `Remaining CTC: ${big(left)}` : 'Other components of your CTC');
  put('gap', basicOnly ? 'Basic pay is only one part of monthly pay. Enter the other annual components so that fixed pay can be derived.'
    : 'This amount is not part of monthly pay. Enter the annual components stated in your offer letter to complete the breakup.');
  put('basicLabel', `Per ${chosen('unit')}`);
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
  put('rFrom', `Fixed pay of ${month(o.fixed)} a month${cuts.length ? `, less ${list(cuts)}` : ''}.`);
  put('rShare', `Fixed pay is ${share < 70 ? 'only ' : ''}${share}% of your CTC.`);
  const notes = [
    a.know === 'basic' && `Fixed pay is derived as ${big(o.fixed)} a year: the CTC less all other components.`,
    o.guessed && `Basic pay is assumed to be ${big(o.basic)} a year, half of fixed pay. Enter the actual figure if your offer letter states it.`,
    o.lowBasic && `Basic pay is below 50% of total pay, so wages are taken as ${inr(o.wages / 12)} a month for PF and gratuity.`,
    o.pfAssumedInside && 'Employer PF is treated as part of fixed pay, because the figures reconcile only on that basis.',
    o.esiOwn && `ESI of ${month(o.esiOwn)} a month is deducted, because wages do not exceed ₹21,000 a month. If your employer has fewer than 10 employees, select "Not covered by ESI" under Advanced settings.`,
    o.legalBonus && 'Establishments with 20 or more employees must also pay a statutory bonus of at least 8.33% of wages.',
    o.profTaxMost && `The highest professional tax rate for ${PROF_TAX[state].name} is applied. The actual deduction may be slightly lower.`,
    state === 'MH' && o.profTax && o.fixed <= 300000 && 'In Maharashtra, women earning up to ₹25,000 a month are exempt from professional tax.',
    o.taxed - o.payYear > 1 && `${big(o.taxed - o.payYear)} of the employer's PF and NPS contribution is taxable, because it exceeds the exemption limits.`,
    o.unexplained > 1000 && `${big(o.unexplained)} of your CTC is not accounted for. Enter the missing components, or ask HR for a full breakup.`,
  ].filter(Boolean);
  fillNotes('rNotes', notes);
  put('vBasic', month(o.basic)); put('vAllow', month(o.fixed - o.basic)); put('vPay', month(o.fixed));
  put('vOwn', month(o.pfOwn)); put('vEsi', month(o.esiOwn)); put('vTax', month(o.tax)); put('vPt', month(o.profTax)); put('vHand', inr(o.inHandMonth));
  put('sOwn', `12% of ${mode === 'full' ? 'full basic pay' : o.wages >= 300000 ? 'wages up to ₹25,000 a month' : `wages of ${month(o.wages)}`}, credited to your PF account.`);
  put('sPt', state === 'MH' || state === 'KA' ? '₹200 a month and ₹300 in February. The monthly average is shown.' : state === 'TN' || state === 'KL' ? 'Deducted twice a year. The monthly average is shown.' : 'Levied by your state.');
  put('sCo', `${inr(o.pension)} is allocated to your pension (EPS) and ${inr(o.pfCompanySaved)} to your PF account.`);
  for (const [row, out, v] of [['rowBonus', 'vBonus', o.bonus], ['rowJoin', 'vJoin', o.joining], ['rowStock', 'vStock', o.stocks], ['rowBen', 'vBen', o.benefits], ['rowNps', 'vNps', o.nps], ['rowCo', 'vCo', o.pfCompany], ['rowGr', 'vGr', o.gratuity], ['rowCoEsi', 'vCoEsi', o.esiCompany], ['rowGap', 'vGap', o.unexplained]]) { put(out, inr(v)); show(row, v > 1); }
  show('rowOwn', o.pfOwn); show('rowEsi', o.esiOwn); show('rowPt', o.profTax);
  const extra = o.bonus + o.joining + o.stocks, names = [o.bonus && 'variable pay', o.joining && 'joining bonus', o.stocks && 'stock'].filter(Boolean);
  const many = names.length > 1, cost = o.taxYear - o.tax;
  show('rExtra', extra);
  put('rExtra', `Your ${list(names)} ${many ? 'total' : 'amounts to'} ${big(extra)} before tax. ` + (cost < 1 ? `No income tax is payable on ${many ? 'them' : 'it'} at this level of pay.`
    : `About ${big(extra - cost)} remains after tax, as ${many ? 'they are' : 'it is'} taxed along with your salary.`));
  drawMap();
};
const fillNotes = (id, notes) => $(id).replaceChildren(...notes.map(t => Object.assign(document.createElement('li'), { textContent: t })));

/* The map. Every line's thickness is its share of the CTC, and they are in the order the money is paid. */
const drawMap = () => {
  const W = $('mapBox').clientWidth;
  if (!W || !o) return;
  const wide = W > 520, T = wide ? 132 : 84, left = wide ? 28 : 18, top = 30, cut = o.tax + o.profTax + o.esiOwn;
  const flows = [
    { c: '--m-bank', v: o.inHandYear, name: 'In-hand salary', when: 'a year', main: true },
    { c: '--m-tax', v: cut, name: o.tax ? (o.profTax ? 'Taxes' : 'Income tax') : o.esiOwn ? (o.profTax ? 'ESI, state tax' : 'ESI') : o.profTax ? 'Professional tax' : 'Income tax', when: cut ? 'a year' : 'on fixed pay' },
    { c: '--m-once', v: o.bonus, name: 'Variable pay', when: 'once a year' },
    { c: '--m-once', v: o.joining, name: 'Joining bonus', when: 'one-time' },
    { c: '--ink', v: o.stocks, name: 'RSU or ESOP', when: 'not cash' },
    { c: '--soft', v: o.benefits + o.esiCompany, name: o.benefits ? 'Insurance' : 'Employer ESI', when: 'not cash' },
    { c: '--m-grat', v: o.gratuity, name: 'Gratuity', when: 'after 5 years' },
    { c: '--m-pf', v: o.pfOwn + o.pfCompanySaved, name: 'Provident fund', when: 'long-term' },
    { c: '--m-pen', v: o.pension, name: 'Pension (EPS)', when: 'from age 58' },
    { c: '--m-pen', v: o.nps, name: 'NPS', when: 'at 60' },
    { c: '--soft', v: o.unexplained, name: 'Not accounted for', when: 'ask HR', empty: true },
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
    // What is not accounted for is an empty track with a thin dashed line in it.
    if (f.w) out += f.empty ? line(d, '--line', f.w) + line(d, f.c, 1.8, ' stroke-dasharray="6 6"') : line(d, f.c, f.w);
    out += `<rect x="${xs - 10}" y="${y - 10}" width="20" height="20" rx="6" fill="${f.w ? `var(${f.c})` : 'var(--card)'}" stroke="var(--edge)" stroke-width="1.5"/>`
      + `<text x="${xs + 20}" y="${y - 2}" class="n" font-size="${wide ? 18 : 16}">${f.name}</text><text x="${xs + 20}" y="${y + 18}" class="s" font-size="${wide ? 15.5 : 14.5}"><tspan class="n">${big(f.v)}</tspan> ${f.when}</text>`;
    y += h / 2 + 2;
  });
  out += `<rect x="${left - 8}" y="22" width="${end - left + 16}" height="16" rx="7" fill="var(--card)" stroke="var(--edge)" stroke-width="1.5"/>`
    + `<text x="${end + 20}" y="31" class="s" font-size="14.5">Annual CTC</text><text x="${end + 20}" y="51" class="n" font-size="17">${big(o.ctc)}</text>`;
  const svg = $('map'), H = y + 14;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px'; svg.innerHTML = out;
  svg.setAttribute('aria-label', `Breakup of a CTC of ${big(o.ctc)} a year: ` + flows.map(f => `${f.name} ${big(f.v)}, ${f.when}`).join('; ') + '.');
};

/* Compare offers. Both sides ask for the same figures, all for one year. */
const BOXES = ['Ctc', 'Pay', 'Bonus', 'Join', 'Stock'];
fillList('offers', [['a', '36,00,000', '14,00,000'], ['b', '22,00,000', '20,00,000']].map(([k, ctc, pay]) => {
  const K = k.toUpperCase(), box = (id, label, word, eg, cls = '') => `<label for="${k + id}"${cls}><span id="${k + id}L">${label}</span><span class="aka" id="${k + id}K">${word}</span><input id="${k + id}" type="text" inputmode="decimal" autocomplete="off" placeholder="${eg}"></label>`;
  return `<fieldset aria-labelledby="${k}Name"><h2 id="${k}Name">Offer ${K}</h2>
    <div class="pairs">${box('Ctc', 'Annual CTC', 'Cost to company', `e.g. ${ctc}`, ' class="wide"')}${box('Pay', '', 'Per year', pay)}${box('Bonus', 'Variable pay', 'Per year', '0')}${box('Join', 'Joining bonus', 'One-time', '0')}${box('Stock', 'RSU or ESOP', 'Value per year', '0')}</div>
    <label class="tick"><input type="checkbox" id="${k}Basic"><span>The offer letter states only basic pay</span></label>${k === 'a' ? '<p class="hint" id="aFrom" style="margin-top:10px" hidden>Carried over from the In-hand salary page. You can edit it.</p>' : ''}</fieldset>`;
}));
let carried = null, typedA = false, sample = false;   // carried: offer A as it came from the In-hand salary page, with the parts not asked here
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
  const v = id => parseRupees($(k + id).value) ?? 0, ctc = v('Ctc'), amount = v('Pay'), know = $(k + 'Basic').checked ? 'basic' : 'fixed', who = `offer ${k.toUpperCase()}`;
  put(k + 'PayL', know === 'basic' ? 'Basic pay' : 'Fixed pay');
  const ask = (id, text, soft = false) => ({ id: k + id, text, soft });
  if (!(ctc >= 150000 && ctc <= 10000000)) return ask('Ctc', `Enter the annual CTC for ${who}, between ₹1.5 lakh and ₹1 crore.`, !ctc);
  if (!amount) return ask('Pay', `Enter the annual ${know} pay for ${who}.`, true);
  if (amount <= ctc / (know === 'fixed' ? 12 : 24)) return ask('Pay', `${inr(amount)} appears to be a monthly figure. Enter the annual ${know} pay for ${who}.`);
  if (know === 'basic' && !['Bonus', 'Join', 'Stock'].some(id => $(k + id).value.trim())) return ask('Bonus', `Basic pay alone is not enough to derive monthly pay. Enter the variable pay, joining bonus or stock for ${who}, or 0 if there is none.`, true);
  const same = k === 'a' && carried && carried.ctc === ctc && carried.know === know && carried.amount === amount;
  const r = offer({ ctc, know, ...(same ? carried.more : {}), [know]: amount, bonus: v('Bonus'), joining: v('Join'), stocks: v('Stock'), pf: chosen('pf'), noEsi: $('noEsi').checked, state: $('state').value });
  if (r.problem === 'over') return ask('Bonus', `The components of ${who} exceed its CTC by ${big(r.over)}. Check the figures.`);
  return r.problem ? ask('Pay', `The ${know} pay for ${who} exceeds its CTC. Check both figures.`) : { o: r, know };
};
const showCompare = asked => {
  const sides = ['a', 'b'].map(weigh), stop = sides.find(s => !s.o && (asked || !s.soft)), [A, B] = sides.map(s => s.o), both = A && B;
  put('vsNote', stop ? stop.text : ''); show('vsNote', stop); if (stop && asked) $(stop.id).focus();
  show('aFrom', carried && !typedA); show('vsOut', both); show('vsIsExample', sample);
  if (!both) return;
  const pair = [['A', A], ['B', B]], d = compareOffers(A, B), gap = Math.round(B.inHandMonth) - Math.round(A.inHandMonth), level = Math.abs(gap) < 50;
  const sign = gap > 0 ? 1 : -1, win = gap > 0 ? 'B' : 'A', lose = gap > 0 ? 'A' : 'B', ctc = d.ctc * sign, year = Math.round(d.firstYear * sign);
  put('vsSay', level ? 'Both offers are equal' : `Offer ${win} pays ${inr(Math.abs(gap))} more`);
  const [late, behind] = d.firstYear > 0 ? pair[0] : pair[1], unsure = !d.sure && `The first-year value depends on the ${big(behind.unexplained)} of offer ${late} that is not accounted for.`;
  put('vsMore', level ? unsure || (Math.abs(year) < 1000 ? 'The first-year value is also the same.' : `Over the first year, offer ${d.firstYear > 0 ? 'B' : 'A'} is worth ${big(Math.abs(year))} more after tax, if all bonuses and stock are paid in full.`)
    : [ctc < -1000 ? `Its CTC is ${big(-ctc)} lower.` : ctc < 1000 ? 'Both offers have the same CTC.' : '',
      unsure || (year > 1000 ? `Over the first year it is worth ${big(year)} more after tax.` : year < -1000 ? `However, offer ${lose} is worth ${big(-year)} more over the first year after tax, if all bonuses and stock are paid in full.` : '')].filter(Boolean).join(' '));
  const most = Math.max(A.ctc, B.ctc);
  fillList('vsBars', pair.map(([k, x]) => `<div><h3>Offer ${k}<output id="vsMonth${k}">${inr(x.inHandMonth)} a month</output></h3>${bar(x, most)}</div>`));
  legend('vsKey', [A, B]);
  fillList('vsRows', [
    ['In-hand salary', x => x.inHandYear], ['Variable pay', x => x.bonus], ['Joining bonus', x => x.joining], ['RSU or ESOP', x => x.stocks],
    ['PF, gratuity and benefits', KEY[3][3]], ['Not accounted for', x => x.unexplained], ['First-year value after tax', x => x.keptYear],
  ].filter(([, v]) => pair.some(([, x]) => v(x) > 1)).map(([name, v]) => `<tr><th scope="row">${name}</th>${pair.map(([, x]) => `<td${v(x) > 1 ? '' : ' class="no"'}>${v(x) > 1 ? big(v(x)) : '₹0'}</td>`).join('')}</tr>`));
  const has = f => pair.filter(([, x]) => f(x)).map(([k]) => k), joins = has(x => x.joining), gaps = pair.filter(([, x]) => x.unexplained > 1000);
  fillNotes('vsNotes', [
    ...sides.map((s, i) => s.know === 'basic' && `Fixed pay for offer ${'AB'[i]} is derived as ${big(s.o.fixed)} a year: its CTC less all other components.`),
    joins.length && `The joining bonus ${joins.length > 1 ? 'in both offers' : `in offer ${joins[0]}`} is paid once and is not repeated in the second year.`,
    has(x => x.bonus).length && 'Variable pay is usually linked to performance, so the full amount is not assured.',
    has(x => x.stocks).length && 'Stock is not cash. Its value can fall, and unvested stock lapses if you leave.',
    gaps.length && `${list(gaps.map(([k, x]) => `${big(x.unexplained)} of offer ${k}`))} ${gaps.length > 1 ? 'are' : 'is'} not accounted for and excluded from the first-year value. Ask HR for the breakup.`,
  ].filter(Boolean));
};
$('versus').addEventListener('submit', e => { e.preventDefault(); showCompare(true); if (!$('vsOut').hidden) $('vsOut').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
$('vsExample').addEventListener('click', () => {
  setSide('a', 'fixed', ['36,00,000', '14,00,000', '2,00,000', '3,00,000', '15,00,000']); setSide('b', 'fixed', ['22,00,000', '20,00,000', '', '', '']);
  carried = null; typedA = false; sample = true;
  showCompare(); $('vsOut').scrollIntoView({ block: 'start', behavior: 'smooth' });
});

/* PF and gratuity needs basic pay, and fixed pay to check the 50% rule. */
const showLater = () => {
  const years = +$('years').value, basicMonth = num('basicLater'), payMonth = num('payLater'), nps = o ? o.nps / 12 : 0;
  const wrong = payMonth && basicMonth > payMonth, any = (basicMonth || payMonth) && !wrong;
  put('yearsOut', years); fill($('years')); show('laterOut', any); show('laterWage', any); show('laterAsk', !any);
  put('laterAsk', wrong ? 'Basic pay cannot exceed fixed pay. Check both figures.' : 'Enter both figures to see an estimate.');
  if (!any) return;
  const { wages, pf: m } = wagesOf({ payMonth, basicMonth, npsMonth: nps, pf: chosen('pf') }), p = pfGrowth({ ownMonth: m.own, companyMonth: m.saved, years });
  put('laterWage', !payMonth ? 'This estimate uses basic pay only. Enter fixed pay as well, because at least 50% of total pay counts as wages.'
    : wages > basicMonth + 1 ? `Wages are taken as ${inr(wages)} a month, which is 50% of fixed pay${m.company ? ` and employer PF${nps ? ' and NPS' : ''}` : ''}. The estimate uses this figure.`
    : 'The estimate uses basic pay, because it is at least 50% of total pay.');
  put('pfBig', big(p.total)); show('pfParts', p.total);
  [p.own, p.company, p.interest].forEach((v, i) => { put('k' + (i + 1), inr(v)); $('b' + (i + 1)).style.width = (p.total ? v / p.total * 100 : 0) + '%'; });
  const g = gratuityDue({ wagesMonth: wages, years, fixedTerm: $('fixedTerm').checked });
  put('grBig', big(g));
  put('grSay', !g ? 'Not yet payable. It requires 5 years with one employer, or 1 year on a fixed-term contract.' : `After ${years} ${years === 1 ? 'year' : 'years'} with one employer.`);
  const pn = m.pension ? pensionMonth({ wagesMonth: wages, years }) : 0;
  put('pnBig', pn ? `${inr(pn)} a month` : '₹0');
  put('pnSay', pn ? 'Payable for life from age 58.' : m.pension ? `Not yet eligible. It requires 10 years of service, ${10 - years} more than entered.` : 'Not applicable without PF.');
};

/* Tax regimes needs the year's pay and basic pay. */
const showTax = () => {
  const taxed = parseRupees($('payTax').value) ?? 0, ok = taxed > 0 && taxed <= 10000000;
  show('taxOut', ok); show('taxAsk', !ok);
  if (!ok) {
    put('taxA', 'New or old'); put('taxB', 'tax regime?');
    put('taxSay', 'Income tax is calculated on annual pay, not on CTC. Under the new regime, no tax is payable on salary up to ₹12.75 lakh.');
    put('taxAsk', taxed ? 'This calculator covers annual pay up to ₹1 crore.' : 'Enter your annual pay to compare both regimes.');
    return;
  }
  const basicYear = num('basicTax') * 12 || taxed / 2, mine = o && Math.round(o.payYear) === Math.round(taxed);   // still the pay from the In-hand salary page
  const pay = { taxed: taxed + (mine ? o.perk : 0), basicYear, nps: mine ? o.nps : 0, profTax: profTax($('state').value, (mine ? o.fixed : taxed) / 12).year,
    pfOwn: mine ? o.pfOwn : wagesOf({ payMonth: taxed / 12, basicMonth: basicYear / 12, pf: chosen('pf') }).pf.own * 12 };
  const r = regimes({ ...pay, rentMonth: num('rent'), bigCity: $('bigCity').checked, save80C: num('save80C'), health: num('health'), parents: num('parents'), allowances: num('allow'), homeLoan: num('homeLoan'), ownNps: num('ownNps') }), t = r.newTax;
  put('taxA', t ? `Estimated tax on ${big(taxed)}:` : `On annual pay of ${big(taxed)},`); put('taxB', t ? `${big(t)} a year` : 'no tax is payable');
  put('taxSay', t ? `This is ${(t / taxed * 100).toFixed(1)}% of annual pay under the new regime. The choice of regime and employer NPS can reduce it.`
    : 'Under the new regime, no tax is payable on salary up to ₹12.75 lakh. Tax-saving policies and schemes offer no further benefit.');
  put('tNew', inr(t)); put('tOld', inr(r.oldTax));
  const top = Math.max(t, r.oldTax, 1);
  $('barNew').style.width = t / top * 100 + '%'; $('barOld').style.width = r.oldTax / top * 100 + '%';
  $('rowNew').classList.toggle('dim', t > r.oldTax); $('rowOld').classList.toggle('dim', r.oldTax > t);
  const need = breakEven(taxed), n = companyNps(pay);
  put('verdict', t === r.oldTax ? 'Both regimes result in the same tax, so the default new regime is sufficient.' : `The ${r.better} regime saves ${inr(r.saving)}.`);
  put('verdictMore', need === null ? 'No tax is payable under the new regime at this pay, so the old regime offers no advantage.'
    : `The old regime is better only if deductions and exemptions exceed about ${big(need)}. Yours total ${big(r.deductions)}.`);
  show('nps', t);
  put('nps', pay.nps ? `Your employer contributes ${big(pay.nps)} a year to NPS. It is exempt up to 14% of basic pay under the new regime and 10% under the old.` : `If your employer moves 14% of basic pay, ${big(n.amount)} a year, to NPS, tax under the new regime falls by about ${inr(n.saved)}. The amount is locked in until retirement.`);
};

const showForm = () => {
  const flags = {};
  for (const k of ['shares', 'foreign', 'bigIncome', 'houses', 'director', 'esopWait', 'losses', 'winnings', 'nri', 'business', 'presumptive']) flags[k] = $('f-' + k).checked;
  show('subRow', flags.business);
  const name = itrForm(flags), f = FORMS[name];
  put('formName', name); put('formSay', f.say); put('formBy', `Due by ${f.by}`);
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
  for (const [id, v] of Object.entries({ ctcIn: plain(EXAMPLE.ctc), payIn: plain(EXAMPLE.fixed), basicOpt: '', bonus: plain(EXAMPLE.bonus), joining: '', stocks: '', npsIn: '', benefits: '' })) $(id).value = v;
  $('kFixed').checked = $('uYear').checked = example = true;
  tell(); $('answer').scrollIntoView({ block: 'start', behavior: 'smooth' });
});

/* Menu and pages. The site opens on the intro. The word after # in the address picks the page, and what was typed carries over. Links to the nine older pages still work. */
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
  if (page.dataset.page === 'start') playIntro(0); else stopIntro();
  countVisit(page.dataset.page);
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
$('state').insertAdjacentHTML('beforeend', Object.entries(PROF_TAX).map(([key, s]) => `<option value="${key}">${key === 'XX' ? 'Another state that levies it' : s.name}</option>`).join(''));
tell(); showForm(); showParts();
