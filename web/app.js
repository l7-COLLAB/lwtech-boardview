const byId = (id) => document.getElementById(id);
const engine = byId('engine');
const fileInput = byId('local-files');
const viewerFeedback = byId('viewer-feedback');
const detailBar = byId('detail-bar');
const boardSelection = byId('board-selection');
const tracesButton = byId('board-traces');
const detailButton = byId('board-inspect');
const links = document.querySelectorAll('nav a');
const sections = ['inicio', 'visualizador', 'catalogo'];
let catalogStarted = false;

function drawRoute() {
  const requested = window.location.hash.slice(1);
  const active = sections.includes(requested) ? requested : 'inicio';
  for (const name of sections) byId(name).hidden = name !== active;
  for (const link of links) {
    if (link.hash === '#' + active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (active === 'catalogo' && !catalogStarted) {
    catalogStarted = true;
    void loadCatalog();
  }
  window.scrollTo(0, 0);
}

function activateViewer() {
  if (location.hash !== '#visualizador') {
    location.hash = 'visualizador';
    drawRoute();
  }
  viewerFeedback.textContent = 'Lendo arquivo…';
}

function getEngine() {
  const api = engine.contentWindow?.boardloupe;
  if (api?.openFiles) return Promise.resolve(api);
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
      reject(new Error('O visualizador não respondeu.'));
    }, 8000);
    const check = () => {
      clearTimeout(timeout);
      controller.abort();
      const loaded = engine.contentWindow?.boardloupe;
      if (loaded?.openFiles) resolve(loaded);
      else reject(new Error('O visualizador não carregou.'));
    };
    engine.addEventListener('load', check, { once: true, signal: controller.signal });
  });
}

function bindBoardControls(api) {
  function update() {
    const { board, sel, prefs } = api.store.get();
    detailBar.hidden = !board;
    if (!board) return;
    const model = board.model;
    tracesButton.disabled = !model.caps.traces;
    tracesButton.title = model.caps.traces ? 'Mostrar ou ocultar as trilhas de cobre' : 'Este arquivo não contém geometria de trilhas.';
    tracesButton.setAttribute('aria-pressed', String(model.caps.traces && prefs.showTraces));
    detailButton.setAttribute('aria-pressed', String(prefs.inspector));
    const labels = {
      part: () => 'Componente ' + model.parts.name[sel.index] + ' · toque de novo para aproximar mais',
      pin: () => 'Pad ' + (model.parts.name[model.pins.part[sel.index]] || '') + ' · pino ' + model.pins.number[sel.index],
      net: () => 'Rede ' + model.nets.name[sel.index],
      via: () => 'Via ' + (sel.index + 1),
    };
    const message = labels[sel.kind]?.() || 'Selecione um componente na placa para aproximar.';
    if (boardSelection.textContent !== message) boardSelection.textContent = message;
  }
  api.store.subscribe(update);
  byId('board-fit').onclick = () => api.viewer.fit();
  tracesButton.onclick = () => api.setPrefs({ showTraces: !api.store.get().prefs.showTraces });
  detailButton.onclick = () => api.setPrefs({ inspector: !api.store.get().prefs.inspector });
  update();
}

engine.addEventListener('load', () => {
  const api = engine.contentWindow?.boardloupe;
  if (api?.setPrefs) bindBoardControls(api);
});

let openRequest = 0;
async function openBoard(getFiles, demo = false) {
  const request = ++openRequest;
  activateViewer();
  try {
    const [files, api] = await Promise.all([getFiles(), getEngine()]);
    if (openRequest !== request) return;
    await api.openFiles(files);
    if (openRequest !== request) return;
    const state = api.store.get();
    if (state.error) {
      viewerFeedback.textContent = 'O arquivo não abriu. Veja o diagnóstico no visualizador.';
    } else if (state.board) {
      if (demo && state.board.model.caps.traces) api.setPrefs({ showTraces: true });
      viewerFeedback.textContent = demo ? 'Demonstração carregada · placa aberta Glasgow revC3' : 'Placa carregada · ' + files[0].name;
    } else {
      viewerFeedback.textContent = 'Importação cancelada.';
    }
  } catch (error) {
    if (openRequest === request) viewerFeedback.textContent = error.message;
  }
}

async function getDemo() {
  const response = await fetch('./data/glasgow-demo.cad');
  if (!response.ok) throw new Error('A demonstração está indisponível.');
  return [new File([await response.blob()], 'glasgow-demo.cad')];
}

for (const id of ['open-local', 'viewer-local']) byId(id).addEventListener('click', () => fileInput.click());
for (const id of ['open-demo', 'viewer-demo', 'demo-preview']) byId(id).addEventListener('click', () => void openBoard(getDemo, true));
fileInput.addEventListener('change', () => {
  const files = Array.from(fileInput.files);
  fileInput.value = '';
  if (files.length) void openBoard(() => files);
});
window.addEventListener('hashchange', drawRoute);

function readCsv(data) {
  return data.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/).slice(1).map((line) =>
    Array.from(line.matchAll(/"((?:[^"]|"")*)"(?:;|$)/g), ([, value]) => value.replaceAll('""', '"'))
  );
}

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9+]/g, '');
const pageSize = 24;
let records = [];
let page = 1;

async function loadCatalog() {
  try {
    const response = await fetch('./data/catalogo-zxw.csv');
    if (!response.ok) throw new Error('Não foi possível carregar o catálogo.');
    records = readCsv(await response.text()).filter((row) => row.length === 9).map(
      ([make, model, , code, view, reference, , , source]) =>
        ({ make, model, code, view, source, terms: fold([make, model, code, reference].join(' ')) })
    );
    if (!records.length) throw new Error('O catálogo está vazio.');
    for (const make of new Set(records.map((row) => row.make))) byId('make').add(new Option(make, make));
    renderCatalog();
  } catch (error) {
    byId('catalog-summary').textContent = error.message;
  }
}

function renderCatalog() {
  const terms = byId('query').value.trim().split(/\s+/).map(fold).filter(Boolean);
  const make = byId('make').value;
  const matches = records.filter((row) => (!make || make === row.make) && terms.every((term) => row.terms.includes(term)));
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  page = Math.min(page, pages);
  const result = document.createDocumentFragment();
  for (const row of matches.slice((page - 1) * pageSize, page * pageSize)) {
    const tr = document.createElement('tr');
    for (const value of [row.make, row.model, row.code, row.view]) {
      tr.insertCell().textContent = value || '—';
    }
    const a = document.createElement('a');
    const source = new URL(row.source);
    if (source.protocol === 'https:' && ['zxwtools.com', 'www.zxwtools.com', 'usaz.zxwsoft.com'].includes(source.hostname)) {
      a.href = source.href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = 'ZXW';
      a.setAttribute('aria-label', 'Ver referência ZXW de ' + row.model);
      tr.insertCell().append(a);
    } else {
      tr.insertCell().textContent = '—';
    }
    result.append(tr);
  }
  byId('catalog-rows').replaceChildren(result);
  byId('catalog-summary').textContent = matches.length ? matches.length.toLocaleString('pt-BR') + (matches.length === 1 ? ' referência encontrada' : ' referências encontradas') : 'Nenhuma referência encontrada.';
  byId('page').textContent = 'Página ' + page + ' de ' + pages;
  byId('prev').disabled = page === 1;
  byId('next').disabled = page === pages;
}

for (const id of ['query', 'make']) byId(id).addEventListener('input', () => { page = 1; renderCatalog(); });
byId('prev').addEventListener('click', () => { page -= 1; renderCatalog(); });
byId('next').addEventListener('click', () => { page += 1; renderCatalog(); });

const canvas = byId('board-preview');
const ctx = canvas.getContext('2d');
function drawArtwork() {
  const { width, height } = canvas.getBoundingClientRect();
  if (!ctx || !width || !height) return;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#121d17';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#23372a';
  ctx.lineWidth = .65;
  for (let x = 0; x <= width; x += 22) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = 0; y <= height; y += 22) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }
  ctx.translate(width * .51, height * .48);
  ctx.rotate(-.22);
  const scale = Math.min(width / 460, height / 300);
  ctx.scale(scale, scale);

  function trace(points, color, thickness = 1.5) {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }
  function box(x, y, w, h, fill, stroke) {
    ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill(); ctx.stroke();
  }
  function via(x, y, radius = 3) {
    ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fillStyle = '#17251d'; ctx.fill(); ctx.strokeStyle = '#7cb086'; ctx.lineWidth = 1.1; ctx.stroke();
  }
  box(-178, -102, 356, 204, '#213a2b', '#79a887');
  for (let i = 0; i < 16; i++) {
    const y = -76 + i * 9.7;
    const jog = (i % 6) * 5;
    trace([[-151, y], [-104 + jog, y], [-75 + jog, y + (i < 8 ? 24 : -24)], [-45, y + (i < 8 ? 24 : -24)]], i === 7 ? '#ceff9f' : '#578964', i === 7 ? 2.5 : 1.25);
    via(-151, y);
    trace([[47, y / 1.6], [85 + jog, y / 1.6], [106 + jog, y], [150, y]], i === 7 ? '#ceff9f' : '#62936f', i === 7 ? 2.5 : 1.25);
    via(150, y);
  }
  for (const [x, y, w, h] of [[-53,-47,106,94],[-128,-68,38,39],[82,-65,35,32],[87,43,45,30],[-123,43,39,29],[-27,67,55,18]]) {
    box(x, y, w, h, '#131c17', '#9aba9c');
    ctx.fillStyle = '#89a58b';
    for (let j = 5; j < w - 4; j += 6) {
      ctx.fillRect(x + j, y - 5, 2, 6);
      ctx.fillRect(x + j, y + h - 1, 2, 6);
    }
  }
  for (const [x,y] of [[-162,-86],[162,-86],[-162,86],[162,86],[-70,69],[65,-71]]) via(x,y,5);
  ctx.font = '600 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#bae0bc';
  ctx.fillText('U1', 0, 5);
}
new ResizeObserver(drawArtwork).observe(canvas);
drawRoute();
