/* Voice note → estimate animation (SiteKit case study, Fig. 9).
   Markup lives in sitekit.html (.vte); styles in css/site.css under "Voice-to-estimate animation".
   Data is SiteKit's own output for this voice note (Dec 2026): the transcript, the measurements the
   model read (converted from metres), and the line items and totals from SiteKit's pricing code.
   Loops while on screen, pauses when scrolled away or the tab is hidden,
   and shows the finished estimate without motion for prefers-reduced-motion. */
(() => {
  const root = document.querySelector('.vte');
  if (!root) return;
  const $ = s => root.querySelector(s);

  // ---------- Content (from SiteKit) ----------
  const NOTE_SECONDS = 9;
  const TRANSCRIPT = [
    ["We're going to be doing a pole barn out at this site. It's going to be "],
    ['22 meters', 'length'],
    [' by '],
    ['15 meters', 'width'],
    [', two stories with a '],
    ['slope roof', 'pitch'],
    ['.']
  ];
  // Confirmation card. `said` is what the card shows as "You said"; `notStated` gets the amber badge.
  const PARAMS = [
    { k: 'length', label: 'Building length', value: '72.18 ft', said: '22 m', chip: '22 m' },
    { k: 'width',  label: 'Building width',  value: '49.21 ft', said: '15 m', chip: '15 m' },
    { k: 'wall',   label: 'Wall height',     value: '12 ft', notStated: true },
    { k: 'pitch',  label: 'Roof pitch',      value: '4 in 12', chip: 'Sloped roof' }
  ];
  const ADDONS = [['Overhead doors', 0], ['Walk doors', 0], ['Windows', 0]];
  const RATE = 74.75;
  const LABOUR = [
    ['Set posts, trusses & girts', '197.3 hr'],
    ['Install roof panels', '57.2 hr'],
    ['Install wall panels', '60.3 hr'],
    ['Install trim', '24.9 hr']
  ];
  const HOURS = '339.7';
  // [name, quantity as SiteKit shows it, amount]
  const MATS = [
    ['6x6x20 treated posts', '×31', 5022.00],
    ['Concrete for post holes', '×31', 818.40],
    ['Roof trusses', '×19', 8664.00],
    ['2x6x12 girts & purlins', '×122', 2049.60],
    ['29ga steel panel, roof & walls (incl. waste)', '8054 sq ft', 29960.88],
    ['Screws & washers', '8054 sq ft', 2416.20],
    ['Synthetic underlayment', '4405 sq ft', 1850.10],
    ['Ridge cap', '75 linear ft', 855.00],
    ['Eave / drip edge', '149 linear ft', 1072.80],
    ['Gable / rake trim', '108 linear ft', 907.20],
    ['Corner trim', '48 linear ft', 432.00],
    ['Base / J-channel trim', '243 linear ft', 1603.80],
    ['Closure strip & butyl tape', '223 linear ft', 481.68],
    ['Telehandler rental', '4 day', 1800.00],
    ['Mobilization', '1 job', 250.00]
  ];
  // SiteKit's totals. Labour is priced from unrounded hours × rate, so it is subtotal − materials.
  const SUBTOTAL = 83576.24, TAX = 10864.91, TOTAL = 94441.15;
  const MATERIALS = Math.round(MATS.reduce((s, m) => s + m[2], 0) * 100) / 100;
  const LABOUR_COST = Math.round((SUBTOTAL - MATERIALS) * 100) / 100;

  // ---------- Build ----------
  const money = n => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  const text = $('.vte-text');
  const words = [];
  for (const [t, k] of TRANSCRIPT) {
    let host = text;
    if (k) { host = el('span', 'vte-k'); host.dataset.k = k; text.appendChild(host); }
    for (const tok of t.split(/(\s+)/)) {
      if (!tok) continue;
      if (/^\s+$/.test(tok)) { host.appendChild(document.createTextNode(tok)); continue; }
      const w = el('span', 'vte-w'); w.textContent = tok;
      host.appendChild(w); words.push(w);
    }
  }

  const wave = $('.vte-wave');
  const BARS = 40;
  for (let i = 0; i < BARS; i++) {
    const b = el('i');
    b.style.height = (22 + 70 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.43))).toFixed(0) + '%';
    wave.appendChild(b);
  }
  const bars = [...wave.children];

  const paramsEl = $('.vte-params');
  for (const p of PARAMS) {
    const row = el('div', 'vte-param');
    const note = p.notStated ? '<span class="vte-badge-amber">Not stated</span>'
      : p.said ? `<span class="vte-said">You said ${p.said}</span>` : '';
    row.innerHTML =
      `<span class="vte-param-label">${p.label}</span>` +
      `<span class="vte-param-val"><span class="vte-skel"></span><b>${p.value}</b>${note}</span>`;
    paramsEl.appendChild(row);
    p.row = row; p.target = row.querySelector('.vte-param-val');
  }
  const addonsEl = $('.vte-addons');
  for (const [name, n] of ADDONS) {
    addonsEl.appendChild(el('div', 'vte-addon',
      `<span>${name}</span><span class="vte-stepper"><i>−</i><b>${n}</b><i>+</i></span>`));
  }

  const line = (host, name, qty, cls) => {
    const row = el('div', 'vte-line ' + (cls || ''),
      `<span class="vte-skel"></span><span class="vte-line-name">${name}</span><span class="vte-line-qty">${qty}</span>`);
    host.appendChild(row);
    return row;
  };
  const labourRows = LABOUR.map(([n, h]) => line($('.vte-labour-rows'), n, h));
  const matRows = MATS.map(([n, q]) => line($('.vte-mat-rows'), n, q, 'vte-line--sm'));
  $('.vte-labour-sub').textContent = `${HOURS} hr × ${money(RATE)}`;

  const dot = $('.vte-dot'), statusText = $('.vte-status-text'), timeEl = $('.vte-time');
  const labEl = $('.vte-lab'), matEl = $('.vte-mat'), subEl = $('.vte-sub'), taxEl = $('.vte-tax'), totalEl = $('.vte-total');

  // ---------- Helpers ----------
  let visible = false;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(e => { visible = e[0].isIntersecting; }, { threshold: 0.2 }).observe(root);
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
  const countTo = (node, to, ms = 700) => tween(ms, p => { node.textContent = money(to * ease(p)); });
  const setStatus = (cls, label) => { dot.className = 'vte-dot ' + cls; statusText.textContent = label; };
  const fmtTime = s => '0:' + String(s).padStart(2, '0');

  function fly(fromEl, toEl, label) {
    const c = root.getBoundingClientRect(), a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const chip = el('div', 'vte-chip'); chip.textContent = label;
    root.appendChild(chip);
    const w = chip.offsetWidth, h = chip.offsetHeight;
    const x0 = a.left - c.left, y0 = a.top - c.top + a.height / 2 - h / 2;
    chip.style.left = x0 + 'px'; chip.style.top = y0 + 'px';
    const dx = (b.right - c.left - w) - x0;
    const dy = (b.top - c.top + b.height / 2 - h / 2) - y0;
    const anim = chip.animate([
      { transform: 'translate(0,0) scale(.85)', opacity: 0 },
      { transform: 'translate(0,-8px) scale(1)', opacity: 1, offset: .2, easing: 'cubic-bezier(.55,0,.25,1)' },
      { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 1, offset: .85 },
      { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 0 }
    ], { duration: 950, fill: 'forwards' });
    return anim.finished.then(() => chip.remove());
  }

  const allRows = [...labourRows, ...matRows, ...PARAMS.map(p => p.row)];
  function reset() {
    root.classList.remove('vte-playing', 'vte-done', 'vte-checked', 'vte-addons-in');
    words.forEach(w => w.classList.remove('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.remove('vte-hl'));
    bars.forEach(b => b.classList.remove('vte-on'));
    allRows.forEach(r => r.classList.remove('vte-filled', 'vte-still'));
    labEl.textContent = matEl.textContent = subEl.textContent = taxEl.textContent = totalEl.textContent = '—';
    timeEl.textContent = fmtTime(0);
    setStatus('', 'Voice note');
  }

  function showFinal() {
    words.forEach(w => w.classList.add('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.add('vte-hl'));
    bars.forEach(b => b.classList.add('vte-on'));
    allRows.forEach(r => r.classList.add('vte-filled', 'vte-still'));
    labEl.textContent = money(LABOUR_COST); matEl.textContent = money(MATERIALS);
    subEl.textContent = money(SUBTOTAL); taxEl.textContent = money(TAX); totalEl.textContent = money(TOTAL);
    timeEl.textContent = fmtTime(NOTE_SECONDS);
    setStatus('vte-dot--done', 'Draft ready to review');
    root.classList.add('vte-done', 'vte-checked', 'vte-addons-in');
  }

  // ---------- Timeline ----------
  async function run() {
    reset();
    await wait(700);

    // 1. Play the note; words appear as it plays
    root.classList.add('vte-playing');
    setStatus('vte-dot--rec', 'Transcribing');
    await gate();
    await tween(4500, p => {
      const nw = Math.floor(p * words.length * 1.02);
      words.forEach((w, i) => w.classList.toggle('vte-in', i < nw));
      const nb = Math.round(p * BARS);
      bars.forEach((b, i) => b.classList.toggle('vte-on', i < nb));
      timeEl.textContent = fmtTime(Math.round(p * NOTE_SECONDS));
    });
    words.forEach(w => w.classList.add('vte-in'));
    root.classList.remove('vte-playing');
    await wait(400);

    // 2. The model reads the measurements and converts them to feet; anything not said is flagged
    setStatus('vte-dot--work', 'Reading the measurements');
    for (const p of PARAMS) {
      if (p.notStated) {
        await wait(250);
        p.row.classList.add('vte-filled');
        await wait(700);
        continue;
      }
      const span = root.querySelector(`.vte-k[data-k="${p.k}"]`);
      span.classList.add('vte-hl');
      await wait(250);
      await fly(span, p.target, p.chip);
      p.row.classList.add('vte-filled');
      await wait(150);
    }
    root.classList.add('vte-addons-in');
    await wait(600);
    root.classList.add('vte-checked');
    await wait(500);

    // 3. SiteKit's code works out labour and materials from them
    setStatus('vte-dot--work', 'Working out labour & materials');
    for (const r of labourRows) { r.classList.add('vte-filled'); await wait(160); }
    const labCount = countTo(labEl, LABOUR_COST, 600);
    let sum = 0;
    for (let i = 0; i < matRows.length; i++) {
      matRows[i].classList.add('vte-filled');
      sum += MATS[i][2];
      matEl.textContent = money(sum);
      await wait(95);
    }
    matEl.textContent = money(MATERIALS);
    await labCount;
    await wait(400);

    // 4. Totals, then the draft waits for a person
    await Promise.all([countTo(subEl, SUBTOTAL, 800), countTo(taxEl, TAX, 800), countTo(totalEl, TOTAL, 900)]);
    setStatus('vte-dot--done', 'Draft ready to review');
    root.classList.add('vte-done');

    await wait(5500);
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
