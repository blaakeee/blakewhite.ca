/* Voice note → estimate animation (SiteKit case study, Fig. 9).
   Markup lives in sitekit.html (.vte); styles in css/site.css under "Voice-to-estimate animation".
   Data is SiteKit's own output (Dec 2026) for one voice note, in the two states the app produces:
     draft   · straight from the note: metres converted to feet, "two stories" sets 20 ft walls,
               and a check says the upper floor isn't priced
     addOns  · the contractor adds 2 overhead doors, 2 walk doors and 3 windows; their lines and
               install labour appear, and the wall steel and trim come down for the openings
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
    [', '],
    ['two stories', 'storeys'],
    [' with a '],
    ['slope roof', 'pitch'],
    ['.']
  ];
  // Confirmation card rows, in the app's order. `fill` is the order they fill in as the note is read.
  const PARAMS = [
    { k: 'length',  label: 'Building length', value: '72.18 ft', note: 'You said 22 m', chip: '22 m', fill: 0 },
    { k: 'width',   label: 'Building width',  value: '49.21 ft', note: 'You said 15 m', chip: '15 m', fill: 1 },
    { k: 'wall',    label: 'Wall height',     value: '20 ft',    note: 'From 2 storeys', fill: 3 },
    { k: 'storeys', label: 'Storeys',         value: '2',        note: 'You said 2 storeys', chip: '2 storeys', fill: 2 },
    { k: 'pitch',   label: 'Roof pitch',      value: '4 in 12',  chip: 'Sloped roof', fill: 4 }
  ];
  const ADDONS = [['Overhead doors', 2], ['Walk doors', 2], ['Windows', 3]];   // [name, count the contractor sets]
  const RATE = 74.75;

  // Generated from cornwall-pole-barn-303-v2.json (SiteKit PR #304 + #306), realFlow states "draft" and "addOns".
  // [kind (l)abour/(m)aterial, name, draft [qty, amount] or null, with add-ons [qty, amount]]
  const LINES = [
    ["m", "6x6x24 treated posts", ["×31", 6026.4], ["×31", 6026.4]],
    ["m", "Concrete for post holes", ["×31", 818.4], ["×31", 818.4]],
    ["m", "Roof trusses, 50 ft span", ["×19", 25080], ["×19", 25080]],
    ["m", "2x6x12 wall girts", ["×203", 3410.4], ["×203", 3410.4]],
    ["m", "2x4x12 roof purlins", ["×186", 2008.8], ["×186", 2008.8]],
    ["l", "Set posts, trusses, girts & purlins", ["206.3 hr", 15420.93], ["206.3 hr", 15420.93]],
    ["m", "29ga steel panel, roof & walls (incl. waste)", ["10190 sq ft", 37906.8], ["9798 sq ft", 36448.56]],
    ["m", "Screws & washers", ["10190 sq ft", 3057], ["9798 sq ft", 2939.4]],
    ["m", "Synthetic underlayment", ["4405 sq ft", 1850.1], ["4405 sq ft", 1850.1]],
    ["l", "Install roof panels", ["57.2 hr", 4275.7], ["57.2 hr", 4275.7]],
    ["l", "Install wall panels", ["95.6 hr", 7146.1], ["89.1 hr", 6660.23]],
    ["m", "Ridge cap", ["75 linear ft", 855], ["75 linear ft", 855]],
    ["m", "Eave / drip edge", ["149 linear ft", 1072.8], ["149 linear ft", 1072.8]],
    ["m", "Gable / rake trim", ["108 linear ft", 907.2], ["108 linear ft", 907.2]],
    ["m", "Corner trim", ["80 linear ft", 720], ["80 linear ft", 720]],
    ["m", "Base / J-channel trim", ["243 linear ft", 1603.8], ["213 linear ft", 1405.8]],
    ["m", "Closure strip & butyl tape", ["223 linear ft", 481.68], ["223 linear ft", 481.68]],
    ["l", "Install trim", ["26.1 hr", 1950.98], ["24.9 hr", 1861.28]],
    ["m", "Overhead door 12x12", null, ["×2", 5760]],
    ["m", "Walk door", null, ["×2", 1560]],
    ["m", "Window", null, ["×3", 1260]],
    ["l", "Hang doors & set windows", null, ["24.5 hr", 1831.38]],
    ["m", "Telehandler rental", ["4 day", 1800], ["4 day", 1800]],
    ["m", "Mobilization", ["1 job", 250], ["1 job", 250]]
  ];
  const TOTALS = [
    {"subtotal": 116642.09, "tax": 15163.47, "total": 131805.56, "labourHours": 385.2},
    {"subtotal": 124704.06, "tax": 16211.53, "total": 140915.59, "labourHours": 402}
  ];
  const CHECK = "2 storeys sets the wall height only. The upper floor (beams, joists, subfloor, stairs) isn't priced: add it as lines.";

  // Labour is the sum of the labour lines; materials is the rest of the subtotal.
  const STATES = TOTALS.map((t, i) => {
    const labour = Math.round(LINES.reduce((s, l) => s + (l[0] === 'l' && l[i + 2] ? l[i + 2][1] : 0), 0) * 100) / 100;
    return { ...t, labour, materials: Math.round((t.subtotal - labour) * 100) / 100 };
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
    const row = el('div', 'vte-param',
      `<span class="vte-param-label">${p.label}</span>` +
      `<span class="vte-param-val"><span class="vte-skel"></span><b>${p.value}</b>${p.note ? `<span class="vte-said">${p.note}</span>` : ''}</span>`);
    paramsEl.appendChild(row);
    p.row = row; p.target = row.querySelector('.vte-param-val');
  }
  const fillOrder = [...PARAMS].sort((a, b) => a.fill - b.fill);

  const addonsEl = $('.vte-addons');
  const steppers = ADDONS.map(([name, n]) => {
    const row = el('div', 'vte-addon', `<span>${name}</span><span class="vte-stepper"><i>−</i><b>0</b><i>+</i></span>`);
    addonsEl.appendChild(row);
    return { n, count: row.querySelector('b'), plus: row.querySelectorAll('i')[1] };
  });
  $('.vte-warn').textContent = '⚠ ' + CHECK;

  const makeLine = (l) => {
    const isLabour = l[0] === 'l';
    const host = $(isLabour ? '.vte-labour-rows' : '.vte-mat-rows');
    const cls = 'vte-line' + (isLabour ? '' : ' vte-line--sm') + (l[2] ? '' : ' vte-line--addon');
    const row = el('div', cls,
      `<span class="vte-skel"></span><span class="vte-line-name">${l[1]}</span><span class="vte-line-qty">${(l[2] || l[3])[0]}</span>`);
    host.appendChild(row);
    return { row, qty: row.querySelector('.vte-line-qty'), data: l, labour: isLabour };
  };
  const lines = LINES.map(makeLine);
  const labourRows = lines.filter(r => r.labour), matRows = lines.filter(r => !r.labour);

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
  const setHours = i => { labSub.textContent = `${STATES[i].labourHours.toFixed(1)} hr × ${money(RATE)}`; };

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

  // Move every line and total from the draft to the add-ons state, flashing what changed.
  async function applyAddOns(ms = 900) {
    for (const r of lines) {
      const a = r.data[2], b = r.data[3];
      if (!a) { r.qty.textContent = b[0]; r.row.classList.add('vte-added', 'vte-filled'); restart(r.row, 'vte-changed'); }
      else if (a[0] !== b[0]) { r.qty.textContent = b[0]; restart(r.row, 'vte-changed'); }
    }
    setHours(1);
    const A = STATES[0], B = STATES[1];
    await Promise.all([
      countTo(labEl, A.labour, B.labour, ms), countTo(matEl, A.materials, B.materials, ms),
      countTo(subEl, A.subtotal, B.subtotal, ms), countTo(taxEl, A.tax, B.tax, ms), countTo(totalEl, A.total, B.total, ms)
    ]);
  }

  function reset() {
    root.classList.remove('vte-playing', 'vte-done', 'vte-checked', 'vte-addons-in', 'vte-warn-on');
    words.forEach(w => w.classList.remove('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.remove('vte-hl'));
    bars.forEach(b => b.classList.remove('vte-on'));
    PARAMS.forEach(p => p.row.classList.remove('vte-filled', 'vte-still'));
    steppers.forEach(s => { s.count.textContent = '0'; });
    lines.forEach(r => {
      r.row.classList.remove('vte-filled', 'vte-still', 'vte-added', 'vte-changed');
      r.qty.textContent = (r.data[2] || r.data[3])[0];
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
    steppers.forEach(s => { s.count.textContent = String(s.n); });
    lines.forEach(r => { r.row.classList.add('vte-filled', 'vte-still', 'vte-added'); r.qty.textContent = r.data[3][0]; });
    const F = STATES[1];
    setHours(1);
    labEl.textContent = money(F.labour); matEl.textContent = money(F.materials);
    subEl.textContent = money(F.subtotal); taxEl.textContent = money(F.tax); totalEl.textContent = money(F.total);
    timeEl.textContent = fmtTime(NOTE_SECONDS);
    setStatus('vte-dot--done', 'Draft ready to review');
    root.classList.add('vte-done', 'vte-checked', 'vte-addons-in', 'vte-warn-on');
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

    // 2. The model reads the measurements: metres to feet, storeys to wall height
    setStatus('vte-dot--work', 'Reading the measurements');
    for (const p of fillOrder) {
      if (!p.chip) { await wait(200); p.row.classList.add('vte-filled'); await wait(500); continue; }
      const span = root.querySelector(`.vte-k[data-k="${p.k}"]`);
      span.classList.add('vte-hl');
      await wait(250);
      await fly(span, p.target, p.chip);
      p.row.classList.add('vte-filled');
      await wait(150);
    }
    root.classList.add('vte-addons-in');
    await wait(300);

    // 3. The check says what isn't priced
    root.classList.add('vte-warn-on');
    setStatus('vte-dot--warn', 'Check: upper floor not priced');
    await wait(1600);
    root.classList.add('vte-checked');

    // 4. SiteKit's code drafts the estimate
    setStatus('vte-dot--work', 'Working out labour & materials');
    for (const r of labourRows) { if (r.data[2]) { r.row.classList.add('vte-filled'); await wait(140); } }
    const S0 = STATES[0];
    const labCount = countTo(labEl, 0, S0.labour, 600);
    let sum = 0;
    for (const r of matRows) {
      if (!r.data[2]) continue;
      r.row.classList.add('vte-filled');
      sum += r.data[2][1];
      matEl.textContent = money(sum);
      await wait(90);
    }
    matEl.textContent = money(S0.materials);
    await labCount;
    await Promise.all([countTo(subEl, 0, S0.subtotal, 700), countTo(taxEl, 0, S0.tax, 700), countTo(totalEl, 0, S0.total, 800)]);
    await wait(1200);

    // 5. The contractor adds doors and windows; the estimate recalculates
    setStatus('vte-dot--work', 'Contractor adds doors & windows');
    for (const s of steppers) {
      for (let i = 1; i <= s.n; i++) {
        restart(s.plus, 'vte-press');
        s.count.textContent = String(i);
        await wait(260);
      }
    }
    await applyAddOns();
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
