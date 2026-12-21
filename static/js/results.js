// Result views. Charts read their numbers from the tables on the page.
(() => {
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const press = (buttons, active) => buttons.forEach(b => b.setAttribute('aria-pressed', b === active));

  // InsertFuse against one other method on the five cases of Figure 3.
  const versus = document.querySelector('#versus');
  const cases = all(versus, '[data-case]');
  const methods = all(versus, '[data-method]');
  const wipe = versus.querySelector('.wipe');
  const slider = wipe.querySelector('input');
  let example = cases.find(b => b.getAttribute('aria-pressed') === 'true'), method = methods[0];
  const file = (key, name) => `static/compare/${key}-${name}.webp`;
  function show() {
    const key = example.dataset.case;
    press(cases, example);
    press(methods, method);
    versus.querySelector('#versus-ref').src = file(key, 'ref');
    versus.querySelector('#versus-source').src = file(key, 'source');
    versus.querySelector('#versus-note').textContent = example.dataset.note;
    wipe.querySelector('.after').src = file(key, 'insertfuse');
    const other = wipe.querySelector('.before');
    other.src = file(key, method.dataset.method);
    other.alt = method.textContent + ' result';
    wipe.querySelector('span').textContent = method.textContent;
  }
  cases.forEach(b => b.onclick = () => { example = b; show(); });
  methods.forEach(b => b.onclick = () => { method = b; show(); });
  slider.oninput = () => wipe.style.setProperty('--pos', slider.value + '%');
  versus.addEventListener('pointerenter', () => methods.forEach(b => { new Image().src = file(example.dataset.case, b.dataset.method); }), {once: true});

  // A thin bar under every score places it between the weakest and the strongest method.
  for (const table of all(document, '#results table, #ablation table')) {
    if (table.closest('#study')) continue;
    all(table, 'thead th').slice(1).forEach((head, column) => {
      const cells = all(table, 'tbody tr').map(row => row.cells[column + 1]);
      const values = cells.map(cell => parseFloat(cell.textContent));
      const lower = head.textContent.includes('↓');
      const worst = lower ? Math.max(...values) : Math.min(...values);
      const best = lower ? Math.min(...values) : Math.max(...values);
      cells.forEach((cell, i) => cell.style.setProperty('--score', (values[i] - worst) / (best - worst)));
    });
  }

  // User study: one bar chart per criterion.
  const study = document.querySelector('#study table');
  const votes = document.querySelector('#votes');
  const score = (row, column) => parseFloat(row.cells[column + 1].textContent);
  const ranked = all(study, 'tbody tr').sort((a, b) => score(b, 0) - score(a, 0));
  all(study, 'thead th').slice(1).forEach((head, column) => {
    const chart = document.createElement('figure');
    const title = document.createElement('figcaption');
    title.textContent = head.textContent.replace(' (%)', '');
    const bars = document.createElement('div');
    bars.className = 'bars';
    for (const row of ranked) {
      const name = row.cells[0].textContent, value = score(row, column);
      const line = document.createElement('div');
      if (name === 'InsertFuse') line.className = 'ours';
      line.innerHTML = '<span></span><i><b></b></i><em></em>';
      line.querySelector('span').textContent = name;
      line.querySelector('b').style.width = value / .6 + '%';
      line.querySelector('em').textContent = value.toFixed(1) + '%';
      bars.append(line);
    }
    chart.append(title, bars);
    votes.append(chart);
  });

  // Sampling time, played at ten times the measured speed.
  const race = document.querySelector('#race');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function run() {
    if (reduced.matches) return;
    race.classList.remove('running');
    void race.offsetWidth;
    race.classList.add('running');
  }
  race.querySelector('button').onclick = run;
  const start = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    start.disconnect();
    run();
  }, {threshold: .6});
  start.observe(race);
})();
