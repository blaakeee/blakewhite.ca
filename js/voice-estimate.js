/* Voice note → estimate animation (SiteKit case study, Fig. 9).
   Markup lives in sitekit.html (.vte); styles in css/site.css under "Voice-to-estimate animation".
   Loops while on screen, pauses when scrolled away or the tab is hidden,
   and shows the finished estimate without motion for prefers-reduced-motion. */
(() => {
  const root = document.querySelector('.vte');
  if (!root) return;
  const $ = s => root.querySelector(s);

  // ---------- Content ----------
  const NOTE_SECONDS = 17;
  const TRANSCRIPT = [
    ['Okay, Henderson job on Queen Street. Front of the house needs about '],
    ['120 feet of trim', 'trim'],
    [' done, '],
    ['two coats', 'trim'],
    ['. Two of the '],
    ['window sills are rotted out', 'sills'],
    [", so we'll replace those, then "],
    ['prime and paint them', 'prime'],
    [' too.']
  ];
  // Labour comes from what was said; materials are worked out by code from those lines.
  const ITEMS = [
    { k: 'trim',  chip: '120 ft · trim · 2 coats', name: 'Exterior trim, 2 coats',  sub: '6 hr × $85.00', v: 510 },
    { k: 'sills', chip: '2 sills · replace',       name: 'Replace window sills',    sub: '4 hr × $85.00', v: 340 },
    { k: 'prime', chip: '2 sills · prime + paint', name: 'Prime & paint new sills', sub: '1 hr × $85.00', v: 85 },
    { mat: true, name: 'Exterior paint',  sub: '1 gal × $68.00', v: 68 },
    { mat: true, name: 'Exterior primer', sub: '1 qt × $24.00',  v: 24 },
    { mat: true, name: 'Sill stock, 2x8', sub: '2 × $38.00',     v: 76 }
  ];
  const TAX = 0.13;

  // ---------- Build ----------
  const money = n => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });

  const text = $('.vte-text');
  const words = [];
  for (const [t, k] of TRANSCRIPT) {
    let host = text;
    if (k) { host = document.createElement('span'); host.className = 'vte-k'; host.dataset.k = k; text.appendChild(host); }
    for (const tok of t.split(/(\s+)/)) {
      if (!tok) continue;
      if (/^\s+$/.test(tok)) { host.appendChild(document.createTextNode(tok)); continue; }
      const w = document.createElement('span'); w.className = 'vte-w'; w.textContent = tok;
      host.appendChild(w); words.push(w);
    }
  }

  const wave = $('.vte-wave');
  const BARS = 40;
  for (let i = 0; i < BARS; i++) {
    const b = document.createElement('i');
    b.style.height = (22 + 70 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43))).toFixed(0) + '%';
    wave.appendChild(b);
  }
  const bars = [...wave.children];

  const rowsEl = $('.vte-rows');
  const group = label => {
    const g = document.createElement('div'); g.className = 'vte-group vte-kicker'; g.innerHTML = label; rowsEl.appendChild(g);
  };
  group('Labour');
  for (const it of ITEMS) {
    if (it.mat && !ITEMS.matStarted) { ITEMS.matStarted = true; group('Materials <span class="vte-tag">Auto-added</span>'); }
    const row = document.createElement('div');
    row.className = 'vte-row' + (it.mat ? ' vte-row--mat' : '');
    row.innerHTML =
      '<div class="vte-skel"></div>' +
      `<div class="vte-row-main"><div class="vte-row-name">${it.name}</div><div class="vte-row-sub">${it.sub}</div></div>` +
      `<div class="vte-row-amt">${money(0)}</div>`;
    rowsEl.appendChild(row);
    it.row = row; it.amt = row.querySelector('.vte-row-amt');
  }

  const dot = $('.vte-dot'), statusText = $('.vte-status-text'), timeEl = $('.vte-time');
  const subEl = $('.vte-sub'), taxEl = $('.vte-tax'), totalEl = $('.vte-total');
  const subtotal = ITEMS.reduce((s, i) => s + i.v, 0);
  const tax = Math.round(subtotal * TAX * 100) / 100;
  const total = subtotal + tax;

  // ---------- Helpers ----------
  let visible = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(e => { visible = e[0].isIntersecting; }, { threshold: 0.25 }).observe(root);
  } else {
    visible = true;
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const gate = async () => { while (!visible || document.hidden) await sleep(250); };
  const wait = async ms => { await gate(); await sleep(ms); };
  const tween = (ms, fn) => new Promise(res => {
    const start = performance.now();
    const f = t => { const p = Math.min(1, (t - start) / ms); fn(p); p < 1 ? requestAnimationFrame(f) : res(); };
    requestAnimationFrame(f);
  });
  const ease = p => 1 - Math.pow(1 - p, 3);
  const countTo = (el, v, ms = 700) => tween(ms, p => { el.textContent = money(v * ease(p)); });
  const setStatus = (cls, label) => { dot.className = 'vte-dot ' + cls; statusText.textContent = label; };
  const fmtTime = s => '0:' + String(s).padStart(2, '0');

  function fly(fromEl, toEl, label) {
    const c = root.getBoundingClientRect(), a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const chip = document.createElement('div');
    chip.className = 'vte-chip'; chip.textContent = label;
    root.appendChild(chip);
    const h = chip.offsetHeight;
    const x0 = a.left - c.left, y0 = a.top - c.top + a.height / 2 - h / 2;
    chip.style.left = x0 + 'px'; chip.style.top = y0 + 'px';
    const dx = (b.left - c.left + 6) - x0;
    const dy = (b.top - c.top + b.height / 2 - h / 2) - y0;
    const anim = chip.animate([
      { transform: 'translate(0,0) scale(.85)', opacity: 0 },
      { transform: 'translate(0,-8px) scale(1)', opacity: 1, offset: .18, easing: 'cubic-bezier(.55,0,.25,1)' },
      { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 1, offset: .82 },
      { transform: `translate(${dx}px,${dy}px) scale(.95)`, opacity: 0 }
    ], { duration: 1100, fill: 'forwards' });
    return anim.finished.then(() => chip.remove());
  }

  function reset() {
    root.classList.remove('vte-playing', 'vte-done');
    words.forEach(w => w.classList.remove('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.remove('vte-hl'));
    bars.forEach(b => b.classList.remove('vte-on'));
    ITEMS.forEach(i => { i.row.classList.remove('vte-filled'); i.amt.textContent = money(0); });
    subEl.textContent = taxEl.textContent = totalEl.textContent = '—';
    timeEl.textContent = fmtTime(0);
    setStatus('', 'Voice note');
  }

  function showFinal() {
    words.forEach(w => w.classList.add('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.add('vte-hl'));
    bars.forEach(b => b.classList.add('vte-on'));
    ITEMS.forEach(i => { i.row.classList.add('vte-filled', 'vte-still'); i.amt.textContent = money(i.v); });
    subEl.textContent = money(subtotal); taxEl.textContent = money(tax); totalEl.textContent = money(total);
    timeEl.textContent = fmtTime(NOTE_SECONDS);
    setStatus('vte-dot--done', 'Draft ready to review');
    root.classList.add('vte-done');
  }

  // ---------- Timeline ----------
  async function run() {
    reset();
    await wait(700);

    // 1. Play the note; words appear as it plays
    root.classList.add('vte-playing');
    setStatus('vte-dot--rec', 'Transcribing');
    await gate();
    await tween(5500, p => {
      const nw = Math.floor(p * words.length * 1.02);
      words.forEach((w, i) => w.classList.toggle('vte-in', i < nw));
      const nb = Math.round(p * BARS);
      bars.forEach((b, i) => b.classList.toggle('vte-on', i < nb));
      timeEl.textContent = fmtTime(Math.round(p * NOTE_SECONDS));
    });
    words.forEach(w => w.classList.add('vte-in'));
    root.classList.remove('vte-playing');
    await wait(500);

    // 2. The model pulls out the details; code turns them into hours and prices
    setStatus('vte-dot--work', 'Pulling out the details');
    for (const it of ITEMS.filter(i => !i.mat)) {
      const spans = [...root.querySelectorAll(`.vte-k[data-k="${it.k}"]`)];
      spans.forEach(s => s.classList.add('vte-hl'));
      await wait(450);
      await fly(spans[0], it.row, it.chip);
      it.row.classList.add('vte-filled');
      await countTo(it.amt, it.v);
      await wait(250);
    }

    // 3. Code works out the materials for those lines
    setStatus('vte-dot--work', 'Adding materials');
    await wait(300);
    for (const it of ITEMS.filter(i => i.mat)) {
      it.row.classList.add('vte-filled');
      await countTo(it.amt, it.v, 450);
      await wait(120);
    }
    await wait(250);

    // 4. Totals, then the draft waits for a person
    await Promise.all([countTo(subEl, subtotal, 800), countTo(taxEl, tax, 800), countTo(totalEl, total, 900)]);
    setStatus('vte-dot--done', 'Draft ready to review');
    root.classList.add('vte-done');

    await wait(5000);
    root.classList.add('vte-out');
    await sleep(600);
    reset();
    root.classList.remove('vte-out');
  }

  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    showFinal();
  } else {
    (async () => { for (;;) await run(); })();
  }
})();
