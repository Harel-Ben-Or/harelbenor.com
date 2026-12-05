// Scout House: draws the room, the seventeen agents, their panels and the tracker.
const LABEL = { ai: 'AI', cyber: 'Cyber', data: 'Data', defense: 'Defense', fintech: 'Fintech', gaming: 'Gaming',
  geospatial: 'Geospatial', govtech: 'GovTech', intelligence: 'Intelligence', medtech: 'Medtech', mobility: 'Mobility', retail: 'Retail' };

// Names and looks come from the village roster. Persona lines are character flavour.
const AGENTS = [
  { id: 'rivka', name: 'Rivka', role: 'Manager', kind: 'manager', when: 'Every day when the last domain search agent finishes, 10:00 at the latest (Israel time)',
    does: 'Opens the company\'s official page for the day\'s leads and unconfirmed finds, merges the twelve agents\' finds, removes duplicates, rates the roles and writes one daily report.',
    persona: 'Clipboard in hand, patient with everything except a duplicate.' },
  { id: 'tamar', name: 'Tamar', role: 'Job checker', kind: 'checker', when: 'Every day, after the report',
    does: 'Re-reads every open posting on the company\'s own site and closes the ones that are gone. When unsure she asks instead of guessing.',
    persona: 'Carries a magnifying glass and does not take a posting\'s word for it.' },
  { id: 'avi', name: 'Avi', role: 'Email checker', kind: 'inbox', when: 'Every day at 08:00 (Israel time)',
    does: 'Reads the inbox once a day, updates the status of jobs in the database, and passes new leads to the distributor. What he reads is private, so nothing from it is shown here.',
    persona: 'Cheerful, punctual, and says nothing about what is in the mail.' },
  { id: 'noa', name: 'Noa', role: 'Aggregator checker', kind: 'helper', when: 'Every morning, started by the manager',
    does: 'Checks the job sites once for all twelve domains, so twelve agents do not each run the same searches. She only points: a posting counts for nothing until it is seen on the company\'s official page.',
    persona: 'Binoculars round her neck and a stack of newspapers under her arm. She reads everything and believes none of it yet.',
    facts: [['1 run', 'instead of twelve agents searching the same sites'], ['45', 'searches at most per run'], ['0', 'postings logged without an official page']] },
  { id: 'ziv', name: 'Ziv', role: 'Distributor', kind: 'helper', when: 'Every morning, after Noa',
    does: 'Looks up every new company in the database. If nobody owns it, gives it exactly one owning domain search agent: one whose domain it fits, and among those the one with the fewest companies. A company that has an owner never gets a second one.',
    persona: 'Sorting vest, a tray of envelopes, and one rule: one company, one desk.',
    facts: [['1,853', 'companies, each with one owner'], ['3,341', 'watchlist entries before, counting repeats'], ['1', 'owner per company, never two']] },
  { id: 'maya', name: 'Maya', domain: 'ai', persona: 'Violet streak, white hoodie, and little patience for a role that is machine-learning engineering in disguise.' },
  { id: 'gal', name: 'Gal', domain: 'data', persona: 'Round glasses, burgundy cardigan, and a soft spot for a well-kept data catalogue.' },
  { id: 'itai', name: 'Itai', domain: 'cyber', persona: 'Black hoodie, green-tinted glasses, and a habit of reading a careers page twice.' },
  { id: 'omer', name: 'Omer', domain: 'defense', persona: 'Field jacket and boots. Plain reports, and the official boards he could not read are listed too.' },
  { id: 'yoav', name: 'Yoav', domain: 'intelligence', persona: 'Trench coat, grey at the temples, and a note of where every lead came from.' },
  { id: 'dana', name: 'Dana', domain: 'geospatial', persona: 'Field vest, rolled map, and the smallest beat in the house. She knows every company on it.' },
  { id: 'eitan', name: 'Eitan', domain: 'govtech', persona: 'Charcoal suit and blue tie. He reads tender notices for fun.' },
  { id: 'roni', name: 'Roni', domain: 'fintech', persona: 'Emerald blazer, and a quick eye for which payments company is hiring again.' },
  { id: 'yael', name: 'Yael', domain: 'medtech', persona: 'White coat over scrubs. She checks the posting the way she would check a chart.' },
  { id: 'shira', name: 'Shira', domain: 'mobility', persona: 'Cycles in, helmet on her bag, and covers anything that moves people or parcels.' },
  { id: 'lior', name: 'Lior', domain: 'retail', persona: 'Orange shop apron, and a running list of who sells what online.' },
  { id: 'ido', name: 'Ido', domain: 'gaming', persona: 'Blue hair, headset, and firm opinions on which studios are really hiring.' },
];
for (const a of AGENTS) if (a.domain) {
  a.kind = 'scout'; a.role = LABEL[a.domain] + ' domain search agent'; a.when = 'Every day at 08:00 (Israel time)';
  a.does = `Covers ${LABEL[a.domain]} companies in Israel: reads the news first, then checks the careers pages of the companies this agent owns, and writes down what was learned for the next run. No other agent checks the same company.`;
}
const byId = Object.fromEntries(AGENTS.map((a) => [a.id, a]));

// ---- room layout (704 x 528, one unit = one art pixel) ----------------------
const W = 704, H = 678, WALL = 168;
const SEATS = [];                       // { id, cx (centre of the person), deskX, deskY, boss }
SEATS.push({ id: 'tamar', cx: 44, deskX: 70, deskY: 204 });
SEATS.push({ id: 'rivka', cx: 268, deskX: 300, deskY: 204, boss: true });
SEATS.push({ id: 'avi', cx: 548, deskX: 574, deskY: 204 });
SEATS.push({ id: 'noa', cx: 216, deskX: 242, deskY: 308 });
SEATS.push({ id: 'ziv', cx: 388, deskX: 414, deskY: 308 });
const ROWS = [['maya', 'gal', 'itai', 'omer'], ['yoav', 'dana', 'eitan', 'roni'], ['yael', 'shira', 'lior', 'ido']];
ROWS.forEach((row, r) => row.forEach((id, c) => SEATS.push({ id, cx: 44 + c * 172, deskX: 70 + c * 172, deskY: 402 + r * 94 })));

const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + src)); i.src = src; });
const fmt = (n) => (n == null ? 'not logged' : n.toLocaleString('en-US'));
const short = (n) => (n == null ? 'not logged' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(n));
const day = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

// The first frame of each sheet faces the camera. Frame sizes differ per character,
// so read the size from the sheet (8 columns) and trim the empty margin.
const FRAME_H = { rivka: 112, tamar: 104, avi: 96, yael: 104, omer: 88, shira: 92, eitan: 104, maya: 104, itai: 104, roni: 112, gal: 112, lior: 100, yoav: 108, dana: 96, ido: 96, noa: 64, ziv: 64 };
function cutSprite(sheet, id) {
  const fw = sheet.width / 8, fh = FRAME_H[id];
  const c = document.createElement('canvas'); c.width = fw; c.height = fh;
  const g = c.getContext('2d'); g.drawImage(sheet, 0, 0, fw, fh, 0, 0, fw, fh);
  const d = g.getImageData(0, 0, fw, fh).data;
  let x0 = fw, x1 = 0, y0 = fh, y1 = 0;
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (d[(y * fw + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}
function trim(image) {
  const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
  const g = c.getContext('2d'); g.drawImage(image, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 200) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}
function copyOf(sprite, scale) {
  const c = document.createElement('canvas'); c.width = sprite.width; c.height = sprite.height;
  c.getContext('2d').drawImage(sprite, 0, 0);
  c.style.width = sprite.width * scale + 'px'; c.style.height = sprite.height * scale + 'px';
  return c;
}

async function main() {
  const [snap, art, sheets] = await Promise.all([
    fetch('data/snapshot.json').then((r) => r.json()),
    Promise.all(['floor', 'wall', 'window', 'desk', 'boss', 'bookshelf', 'cabinet', 'plant', 'cooler', 'coffee', 'printer', 'jobboard'].map((n) => img(`art/room/${n}.png`).then((i) => [n, i]))).then(Object.fromEntries),
    Promise.all(AGENTS.map((a) => img(`art/chars/${a.id}.png`).then((i) => [a.id, i]))).then(Object.fromEntries),
  ]);
  const sprites = Object.fromEntries(AGENTS.map((a) => [a.id, cutSprite(sheets[a.id], a.id)]));
  const last = snap.days[snap.days.length - 1];

  drawRoom(art);
  hangBoard(art.jobboard);
  placePeople(snap, sprites, last);
  fitStage();
  addEventListener('resize', fitStage);
  wall(snap);
  roster(snap, sprites);
  tracker(snap);
  document.getElementById('snap').textContent = `Snapshot of ${day(snap.snapshotDate)} ${snap.snapshotDate.slice(0, 4)}. ` +
    `The crew has logged ${fmt(snap.totals.rolesLogged)} roles so far, ${fmt(snap.totals.rolesVerified)} of them verified on an official page.`;
  document.getElementById('example-note').hidden = !snap.rolesAreExamples;
  window.__open = (id) => openAgent(byId[id], snap, sprites);
}

function drawRoom(a) {
  const g = document.getElementById('bg').getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let y = WALL; y < H; y += 32) for (let x = 0; x < W; x += 32) g.drawImage(a.floor, 64, 32, 32, 32, x, y, 32, 32);   // plain wood tile
  const brick = trim(a.wall), win = trim(a.window);
  g.save(); g.beginPath(); g.rect(0, 0, W, WALL); g.clip();
  for (let y = 0; y < WALL; y += brick.height) for (let x = 0; x < W; x += brick.width) g.drawImage(brick, x, y);
  g.restore();
  g.fillStyle = '#3a2219'; g.fillRect(0, WALL - 6, W, 6);                                                                  // skirting board
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, WALL, W, 6);
  for (const x of [48, 536]) {
    g.fillStyle = '#3a2219'; g.fillRect(x - 4, 40, win.width * 2 + 8, win.height * 2 + 8);
    g.drawImage(win, x, 44, win.width * 2, win.height * 2);
  }
  g.drawImage(a.bookshelf, 140, WALL - 54); g.drawImage(a.cabinet, 470, WALL - 40); g.drawImage(a.cooler, 506, WALL - 40);
  g.drawImage(a.plant, 212, WALL - 34); g.drawImage(a.plant, 664, WALL - 30); g.drawImage(a.coffee, 8, WALL - 56);
  g.drawImage(a.printer, 440, 224);
  for (const s of SEATS) g.drawImage(s.boss ? a.boss : a.desk, s.deskX, s.deskY);
}

function placePeople(snap, sprites, last) {
  const host = document.getElementById('people');
  for (const s of SEATS) {
    const a = byId[s.id], sp = sprites[s.id];
    const b = el('button', 'who'); b.type = 'button';
    b.setAttribute('aria-label', `${a.name}, ${a.role}`);
    b.style.left = Math.round(s.cx - sp.width / 2) + 'px';
    b.style.top = s.deskY + 62 - sp.height + 'px';
    const c = copyOf(sp, 1); c.style.animationDelay = -(s.cx % 7) * 0.3 + 's';
    b.append(c);
    const tag = el('span', 'tag', a.name + ' '); tag.append(el('small', null, a.domain ? LABEL[a.domain] : (a.role === 'Aggregator checker' ? 'Aggregator' : a.role))); b.append(tag);
    if (a.domain) {
      const d = snap.scouts[a.domain].days.find((x) => x.date === last.date);
      if (d && d.verified) b.append(el('span', 'bubble', '+' + d.verified));
    }
    b.addEventListener('click', () => openAgent(a, snap, sprites));
    host.append(b);
  }
  document.getElementById('board').addEventListener('click', () => openTracker(''));
}

function hangBoard(image) {
  const board = document.getElementById('board'), pic = copyOf(trim(image), 3);
  board.querySelector('img').replaceWith(pic);
  board.style.left = Math.round((W - pic.width * 3) / 2) + 'px';
  board.style.top = '8px';
}

function fitStage() {
  const fit = document.getElementById('fit'), st = document.getElementById('stage');
  const maxH = Math.max(320, innerHeight - 140);
  let k = Math.min(fit.clientWidth / W, maxH / H);
  if (k >= 1) k = Math.floor(k * 2) / 2;                 // whole or half steps keep the pixels even
  st.style.transform = `scale(${k})`;
  fit.style.height = H * k + 'px';
  st.style.marginLeft = Math.max(0, (fit.clientWidth - W * k) / 2) + 'px';
}

// ---- the wall of numbers ----------------------------------------------------
function wall(snap) {
  const sum = (k) => snap.days.reduce((s, d) => s + (d[k] || 0), 0);
  const found = sum('found'), verified = sum('verified'), closed = sum('closed'), tokens = sum('tokens');
  const tiles = [
    [fmt(found), 'roles found'],
    [found ? Math.round((verified / found) * 100) + '%' : 'none', `verified on the official page (${verified} of ${found})`],
    [fmt(closed), 'dead postings closed by the checker'],
    [verified ? short(Math.round(tokens / verified)) : 'none', 'tokens used per verified role'],
  ];
  const host = document.getElementById('tiles');
  for (const [n, t] of tiles) { const d = el('div', 'tile'); d.append(el('b', null, n), el('span', null, t)); host.append(d); }
  const tb = document.querySelector('#days tbody');
  for (const d of [...snap.days].reverse()) {
    const tr = el('tr');
    tr.append(el('td', null, day(d.date)), el('td', null, fmt(d.found)), el('td', null, `${d.verified} of ${d.found}`), el('td', null, fmt(d.closed)), el('td', null, short(d.tokens)));
    tb.append(tr);
  }
}

function roster(snap, sprites) {
  const host = document.getElementById('roster');
  for (const a of AGENTS) {
    const b = el('button', 'card'); b.type = 'button';
    const t = el('div'); t.append(el('b', null, a.name), el('span', null, a.role));
    b.append(copyOf(sprites[a.id], 1), t);
    b.addEventListener('click', () => openAgent(a, snap, sprites));
    host.append(b);
  }
}

// ---- agent panel ------------------------------------------------------------
function openAgent(a, snap, sprites) {
  const body = document.getElementById('agent-body'); body.textContent = '';
  const head = el('div', 'a-head'); const info = el('div');
  const h = el('h2', null, a.name); h.id = 'agent-name';
  info.append(h, el('p', null, a.role), el('p', null, a.when));
  head.append(copyOf(sprites[a.id], 2), info);
  body.append(head, el('p', 'persona', a.persona), el('p', null, a.does));
  const facts = el('ul', 'facts');
  const fact = (n, t) => { const li = el('li'); li.append(el('b', null, n), el('span', null, t)); facts.append(li); };
  const last = snap.days[snap.days.length - 1];

  if (a.kind === 'scout') {
    const s = snap.scouts[a.domain], d = s.days.find((x) => x.date === last.date) || {};
    body.append(el('h3', null, `Latest run, ${day(last.date)}`));
    fact(fmt(d.searches), 'searches'); fact(fmt(d.pagesRead), 'pages read');
    fact(fmt(d.verified), 'roles verified'); fact(short(d.tokens), 'tokens used');
    if (s.companiesWatched != null) fact(fmt(s.companiesWatched), 'companies on the watchlist');
    if (s.activeSearches != null) fact(fmt(s.activeSearches), 'saved searches in use');
    body.append(facts);
    const mine = snap.roles.filter((r) => r.domains.includes(a.domain));
    body.append(el('h3', null, snap.rolesAreExamples ? `What a find looks like (examples)` : `Verified roles in ${LABEL[a.domain]} (${mine.length})`));
    if (!mine.length) body.append(el('p', 'muted', 'No verified roles to show yet.'));
    const ul = el('ul', 'finds');
    for (const r of mine.slice(0, 6)) ul.append(findItem(r));
    body.append(ul);
    body.append(el('p', 'muted', snap.rolesAreExamples ? 'These rows are invented examples. The real finds are private; the numbers above are real.' : 'A role tagged with several domains appears under each of them.'));
    if (mine.length > 6 || snap.rolesAreExamples) { const b = el('button', 'btn', snap.rolesAreExamples ? 'Open the tracker' : `See all ${mine.length} in the tracker`); b.type = 'button'; b.onclick = () => { document.getElementById('agent').close(); openTracker(a.domain); }; body.append(b); }
  } else if (a.kind === 'manager') {
    body.append(el('h3', null, `Latest report, ${day(last.date)}`));
    fact(fmt(last.found), 'new roles merged'); fact(fmt(last.verified), 'verified on the official page');
    fact(fmt(last.unverified), 'held back as unverified'); fact(short(last.tokens), 'tokens, whole crew');
    body.append(facts);
    const b = el('button', 'btn', 'Open the tracker'); b.type = 'button'; b.onclick = () => { document.getElementById('agent').close(); openTracker(''); }; body.append(b);
  } else if (a.kind === 'checker') {
    body.append(el('h3', null, `Latest check, ${day(last.date)}`));
    fact(fmt(last.rechecked), 'postings re-read'); fact(fmt(last.closed), 'closed as gone'); fact(fmt(last.stillOpen), 'confirmed still open');
    body.append(facts);
  } else if (a.facts) {
    for (const [n, t] of a.facts) fact(n, t);
    body.append(facts);
  } else {
    body.append(el('p', 'muted', 'No numbers are shown for the inbox.'));
  }
  document.getElementById('agent').showModal();
}
function findItem(r) {
  const li = el('li'); const link = el(r.url ? 'a' : 'b', null, `${r.company}: ${r.role}`);
  if (r.url) { link.href = r.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; }
  li.append(link, el('small', null, `${r.location || 'Location not given'} · found ${day(r.found)} · posting ${r.state}`));
  return li;
}

// ---- tracker ----------------------------------------------------------------
let redraw = () => {};
function tracker(snap) {
  const q = document.getElementById('f-q'), fd = document.getElementById('f-d'), fs = document.getElementById('f-s');
  for (const [k, v] of Object.entries(LABEL)) { const o = el('option', null, v); o.value = k; fd.append(o); }
  let sort = 'found', dir = -1;
  redraw = () => {
    const text = q.value.trim().toLowerCase();
    const rows = snap.roles.filter((r) => (!fd.value || r.domains.includes(fd.value)) && (!fs.value || r.state === fs.value) &&
      (!text || (r.company + ' ' + r.role).toLowerCase().includes(text)))
      .sort((x, y) => dir * String(x[sort]).localeCompare(String(y[sort])));
    const tb = document.getElementById('jobs-body'); tb.textContent = '';
    for (const r of rows) {
      const tr = el('tr'); const role = el('td'); const link = el(r.url ? 'a' : 'span', null, r.role);
      if (r.url) { link.href = r.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; } role.append(link);
      const dom = el('td'); for (const d of r.domains) dom.append(el('span', 'chip', LABEL[d]));
      const st = el('td'); st.append(el('span', 'pill ' + r.state, r.state === 'open' ? 'Open' : 'Closed'));
      tr.append(el('td', null, r.found), el('td', null, r.company), role, el('td', null, r.location), dom, st);
      tb.append(tr);
    }
    document.getElementById('f-count').textContent = rows.length ? `${rows.length} of ${snap.roles.length} ${snap.rolesAreExamples ? 'example rows' : 'roles'}` : 'No roles match. Clear a filter to see more.';
  };
  for (const e of [q, fd, fs]) e.addEventListener('input', redraw);
  for (const b of document.querySelectorAll('[data-sort]')) b.addEventListener('click', () => {
    if (sort === b.dataset.sort) dir = -dir; else { sort = b.dataset.sort; dir = sort === 'found' ? -1 : 1; }
    redraw();
  });
}
function openTracker(domain) {
  document.getElementById('f-d').value = domain;
  redraw();
  document.getElementById('tracker').showModal();
}

main().catch((e) => {
  document.querySelector('.room-note').textContent = 'The room could not load. Reload the page to try again.';
  console.error(e);
});
