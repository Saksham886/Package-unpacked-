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
const TAGS = { taxed: 'Taxed', part: 'Partly taxed', free: 'Tax-free' };
const tag = kind => `<span class="tag ${kind}">${TAGS[kind]}</span>`;
const fillList = (id, rows) => { $(id).innerHTML = rows.join(''); };
const table = (id, rows) => fillList(id, rows.map(([head, ...cells]) => `<tr><th scope="row">${head}</th>${cells.map(c => `<td${c === 'No' ? ' class="no"' : ''}>${c}</td>`).join('')}</tr>`));

/*PAY-PARTS*/
put('partCount', `${PARTS.reduce((n, g) => n + g[3].length, 0)} parts of a package`);
fillList('whenPills', [...PARTS, ['all', 'All']].map(([key, name], i) => `<label class="pill"><input type="radio" name="when" id="w-${key}" value="${key}"${i ? '' : ' checked'}>${name}</label>`));
const showParts = () => {
  const old = chosen('regime') === 'old', when = chosen('when');
  fillList('partList', PARTS.filter(g => when === 'all' || g[0] === when).map(([, name, about, rows]) => `<div class="group"><div><h2>${name}</h2><p>${about}</p></div><ul class="card rows">${rows.map(([part, word, text, a, b = a, newText = '', oldText = newText]) =>
    li(`<b>${part}</b>${tag(old ? b : a)}<small>${[word && `${word}.`, text, old ? oldText : newText].filter(Boolean).join(' ')}</small>`)).join('')}</ul></div>`));
};

fillList('cutRows', [
  ['Savings in your name', '12% of wages', 'PF. Many companies stop at ₹25,000 of wages, so at most ₹3,000 a month.'],
  ['Medical cover', '0.75% of wages', 'ESI. Only for wages up to ₹21,000 a month. It pays for medical care and sick pay.'],
  ['Small state tax', 'Up to ₹2,500 a year', 'Professional tax. Only some states take it. Pick yours in the settings on the Your salary page.'],
  ['Income tax', 'Depends on your pay', 'TDS. Your tax for the year, spread over the months.'],
  ['Worker fund', 'A small amount', 'Labour welfare fund. Once or twice a year, in some states.'],
].map(([a, b, c]) => li(`<b>${a}</b><b>${b}</b><small>${c}</small>`)));

fillList('words', [
  ['CTC', 'Your package. Everything the company spends on you in a year.'],
  ['Fixed pay, base pay or gross salary', 'The pay that comes every month, before anything is cut.'],
  ['Basic pay', 'The main part of that pay.'],
  ['HRA', 'Help with rent.'],
  ['PF', 'Savings in your name.'],
  ['Gratuity', 'Thank-you money after 5 years.'],
  ['Variable pay', 'A bonus that depends on results.'],
  ['In-hand, or take-home', 'What reaches your bank.'],
  ['Retirals', 'The savings and thank-you money the company adds. All of it comes later.'],
  ['Target CTC', 'Counts the full bonus, even though you may get less.'],
  ['First-year CTC', 'Counts the welcome money, so it drops in the second year.'],
  ['CTC with stocks', 'Check if it counts one year of shares or all four.'],
].map(([a, b]) => li(`<b>${a}</b><span></span><small>${b}</small>`)));

/* How a package splits, as a bar: colour, name, words after the amount, and the amount. */
const KEY = [
  ['var(--m-bank)', 'Paid every month', 'monthly', o => o.fixed],
  ['var(--m-once)', 'Bonuses', 'in bonuses', o => o.bonus + o.joining],
  ['var(--ink)', 'Shares', 'in shares', o => o.stocks],
  ['var(--m-pf)', 'Savings and benefits', 'in savings and benefits', o => o.pfCompany + o.gratuity + o.nps + o.esiCompany + o.benefits],
  ['repeating-linear-gradient(-45deg,var(--soft) 0 2px,transparent 2px 7px)', 'Not explained', 'not explained', o => o.unexplained],
];
const bar = (o, most = o.ctc) => `<div class="stack" aria-hidden="true" style="width:${o.ctc / most * 100}%">${KEY.map(([c, , , v]) => v(o) > 1 ? `<i style="background:${c};flex:${v(o) / o.ctc}"></i>` : '').join('')}</div>`;
const legend = (id, offers) => fillList(id, KEY.filter(k => offers.some(o => k[3](o) > 1)).map(([c, name]) => `<span class="sq" style="--c:${c}">${name}</span>`));

/* One package of 20 lakh paid in four ways, worked out with the same sums as Your salary. */
const FOUR = [
  ['Main pay plus monthly extras', 'Basic pay and allowances. Common in IT services and large Indian companies.', { bonus: 200000 }],
  ['One flat pay, no extras', 'Basic pay only. Small firms, some startups and foreign companies.', { basicShare: 1, pf: 'full' }],
  ['A big part depends on results', 'High variable pay. Sales, banks and consulting.', { bonus: 600000 }],
  ['Smaller pay plus shares', 'Base pay, bonuses and RSUs. Global product companies.', { fixed: 1100000, bonus: 110000, joining: 200000 }],
].map(([name, who, parts]) => ({ name, who, o: exampleOffer({ ctc: 2000000, ...parts }) }));
const hands = FOUR.map(f => f.o.inHandMonth);
put('waysSay', `These four jobs all have a package of ₹20 lakh. What reaches the bank runs from ${inr(Math.min(...hands))} to ${inr(Math.max(...hands))} a month.`);
fillList('ways4', FOUR.map(({ name, who, o }) => `<div><h3>${name}<output>${inr(o.inHandMonth)} a month</output></h3><small>${who}</small>${bar(o)}<small>${KEY.filter(k => k[3](o) > 1).map(k => `${big(k[3](o))} ${k[2]}`).join(', ')}</small></div>`));
legend('waysKey', FOUR.map(f => f.o));

fillList('askHr', [
  'What is my fixed pay each month, before tax, and how much of it is basic pay?', "Is the company's PF inside my fixed pay, or added on top?",
  'Is PF taken on ₹25,000 or on my full basic pay?', 'How much variable pay did people really get in the last two years, and when is it paid?',
  'Do I get the bonus if I resign before the payment date?', 'Until when can you take back the joining bonus?',
  'When do my shares vest, and does the CTC count one year of them or all?', 'How long is the notice period, and can it be bought out?',
].map((t, i) => `<label class="tick"><input type="checkbox" id="q-${i + 1}"><span>${t}</span></label>`));

/* Save tax */
table('cuts', [
  ['Tax-free amount everyone gets<small class="aka">Standard deduction</small>', '₹75,000', '₹50,000'],
  ['Retirement savings your company adds<small class="aka">NPS</small>', 'Up to 14% of basic pay', 'Up to 10% of basic pay'],
  ['Tax-saving investments<small class="aka">PF, PPF, ELSS, life insurance. Section 123, earlier 80C</small>', 'No', 'Up to ₹1.5 lakh'],
  ['Rent you pay<small class="aka">If you get HRA</small>', 'No', 'Yes, within limits'],
  ["Holiday travel and children's allowances", 'No', 'Yes, within limits'],
  ['Health insurance<small class="aka">Section 126, earlier 80D</small>', 'No', 'Up to ₹25,000, more for parents'],
  ['Home loan interest, own home', 'No', 'Up to ₹2 lakh'],
  ['Your own retirement savings<small class="aka">NPS</small>', 'No', '₹50,000 extra'],
  ['Small state tax<small class="aka">Professional tax</small>', 'No', 'Yes'],
]);
const free = ([name, limit, note]) => li(`${name}<output>${limit}</output>${note ? `<small>${note}</small>` : ''}`);
fillList('freeBoth', [
  ['Meal card', '₹200 a meal'],
  ['Phone bills', 'The actual bill'],
  ['Laptop or phone to use', 'No limit', 'While the company owns it.'],
  ['Gifts and vouchers', 'Below ₹15,000', 'In a year, and not cash. At ₹15,000 or more, all of it is taxed.'],
  ['Retirement savings the company adds', '14% of basic pay', 'NPS. 10% in the old system.'],
  ['Health insurance premium', 'No limit'],
  ['School fees the company pays', '₹3,000 a month', 'For each child.'],
  ['Work travel and job transfers', 'What you spend', 'With records.'],
  ['Transport allowance for some disabilities', '₹15,000 a month', 'Plus DA, in metro cities. ₹8,000 plus DA elsewhere.'],
].map(free));
fillList('freeOld', [
  ['Help with rent', 'A part of it', 'HRA. The lowest of three: the HRA you get, rent minus 10% of basic pay and DA, or 50% of basic pay and DA in eight big cities and 40% elsewhere.'],
  ['Holiday travel money', '2 trips in 4 years', 'LTA. The fare inside India.'],
  ["Children's education", '₹3,000 a month', 'For each child, up to 2.'],
  ["Children's hostel", '₹9,000 a month', 'For each child, up to 2.'],
  ['Uniform, helper or research', 'What you spend', 'For the job.'],
].map(free));
table('shareRows', [
  ['They become yours<small class="aka">They vest</small>', 'Taxed as salary on the full market value', 'No tax. You can now buy them'],
  ['You buy them', 'Nothing to buy', 'Taxed as salary on market value minus your price'],
  ['You sell them', 'Taxed on the rise since they became yours', 'Taxed on the rise since you bought'],
]);

/* Tax form (ITR) */
const FORMS = {
  'ITR-1': { nick: 'Sahaj', say: 'The shortest form, for salary, interest and up to two houses.', by: '31 July 2027',
    use: 'Salary or pension, interest, up to two houses, and long-term share gains up to ₹1.25 lakh. Total income up to ₹50 lakh.' },
  'ITR-2': { say: "For salary plus anything the short form can't take, such as share sales or foreign stock.", by: '31 July 2027',
    use: 'Salary with any capital gains, any number of houses, foreign assets, or income above ₹50 lakh.' },
  'ITR-3': { say: 'For salary plus freelance or business income with full accounts.', by: '31 August 2027',
    use: 'Salary with freelance or business income, when you keep full accounts or trade in futures and options.' },
  'ITR-4': { nick: 'Sugam', say: 'For salary plus freelance or business income on the simple scheme.', by: '31 August 2027',
    use: 'Salary with freelance or business income on the simple scheme, where a fixed share counts as profit. Total income up to ₹50 lakh.' },
};
fillList('forms', Object.entries(FORMS).map(([name, f]) => li(`<b>${name}${f.nick ? ` <span style="color:var(--soft);font-weight:500">${f.nick}</span>` : ''}</b><b>By ${f.by.replace(' 2027', '')}</b><small>${f.use}</small>`)));

/*SOURCES*/
