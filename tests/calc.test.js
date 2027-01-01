const test = require('node:test');
const assert = require('node:assert/strict');
const c = require('../src/calc.js');

const near = (got, want, by = 1) =>
  assert.ok(Math.abs(got - want) <= by, `got ${got}, want ${want}`);

/* Income tax, new regime. Input is income after the standard deduction. */
test('new regime: a salary of 12.75 lakh owes nothing', () => {
  assert.equal(c.newTax(1275000 - 75000), 0);
});
test('new regime: just over the limit, tax is held to the extra income plus cess', () => {
  near(c.newTax(1210000), 10400);
});
test('new regime: 15 lakh salary matches the published worked example', () => {
  near(c.newTax(1500000 - 75000), 97500);
});
test('new regime: 30% applies only above 24 lakh', () => {
  near(c.newTax(2400000), 312000);
  near(c.newTax(2500000), 312000 + 31200);
});

/* Income tax, old regime. */
test('old regime: 5 lakh owes nothing, one rupee more does', () => {
  assert.equal(c.oldTax(500000), 0);
  assert.ok(c.oldTax(500001) > 12500);
});
test('old regime: 7 lakh matches the published worked example', () => {
  near(c.oldTax(700000), 54600);
});
test('old regime: 30% applies above 10 lakh', () => {
  near(c.oldTax(1200000), (12500 + 100000 + 60000) * 1.04);
});

/* Very high incomes: 10% surcharge above 50 lakh, with relief just over the line. */
test('surcharge: 60 lakh pays 10% extra in both regimes', () => {
  near(c.newTax(6000000), 1380000 * 1.1 * 1.04);
  near(c.oldTax(6000000), 1612500 * 1.1 * 1.04);
});
test('surcharge: just over 50 lakh, the extra tax never beats the extra income', () => {
  near(c.newTax(5100000), (1080000 + 100000) * 1.04);
  near(c.newTax(5000000), 1080000 * 1.04);
});

/* PF for a month. */
test('PF: counted on basic pay up to 25,000, unless the company uses all of it', () => {
  assert.deepEqual(c.pfMonth(25000, 'limit'), { own: 3000, company: 3000, pension: 2083, saved: 917 });
  assert.equal(c.pfMonth(58333, 'limit').own, 3000);
  assert.deepEqual(c.pfMonth(75000, 'full'), { own: 9000, company: 9000, pension: 2083, saved: 6917 });
  assert.equal(c.pfMonth(75000, 'none').own, 0);
});

/* "Wages": since 21 November 2025 at least half of total pay counts for PF, ESI and gratuity. */
test('wages: published example, 60,000 a month with 21,000 basic counts as 31,500', () => {
  const w = c.wagesOf({ payMonth: 60000, basicMonth: 21000 });
  near(w.wages, 31500); assert.equal(w.pf.own, 3000);
});
test('wages: published example, 38,000 a month with 10,000 basic counts as about 20,213', () => {
  near(c.wagesOf({ payMonth: 38000, basicMonth: 10000 }).wages, 20213);
});
test('wages: a basic pay above half is used as it is', () => {
  assert.equal(c.wagesOf({ payMonth: 60000, basicMonth: 40000 }).wages, 40000);
  assert.equal(c.wagesOf({ payMonth: 0, basicMonth: 40000 }).wages, 40000);
});
test('wages: company NPS is part of total pay, and without PF it is half of the pay', () => {
  near(c.wagesOf({ payMonth: 60000, basicMonth: 18000, npsMonth: 2000 }).wages, 32500);
  near(c.wagesOf({ payMonth: 60000, basicMonth: 18000, pf: 'none' }).wages, 30000);
});
test('PF on a low basic pay follows the wages, never below the legal part', () => {
  const w = c.wagesOf({ payMonth: 30000, basicMonth: 9000 });
  near(w.wages, 30000 / 1.88); near(w.pf.own, 30000 / 1.88 * 0.12);
  assert.equal(c.wagesOf({ payMonth: 80000, basicMonth: 14000, pf: 'full' }).pf.own, 3000);
  assert.equal(c.wagesOf({ payMonth: 80000, basicMonth: 50000, pf: 'full' }).pf.own, 6000);
});
test('ESI: published example on wages of 20,000, and none above 21,000', () => {
  assert.deepEqual(c.esiMonth(20000), { own: 150, company: 650 });
  assert.deepEqual(c.esiMonth(21000), { own: 158, company: 683 });
  assert.deepEqual(c.esiMonth(21001), { own: 0, company: 0 });
});
test('professional tax: the yearly amount follows the state and the pay', () => {
  const y = (s, m) => c.profTax(s, m).year;
  assert.deepEqual([y('MH', 7500), y('MH', 9000), y('MH', 60000)], [0, 2100, 2500]);
  assert.deepEqual([y('KA', 24999), y('KA', 25000)], [0, 2500]);
  assert.deepEqual([y('TG', 15000), y('TG', 18000), y('TG', 40000)], [0, 1800, 2400]);
  assert.deepEqual([y('AP', 18000), y('AP', 30000)], [1800, 2400]);
  assert.deepEqual([y('TN', 3500), y('TN', 12000), y('TN', 50000)], [0, 2050, 2500]);
  assert.deepEqual([y('WB', 10000), y('WB', 14000), y('WB', 20000), y('WB', 30000), y('WB', 50000)], [0, 1320, 1560, 1800, 2400]);
  assert.deepEqual([y('GJ', 12000), y('GJ', 20000)], [0, 2400]);
  assert.deepEqual([y('', 50000), y('BR', 20000), y('BR', 90000)], [0, 0, 2500]);
  assert.equal(c.profTax('BR', 90000).most, true); assert.equal(c.profTax('MH', 60000).most, false);
});

/* An offer, worked out from the fixed or basic pay in the letter. */
const HALF = 15 / 26 / 12;                     // a year's gratuity as a share of a year's wages
const BIG = { ctc: 3600000, know: 'fixed', fixed: 1400000 };
test('CTC 36 lakh with base pay 14 lakh: the month comes from the 14 lakh', () => {
  const o = c.offer(BIG);
  near(o.fixed / 12, 116667);
  near(o.tax, 81900);
  near(o.inHandMonth, 106842);
  assert.equal(o.guessed, true);
  near(o.basic, 700000);
});
test('the same base pay gives the same month whatever the CTC says', () => {
  near(c.offer({ ...BIG, ctc: 2000000 }).inHandMonth, c.offer(BIG).inHandMonth, 0.01);
});
test('what the letter does not explain is shown, and shrinks as parts are filled in', () => {
  near(c.offer(BIG).unexplained, 3600000 - 1400000 - 36000 - 718000 * HALF);
  near(c.offer({ ...BIG, bonus: 200000, joining: 300000, stocks: 1500000 }).unexplained, c.offer(BIG).unexplained - 2000000);
});
test('bonus and stocks do not change the monthly pay, but the year is taxed on them', () => {
  const o = c.offer({ ...BIG, bonus: 200000, joining: 300000, stocks: 1500000, benefits: 50000 });
  near(o.inHandMonth, 106842);
  near(o.taxed, 3400000);
  near(o.taxYear, 600600);
});
test('a basic pay from the letter is used as given', () => {
  const o = c.offer({ ctc: 600000, know: 'fixed', fixed: 549577, basic: 300000 });
  assert.equal(o.guessed, false);
  near(o.inHandMonth, 42798);
});
test('knowing only basic pay: fixed pay is what is left after the other parts', () => {
  const o = c.offer({ ctc: 1200000, know: 'basic', basic: 500000, bonus: 100000 });
  const wages = 1100000 / (2 + HALF);          // half of what is left once gratuity is taken out
  near(o.wages, wages); near(o.fixed, 1100000 - 36000 - wages * HALF);
  assert.equal(o.guessed, false);
  assert.equal(o.unexplained, 0);
});
test('fixed pay that already holds the company PF', () => {
  const o = c.offer({ ...BIG, pfInFixed: true });
  near(o.fixed, 1400000 - 36000);
  assert.equal(o.pfAssumedInside, false);
});
test('when fixed pay equals the CTC, company PF must be inside it and gratuity outside', () => {
  const o = c.offer({ ctc: 1400000, know: 'fixed', fixed: 1400000 });
  near(o.fixed, 1364000);
  assert.equal(o.pfAssumedInside, true);
  assert.equal(o.gratuity, 0);
  near(o.unexplained, 0);
});
test('a low basic pay: gratuity counts half of the pay, and the month stays the same', () => {
  const low = c.offer({ ...BIG, basic: 400000 }), half = c.offer(BIG);
  near(low.wages, 718000); near(low.gratuity, 718000 * HALF); assert.equal(low.lowBasic, true);
  near(low.inHandMonth, half.inHandMonth, 0.01); assert.equal(half.lowBasic, false);
});
test('small pay: PF and ESI are cut on the wages, and a yearly bonus is due by law', () => {
  const o = c.offer({ ctc: 420000, know: 'fixed', fixed: 360000, basic: 108000 }), w = 30000 / 1.88;
  near(o.wages / 12, w); near(o.pfOwn / 12, w * 0.12); near(o.esiOwn / 12, w * 0.0075);
  near(o.esiCompany / 12, w * 0.0325); assert.equal(o.legalBonus, true);
  near(o.inHandMonth, 30000 - o.pfOwn / 12 - o.esiOwn / 12);
  assert.equal(c.offer({ ctc: 420000, know: 'fixed', fixed: 360000, basic: 108000, noEsi: true }).esiOwn, 0);
  assert.equal(c.offer(BIG).legalBonus, false);
});
test('professional tax in an offer comes from the state', () => {
  near(c.offer({ ...BIG, state: 'KA' }).inHandYear, c.offer(BIG).inHandYear - 2500);
  assert.equal(c.offer({ ...BIG, state: 'TG' }).profTax, 2400);
});
test('company NPS: in the CTC, not in the month, and tax-free up to 14% of basic pay', () => {
  const o = c.offer({ ctc: 2000000, know: 'fixed', fixed: 1500000, basic: 750000, nps: 105000 });
  near(o.taxed, 1500000); near(o.inHandMonth, c.offer({ ctc: 2000000, know: 'fixed', fixed: 1500000, basic: 750000 }).inHandMonth);
  near(c.offer({ ctc: 2000000, know: 'fixed', fixed: 1500000, basic: 750000, nps: 150000 }).taxed, 1545000);
});
test('company PF and NPS above 7.5 lakh a year are taxed', () => {
  const o = c.offer({ ctc: 10000000, know: 'fixed', fixed: 8000000, basic: 6000000, nps: 500000, pf: 'full' });
  near(o.pfCompany, 720000); near(o.taxed, 8000000 + 720000 + 500000 - 750000);
});
test('every rupee of the CTC lands somewhere', () => {
  const same = o => near(o.inHandYear + o.tax + o.profTax + o.pfOwn + o.esiOwn + o.pfCompany + o.esiCompany + o.gratuity + o.nps + o.bonus + o.joining + o.stocks + o.benefits + o.unexplained, o.ctc, 1);
  for (const pf of ['limit', 'full', 'none']) for (const state of ['', 'MH', 'TN']) for (const pfInFixed of [true, false]) {
    same(c.offer({ ...BIG, pf, state, pfInFixed, bonus: 200000, joining: 300000, stocks: 1200000, benefits: 40000, nps: 90000 }));
    same(c.offer({ ctc: 900000, know: 'basic', basic: 360000, bonus: 60000, pf, state }));
    same(c.offer({ ctc: 800000, know: 'fixed', fixed: 780000, pf, state, pfInFixed }));
    same(c.offer({ ctc: 300000, know: 'basic', basic: 100000, pf, state }));
    same(c.offer({ ctc: 330000, know: 'fixed', fixed: 290000, basic: 90000, pf, state, pfInFixed }));
  }
});
test('figures that cannot be true are refused', () => {
  assert.equal(c.offer({ ctc: 1000000, know: 'fixed', fixed: 1200000 }).problem, 'fixedTooBig');
  assert.equal(c.offer({ ctc: 2000000, know: 'fixed', fixed: 1200000, basic: 1300000 }).problem, 'basicTooBig');
  const over = c.offer({ ctc: 2000000, know: 'fixed', fixed: 1400000, stocks: 900000 });
  assert.equal(over.problem, 'over'); near(over.over, 300000);
  assert.equal(c.offer({ ctc: 1000000, know: 'basic', basic: 600000, stocks: 700000 }).problem, 'over');
});

test('example offers add up to their CTC', () => {
  const o = c.exampleOffer({ ctc: 2000000, bonus: 200000 });
  near(o.fixed + o.bonus + o.pfCompany + o.gratuity, 2000000, 2); near(o.inHandMonth, 129269, 2);
  near(c.exampleOffer({ ctc: 2000000, basicShare: 1, pf: 'full' }).inHandMonth, 114518, 2);
  const r = c.exampleOffer({ ctc: 2000000, fixed: 1100000, bonus: 110000, joining: 200000 });
  near(r.stocks, 526692, 2); near(r.inHandMonth, 88667); assert.ok(r.unexplained < 1);
});

/* Saving tax. Works from the pay that is taxed in the year, and basic pay. */
test('HRA: the smallest of the three limits counts', () => {
  near(c.hraExempt({ basicYear: 600000, rentMonth: 20000, bigCity: true }), 180000);
  near(c.hraExempt({ basicYear: 600000, rentMonth: 60000, bigCity: false }), 240000);
  assert.equal(c.hraExempt({ basicYear: 600000, rentMonth: 4000, bigCity: true }), 0);
});
test('at 6 lakh of pay the new regime owes nothing, so there is nothing to save', () => {
  const r = c.regimes({ taxed: 600000, basicYear: 300000, pfOwn: 36000 });
  assert.equal(r.newTax, 0);
  assert.equal(r.better, 'new');
});
test('old regime deductions are capped', () => {
  const r = c.regimes({ taxed: 2000000, basicYear: 1000000, pfOwn: 36000, save80C: 900000, health: 90000, homeLoan: 900000, ownNps: 90000 });
  near(r.deductions, 150000 + 25000 + 200000 + 50000);
});
test('old regime: parents\u2019 insurance and travel or children\u2019s allowances count too', () => {
  const base = { taxed: 2000000, basicYear: 1000000, pfOwn: 36000 };
  near(c.regimes({ ...base, parents: 90000, allowances: 40000 }).deductions, 36000 + 50000 + 40000);
  near(c.regimes({ ...base, parents: 90000, allowances: 40000 }).newTax, c.regimes(base).newTax);
});
test('company NPS is free up to 14% of basic pay in the new regime and 10% in the old', () => {
  const base = { taxed: 2000000, basicYear: 1000000 }, r = c.regimes({ ...base, nps: 140000 });
  near(r.newTax, c.regimes(base).newTax); near(r.oldTax, c.oldTax(2000000 + 40000 - 50000));
});
test('heavy deductions make the old regime win', () => {
  const r = c.regimes({ taxed: 2300000, basicYear: 1200000, pfOwn: 36000, rentMonth: 60000, bigCity: true, save80C: 150000, health: 25000, homeLoan: 200000, ownNps: 50000 });
  assert.equal(r.better, 'old');
  near(r.saving, r.newTax - r.oldTax);
});
test('break-even: at that level of deductions both regimes cost the same', () => {
  const gross = 1800000;
  const d = c.breakEven(gross);
  near(c.oldTax(gross - 50000 - d), c.newTax(gross - 75000), 5);
  assert.equal(c.breakEven(1000000), null);
});
test('company NPS: 14% of basic comes off taxable income in the new regime', () => {
  const n = c.companyNps({ taxed: 1800000, basicYear: 900000 });
  near(n.amount, 126000);
  near(n.saved, c.newTax(1725000) - c.newTax(1725000 - 126000));
});

/* Money that comes later. */
test('PF: one year of deposits earns interest from the month after each deposit', () => {
  const p = c.pfGrowth({ ownMonth: 3000, companyMonth: 917.5, years: 1 });
  near(p.own, 36000);
  near(p.company, 11010);
  near(p.interest, (0.0825 / 12) * 66 * 3917.5);
  near(p.total, p.own + p.company + p.interest);
});
test('PF: interest compounds over the years', () => {
  const p = c.pfGrowth({ ownMonth: 1000, companyMonth: 0, years: 2 });
  const y1 = 12000 + (0.0825 / 12) * 66000;
  near(p.total, y1 * 1.0825 + 12000 + (0.0825 / 12) * 66000);
});
test('gratuity: matches the published example and needs five years', () => {
  near(c.gratuityDue({ wagesMonth: 50000, years: 5 }), 144230);
  assert.equal(c.gratuityDue({ wagesMonth: 50000, years: 4 }), 0);
});
test('gratuity: one year is enough on a fixed-term contract', () => {
  near(c.gratuityDue({ wagesMonth: 50000, years: 1, fixedTerm: true }), 28846);
  assert.equal(c.gratuityDue({ wagesMonth: 50000, years: 1 }), 0);
});
test('gratuity: published example, 31,500 of wages for 10 years', () => near(c.gratuityDue({ wagesMonth: 31500, years: 10 }), 181731));
test('gratuity: pay-out is capped at 20 lakh', () => {
  assert.equal(c.gratuityDue({ wagesMonth: 200000, years: 30 }), 2000000);
});
test('pension: needs ten years and counts pay up to 25,000', () => {
  assert.equal(c.pensionMonth({ wagesMonth: 25000, years: 9 }), 0);
  near(c.pensionMonth({ wagesMonth: 25000, years: 10 }), 3571);
  near(c.pensionMonth({ wagesMonth: 90000, years: 10 }), 3571);
});

/* Which ITR form. */
test('ITR form: salary only is ITR-1', () => assert.equal(c.itrForm({}), 'ITR-1'));
test('ITR form: each of these moves a salaried person to ITR-2', () => {
  for (const k of ['shares', 'bigIncome', 'houses', 'foreign', 'director', 'nri', 'losses', 'winnings', 'esopWait'])
    assert.equal(c.itrForm({ [k]: true }), 'ITR-2', k);
});
test('ITR form: freelance income is ITR-4 on the simple scheme, else ITR-3', () => {
  assert.equal(c.itrForm({ business: true, presumptive: true }), 'ITR-4');
  assert.equal(c.itrForm({ business: true }), 'ITR-3');
  assert.equal(c.itrForm({ business: true, presumptive: true, shares: true }), 'ITR-3');
});
test('ITR form: the simple scheme means nothing without business income', () => {
  assert.equal(c.itrForm({ presumptive: true }), 'ITR-1');
});

/* Typing and showing rupees. */
test('rupees are shown with Indian commas', () => {
  assert.equal(c.inr(1234567), '₹12,34,567');
  assert.equal(c.inr(0), '₹0');
  assert.equal(c.lakh(600000), '₹6 lakh');
  assert.equal(c.lakh(1275000), '₹12.75 lakh');
});
test('people can type a CTC the way they say it', () => {
  assert.equal(c.parseRupees('6,00,000'), 600000);
  assert.equal(c.parseRupees('₹ 12.5 lakh'), 1250000);
  assert.equal(c.parseRupees('7 LPA'), 700000);
  assert.equal(c.parseRupees('6'), 600000);
  assert.equal(c.parseRupees('45000'), 45000);
  assert.equal(c.parseRupees(''), null);
  assert.equal(c.parseRupees('abc'), null);
});
test('in smaller boxes, such as rent, a short number is taken as typed', () => {
  assert.equal(c.parseRupees('150', { shortIsLakh: false }), 150);
  assert.equal(c.parseRupees('1.5 lakh', { shortIsLakh: false }), 150000);
});
test('large sums are shown in crore', () => assert.equal(c.lakh(12500000), '₹1.25 crore'));

/* Two offers side by side. 34 lakh paid in a year: tax is 5,77,500 plus 4% cess. 20 lakh: 1,85,000 plus cess. PF is 36,000 each. */
const bigCtc = () => c.offer({ ctc: 3600000, know: 'fixed', fixed: 1400000, bonus: 200000, joining: 300000, stocks: 1500000 });
const smallCtc = () => c.offer({ ctc: 2200000, know: 'fixed', fixed: 2000000 });
test('an offer knows what its whole first year leaves after tax and PF', () => {
  near(bigCtc().keptYear, 3400000 - 600600 - 36000);
  near(smallCtc().keptYear, 2000000 - 192400 - 36000);
});
test('without bonus or stocks, the first year is twelve months in the bank', () => {
  const r = c.offer({ ctc: 420000, know: 'fixed', fixed: 360000, state: 'KA' });
  near(r.keptYear, r.inHandYear);
});
test('compare: the smaller CTC can pay more every month', () => {
  const r = c.compareOffers(bigCtc(), smallCtc());
  near(r.month, 147633 - 106842);
  assert.equal(r.ctc, -1400000);
});
test('compare: the first year counts every bonus and share, after tax', () => {
  near(c.compareOffers(bigCtc(), smallCtc()).firstYear, 1771600 - 2763400);
});
test('compare: swapping the offers flips every sign', () => {
  const r = c.compareOffers(bigCtc(), smallCtc()), s = c.compareOffers(smallCtc(), bigCtc());
  for (const k of ['month', 'firstYear', 'ctc']) near(r[k], -s[k], 0.001);
});
test('compare: the same offer twice is level', () => {
  const r = c.compareOffers(bigCtc(), bigCtc());
  assert.deepEqual([r.month, r.firstYear, r.ctc], [0, 0, 0]);
});
test("compare: no first-year winner while the offer that's behind has more unexplained money than the gap", () => {
  const unknown = c.offer({ ctc: 3600000, know: 'fixed', fixed: 1400000 });   // about 21 lakh of it isn't explained
  assert.ok(unknown.unexplained > 2000000);
  assert.equal(c.compareOffers(unknown, smallCtc()).sure, false);
  assert.equal(c.compareOffers(smallCtc(), unknown).sure, false);
});
test('compare: sure once the parts are filled in, or when both offers are the same', () => {
  assert.equal(c.compareOffers(bigCtc(), smallCtc()).sure, true);   // 9.9 lakh ahead, and only 1.15 lakh is unexplained
  assert.equal(c.compareOffers(bigCtc(), bigCtc()).sure, true);
});
