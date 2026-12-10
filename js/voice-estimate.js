/* Voice note → estimate animation (SiteKit case study, Fig. 9).
   Markup lives in sitekit.html (.vte); styles in css/site.css under "Voice-to-estimate animation".
   The model reads the measurements out of the note; code works out labour and materials.
   Loops while on screen, pauses when scrolled away or the tab is hidden,
   and shows the finished estimate without motion for prefers-reduced-motion. */
(() => {
  const root = document.querySelector('.vte');
  if (!root) return;
  const $ = s => root.querySelector(s);

  // ---------- Content ----------
  const NOTE_SECONDS = 16;
  const TRANSCRIPT = [
    ['Pole barn for the Mitchells out on Line 3. '],
    ['44 by 24', 'size'],
    [', '],
    ['12-foot walls', 'walls'],
    [', '],
    ['4/12 pitch', 'pitch'],
    ['. '],
    ['Steel roof and walls', 'steel'],
    [', '],
    ['trusses every 4 feet', 'truss'],
    [". I'll add the doors and windows after."]
  ];
  const SPECS = [
    { k: 'size',  label: '44 × 24 ft' },
    { k: 'walls', label: '12 ft walls' },
    { k: 'pitch', label: '4/12 pitch' },
    { k: 'steel', label: 'Steel roof + walls' },
    { k: 'truss', label: 'Trusses 4 ft o.c.' }
  ];
  const RATE = 85;
  const LABOUR = [
    ['Dig holes & set posts', 16],
    ['Set trusses, girts & purlins', 24],
    ['Install roof panels', 14],
    ['Install wall panels', 20],
    ['Install trim', 12],
    ['Hang doors & windows', 10]
  ];
  // [name, quantity shown, line price]. Line items follow a real SiteKit pole barn estimate,
  // with quantities recalculated from the dimensions (Dec 2026 check): 44 × 24 ft, 12 ft walls,
  // 4/12 pitch, 1.5 ft overhangs, purlins and girts 24 in. on centre, posts 8 ft max spacing.
  // Prices are sample rates, checked against Ontario retail and rental prices (Dec 2026).
  const MATS = [
    ['6x6x20 treated posts', '×18', 18 * 200],
    ['Concrete for post holes', '×18', 18 * 36],
    ['Roof trusses', '×12', 12 * 300],
    ['2x6x12 girts & purlins', '×139', 139 * 15.5],
    ['29ga steel panel, roof & walls', '2889 sq ft', 2889 * 2.5],
    ['Screws & washers', '2889 sq ft', 2889 * 0.12],
    ['Synthetic underlayment', '1338 sq ft', 1338 * 0.35],
    ['Ridge cap', '47 linear ft', 47 * 6.5],
    ['Eave / drip edge', '94 linear ft', 94 * 3.25],
    ['Gable / rake trim', '57 linear ft', 57 * 5.5],
    ['Corner trim', '52 linear ft', 52 * 5.5],
    ['Base / J-channel trim', '106 linear ft', 106 * 3.75],
    ['Closure strip & butyl tape', '141 linear ft', 141 * 1.6],
    ['Telehandler rental', '2 day', 2 * 650],
    ['Mobilization', '1 job', 350]
  ];
  const HAND = [
    ['Overhead door 12x12', '×2', 2 * 3400],
    ['Walk door', '×2', 2 * 650],
    ['Window', '×3', 3 * 420]
  ];
  const TAX = 0.13;

  // ---------- Build ----------
  const money = n => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
  const round2 = n => Math.round(n * 100) / 100;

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

  const specsEl = $('.vte-specs');
  for (const sp of SPECS) {
    const slot = document.createElement('span');
    slot.className = 'vte-slot';
    slot.innerHTML = `<span>${sp.label}</span>`;
    specsEl.appendChild(slot);
    sp.slot = slot;
  }

  const line = (host, name, qty, cls) => {
    const row = document.createElement('div');
    row.className = 'vte-line ' + (cls || '');
    row.innerHTML = `<span class="vte-skel"></span><span class="vte-line-name">${name}</span><span class="vte-line-qty">${qty}</span>`;
    host.appendChild(row);
    return row;
  };
  const labourEl = $('.vte-labour-rows'), matsEl = $('.vte-mat-rows'), handEl = $('.vte-hand-rows');
  const labourRows = LABOUR.map(([n, h]) => line(labourEl, n, `${h} hr`));
  const matRows = MATS.map(([n, q]) => line(matsEl, n, q, 'vte-line--sm'));
  const handRows = HAND.map(([n, q]) => line(handEl, n, q, 'vte-line--sm'));

  const hours = LABOUR.reduce((s, [, h]) => s + h, 0);
  const labourCost = round2(hours * RATE);
  const allMat = round2([...MATS, ...HAND].reduce((s, m) => s + m[2], 0));
  const subtotal = round2(labourCost + allMat);
  const tax = round2(subtotal * TAX);
  const total = round2(subtotal + tax);
  $('.vte-labour-sub').textContent = `${hours.toFixed(0)} hr × ${money(RATE)}`;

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
  const countTo = (el, from, to, ms = 700) => tween(ms, p => { el.textContent = money(from + (to - from) * ease(p)); });
  const setStatus = (cls, label) => { dot.className = 'vte-dot ' + cls; statusText.textContent = label; };
  const fmtTime = s => '0:' + String(s).padStart(2, '0');

  function fly(fromEl, toEl, label) {
    const c = root.getBoundingClientRect(), a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const chip = document.createElement('div');
    chip.className = 'vte-chip'; chip.textContent = label;
    root.appendChild(chip);
    const w = chip.offsetWidth, h = chip.offsetHeight;
    const x0 = a.left - c.left, y0 = a.top - c.top + a.height / 2 - h / 2;
    chip.style.left = x0 + 'px'; chip.style.top = y0 + 'px';
    const dx = (b.left - c.left + b.width / 2 - w / 2) - x0;
    const dy = (b.top - c.top + b.height / 2 - h / 2) - y0;
    const anim = chip.animate([
      { transform: 'translate(0,0) scale(.85)', opacity: 0 },
      { transform: 'translate(0,-8px) scale(1)', opacity: 1, offset: .2, easing: 'cubic-bezier(.55,0,.25,1)' },
      { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 1, offset: .85 },
      { transform: `translate(${dx}px,${dy}px) scale(1)`, opacity: 0 }
    ], { duration: 950, fill: 'forwards' });
    return anim.finished.then(() => chip.remove());
  }

  const allRows = [...labourRows, ...matRows, ...handRows];
  function reset() {
    root.classList.remove('vte-playing', 'vte-done', 'vte-checked');
    words.forEach(w => w.classList.remove('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.remove('vte-hl'));
    bars.forEach(b => b.classList.remove('vte-on'));
    SPECS.forEach(s => s.slot.classList.remove('vte-filled'));
    allRows.forEach(r => r.classList.remove('vte-filled', 'vte-still'));
    labEl.textContent = matEl.textContent = subEl.textContent = taxEl.textContent = totalEl.textContent = '—';
    timeEl.textContent = fmtTime(0);
    setStatus('', 'Voice note');
  }

  function showFinal() {
    words.forEach(w => w.classList.add('vte-in'));
    root.querySelectorAll('.vte-k').forEach(k => k.classList.add('vte-hl'));
    bars.forEach(b => b.classList.add('vte-on'));
    SPECS.forEach(s => s.slot.classList.add('vte-filled'));
    allRows.forEach(r => r.classList.add('vte-filled', 'vte-still'));
    labEl.textContent = money(labourCost); matEl.textContent = money(allMat);
    subEl.textContent = money(subtotal); taxEl.textContent = money(tax); totalEl.textContent = money(total);
    timeEl.textContent = fmtTime(NOTE_SECONDS);
    setStatus('vte-dot--done', 'Draft ready to review');
    root.classList.add('vte-done', 'vte-checked');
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
    await wait(400);

    // 2. The model pulls out the measurements
    setStatus('vte-dot--work', 'Pulling out the measurements');
    for (const sp of SPECS) {
      const span = root.querySelector(`.vte-k[data-k="${sp.k}"]`);
      span.classList.add('vte-hl');
      await wait(250);
      await fly(span, sp.slot, sp.label);
      sp.slot.classList.add('vte-filled');
      await wait(100);
    }
    root.classList.add('vte-checked');
    await wait(500);

    // 3. Code works out labour and materials from them
    setStatus('vte-dot--work', 'Working out labour & materials');
    for (const r of labourRows) { r.classList.add('vte-filled'); await wait(160); }
    const labCount = countTo(labEl, 0, labourCost, 600);
    let sum = 0;
    for (let i = 0; i < matRows.length; i++) {
      matRows[i].classList.add('vte-filled');
      sum += MATS[i][2];
      matEl.textContent = money(sum);
      await wait(95);
    }
    await labCount;
    await wait(500);

    // 4. Doors and windows, added by hand
    setStatus('vte-dot--work', 'Doors & windows added by hand');
    for (let i = 0; i < handRows.length; i++) {
      handRows[i].classList.add('vte-filled');
      const before = sum; sum += HAND[i][2];
      await countTo(matEl, before, sum, 350);
      await wait(200);
    }

    // 5. Totals, then the draft waits for a person
    await Promise.all([countTo(subEl, 0, subtotal, 800), countTo(taxEl, 0, tax, 800), countTo(totalEl, 0, total, 900)]);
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
