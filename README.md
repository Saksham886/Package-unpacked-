<img src="logo.svg" width="72" alt="">

# Package Unpacked

A simple site that explains an Indian salary to employees: what reaches the bank, what stays locked for later, what goes in tax, and how to file an ITR.

There's no login. What people type stays in their browser and isn't saved.

## Pages

| Page | What it answers |
| --- | --- |
| Start here | What do I do here? A 45-second video shows it. It plays by itself and opens Your salary when it ends. People can skip it. |
| Your salary | How much of my package reaches my bank each month? It asks for the monthly or basic pay, because the package alone can't tell. **Watch demo** plays the video again. |
| Compare offers | Which of two offers pays more every month, and over the first year? |
| Parts of pay | What does each part mean, when is it paid, and is it taxed? |
| Money later | How much savings, thank-you money and pension will I get, and when can I take it? |
| Save tax | Is the new or the old tax system better for me? |
| Tax form (ITR) | Which form is mine, how do I send it, and by when? |

## Words

Everyday words come first and big. The word a letter uses comes second and small. Please keep to these, so that people see the same word on every page. `tests/pages.py` checks it.

| We say | The letter says |
| --- | --- |
| Package | CTC, cost to company |
| Pay that comes every month | Fixed pay, base pay, gross salary |
| Main part of your pay | Basic pay |
| Help with rent | HRA |
| Savings in your name | PF |
| Thank-you money | Gratuity |
| Yearly bonus | Variable pay |
| Welcome money | Joining bonus |
| Company shares | RSU, ESOP |
| Retirement savings | NPS |
| Medical cover | ESI |
| Health cover | Insurance |
| Small state tax | Professional tax |
| New and old tax system | New and old tax regime |
| Tax form | ITR |
| Salary and tax certificate | Form 130, earlier Form 16 |

## Open it

Open `index.html` in a browser. There's nothing to install.

To put it online with GitHub Pages, open the repo's **Settings**, then **Pages**. Choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.

## Change it

Edit the files in `src/`, then run this to join them into `index.html`:

```
python3 build.py
```

Don't edit `index.html` by hand, because the next build replaces it.

| File | What's in it |
| --- | --- |
| `src/head.html` | Colours, shared styles, logo and menu |
| `src/start.html`, `ctc.html`, `compare.html`, `parts.html`, `later.html`, `tax.html`, `itr.html` | One file for each page |
| `src/foot.html` | The note at the bottom of every page |
| `src/calc.js` | Every sum: tax, PF, ESI, gratuity, pension and offers |
| `src/lists.js`, `src/pay-parts.js` | The lists and tables on the pages |
| `src/sources.js` | Links to where the rules come from |
| `src/app.js` | What happens when someone types or taps |
| `src/hot.html` | Only used when the page is open inside Claude |
| `how-to.mp4`, `how-to.jpg` | The video, and the picture shown while it loads. Keep both next to `index.html`. |
| `video/` | What the video is made from |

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
```

`pages.py` uses every page at phone and laptop sizes. `looks.py` checks the colours, the logo and that all text is easy to read.

## Film the video again

The video shows an example offer. Its numbers come from `src/calc.js`, and its words are the same as on the salary page. If either changes, `tests/pages.py` asks you to film it again. You need Playwright, Pillow and ffmpeg.

```
python3 video/stills.py
python3 video/render.py
```

The first draws twelve moments in `video/stills.png` so you can look before you film. The second makes `how-to.mp4` and `how-to.jpg` in about a minute. Captions, movement and timing are all in `video/film.html`.

## Update it every year

The rules are for income from April 2026 to March 2027. They were checked on 1 January 2027. After each Budget, or when a rate changes, update these:

- **Tax slabs, PF, ESI and gratuity:** `RULES` at the top of `src/calc.js`
- **State professional tax:** `PROF_TAX` in `src/calc.js`
- **Tax-free limits:** `src/lists.js`
- **ITR forms and dates:** `FORMS` in `src/lists.js`, and `src/itr.html`
- **The year and the date of the last check:** `src/ctc.html` and `src/foot.html`

Then film the video again, change the tests to match the new rules, and run them.

## Before anyone relies on it

This is general information, not tax or legal advice. Most of the rules come from expert and news sites, so check them again every year.
