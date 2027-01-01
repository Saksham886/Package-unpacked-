/* The sums behind the page. Every rule below is for income earned
   from 1 April 2026 to 31 March 2027. Amounts are rupees a year
   unless the name ends in Month. */
const RULES = {
  wageShare: 0.5,          // at least half of total pay counts as wages, since 21 November 2025
  pfRate: 0.12,            // each side, on wages
  pfPayLimit: 25000,       // a month, since 17 September 2026 (it was 15,000)
  pensionRate: 0.0833,     // taken out of the company's 12%
  pfInterest: 0.0825,      // latest declared rate
  esi: { payLimit: 21000, own: 0.0075, company: 0.0325 },   // wages a month
  bonusPayLimit: 21000,    // wages a month, for the yearly bonus the law requires
  gratuityDays: 15 / 26,   // of a month's wages for each year
  gratuityYears: 5,
  fixedTermYears: 1,
  gratuityMax: 2000000,
  pensionYears: 10,
  cess: 0.04,
  surcharge: { above: 5000000, rate: 0.10 },   // up to 1 crore, which is as far as this page goes
  newRegime: {
    standard: 75000, rebateUpTo: 1200000,
    slabs: [[400000, 0], [800000, 0.05], [1200000, 0.10], [1600000, 0.15], [2000000, 0.20], [2400000, 0.25], [Infinity, 0.30]],
  },
  oldRegime: {
    standard: 50000, rebateUpTo: 500000,
    slabs: [[250000, 0], [500000, 0.05], [1000000, 0.20], [Infinity, 0.30]],
  },
  caps: { save80C: 150000, health: 25000, parents: 50000, homeLoan: 200000, ownNps: 50000 },
  companyNps: { new: 0.14, old: 0.10 },   // of basic pay, tax-free
  retireLimit: 750000,     // company PF and NPS together in a year. The rest is taxed.
};

/* State professional tax for a year, from the pay for a month. States marked most have
   smaller steps we don't know, so the top rate is used once any tax applies. */
const PROF_TAX = {
  MH: { name: 'Maharashtra', year: m => m <= 7500 ? 0 : m <= 10000 ? 2100 : 2500 },
  KA: { name: 'Karnataka', year: m => m < 25000 ? 0 : 2500 },
  TN: { name: 'Tamil Nadu', year: m => 2 * ([[21000, 0], [30000, 180], [45000, 425], [60000, 930], [75000, 1025]].find(([upTo]) => m * 6 <= upTo) ?? [0, 1250])[1] },
  TG: { name: 'Telangana', year: m => 12 * (m <= 15000 ? 0 : m <= 20000 ? 150 : 200) },
  AP: { name: 'Andhra Pradesh', year: m => 12 * (m <= 15000 ? 0 : m <= 20000 ? 150 : 200) },
  WB: { name: 'West Bengal', year: m => 12 * (m <= 10000 ? 0 : m <= 15000 ? 110 : m <= 25000 ? 130 : m <= 40000 ? 150 : 200) },
  GJ: { name: 'Gujarat', year: m => m <= 12000 ? 0 : 2400 },
  KL: { name: 'Kerala', year: m => m * 6 < 12000 ? 0 : 2500, most: true },
  MP: { name: 'Madhya Pradesh', year: m => m * 12 <= 225000 ? 0 : 2500, most: true },
  BR: { name: 'Bihar', year: m => m * 12 <= 300000 ? 0 : 2500, most: true },
  JH: { name: 'Jharkhand', year: m => m * 12 <= 300000 ? 0 : 2500, most: true },
  AS: { name: 'Assam', year: m => m <= 15000 ? 0 : 2496, most: true },
  PB: { name: 'Punjab', year: m => m * 12 <= 250000 ? 0 : 2400, most: true },
  XX: { name: 'your state', year: () => 2500, most: true },
};
function profTax(state, payMonth) {
  const s = PROF_TAX[state], year = s ? s.year(payMonth) : 0;
  return { year, most: !!(s && s.most && year) };
}

function slabTax(income, slabs) {
  let tax = 0, from = 0;
  for (const [upTo, rate] of slabs) {
    if (income > from) tax += (Math.min(income, upTo) - from) * rate;
    from = upTo;
  }
  return tax;
}

/* Above 50 lakh a surcharge is added, but never more than the income above 50 lakh. Cess goes on top. */
function withSurcharge(income, slabs) {
  const { above, rate } = RULES.surcharge, tax = slabTax(income, slabs);
  const total = income > above ? Math.min(tax * (1 + rate), slabTax(above, slabs) + income - above) : tax;
  return total * (1 + RULES.cess);
}

/* Both take income after the standard deduction. */
function newTax(income) {
  const { slabs, rebateUpTo } = RULES.newRegime;
  if (income <= rebateUpTo) return 0;
  // Just over the tax-free limit, tax can't be more than the income above it.
  return Math.min(withSurcharge(income, slabs), (income - rebateUpTo) * (1 + RULES.cess));
}
function oldTax(income) {
  const { slabs, rebateUpTo } = RULES.oldRegime;
  return income <= rebateUpTo ? 0 : withSurcharge(income, slabs);
}

/* PF for one month. The legal part is on wages up to the limit. A company that uses all of
   the basic pay can't go below that. Payslips show whole rupees. */
function pfMonth(basicMonth, pf = 'limit', wagesMonth = basicMonth) {
  const legal = Math.min(wagesMonth, RULES.pfPayLimit);
  const pay = pf === 'none' ? 0 : pf === 'full' ? Math.max(basicMonth, legal) : legal;
  const own = Math.round(pay * RULES.pfRate), pension = Math.round(Math.min(pay, RULES.pfPayLimit) * RULES.pensionRate);
  return { own, company: own, pension, saved: own - pension };
}

/* ESI for one month, rounded up to the next rupee. */
function esiMonth(wagesMonth) {
  const { payLimit, own, company } = RULES.esi, part = rate => wagesMonth > payLimit ? 0 : Math.ceil(wagesMonth * rate - 1e-6);
  return { own: part(own), company: part(company) };
}

/* Wages: basic pay, or half of total pay if that's more. Total pay is what you're paid plus the
   company's PF and NPS. PF depends on wages and wages on PF, so this settles in a few rounds. */
function wagesOf({ payMonth, basicMonth = 0, npsMonth = 0, pf = 'limit' }) {
  const wages = settle(basicMonth, w => Math.max(basicMonth, (payMonth + pfMonth(basicMonth, pf, w).company + npsMonth) * RULES.wageShare));
  return { wages, pf: pfMonth(basicMonth, pf, wages), esi: esiMonth(wages) };
}
function settle(value, next) {
  for (let i = 0; i < 60; i++) {
    const n = next(value);
    if (Math.abs(n - value) < 0.005) return n;
    value = n;
  }
  return value;
}

/* Works out an offer from what the letter shows. CTC alone is never enough:
   know says whether the letter gives the fixed pay or the basic pay.
   fixed, basic and the other parts are for a year. */
function offer({ ctc, know, fixed = 0, basic = 0, bonus = 0, joining = 0, stocks = 0, benefits = 0, nps = 0, pf = 'limit', pfInFixed = false, state = '', noEsi = false }) {
  if (know === 'fixed' && fixed > ctc) return { problem: 'fixedTooBig' };
  if (know === 'fixed' && basic > fixed) return { problem: 'basicTooBig' };
  const guessed = know === 'fixed' && !basic, basicYear = guessed ? fixed / 2 : basic;
  const rest = ctc - bonus - joining - stocks - benefits - nps;
  const on = paidYear => {                        // what the company adds for a given pay
    const w = wagesOf({ payMonth: paidYear / 12, basicMonth: basicYear / 12, npsMonth: nps / 12, pf });
    return { wages: w.wages, pf: w.pf, company: w.pf.company * 12, gratuity: w.wages * RULES.gratuityDays, esi: noEsi ? { own: 0, company: 0 } : w.esi };
  };
  let paid, add, gratuity, esiCompany = 0, unexplained = 0, pfInside = pfInFixed;
  if (know === 'basic') {
    // Fixed pay is what's left. Some letters leave gratuity out of the CTC.
    const left = (grat, esi) => settle(rest, p => { const a = on(p); return rest - a.company - (grat ? a.gratuity : 0) - (esi ? a.esi.company * 12 : 0); });
    let grat = true;
    paid = left(true, false);
    if (paid < basicYear) { grat = false; paid = left(false, false); }
    if (paid < basicYear) return { problem: 'over', over: basicYear - paid };
    if (on(paid).esi.company) { const less = left(grat, true); if (less >= basicYear) { paid = less; esiCompany = on(paid).esi.company * 12; } }
    add = on(paid);
    gratuity = grat ? add.gratuity : 0;
    paid = rest - add.company - gratuity - esiCompany;   // PF and ESI are in whole rupees, so add up once more
  } else {
    // Letters differ on whether company PF sits inside the fixed pay and whether gratuity is in the CTC. Use the first reading that fits.
    const fit = [[pfInFixed, true], [pfInFixed, false], [true, true], [true, false]].map(([inside, grat]) => {
      const a = on(inside ? settle(fixed, v => fixed - on(v).company) : fixed), p = inside ? fixed - a.company : fixed;
      return { inside, p, a, gratuity: grat ? a.gratuity : 0, left: rest - p - a.company - (grat ? a.gratuity : 0) };
    }).find(r => r.left >= -1);
    if (!fit) return { problem: 'over', over: fixed - rest };
    ({ inside: pfInside, p: paid, a: add, gratuity } = fit);
    if (fit.left >= add.esi.company * 12) esiCompany = add.esi.company * 12;
    unexplained = Math.max(0, fit.left - esiCompany);
  }
  // Company NPS is tax-free up to a share of basic pay, and company PF and NPS together up to a yearly limit.
  const npsFree = Math.min(nps, RULES.companyNps.new * basicYear);
  const perk = Math.max(0, add.company + npsFree - RULES.retireLimit), extra = nps - npsFree + perk;
  // Each month's tax is on the fixed pay. Bonus, joining bonus and stocks are taxed when they come.
  const payYear = paid + bonus + joining + stocks, taxed = payYear + extra, { standard } = RULES.newRegime;
  const tax = newTax(paid + extra - standard), taxYear = newTax(taxed - standard);
  const pt = profTax(state, paid / 12), pfOwn = add.pf.own * 12, esiOwn = add.esi.own * 12;
  const inHandYear = paid - pfOwn - esiOwn - tax - pt.year;
  return {
    ctc, fixed: paid, basic: basicYear, guessed, pfAssumedInside: pfInside && !pfInFixed,
    wages: add.wages * 12, lowBasic: !guessed && basicYear < paid / 2 - 1, legalBonus: add.wages <= RULES.bonusPayLimit,
    pfOwn, pfCompany: add.company, pension: add.pf.pension * 12, pfCompanySaved: add.pf.saved * 12, esiOwn, esiCompany, gratuity,
    bonus, joining, stocks, benefits, nps, perk, unexplained,
    tax, taxed, taxYear, payYear, profTax: pt.year, profTaxMost: pt.most, inHandYear, inHandMonth: inHandYear / 12,
    keptYear: payYear - taxYear - pfOwn - esiOwn - pt.year,   // the first year with every bonus and share, after tax
  };
}

/* Two offers side by side. Each figure says how much more the second gives than the first:
   in the bank each month, over the whole first year, and in CTC. sure is false when the offer that's
   behind over the first year has enough unexplained money in its CTC to catch up. */
function compareOffers(a, b) {
  const firstYear = b.keptYear - a.keptYear, behind = firstYear > 0 ? a : b;
  const sure = behind.unexplained <= Math.abs(firstYear) || Math.abs(a.unexplained - b.unexplained) < 1;
  return { month: b.inHandMonth - a.inHandMonth, firstYear, ctc: b.ctc - a.ctc, sure };
}

/* An example where everything adds up to the CTC. Fixed pay is what the other parts leave. If it's given, what's left is shares. */
function exampleOffer({ ctc, fixed = 0, basicShare = 0.5, pf = 'limit', ...parts }) {
  const make = (pay, more) => offer({ ctc, know: 'fixed', fixed: pay, basic: pay * basicShare, pf, ...parts, ...more });
  if (fixed) return make(fixed, { stocks: make(fixed).unexplained });
  const others = Object.values(parts).reduce((a, b) => a + b, 0);
  return make(settle((ctc - others) * 0.8, pay => {
    const w = wagesOf({ payMonth: pay / 12, basicMonth: pay * basicShare / 12, pf });
    return ctc - others - w.pf.company * 12 - w.wages * RULES.gratuityDays;
  }));
}

/* HRA paid is taken as the full 50% or 40% of basic pay. */
function hraExempt({ basicYear, rentMonth, bigCity }) {
  const limit = (bigCity ? 0.5 : 0.4) * basicYear;
  return Math.max(0, Math.min(limit, rentMonth * 12 - basicYear * 0.1));
}

/* taxed is the whole year's pay before tax: fixed pay, bonus, joining bonus and stocks.
   allowances are the ones only the old regime lets you claim, such as leave travel and children's. */
function regimes({ taxed, basicYear, pfOwn = 0, profTax = 0, rentMonth = 0, bigCity = false, save80C = 0, health = 0, parents = 0, homeLoan = 0, ownNps = 0, allowances = 0, nps = 0 }) {
  const { caps, companyNps: free } = RULES, over = rate => Math.max(0, nps - rate * basicYear);
  const deductions = profTax
    + hraExempt({ basicYear, rentMonth, bigCity })
    + Math.min(caps.save80C, pfOwn + save80C)
    + Math.min(caps.health, health)
    + Math.min(caps.parents, parents)
    + allowances
    + Math.min(caps.homeLoan, homeLoan)
    + Math.min(caps.ownNps, ownNps);
  const taxNew = newTax(taxed + over(free.new) - RULES.newRegime.standard);
  const taxOld = oldTax(taxed + over(free.old) - RULES.oldRegime.standard - deductions);
  return { deductions, newTax: taxNew, oldTax: taxOld, better: taxNew <= taxOld ? 'new' : 'old', saving: Math.abs(taxNew - taxOld) };
}

/* Deductions needed, on top of the standard one, before the old regime costs no more than the new. */
function breakEven(gross) {
  const target = newTax(gross - RULES.newRegime.standard);
  if (target === 0) return null;
  let low = 0, high = gross;
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (oldTax(gross - RULES.oldRegime.standard - mid) <= target) high = mid; else low = mid;
  }
  return high;
}

function companyNps({ taxed, basicYear }) {
  const amount = basicYear * RULES.companyNps.new, income = taxed - RULES.newRegime.standard;
  return { amount, saved: newTax(income) - newTax(income - amount) };
}

/* Interest is worked out on each month's opening balance and added once a year. */
function pfGrowth({ ownMonth, companyMonth, years, rate = RULES.pfInterest }) {
  const month = ownMonth + companyMonth;
  let total = 0;
  for (let y = 0; y < years; y++) total += 12 * month + (rate / 12) * (12 * total + 66 * month);
  const own = ownMonth * 12 * years, company = companyMonth * 12 * years;
  return { own, company, interest: total - own - company, total };
}

function gratuityDue({ wagesMonth, years, fixedTerm = false }) {
  if (years < (fixedTerm ? RULES.fixedTermYears : RULES.gratuityYears)) return 0;
  return Math.min(RULES.gratuityMax, wagesMonth * RULES.gratuityDays * years);
}

function pensionMonth({ wagesMonth, years }) {
  if (years < RULES.pensionYears) return 0;
  return Math.min(wagesMonth, RULES.pfPayLimit) * years / 70;
}

function itrForm({ business, presumptive, ...other }) {
  const needsMore = ['shares', 'bigIncome', 'houses', 'foreign', 'director', 'nri', 'losses', 'winnings', 'esopWait'].some(k => other[k]);
  if (business) return presumptive && !needsMore ? 'ITR-4' : 'ITR-3';
  return needsMore ? 'ITR-2' : 'ITR-1';
}

const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const lakh = n => n >= 1e7 ? `₹${+(n / 1e7).toFixed(2)} crore` : `₹${+(n / 1e5).toFixed(2)} lakh`;

/* Reads "6,00,000", "6 lakh", "6 LPA" or just "6". */
function parseRupees(text, { shortIsLakh = true } = {}) {
  const m = String(text).toLowerCase().replace(/rs\.?|[₹,\s]/g, '').match(/^(\d+(?:\.\d+)?)(l|lakhs?|lacs?|lpa|cr|crores?)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (/^cr/.test(m[2] || '')) return Math.round(n * 1e7);
  if (m[2] || (shortIsLakh && n < 200)) return Math.round(n * 1e5);
  return Math.round(n);
}

if (typeof module !== 'undefined') module.exports = { RULES, PROF_TAX, profTax, newTax, oldTax, pfMonth, esiMonth, wagesOf, offer, compareOffers, exampleOffer, hraExempt, regimes, breakEven, companyNps, pfGrowth, gratuityDue, pensionMonth, itrForm, inr, lakh, parseRupees };
