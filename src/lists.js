const $ = id => document.getElementById(id);
const put = (id, text) => { $(id).textContent = text; };
const num = id => parseRupees($(id).value, { shortIsLakh: false }) ?? 0;
const big = n => n >= 1e5 ? lakh(n) : inr(n);
const month = n => inr(n / 12);
const plain = n => inr(n).slice(1);
const show = (id, on) => { $(id).hidden = !on; };
const chosen = name => document.querySelector(`[name=${name}]:checked`)?.value;
const fill = el => el.style.setProperty('--p', (el.value - el.min) / (el.max - el.min) * 100 + '%');
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

/* Fixed lists */
const li = html => `<li>${html}</li>`;
const TAGS = { taxed: 'Taxable', part: 'Partly taxable', free: 'Exempt' };
const tag = kind => `<span class="tag ${kind}">${TAGS[kind]}</span>`;
const fillList = (id, rows) => { $(id).innerHTML = rows.join(''); };
const table = (id, rows) => fillList(id, rows.map(([head, ...cells]) => `<tr><th scope="row">${head}</th>${cells.map(c => `<td${c === 'No' ? ' class="no"' : ''}>${c}</td>`).join('')}</tr>`));

/*PAY-PARTS*/
put('partCount', `${PARTS.reduce((n, g) => n + g[3].length, 0)} CTC components`);
fillList('whenPills', [...PARTS, ['all', 'All']].map(([key, name], i) => `<label class="pill"><input type="radio" name="when" id="w-${key}" value="${key}"${i ? '' : ' checked'}>${name}</label>`));
const showParts = () => {
  const old = chosen('regime') === 'old', when = chosen('when');
  fillList('partList', PARTS.filter(g => when === 'all' || g[0] === when).map(([, name, about, rows]) => `<div class="group"><div><h2>${name}</h2><p>${about}</p></div><ul class="card rows">${rows.map(([name, text, a, b = a, newText = '', oldText = newText]) =>
    li(`<b>${name}</b>${tag(old ? b : a)}<small>${text} ${old ? oldText : newText}</small>`)).join('')}</ul></div>`));
};

fillList('cutRows', [
  ['Employee PF', '12% of wages', 'Often limited to wages of ₹25,000, so at most ₹3,000 a month. Credited to your PF account.'],
  ['Employee ESI', '0.75% of wages', 'Applies to wages up to ₹21,000 a month. Covers medical care and sick pay.'],
  ['Professional tax', 'Up to ₹2,500 a year', 'Levied by some states. Select yours under Advanced settings on the In-hand salary page.'],
  ['Income tax (TDS)', 'As per slab', 'Annual tax, deducted in monthly instalments.'],
  ['Labour welfare fund', 'A nominal amount', 'Once or twice a year, in some states.'],
].map(([a, b, c]) => li(`<b>${a}</b><b>${b}</b><small>${c}</small>`)));

fillList('words', [
  ['CTC', 'Cost to company. The total annual cost of employing you.'],
  ['Fixed pay', 'Paid every month, before deductions. Also called base pay or gross salary.'],
  ['Basic pay', 'The core component of fixed pay.'],
  ['In-hand salary', 'Fixed pay less PF, ESI and taxes. Also called take-home or net pay.'],
  ['Retirals', 'Employer PF, NPS and gratuity, payable later.'],
  ['Target CTC', 'Assumes the full payout of variable pay.'],
  ['First-year CTC', 'Includes the joining bonus, so it falls in the second year.'],
  ['CTC with stock', 'Check whether it counts one year of stock or the full grant.'],
].map(([a, b]) => li(`<b>${a}</b><span></span><small>${b}</small>`)));

/* How a CTC splits, as a bar: colour, name, words after the amount, and the amount. */
const KEY = [
  ['var(--m-bank)', 'Fixed pay', 'fixed', o => o.fixed],
  ['var(--m-once)', 'Bonuses', 'in bonuses', o => o.bonus + o.joining],
  ['var(--ink)', 'Stock', 'in stock', o => o.stocks],
  ['var(--m-pf)', 'PF, gratuity and benefits', 'in PF, gratuity and benefits', o => o.pfCompany + o.gratuity + o.nps + o.esiCompany + o.benefits],
  ['repeating-linear-gradient(-45deg,var(--soft) 0 2px,transparent 2px 7px)', 'Not accounted for', 'not accounted for', o => o.unexplained],
];
const bar = (o, most = o.ctc) => `<div class="stack" aria-hidden="true" style="width:${o.ctc / most * 100}%">${KEY.map(([c, , , v]) => v(o) > 1 ? `<i style="background:${c};flex:${v(o) / o.ctc}"></i>` : '').join('')}</div>`;
const legend = (id, offers) => fillList(id, KEY.filter(k => offers.some(o => k[3](o) > 1)).map(([c, name]) => `<span class="sq" style="--c:${c}">${name}</span>`));

/* One CTC of 20 lakh paid in four ways, worked out with the same sums as the In-hand salary page. */
const FOUR = [
  ['Basic pay and allowances', 'IT services and large Indian companies', { bonus: 200000 }],
  ['Basic pay only', 'Small firms, some startups and foreign companies', { basicShare: 1, pf: 'full' }],
  ['Fixed pay with high variable pay', 'Sales, banking and consulting', { bonus: 600000 }],
  ['Base pay, bonuses and RSUs', 'Global product companies', { fixed: 1100000, bonus: 110000, joining: 200000 }],
].map(([name, who, parts]) => ({ name, who, o: exampleOffer({ ctc: 2000000, ...parts }) }));
const hands = FOUR.map(f => f.o.inHandMonth);
put('waysSay', `All four jobs have a CTC of ₹20 lakh. Monthly in-hand salary ranges from ${inr(Math.min(...hands))} to ${inr(Math.max(...hands))}.`);
fillList('ways4', FOUR.map(({ name, who, o }) => `<div><h3>${name}<output>${inr(o.inHandMonth)} a month</output></h3><small>${who}</small>${bar(o)}<small>${KEY.filter(k => k[3](o) > 1).map(k => `${big(k[3](o))} ${k[2]}`).join(', ')}</small></div>`));
legend('waysKey', FOUR.map(f => f.o));

fillList('askHr', [
  'What is my monthly fixed pay before deductions, and how much of it is basic pay?', 'Is employer PF included in fixed pay, or paid in addition to it?',
  'Is PF calculated on ₹25,000 or on full basic pay?', 'What share of variable pay was paid out in the last two years, and when is it paid?',
  'Is variable pay forfeited if I resign before the payment date?', 'Until when can the joining bonus be recovered?',
  'What is the vesting schedule, and does the CTC count one year of stock or the full grant?', 'What is the notice period, and can it be bought out?',
].map((t, i) => `<label class="tick"><input type="checkbox" id="q-${i + 1}"><span>${t}</span></label>`));

/* Tax regimes */
table('cuts', [
  ['Standard deduction', '₹75,000', '₹50,000'],
  ['Employer NPS', 'Up to 14% of basic pay', 'Up to 10% of basic pay'],
  ['PF, PPF, ELSS, life insurance<small class="aka">Section 123, earlier 80C</small>', 'No', 'Up to ₹1.5 lakh'],
  ['House rent allowance (HRA)', 'No', 'Yes, within limits'],
  ["LTA and children's allowances", 'No', 'Yes, within limits'],
  ['Health insurance<small class="aka">Section 126, earlier 80D</small>', 'No', 'Up to ₹25,000, more for parents'],
  ['Home loan interest, self-occupied', 'No', 'Up to ₹2 lakh'],
  ['Own NPS contribution', 'No', '₹50,000 additional'],
  ['Professional tax', 'No', 'Yes'],
]);
const free = ([name, limit, note]) => li(`${name}<output>${limit}</output>${note ? `<small>${note}</small>` : ''}`);
fillList('freeBoth', [
  ['Meal card', '₹200 a meal'],
  ['Phone bills', 'Actual amount'],
  ['Laptop or phone for use', 'No limit', 'While owned by the employer.'],
  ['Gifts and vouchers', 'Below ₹15,000', 'Per year, non-cash. At ₹15,000 or more, the full value is taxable.'],
  ['Employer NPS', '14% of basic pay', '10% under the old regime.'],
  ['Health insurance premium', 'No limit'],
  ['School fees paid by the employer', '₹3,000 a month', 'Per child.'],
  ['Official travel and transfers', 'Actual expenses', 'With records.'],
  ['Transport allowance for certain disabilities', '₹15,000 a month', 'Plus DA, in metro cities. ₹8,000 plus DA elsewhere.'],
].map(free));
fillList('freeOld', [
  ['House rent allowance (HRA)', 'Partly exempt', 'The lowest of HRA received, rent less 10% of basic pay and DA, or 50% of basic pay and DA in eight major cities and 40% elsewhere.'],
  ['Leave travel allowance (LTA)', '2 trips in 4 years', 'Domestic fare only.'],
  ["Children's education allowance", '₹3,000 a month', 'Per child, up to 2.'],
  ["Children's hostel allowance", '₹9,000 a month', 'Per child, up to 2.'],
  ['Uniform, helper or research allowance', 'Actual expenses', 'For official duties.'],
].map(free));
table('shareRows', [
  ['Vesting', 'Market value taxed as salary', 'No tax. Options can be exercised'],
  ['Exercise', 'Not applicable', 'Market value less exercise price, taxed as salary'],
  ['Sale', 'Gain since vesting is taxed', 'Gain since exercise is taxed'],
]);

/* ITR filing */
const FORMS = {
  'ITR-1': { nick: 'Sahaj', say: 'For salary, interest and up to two house properties.', by: '31 July 2027',
    use: 'Salary or pension, interest, up to two house properties, and long-term equity gains up to ₹1.25 lakh. Total income up to ₹50 lakh.' },
  'ITR-2': { say: 'For salary with capital gains, foreign assets or higher income.', by: '31 July 2027',
    use: 'Salary with any capital gains, any number of house properties, foreign assets, or income above ₹50 lakh.' },
  'ITR-3': { say: 'For salary with freelance or business income and full accounts.', by: '31 August 2027',
    use: 'Salary with freelance or business income, with full books of account or futures and options trading.' },
  'ITR-4': { nick: 'Sugam', say: 'For salary with freelance or business income under the presumptive scheme.', by: '31 August 2027',
    use: 'Salary with freelance or business income under the presumptive scheme. Total income up to ₹50 lakh.' },
};
fillList('forms', Object.entries(FORMS).map(([name, f]) => li(`<b>${name}${f.nick ? ` <span style="color:var(--soft);font-weight:500">${f.nick}</span>` : ''}</b><b>By ${f.by.replace(' 2027', '')}</b><small>${f.use}</small>`)));

/*SOURCES*/
