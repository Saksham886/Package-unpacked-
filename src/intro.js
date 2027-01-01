/* The intro on the first page. It follows one month of a sample CTC: what goes into it, what is not paid monthly, what is deducted, and what is left. When it ends, the calculator opens.
   draw(t) puts every piece where it belongs at t seconds, so any moment can be shown on its own. */
const EXAMPLE = exampleOffer({ ctc: 600000, bonus: 30000 });   // also the sample figures on the In-hand salary page
const SCENES = [0, 4, 7, 14, 19, 23, 27];           // when each scene starts, and the end
const LINES = [0, 1, 1, 3, 4, 5];                   // whose words are shown. Scene 3 keeps the line from scene 2, because its own words are on the three cards
const REST = [3.4, 6.5, 13.4, 18.5, 22.4, 26.4];    // a still picture of each scene, for people who turn movement off
const NOT_MONTHLY = [                                     // leave the box in scene 3, in this order
  { color: '--m-once', name: 'Variable pay', year: EXAMPLE.bonus, when: 'paid once a year, based on performance' },
  { color: '--m-pf', name: 'Employer PF', year: EXAMPLE.pfCompany, when: 'credited to your PF and pension accounts' },
  { color: '--m-grat', name: 'Gratuity', year: EXAMPLE.gratuity, when: 'usually payable after 5 years of service' },
];
const OUT = [7.3, 9.4, 11.5];                       // when each of them leaves
const still = matchMedia('(prefers-reduced-motion:reduce)'), steps = [...$('bSteps').children], stage = $('stage');
const left = [EXAMPLE.ctc / 12];                    // what is in the box: at first, and after each part has left
for (const p of NOT_MONTHLY) left.push(left.at(-1) - Math.round(p.year / 12));
{
  const { ctc, fixed, pfOwn, tax, inHandMonth } = EXAMPLE, hand = Math.round(inHandMonth);
  const text = { ctc: inr(ctc), whole: month(ctc), own: month(pfOwn), tax: month(tax), hand: inr(hand), other: inr(left[0] - hand) };
  for (const e of document.querySelectorAll('[data-eg]')) e.textContent = text[e.dataset.eg];
  put('sParts', NOT_MONTHLY.map(p => `${p.name}, ${month(p.year)}: ${p.when}.`).join(' '));
  $('sOut').insertAdjacentHTML('beforebegin', NOT_MONTHLY.map((p, i) => `<div class="a slice" id="sCard${i}" style="top:${i * 82}px"><b><span>${p.name}</span> <span>${month(p.year)}</span></b> ${p.when[0].toUpperCase() + p.when.slice(1)}</div><i class="a bit" id="sBit${i}" style="top:${i * 82 + 13}px;background:var(${p.color})"></i>`).join(''));
  $('sRestList').innerHTML = [...NOT_MONTHLY, { color: '--m-pf', name: 'Employee PF', year: pfOwn }].map((p, i) => `<li id="sAside${i}"><span><i style="background:var(${p.color})"></i>${p.name}</span> <b>${month(p.year)}</b></li>`).join(' ');
  put('sFixedPay', month(fixed)); put('sPf', `\u2212 ${month(pfOwn)}`); put('sTax', month(tax)); put('sNet', inr(hand));
}
const part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const soft = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, land = x => 1 - (1 - x) ** 3, mix = (a, b, k) => a + (b - a) * k;
const place = (id, o, x = 0, y = 0, s = 1) => { const e = $(id).style; e.opacity = o; e.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`; };
/* Comes in from below at a and leaves upwards at b. */
const visit = (id, t, a, b) => { const i = land(part(t, a, a + .5)), o = part(t, b, b + .25); place(id, i * (1 - o), 0, (1 - i) * 30 - o * 14); };
const write = (id, text) => { if ($(id).textContent !== text) put(id, text); };   // the same words again would make the phone lay out the page again
const wipe = (id, t, a) => { $(id).style.transform = `scaleX(${land(part(t, a, a + .45))})`; };
/* The middle of a piece when nothing has moved it. */
const spot = id => { let e = $(id), x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (; e.id !== 'set'; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y }; };
/* The flaps of the box, shut at 0 and open at 1. Each one turns on the front edge of the box, by way of straight up. */
const flaps = k => {
  const at = ([x, y], [u, v]) => `${mix(x, u, k).toFixed(2)} ${(mix(y, v, k) - 6.4 * Math.sin(Math.PI * k)).toFixed(2)}`;
  $('sFlapL').setAttribute('d', `M4.4 17.3 16 21 ${at([21.7, 19.1], [12.8, 24.9])} ${at([10.3, 15.7], [1.1, 21.1])}z`);
  $('sFlapR').setAttribute('d', `M27.6 17.3 16 21 ${at([10.3, 19.1], [19.2, 24.9])} ${at([21.7, 15.7], [30.9, 21.1])}z`);
};
const draw = t => {
  const now = SCENES.filter(s => t >= s).length - 1;
  steps.forEach((e, i) => { e.classList.toggle('on', i === now); e.classList.toggle('say', i === LINES[now]); e.style.setProperty('--p', part(t, SCENES[i], SCENES[i + 1]).toFixed(3)); });

  // 1. The CTC is found in the offer letter and divided by 12.
  visit('sLetter', t, -.3, 3.75); wipe('sMark', t, .5); visit('sDivide', t, 1.2, 3.75);

  // 2. The box opens with a month of it inside. 3. Each part leaves the box for its own card, and the amount goes down.
  const small = soft(part(t, 7, 7.5)), size = mix(1, .68, small), up = land(part(t, 4, 4.5)), gone = part(t, 13.75, 14);
  place('sBox', up * (1 - gone), mix(70, 118, small), mix(104, 246, small) + (1 - up) * 90 + gone * 30, size);
  flaps(soft(part(t, 4.5, 5.1)));
  $('sIn').style.transform = `translateY(${mix(92, 0, land(part(t, 4.75, 5.3))).toFixed(1)}px)`; $('sIn').style.opacity = part(t, 4.75, 4.85);
  let inside = left[0];
  OUT.forEach((a, i) => {
    const k = part(t, a, a + .65), e = land(k), home = { x: 31, y: i * 82 + 24 };
    place(`sBit${i}`, part(t, a, a + .1) * (1 - gone), (220 - home.x) * (1 - soft(k)), (330 - home.y) * (1 - e) - gone * 14, 1 + .7 * Math.sin(Math.PI * k));
    const c = land(part(t, a + .45, a + .8));
    place(`sCard${i}`, c * (1 - gone), 0, (1 - c) * 20 - gone * 14);
    inside = mix(inside, left[i + 1], land(part(t, a + .05, a + .6)));
  });
  write('sIn', inr(inside));
  place('sMonthly', part(t, 5.2, 5.5) * (1 - part(t, 22.75, 23)));

  // 4. What is left goes onto the payslip, and the deductions follow.
  visit('sSlip', t, 13.85, 18.75);
  const fly = part(t, 13.95, 14.65), from = { x: 220, y: 290 }, to = spot('sFixedPay');
  write('sChip', inr(left[3]));
  const w = $('sChip').offsetWidth / 2, h = $('sChip').offsetHeight / 2;
  place('sChip', fly > 0 && fly < 1 ? 1 : 0, mix(from.x, to.x, soft(fly)) - w, mix(from.y, to.y, soft(fly)) - h - 24 * Math.sin(Math.PI * fly), mix(1.1, .8, fly));
  const line = (id, a) => { const p = $(id).closest('p').style, k = land(part(t, a, a + .4)); p.opacity = k; p.transform = `translateX(${((1 - k) * 22).toFixed(1)}px)`; };
  $('sFixedPay').style.opacity = part(t, 14.6, 14.66); line('sPf', 15); line('sTax', 16.3); line('sNet', 17.5);
  wipe('sMarkPf', t, 15.2); $('sMarkPf').style.opacity = 1 - part(t, 16.2, 16.45); wipe('sMarkTax', t, 16.5); $('sMarkTax').style.opacity = 1 - part(t, 17.4, 17.65);

  // 5. What reaches the bank, and the parts that do not.
  visit('sOut', t, 18.95, 22.75); visit('sRest', t, 19.55, 22.75);
  write('sSum', inr(Math.round(EXAMPLE.inHandMonth) * land(part(t, 18.95, 19.75))));
  for (let i = 0; i < 4; i++) { const k = land(part(t, 19.7 + i * .15, 20.1 + i * .15)), e = $(`sAside${i}`).style; e.opacity = k; e.transform = `translateY(${((1 - k) * 18).toFixed(1)}px)`; }

  // 6. The same figures go into the form.
  visit('sForm', t, 22.95, 99);
  const typed = (id, words, a) => write(id, words.slice(0, Math.round(words.length * part(t, a, a + .4))));
  typed('sVal1', inr(EXAMPLE.ctc).slice(1), 23.5); typed('sVal2', month(EXAMPLE.fixed).slice(1), 24.5);
  $('sFixed').classList.toggle('on', t >= 24.15); $('sMonth').classList.toggle('on', t >= 24.35); $('sYear').classList.toggle('on', t < 24.35);
  const tap = 25.75, go = spot('sGo'), k = soft(part(t, tap - .8, tap - .1)), x = mix(350, go.x + 90, k) - 27, y = mix(470, go.y, k) - 27;
  place('sTap', part(t, tap - .8, tap - .6) * (1 - part(t, tap + .5, tap + .75)), x, y, 1 - .25 * Math.sin(Math.PI * part(t, tap - .1, tap + .2)));
  place('sRing', t < tap ? 0 : .8 * (1 - part(t, tap, tap + .5)), x, y, 1 + part(t, tap, tap + .5));
  $('sGo').style.transform = `translateY(${(3 * Math.sin(Math.PI * part(t, tap - .05, tap + .3))).toFixed(2)}px)`;
};

/* The pieces are laid out on 440 by 452 and scaled to the room there is. */
const fit = () => {
  const { clientWidth: w, clientHeight: h } = stage, k = Math.min(w / 440, h / 452);
  if (k) $('set').style.transform = `translate(${(w - 440 * k) / 2}px,${(h - 452 * k) / 2}px) scale(${k})`;
};
new ResizeObserver(fit).observe(stage);
let frame = 0;
const stopIntro = () => cancelAnimationFrame(frame);
const playIntro = scene => {
  stopIntro(); fit();
  if (still.matches) return draw(REST[scene]);
  let t = SCENES[scene], last = performance.now();
  const tick = now => {
    t += Math.min(.1, Math.max(0, now - last) / 1000); last = now;   // in a hidden tab it waits
    if (t >= SCENES[6]) { location.hash = 'ctc'; return; }
    draw(t); frame = requestAnimationFrame(tick);
  };
  draw(t); frame = requestAnimationFrame(tick);
};
steps.forEach((e, i) => e.firstElementChild.addEventListener('click', () => playIntro(i)));
