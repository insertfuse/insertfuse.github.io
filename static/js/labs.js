// Interactive method panels. Every map and count is computed from the real
// insertion masks in static/gallery, following the equations in the paper.
(() => {
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const press = (buttons, active) => buttons.forEach(b => b.setAttribute('aria-pressed', b === active));

  // Category gradients: colour the heatmap and explain the pointed cell.
  const heat = document.querySelector('.heat');
  const caption = document.querySelector('#gradients figcaption');
  const toggles = all(document, '[data-matrix]');
  const names = all(heat, 'thead th').map(th => th.textContent);
  const mix = (from, to, t) => from.map((v, i) => Math.round(v + (to[i] - v) * t));
  function paintHeat(kind) {
    for (const cell of all(heat, 'td[data-cosine]')) {
      const value = Number(cell.dataset[kind]);
      const strength = Math.min(1, Math.abs(value) / (kind === 'cosine' ? .25 : 80));
      const pole = kind === 'negative' || value < 0 ? [181,64,31] : [26,114,168];
      cell.style.background = `rgb(${mix([236,234,227], pole, strength)})`;
      cell.style.color = strength > .9 ? 'white' : 'inherit';
      cell.textContent = kind === 'cosine' ? value.toFixed(2).replace('-', '−') : value + '%';
    }
  }
  toggles.forEach(b => b.onclick = () => { press(toggles, b); paintHeat(b.dataset.matrix); });
  heat.addEventListener('pointerover', event => {
    const cell = event.target.closest('td[data-cosine]');
    if (!cell) return;
    const a = cell.parentElement.querySelector('th').textContent;
    const b = names[cell.cellIndex - 1].toLowerCase();
    caption.textContent = `${a} and ${b}: mean cosine ${Number(cell.dataset.cosine).toFixed(2).replace('-', '−')}, negative in ${cell.dataset.negative}% of the measurements.`;
  });
  paintHeat('cosine');

  // Reference CFG and IOPD panels swap between real outputs of each setting.
  all(document, '.swap').forEach(lab => {
    const buttons = all(lab, '.switch button');
    const shown = lab.querySelector('.shown');
    buttons.forEach(b => b.onclick = () => {
      press(buttons, b);
      shown.src = b.dataset.src;
      shown.alt = lab.querySelector('.switch').getAttribute('aria-label') + ': ' + b.textContent;
    });
    lab.addEventListener('pointerenter', () => buttons.forEach(b => { new Image().src = b.dataset.src; }), {once: true});
  });

  // Weight on the insertion region under the three ways to aggregate the loss.
  const balance = document.querySelector('#balance');
  const cover = balance.querySelector('input');
  function weigh() {
    const p = cover.value / 100;
    const weights = [p, 3 * p / (3 * p + 1 - p), 3 / 4];
    balance.querySelector('output').textContent = cover.value + '%';
    balance.querySelector('.area i').style.width = Math.sqrt(p) * 100 + '%';
    all(balance, '.bars div').forEach((row, i) => {
      row.querySelector('b').style.width = weights[i] * 100 + '%';
      row.querySelector('em').textContent = Math.round(weights[i] * 100) + '%';
    });
  }
  cover.oninput = weigh;
  weigh();

  // Mask geometry on the 64 x 64 token grid of a 1024 px image.
  const SIDE = 512, SCALE = 1024 / SIDE, GRID = 64, CELL = SIDE / GRID;
  function distance(inside) { // Exact squared distance transform, one axis at a time.
    const d = Float64Array.from(inside, v => v ? 1e9 : 0);
    const f = new Float64Array(SIDE), v = new Int32Array(SIDE), z = new Float64Array(SIDE + 1);
    const pass = (offset, stride) => {
      for (let q = 0; q < SIDE; q++) f[q] = d[offset + q * stride];
      let k = 0;
      v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
      for (let q = 1; q < SIDE; q++) {
        let s;
        do { s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k])); } while (s <= z[k] && --k >= 0);
        v[++k] = q; z[k] = s; z[k + 1] = Infinity;
      }
      for (let q = 0, i = 0; q < SIDE; q++) {
        while (z[i + 1] < q) i++;
        d[offset + q * stride] = (q - v[i]) ** 2 + f[v[i]];
      }
    };
    for (let x = 0; x < SIDE; x++) pass(x, SIDE);
    for (let y = 0; y < SIDE; y++) pass(y * SIDE, 1);
    return d;
  }
  const masks = {};
  function loadMask(key) {
    return masks[key] ??= (async () => {
      const image = new Image();
      image.src = `static/gallery/${key}-mask.png`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = SIDE;
      const context = canvas.getContext('2d', {willReadFrequently: true});
      context.drawImage(image, 0, 0, SIDE, SIDE);
      const pixels = context.getImageData(0, 0, SIDE, SIDE).data;
      const inside = Uint8Array.from({length: SIDE * SIDE}, (_, i) => pixels[i * 4] > 127);
      const inner = distance(inside), outer = distance(inside.map(v => 1 - v));
      return Float32Array.from(inside, (v, i) => (v ? Math.sqrt(inner[i]) - .5 : .5 - Math.sqrt(outer[i])) * SCALE);
    })();
  }
  // As in the released model: average the first two channels, max-pool the boundary.
  function geometry(signed, tau) {
    const maps = [0, 1, 2].map(() => new Float32Array(GRID * GRID));
    for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) {
      const d = signed[y * SIDE + x], i = Math.floor(y / CELL) * GRID + Math.floor(x / CELL);
      maps[0][i] += (d > 0) / CELL ** 2;
      maps[1][i] += Math.tanh(d / tau) / CELL ** 2;
      maps[2][i] = Math.max(maps[2][i], Math.exp(-Math.abs(d) / tau));
    }
    return maps;
  }

  const lab = document.querySelector('#geometry');
  const scenes = all(lab, '[data-scene]');
  const tau = lab.querySelector('input');
  const tiles = all(lab, '.maps figure');
  const dark = [24,25,20], gold = [255,205,139], teal = [47,157,179];
  let maps, latest = 0;
  async function drawGeometry() {
    const turn = ++latest;
    lab.querySelector('output').textContent = tau.value + ' px';
    const key = scenes.find(b => b.getAttribute('aria-pressed') === 'true').dataset.scene;
    const signed = await loadMask(key);
    if (turn !== latest) return;
    tiles[0].querySelector('img').src = `static/gallery/${key}-source.webp`;
    maps = geometry(signed, Number(tau.value));
    maps.forEach((map, n) => {
      const context = tiles[n + 1].querySelector('canvas').getContext('2d');
      const image = context.createImageData(GRID, GRID);
      map.forEach((v, i) => image.data.set([...mix(dark, v < 0 ? teal : gold, Math.abs(v)), 255], i * 4));
      context.putImageData(image, 0, 0);
    });
  }
  scenes.forEach(b => b.onclick = () => { press(scenes, b); drawGeometry(); });
  tau.oninput = drawGeometry;
  const grid = lab.querySelector('.maps');
  grid.addEventListener('pointermove', event => {
    const surface = event.target.closest('figure')?.firstElementChild;
    if (!surface || !maps) return;
    const box = surface.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left) / box.width * GRID);
    const y = Math.floor((event.clientY - box.top) / box.height * GRID);
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return;
    grid.classList.add('reading');
    grid.style.setProperty('--x', x);
    grid.style.setProperty('--y', y);
    maps.forEach((map, n) => { tiles[n + 1].querySelector('b').textContent = map[y * GRID + x].toFixed(2).replace('-', '−'); });
  });
  grid.addEventListener('pointerleave', () => {
    grid.classList.remove('reading');
    all(grid, 'b').forEach(b => { b.textContent = ''; });
  });

  // Tokens denoised per step. The student's region is the mask dilated by 32 px.
  const tokens = document.querySelector('#tokens');
  const choices = all(tokens, '[data-scene]');
  const boards = all(tokens, 'canvas');
  let turn = 0;
  async function drawTokens() {
    const id = ++turn;
    const key = choices.find(b => b.getAttribute('aria-pressed') === 'true').dataset.scene;
    const photo = new Image();
    photo.src = `static/gallery/${key}-source.webp`;
    const [signed] = await Promise.all([loadMask(key), photo.decode()]);
    if (id !== turn) return;
    const active = new Uint8Array(GRID * GRID);
    signed.forEach((d, i) => { if (d >= -32) active[Math.floor(i / SIDE / CELL) * GRID + Math.floor(i % SIDE / CELL)] = 1; });
    boards.forEach((canvas, n) => {
      const context = canvas.getContext('2d'), size = canvas.width / GRID;
      context.drawImage(photo, 0, 0, canvas.width, canvas.height);
      context.fillStyle = '#12130fb0';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#ffcd8bd0';
      for (let i = 0; i < active.length; i++) {
        if (n === 0 || active[i]) context.fillRect(i % GRID * size + 1, Math.floor(i / GRID) * size + 1, size - 2, size - 2);
      }
    });
    const count = active.reduce((sum, v) => sum + v, 0);
    tokens.querySelectorAll('figcaption b')[1].textContent = count.toLocaleString('en-US') + ' tokens per step';
  }
  choices.forEach(b => b.onclick = () => { press(choices, b); drawTokens(); });

  // The masks are only read once a panel is close to the viewport.
  function near(element, run) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      run().catch(() => { element.hidden = true; });
    }, {rootMargin: '600px'});
    observer.observe(element);
  }
  near(lab, drawGeometry);
  near(tokens, drawTokens);
})();
