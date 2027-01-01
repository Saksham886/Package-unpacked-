/* The intro on the first page: three steps with a sample offer. When it ends, the calculator opens.
   draw(t) puts every piece where it belongs at t seconds, so any moment can be shown on its own. */
const EXAMPLE = exampleOffer({ ctc: 600000, bonus: 30000 });   // also the sample figures on the In-hand salary page
const SPEED = 1.5;                  // how much faster than the times below it plays. At 1.5 the intro takes 20 seconds
const STEPS = [0, 9.4, 22.2, 30];   // when each step starts, and the end
const REST = [3.6, 13, 29];         // a still picture of each step, for people who turn movement off
const still = matchMedia('(prefers-reduced-motion:reduce)'), steps = [...$('bSteps').children], stage = $('stage');
{
  const { ctc, fixed, basic, bonus, pfOwn, tax, inHandMonth } = EXAMPLE, text = { ctc: `${inr(ctc)} a year`, fixed: `${month(fixed)} a month`, basic: `${month(basic)} a month`, bonus: `${inr(bonus)} a year` };
  for (const e of document.querySelectorAll('[data-eg]')) e.textContent = text[e.dataset.eg];
  put('sPay', month(fixed)); put('sPf', `\u2212 ${month(pfOwn)}`); put('sTax', month(tax)); put('sNet', inr(inHandMonth));
}
const part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const soft = x => x < .5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2, land = x => 1 - (1 - x) ** 3, mix = (a, b, k) => a + (b - a) * k;
const place = (id, o, x = 0, y = 0, s = 1) => { const e = $(id).style; e.opacity = o; e.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(3)})`; };
/* Comes in from below at a and leaves upwards at b. */
const visit = (id, t, a, b) => { const i = land(part(t, a, a + .6)), o = part(t, b, b + .3); place(id, i * (1 - o), 0, (1 - i) * 34 - o * 14); };
/* The middle of a piece when nothing has moved it. */
const spot = id => { let e = $(id), x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (; e.id !== 'set'; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y }; };
/* The chosen line leaves the letter and waits above the form. */
const lift = (strip, row, t, a, b) => { const k = soft(part(t, a, a + .7)); place(strip, t < a ? 0 : 1 - part(t, b, b + .3), 0, t < a ? 0 : mix(spot(row).y - spot(strip).y, 0, k)); };
/* Its amount flies into the box. */
const fly = (t, a, strip, box, amount) => {
  if (t < a || t >= a + .9) return false;
  put('sChip', amount);
  const k = soft(part(t, a, a + .9)), w = $('sChip').offsetWidth / 2, h = $('sChip').offsetHeight / 2, from = spot(strip), to = spot(box);
  place('sChip', 1, mix(from.x + 90, to.x - $(box).offsetWidth / 2 + 20 + w, k) - w, mix(from.y, to.y, k) - h - 30 * Math.sin(Math.PI * k));
  return true;
};
const TAPS = [[15.4, 'sFixed', 100], [16.9, 'sMonth', 0], [20.3, 'sGo', 100]];   // when, what, and how far right of its middle
const draw = t => {
  const now = t < STEPS[1] ? 0 : t < STEPS[2] ? 1 : 2;
  steps.forEach((e, i) => { e.classList.toggle('on', i === now); e.style.setProperty('--p', i < now ? 1 : i > now ? 0 : part(t, STEPS[i], STEPS[i + 1]).toFixed(3)); });
  // 1. find the CTC in the letter and enter it. 2. the same with the fixed pay.
  visit('sLetter', t, now ? 9.5 : .1, now ? 13.6 : 4.2);
  $('sMark1').style.transform = `scaleX(${now ? 0 : land(part(t, 1.5, 2.1))})`; $('sMark2').style.transform = `scaleX(${land(part(t, 10.9, 11.5))})`;
  lift('sStrip1', 'sRow1', t, 4.2, 9.1); lift('sStrip2', 'sRow2', t, 13.6, 21.9);
  visit('sForm1', t, 4.4, 9.1); visit('sForm2', t, 13.8, 21.9);
  const ctc = inr(EXAMPLE.ctc).slice(1), pay = month(EXAMPLE.fixed).slice(1);
  if (!fly(t, 5.7, 'sStrip1', 'sVal1', ctc) && !fly(t, 17.7, 'sStrip2', 'sVal2', pay)) place('sChip', 0);
  put('sVal1', t >= 6.6 ? ctc : ''); put('sVal2', t >= 18.6 ? pay : '');
  $('sFixed').classList.toggle('on', t >= 15.45); $('sMonth').classList.toggle('on', t >= 16.95); $('sYear').classList.toggle('on', t < 16.95);
  $('sGo').style.transform = `translateY(${(3 * Math.sin(Math.PI * part(t, 20.25, 20.6))).toFixed(2)}px)`;
  // the finger that taps
  const next = TAPS.findIndex(([a]) => t < a + .5);
  if (t > 14.6 && t < 21 && next >= 0) {
    const where = ([, id, right]) => ({ x: spot(id).x + right - 27, y: spot(id).y - 27 }), a = TAPS[next][0], to = where(TAPS[next]), from = next ? where(TAPS[next - 1]) : { x: 330, y: 390 }, k = soft(part(t, a - .8, a - .12)), x = mix(from.x, to.x, k), y = mix(from.y, to.y, k);
    place('sTap', part(t, 14.6, 14.9), x, y, 1 - .25 * Math.sin(Math.PI * part(t, a - .12, a + .18)));
    place('sRing', t < a ? 0 : .8 * (1 - part(t, a, a + .5)), x, y, 1 + part(t, a, a + .5));
  } else { place('sTap', 0); place('sRing', 0); }
  // 3. the result
  visit('sOut', t, 22.3, 99); visit('sList', t, 24.1, 99);
  put('sSum', inr(EXAMPLE.inHandMonth * land(part(t, 22.6, 23.8))));
};

/* The pieces are laid out on 440 by 452 and scaled to the room there is. */
const fit = () => {
  const { clientWidth: w, clientHeight: h } = stage, k = Math.min(w / 440, h / 452);
  if (k) $('set').style.transform = `translate(${(w - 440 * k) / 2}px,${(h - 452 * k) / 2}px) scale(${k})`;
};
new ResizeObserver(fit).observe(stage);
let frame = 0;
const stopIntro = () => cancelAnimationFrame(frame);
const playIntro = step => {
  stopIntro(); fit();
  if (still.matches) return draw(REST[step]);
  let t = STEPS[step], last = performance.now();
  const tick = now => {
    t += SPEED * Math.min(.1, Math.max(0, now - last) / 1000); last = now;   // in a hidden tab it waits
    if (t >= STEPS[3]) { location.hash = 'ctc'; return; }
    draw(t); frame = requestAnimationFrame(tick);
  };
  draw(t); frame = requestAnimationFrame(tick);
};
steps.forEach((e, i) => e.firstElementChild.addEventListener('click', () => playIntro(i)));
