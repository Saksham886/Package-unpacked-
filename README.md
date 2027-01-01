<img src="logo.svg" width="72" alt="">

# Package Unpacked

A website that explains salary in India: in-hand pay, CTC components, PF and gratuity, tax regimes and ITR filing.

There's no login. What people type stays in their browser and isn't saved. The Vercel site counts which pages are opened, without cookies.

## Pages

| Page | What it covers |
| --- | --- |
| Overview | An animated introduction in six scenes. It follows ₹50,000, a month of a ₹6,00,000 CTC, to the ₹40,819 that reaches the bank: the offer, what CTC means, the parts not paid monthly, deductions, in-hand salary, and how to use the calculator. It plays by itself, can be skipped, and opens the calculator when it ends. |
| In-hand salary | Monthly in-hand salary from the CTC and the fixed or basic pay. CTC alone isn't enough to work it out. **Watch demo** plays the introduction again. |
| Compare offers | In-hand salary and first-year value of two offers, and questions for HR. |
| CTC components | 35 components, when each is paid and how it is taxed. Also terms, deductions and the 50% wage rule. |
| PF and gratuity | Estimates of PF, gratuity and pension, when they can be withdrawn, and the final settlement. |
| Tax regimes | Tax under the new and old regimes, deductions, exempt benefits, RSUs and ESOPs. |
| ITR filing | The applicable form, seven steps and the due dates. |

## Wording

The site uses standard payroll terms: CTC, fixed pay, basic pay, HRA, PF, gratuity, variable pay, joining bonus, RSU, ESOP, NPS, ESI, professional tax, tax regime, ITR. Each has a short definition next to it where it first matters. Sentences are formal and short, without contractions such as "don't". `tests/pages.py` checks this.

## Open it

Open `index.html` in a browser. There's nothing to install.

To put it online with GitHub Pages, open the repo's **Settings**, then **Pages**. Choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.

The Vercel site copies `index.html` from this repo each time it's deployed. After a change here, deploy it again.

## See the visitors

Open the project on Vercel, then **Analytics**. Only visits to an address ending in `.vercel.app` are counted. If you add your own domain, add it to the first line of code in `src/visits.js`. People who block trackers aren't counted.

## Change it

Edit the files in `src/`, then run this to join them into `index.html`:

```
python3 build.py
```

Don't edit `index.html` by hand, because the next build replaces it.

| File | What's in it |
| --- | --- |
| `src/head.html` | Colours, shared styles, logo and menu |
| `src/start.html`, `src/intro.js` | The introduction on the first page: its words, and when each piece moves. `SCENES` at the top of `intro.js` has the time of each scene |
| `src/ctc.html`, `compare.html`, `parts.html`, `later.html`, `tax.html`, `itr.html` | One file for each of the other pages |
| `src/foot.html` | The disclaimer at the bottom of every page |
| `src/calc.js` | Every sum: tax, PF, ESI, gratuity, pension and offers |
| `src/lists.js`, `src/pay-parts.js` | The lists and tables on the pages |
| `src/sources.js` | Links to where the rules come from |
| `src/app.js` | What happens when someone types or taps |
| `src/visits.js` | The visitor counter. It's told which page was opened, never what was typed |
| `src/hot.html` | Only used when the page is open inside Claude |

The introduction is part of the page, not a video file. Its sample offer uses the same sums as the calculator, so its figures stay right when the rules change.

## Check it

You need Node 20 or later for the sums.

```
node --test
node tests/sweep.js
```

The first runs 64 checks on the sums. The second tries 10,770 offers and makes sure each one adds up to its CTC.

For the pages, you need Python and Playwright:

```
pip install playwright
playwright install chromium
python3 tests/pages.py
python3 tests/looks.py
python3 tests/visits.py
```

`pages.py` plays the introduction and uses every page at phone and laptop sizes. `looks.py` checks the colours, the logo and that all text is easy to read. `visits.py` checks that the counter gets the right page names and no figures.

## Update it every year

The rules are for income from April 2026 to March 2027. They were checked on 1 January 2027. After each Budget, or when a rate changes, update these:

- **Tax slabs, PF, ESI and gratuity:** `RULES` at the top of `src/calc.js`
- **State professional tax:** `PROF_TAX` in `src/calc.js`
- **Exemption limits:** `src/lists.js` and `src/pay-parts.js`
- **ITR forms and dates:** `FORMS` in `src/lists.js`, and `src/itr.html`
- **The year and the date of the last check:** `src/ctc.html`, `src/tax.html`, `src/itr.html` and `src/foot.html`

Then change the tests to match the new rules and run them.

## Before anyone relies on it

This is general information, not tax or legal advice. Most of the rules come from expert and news sites, so check them again every year.
