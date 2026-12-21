const select = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const header = select('header');
const menu = select('#menu');
function toggleMenu(open) {
  header.classList.toggle('open', open);
  menu.textContent = open ? 'Close' : 'Menu';
  menu.setAttribute('aria-expanded', open);
}
menu.onclick = () => toggleMenu(!header.classList.contains('open'));
header.addEventListener('click', event => {
  if (event.target.closest('a')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') toggleMenu(false);
});
const sections = all('section[id]');
const navLinks = all('nav a');
function scrollPage() {
  header.classList.toggle('pinned', scrollY > 50);
  const current = sections.findLast(section => section.getBoundingClientRect().top < innerHeight * .4);
  for (const link of navLinks) link.classList.toggle('active', link.hash === '#' + (current?.dataset.nav || current?.id));
}
addEventListener('scroll', scrollPage, {passive:true});
scrollPage();

const gallery = all('.work');
const path = (key,type) => 'static/gallery/' + key + '-' + type + '.webp';
const compare = select('#compare');
const wipe = compare.querySelector('.wipe');
const handle = wipe.querySelector('input');
let current;
function split(value) {
  handle.value = value;
  wipe.style.setProperty('--pos',value + '%');
}
handle.oninput = () => split(handle.value);
function showWork(work) {
  current = work;
  const visible = gallery.filter(b => !b.hidden);
  const {key,category} = work.dataset;
  select('#count').textContent = (visible.indexOf(work) + 1) + ' / ' + visible.length;
  select('#category').textContent = category;
  select('.subject img').src = path(key,'ref');
  wipe.querySelector('.before').src = path(key,'source');
  wipe.querySelector('.after').src = select('.compare-footer a').href = path(key,'result');
  wipe.querySelector('.after').alt = work.querySelector('img').alt;
  split(40);
  if (!compare.open) compare.showModal();
}
function step(direction) {
  const visible = gallery.filter(b => !b.hidden);
  showWork(visible[(visible.indexOf(current) + direction + visible.length) % visible.length]);
}
gallery.forEach((work,i) => {
  work.onclick = () => showWork(work);
  work.style.setProperty('--delay', (i % 4) * 65 + 'ms');
});
select('#dismiss').onclick = () => compare.close();
select('#prev').onclick = () => step(-1);
select('#next').onclick = () => step(1);
compare.onclick = e => { if(e.target === compare) compare.close(); };
compare.onkeydown = e => {
  if(e.target === handle) return;
  if(e.key === 'ArrowRight') step(1);
  if(e.key === 'ArrowLeft') step(-1);
};
const filters = all('.filters button');
filters.forEach((button,index) => button.onclick = () => {
  filters.forEach(b => b.setAttribute('aria-pressed', b === button));
  select('.wall').classList.toggle('filtered',index !== 0);
  gallery.forEach(work => work.hidden = index !== 0 && work.dataset.category !== button.textContent);
});
if('IntersectionObserver' in window){
  const appear = new IntersectionObserver(entries => {
    for (const entry of entries) if(entry.isIntersecting) {
      entry.target.classList.add(entry.target.matches('.work') ? 'entered' : 'seen');
      appear.unobserve(entry.target);
    }
  });
  [...gallery,...sections].forEach(el=>appear.observe(el));
}

const datasets = document.querySelectorAll('.datasets button');
function showDataset(selected) {
  for (const button of datasets) {
    button.setAttribute('aria-pressed', String(button === selected));
    document.getElementById(button.getAttribute('aria-controls')).hidden = button !== selected;
  }
}
datasets.forEach(button => button.addEventListener('click', () => showDataset(button)));
showDataset(datasets[0]);
document.body.classList.add('ready');

const dialog = document.querySelector('#lightbox');
const viewer = dialog.querySelector('.viewer');
const image = viewer.querySelector('img');
const enlarge = document.querySelector('#enlarge');
document.querySelectorAll('.zoom').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    image.src = link.href;
    image.alt = link.querySelector('img')?.alt || link.getAttribute('aria-label') || 'All sixteen insertion examples in Figure 1';
    viewer.classList.remove('large');
    enlarge.textContent = 'Full size';
    dialog.showModal();
    viewer.scrollTo(0, 0);
  });
});
enlarge.addEventListener('click', () => {
  enlarge.textContent = viewer.classList.toggle('large') ? 'Fit to screen' : 'Full size';
});
document.querySelector('#close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});

const copy = document.querySelector('#copy');
const citation = document.querySelector('#bibtex-code');
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(citation.textContent);
    copy.textContent = 'Copied';
  } catch {
    window.getSelection().selectAllChildren(citation);
    copy.textContent = 'Text selected';
  }
  setTimeout(() => { copy.textContent = 'Copy BibTeX'; }, 2200);
});

const overview = document.querySelector('#overview');
const chapters = [...document.querySelectorAll('.chapters button')];

function playOverview(start) {
  if (start !== undefined) overview.currentTime = start;
  overview.scrollIntoView({block: 'center'});
  overview.focus({preventScroll: true});
  overview.play().catch(() => {
    // The native controls still work if the browser prevents playback.
  });
}

document.querySelector('#watch').addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  playOverview();
});

chapters.forEach(button => {
  button.addEventListener('click', () => playOverview(Number(button.dataset.start)));
});

overview.addEventListener('timeupdate', () => {
  const current = chapters.findLast(button => Number(button.dataset.start) <= overview.currentTime);
  if (!current || current.hasAttribute('aria-current')) return;
  chapters.forEach(button => button.removeAttribute('aria-current'));
  current.setAttribute('aria-current', 'true');
});

const diagram = document.querySelector('#architecture');
const toggleFigure = document.querySelector('#toggle-figure');
const figureTime = document.querySelector('#figure-time');
diagram.controls = false;

function playFigure() {
  if (diagram.ended) diagram.currentTime = 0;
  diagram.play().catch(() => {
    if (diagram.paused) toggleFigure.textContent = 'Play';
  });
}

toggleFigure.addEventListener('click', () => {
  if (diagram.paused) playFigure();
  else diagram.pause();
});
diagram.addEventListener('play', () => { toggleFigure.textContent = 'Pause'; });
diagram.addEventListener('pause', () => { toggleFigure.textContent = diagram.ended ? 'Replay' : 'Play'; });
diagram.addEventListener('ended', () => { toggleFigure.textContent = 'Replay'; });
diagram.addEventListener('timeupdate', () => { figureTime.value = diagram.currentTime; });
figureTime.addEventListener('input', () => {
  const time = Number(figureTime.value);
  diagram.pause();
  if (diagram.networkState === HTMLMediaElement.NETWORK_EMPTY) diagram.load();
  diagram.currentTime = time;
});

// Show the whole figure after one pass. A reader can also scrub it or replay it.
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < 0.5) return;
    observer.disconnect();
    if (diagram.paused && !diagram.currentTime && overview.paused) playFigure();
  }, {threshold: 0.5});
  observer.observe(diagram);
}
