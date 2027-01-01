/* Tries thousands of offers and checks that every rupee of the CTC is accounted for. Run: node tests/sweep.js */
const c = require('../src/calc.js');

const states = ['', ...Object.keys(c.PROF_TAX)];
let tried = 0, bad = 0;
const flag = (why, asked, got) => { if (bad++ < 8) console.log('BAD', why, JSON.stringify(asked), JSON.stringify(got).slice(0, 300)); };
const total = o => o.inHandYear + o.tax + o.profTax + o.pfOwn + o.esiOwn + o.pfCompany + o.esiCompany + o.gratuity + o.nps
  + o.bonus + o.joining + o.stocks + o.benefits + o.unexplained;

/* Letters that show the fixed pay. */
for (let ctc = 150000; ctc <= 10000000; ctc = Math.round(ctc * 1.17))
  for (const share of [1, .95, .8, .6, .35])
    for (const basicShare of [0, .2, .35, .5, .75, 1])
      for (const pf of ['limit', 'full', 'none'])
        for (const pfInFixed of [true, false])
          for (const npsShare of [0, .05]) {
            const fixed = Math.round(ctc * share);
            const asked = { ctc, know: 'fixed', fixed, basic: Math.round(fixed * basicShare), nps: Math.round(ctc * npsShare), pf, pfInFixed, state: states[tried % states.length] };
            const o = c.offer(asked);
            tried++;
            if (o.problem) continue;
            if (Math.abs(total(o) - ctc) > 2) flag("doesn't add up to the CTC", asked, o);
            if (Object.values(o).some(v => typeof v === 'number' && !Number.isFinite(v))) flag('not a number', asked, o);
            const half = (o.fixed + o.pfCompany + o.nps) / 2;
            if (o.wages < half - 2 || o.wages < o.basic - 2) flag('wages are under half of the pay', asked, o);
            if (pf !== 'none' && o.pfOwn < Math.round(Math.min(o.wages / 12, 25000) * .12) * 12 - 13) flag('PF is under the legal part', asked, o);
            if (o.inHandYear <= 0) flag('nothing left', asked, o);
          }

/* Letters that show only the basic pay. */
for (let ctc = 150000; ctc <= 10000000; ctc = Math.round(ctc * 1.13))
  for (const basicShare of [.15, .25, .4, .5, .6])
    for (const pf of ['limit', 'full', 'none'])
      for (const bonusShare of [0, .1]) {
        const asked = { ctc, know: 'basic', basic: Math.round(ctc * basicShare), bonus: Math.round(ctc * bonusShare), pf, state: states[tried % states.length] };
        const o = c.offer(asked);
        tried++;
        if (o.problem) continue;
        if (Math.abs(total(o) - ctc) > 2) flag("doesn't add up to the CTC", asked, o);
        if (o.unexplained) flag('something is left over', asked, o);
      }

console.log(`${tried} offers tried, ${bad} wrong`);
process.exit(bad ? 1 : 0);
