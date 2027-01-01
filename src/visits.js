/* Counts page views on the Vercel site with Vercel Web Analytics, which uses no cookies. It is told which page was opened and nothing else, never a figure. */
const countVisit = location.hostname.endsWith('.vercel.app') ? (() => {
  window.va = (...call) => (window.vaq = window.vaq || []).push(call); // waits here until the script has loaded
  const script = document.createElement('script');
  script.defer = true;
  script.src = '/_vercel/insights/script.js';
  script.dataset.disableAutoTrack = '1'; // on its own it misses every change after the #, so showPage reports each page
  document.head.append(script);
  return page => window.va('pageview', { path: page === 'start' ? '/' : '/' + page });
})() : () => {};
