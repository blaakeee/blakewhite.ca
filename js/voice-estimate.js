/* Voice note → estimate animation (SiteKit case study, Fig. 9).
   Markup lives in sitekit.html (.vte); styles in css/site.css under "Voice-to-estimate animation".
   Data is SiteKit's own output (Dec 2026) for one voice note, in three states:
     0 · straight from the note (wall height not stated, so the 12 ft default is used)
     1 · the contractor adds 2 overhead doors, 2 walk doors and 3 windows; a check fires
         because 12 ft doors don't fit 12 ft walls
     2 · the contractor sets the wall height to 20 ft; the check clears and everything recalculates
   Loops while on screen, pauses when scrolled away or the tab is hidden,
   and shows the final state without motion for prefers-reduced-motion. */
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
  const PARAMS = [
    { k: 'length', label: 'Building length', value: '72.18 ft', said: '22 m', chip: '22 m' },
    { k: 'width',  label: 'Building width',  value: '49.21 ft', said: '15 m', chip: '15 m' },
    { k: 'wall',   label: 'Wall height',     value: '12 ft', edited: '20 ft', notStated: true },
    { k: 'pitch',  label: 'Roof pitch',      value: '4 in 12', chip: 'Sloped roof' }
  ];
  const ADDONS = [['Overhead doors', 2], ['Walk doors', 2], ['Windows', 3]];   // [name, count the contractor sets]
  const WARNING = '12 ft overhead doors need walls taller than 12 ft.';
  const RATE = 74.75;

  // Each line: name, then per state [quantity shown, amount]. null = not on the estimate yet.
  const LABOUR = [
    ['Set posts, trusses & girts', ['197.3 hr'], ['197.3 hr'], ['197.3 hr']],
    ['Install roof panels',        ['57.2 hr'],  ['57.2 hr'],  ['57.2 hr']],
    ['Install wall panels',        ['60.3 hr'],  ['53.8 hr'],  ['89.1 hr']],
    ['Install trim',               ['24.9 hr'],  ['24.9 hr'],  ['26.1 hr']]
  ];
  const MATS = [
    ['6x6x20 treated posts', ['×31', 5022.00], ['×31', 5022.00], ['×31', 5022.00]],
    ['Concrete for post holes', ['×31', 818.40], ['×31', 818.40], ['×31', 818.40]],
    ['Roof trusses', ['×19', 8664.00], ['×19', 8664.00], ['×19', 8664.00]],
    ['2x6x12 girts & purlins', ['×122', 2049.60], ['×122', 2049.60], ['×203', 3410.40]],
    ['29ga steel panel, roof & walls (incl. waste)', ['8054 sq ft', 29960.88], ['7661 sq ft', 28498.92], ['9798 sq ft', 36448.56]],
    ['Screws & washers', ['8054 sq ft', 2416.20], ['7661 sq ft', 2298.30], ['9798 sq ft', 2939.40]],
    ['Synthetic underlayment', ['4405 sq ft', 1850.10], ['4405 sq ft', 1850.10], ['4405 sq ft', 1850.10]],
    ['Ridge cap', ['75 linear ft', 855.00], ['75 linear ft', 855.00], ['75 linear ft', 855.00]],
    ['Eave / drip edge', ['149 linear ft', 1072.80], ['149 linear ft', 1072.80], ['149 linear ft', 1072.80]],
    ['Gable / rake trim', ['108 linear ft', 907.20], ['108 linear ft', 907.20], ['108 linear ft', 907.20]],
    ['Corner trim', ['48 linear ft', 432.00], ['48 linear ft', 432.00], ['80 linear ft', 720.00]],
    ['Base / J-channel trim', ['243 linear ft', 1603.80], ['243 linear ft', 1603.80], ['243 linear ft', 1603.80]],
    ['Closure strip & butyl tape', ['223 linear ft', 481.68], ['223 linear ft', 481.68], ['223 linear ft', 481.68]],
    ['Overhead door 12x12', null, ['×2', 5760.00], ['×2', 5760.00]],
    ['Walk door', null, ['×2', 1560.00], ['×2', 1560.00]],
    ['Window', null, ['×3', 1260.00], ['×3', 1260.00]],
    ['Telehandler rental', ['4 day', 1800.00], ['4 day', 1800.00], ['4 day', 1800.00]],
    ['Mobilization', ['1 job', 250.00], ['1 job', 250.00], ['1 job', 250.00]]
  ];
  // SiteKit's totals per state. Labour is priced from unrounded hours × rate, so labour = subtotal − materials.
  const STATES = [
    { hours: '339.7', subtotal: 83576.24, tax: 10864.91, total: 94441.15 },
    { hours: '333.2', subtotal: 90090.50, tax: 11711.77, total: 101802.27 },
    { hours: '369.7', subtotal: 103058.42, tax: 13397.59, total: 116456.01 }
  ];
  const r2 = n => Math.round(n * 100) / 100;
  STATES.forEach((s, i) => {
    s.materials = r2(MATS.reduce((sum, m) => sum + (m[i + 1] ? m[i + 1][1] : 0), 0));
    s.labour = r2(s.subtotal - s.materials);
  });

  // ---------- Build ----------
  const money = n => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };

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
    let note = '';
    if (p.notStated) note = '<span class="vte-badge-amber">Not stated</span><span class="vte-edited">Set by contractor</span>';
    else if (p.said) note = `<span class="vte-said">You said ${p.said}</span>`;
    row.innerHTML =
      `<span class="vte-param-label">${p.label}</span>` +
      `<span class="vte-param-val"><span class="vte-skel"></span><b>${p.value}</b>${note}</span>`;
    paramsEl.appendChild(row);
    p.row = row; p.target = row.querySelector('.vte-param-val'); p.valEl = row.querySelector('b');
  }
  const wallP = PARAMS.find(p => p.edited);

  const addonsEl = $('.vte-addons');
  const steppers = ADDONS.map(([name, n]) => {
    const row = el('div', 'vte-addon', `<span>${name}</span><span class="vte-stepper"><i>−</i><b>0</b><i>+</i></span>`);
    addonsEl.appendChild(row);
    return { n, count: row.querySelector('b'), plus: row.querySelectorAll('i')[1] };
  });
  $('.vte-warn').textContent = '⚠ ' + WARNING;

  const line = (host, name, qty, cls) => {
    const row = el('div', 'vte-line ' + (cls || ''),
      `<span class="vte-skel"></span><span class="vte-line-name">${name}</span><span class="vte-line-qty">${qty}</span>`);
    host.appendChild(row);
    return { row, qty: row.querySelector('.vte-line-qty') };
  };
  const labourRows = LABOUR.map(l => ({ ...line($('.vte-labour-rows'), l[0], l[1][0]), data: l }));
  const matRows = MATS.map(m => ({ ...line($('.vte-mat-rows'), m[0], (m[1] || m[2])[0], 'vte-line--sm' + (m[1] ? '' : ' vte-line--addon')), data: m }));

  const dot = $('.vte-dot'), statusText = $('.vte-status-text'), timeEl = $('.vte-time');
  const labSub = $('.vte-labour-sub');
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
  const countTo = (node, from, to, ms = 700) => tween(ms, p => { node.textContent = money(from + (to - from) * ease(p)); });
  const setStatus = (cls, label) => { dot.className = 'vte-dot ' + cls; statusText.textContent = label; };
  const fmtTime = s => '0:' + String(s).padStart(2, '0');
  const setHours = i => { labSub.textContent = `${STATES[i].hours} hr × ${money(RATE)}`; };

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

  // Move every line and total from state `from` to state `to`, flashing what changed.
  async function applyState(from, to, ms = 800) {
    for (const r of [...labourRows, ...matRows]) {
      const a = r.data[from + 1], b = r.data[to + 1];
      if (!a && b) { r.qty.textContent = b[0]; r.row.classList.add('vte-added', 'vte-filled'); restart(r.row, 'vte-changed'); }
      else if (a && b && a[0] !== b[0]) { r.qty.textContent = b[0]; restart(r.row, 'vte-changed'); }
    }
    setHours(to);
    const A = STATES[from], B = STATES[to];
    await Promise.all([
      countTo(labEl, A.labour, B.labour, ms), countTo(matEl, A.materials, B.materials, ms),
      countTo(subEl, A.subtotal, B.subtotal, ms), countTo(taxEl, A.tax, B.tax, ms), countTo(totalEl, A.total, B.total, ms)
    ]);
  }

  const allLines = [...labourRows, ...matRows];
  function reset() {
    root.classList.remove('vte-playing', 'vte-done', 'vte-checked', 'vte-addons-in', 'vte-warn-on');
    words.forEach(w => w.classList.remove('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.remove('vte-hl'));
    bars.forEach(b => b.classList.remove('vte-on'));
    PARAMS.forEach(p => p.row.classList.remove('vte-filled', 'vte-still', 'vte-edit', 'vte-changed'));
    wallP.valEl.textContent = wallP.value;
    steppers.forEach(s => { s.count.textContent = '0'; });
    allLines.forEach(r => {
      r.row.classList.remove('vte-filled', 'vte-still', 'vte-added', 'vte-changed');
      r.qty.textContent = (r.data[1] || r.data[2])[0];
    });
    setHours(0);
    labEl.textContent = matEl.textContent = subEl.textContent = taxEl.textContent = totalEl.textContent = '—';
    timeEl.textContent = fmtTime(0);
    setStatus('', 'Voice note');
  }

  function showFinal() {
    words.forEach(w => w.classList.add('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.add('vte-hl'));
    bars.forEach(b => b.classList.add('vte-on'));
    PARAMS.forEach(p => p.row.classList.add('vte-filled', 'vte-still'));
    wallP.row.classList.add('vte-edit'); wallP.valEl.textContent = wallP.edited;
    steppers.forEach(s => { s.count.textContent = String(s.n); });
    allLines.forEach(r => { r.row.classList.add('vte-filled', 'vte-still', 'vte-added'); r.qty.textContent = r.data[3][0]; });
    const F = STATES[2];
    setHours(2);
    labEl.textContent = money(F.labour); matEl.textContent = money(F.materials);
    subEl.textContent = money(F.subtotal); taxEl.textContent = money(F.tax); totalEl.textContent = money(F.total);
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
      if (p.notStated) { await wait(250); p.row.classList.add('vte-filled'); await wait(700); continue; }
      const span = root.querySelector(`.vte-k[data-k="${p.k}"]`);
      span.classList.add('vte-hl');
      await wait(250);
      await fly(span, p.target, p.chip);
      p.row.classList.add('vte-filled');
      await wait(150);
    }
    root.classList.add('vte-addons-in');
    await wait(500);

    // 3. SiteKit's code works out labour and materials
    setStatus('vte-dot--work', 'Working out labour & materials');
    for (const r of labourRows) { r.row.classList.add('vte-filled'); await wait(140); }
    const S0 = STATES[0];
    const labCount = countTo(labEl, 0, S0.labour, 600);
    let sum = 0;
    for (const r of matRows) {
      if (!r.data[1]) continue;
      r.row.classList.add('vte-filled');
      sum += r.data[1][1];
      matEl.textContent = money(sum);
      await wait(90);
    }
    matEl.textContent = money(S0.materials);
    await labCount;
    await Promise.all([countTo(subEl, 0, S0.subtotal, 700), countTo(taxEl, 0, S0.tax, 700), countTo(totalEl, 0, S0.total, 800)]);
    await wait(1200);

    // 4. The contractor adds doors and windows; a check catches 12 ft doors in 12 ft walls
    setStatus('vte-dot--work', 'Contractor adds doors & windows');
    for (const s of steppers) {
      for (let i = 1; i <= s.n; i++) {
        restart(s.plus, 'vte-press');
        s.count.textContent = String(i);
        await wait(260);
      }
    }
    await applyState(0, 1);
    root.classList.add('vte-warn-on');
    setStatus('vte-dot--warn', 'Check: doors too tall for the walls');
    await wait(1800);

    // 5. The contractor sets the wall height the note left out; everything recalculates
    wallP.row.classList.add('vte-edit');
    wallP.valEl.textContent = wallP.edited;
    restart(wallP.row, 'vte-changed');
    root.classList.remove('vte-warn-on');
    setStatus('vte-dot--work', 'Wall height set to 20 ft');
    await wait(500);
    await applyState(1, 2, 900);
    root.classList.add('vte-checked');
    setStatus('vte-dot--done', 'Draft ready to review');
    root.classList.add('vte-done');

    await wait(6000);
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
