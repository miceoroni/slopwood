'use strict';
/* global bootstrap */
const $ = (id) => document.getElementById(id);
const THEME_INFO = {
  silver: ['Silver', 'TV Guide Network / Pop'],
  black: ['Black', 'TV Guide Network "Gold", 2010'],
  yellow: ['Yellow', 'TV Guide Channel, 1999-2003'],
  blue: ['Blue', 'TV Guide Channel, about 2004-2007'],
};
let state = null;
// a theme of the user's own (custom/themes) stands on a built-in one
const customTheme = (t) => (Object.hasOwn(state.customThemes, t) ? state.customThemes[t] : null);
const baseOf = (t) => (customTheme(t) || { base: t }).base;
const themeName = (t) => (customTheme(t) || { name: (THEME_INFO[t] || [t])[0] }).name;
const isGenre = (t) => baseOf(t) === 'black' && ((customTheme(t) || {}).blackStyle || $('black-style').value) === 'genre';

// The menu shows one section (form) at a time; the address keeps which: #/theme
const sections = [...document.querySelectorAll('[data-section]')].map((el) => el.dataset.section);
const menuLink = (name) => document.querySelector(`#menu a[href="#/${name}"]`);
function showSection() {
  const wanted = location.hash.slice(2);
  const name = sections.includes(wanted) ? wanted : 'theme';
  for (const el of document.querySelectorAll('[data-section]')) el.classList.toggle('d-none', el.dataset.section !== name);
  for (const s of sections) {
    menuLink(s).classList.toggle('active', s === name);
    if (s === name) menuLink(s).setAttribute('aria-current', 'page');
    else menuLink(s).removeAttribute('aria-current');
  }
  document.title = `${menuLink(name).firstChild.textContent} - Slopwood Configuration Tool`;
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', showSection);
// on a phone the menu lies over the page
$('menu').addEventListener('click', (e) => {
  if (e.target.closest('a')) bootstrap.Offcanvas.getInstance($('menu'))?.hide();
});
showSection();

// Sections with changes that aren't saved. Saving another section must not lose them, as they are out of sight.
const dirty = new Set();
function setDirty(name, on = true) {
  if (on) dirty.add(name); else dirty.delete(name);
  menuLink(name).classList.toggle('dirty', on);
}
const NOT_SETTINGS = ['place-q', 'logo-file', 'sponsor-file', 'sponsor-name'];
for (const type of ['input', 'change']) {
  document.addEventListener(type, (e) => {
    const section = e.target.closest('[data-section]');
    if (section && !NOT_SETTINGS.includes(e.target.id)) setDirty(section.dataset.section);
  });
}
/** Runs render(), which fills in every form, then puts the unsaved values back. Message blocks are left out (see load). */
function keepUnsaved(render) {
  const fields = [...dirty].filter((name) => name !== 'messages')
    .flatMap((name) => [...$(`${name}-form`).querySelectorAll('input[id], select[id]')])
    .filter((el) => !el.readOnly && el.type !== 'file')
    .map(({ id, value, checked }) => ({ id, value, checked }));
  render();
  for (const { id, value, checked } of fields) {
    const el = $(id);
    if (!el) continue; // a theme folder that has gone
    if (el.type === 'radio' || el.type === 'checkbox') el.checked = checked;
    else el.value = value;
  }
  previewGuide();
  previewCable();
  previewWeather();
  showTopMode();
  showScrollMode();
  showTulsaRate();
}

function toast(text, ok = true) {
  const el = $('toast');
  el.classList.toggle('text-bg-success', ok);
  el.classList.toggle('text-bg-danger', !ok);
  $('toast-text').textContent = text;
  bootstrap.Toast.getOrCreateInstance(el, { delay: ok ? 2500 : 6000 }).show();
}

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'hollywood' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

const ago = (t) => {
  if (!t) return 'never';
  const s = Math.round((Date.now() - t) / 1000);
  return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`;
};

function statusItem(label, value, color) {
  const div = document.createElement('div');
  const dot = document.createElement('span');
  dot.className = `status-dot bg-${color}`;
  const b = document.createElement('span');
  b.className = 'text-body-secondary me-1';
  b.textContent = `${label}:`;
  div.append(dot, b, value);
  return div;
}

function renderStatus() {
  const s = state.status || {};
  const box = $('status');
  box.replaceChildren();
  const l = s.listings;
  box.append(statusItem('Listings', !l ? 'not loaded yet' : l.error ? l.error : `${l.channels} channels, read ${ago(l.at)}`,
    !l ? 'secondary' : l.error ? 'danger' : 'success'));
  box.append(statusItem('Theme', themeName(state.settings.theme), 'info'));
  box.append(statusItem('Input', state.settings.video.url || 'none', state.settings.video.url ? 'info' : 'secondary'));
  const w = s.weather;
  const on = state.settings.weather.lat !== null && state.settings.weather.lat !== '';
  box.append(statusItem('Weather', !on ? 'off' : w ? `${w.city}${w.temp !== null ? `, ${w.temp}°` : ''} (${ago(w.fetchedAt)})` : 'waiting for weather.gov',
    !on ? 'secondary' : w ? 'success' : 'warning'));
}

/** The stream's state, and the addresses to open while HLS is on. */
function renderOutput() {
  const { hls, port, udp, locked } = state.settings.output;
  const { output } = state.status || {};
  const box = $('output-status');
  if (!hls && !udp) box.replaceChildren(statusItem('Stream', 'off', 'secondary'));
  // in Docker another program sends the stream, and this page doesn't hear from it
  else if (locked.includes('hls')) box.replaceChildren(statusItem('Stream', 'sent by the Docker container', 'info'));
  else if (!output || (!output.on && !output.error)) box.replaceChildren(statusItem('Stream', 'starting', 'warning'));
  else box.replaceChildren(statusItem('Stream', [output.on ? 'running' : 'not running', output.error].filter(Boolean).join(': '), output.error ? (output.on ? 'warning' : 'danger') : 'success'));
  $('output-links').replaceChildren(...(hls ? [['', 'watch in a browser'], ['guide.m3u8', 'HLS'], ['guide.ts', 'MPEG-TS for VLC and tuners, less delay']] : []).map(([file, what]) => {
    const line = document.createElement('div');
    const link = Object.assign(document.createElement('a'), { href: `http://${location.hostname}:${port}/${file}`, target: '_blank', rel: 'noopener', className: 'font-monospace text-break' });
    link.textContent = link.href;
    line.append(link, ` ${what}`);
    return line;
  }));
}

function renderToken() {
  const token = state.settings.uploadToken;
  $('upload-token').value = token || '';
  $('token-off').disabled = !token;
  const base = `${location.protocol}//${location.host}`;
  $('upload-example').textContent = token
    ? `curl -T xmlguide.xmltv -H "Authorization: Bearer ${token}" ${base}/api/xmltv\n\n`
      + `zap2it fork (zap2itconfig.ini):\n[upload]\nurl: ${base}/api/xmltv\ntoken: ${token}`
    : 'Make a token to turn uploads on.';
}

function renderFetch() {
  const f = (state.status || {}).fetch;
  const zap = f && f.source === 'zap2it';
  const box = zap ? $('zap-status') : $('fetch-status');
  $(zap ? 'fetch-status' : 'zap-status').textContent = '';
  if (!f) { box.textContent = ''; return; }
  if (f.running) {
    box.className = 'small mt-3 text-info';
    box.textContent = `Grabbing from zap2it… ${f.progress || ''}`;
    $('zap-now').disabled = true;
    return;
  }
  $('zap-now').disabled = false;
  const what = zap ? 'Last zap2it grab' : f.source === 'upload' ? 'Last upload' : 'Last download';
  box.className = `small mt-3 ${f.ok ? 'text-success' : 'text-danger'}`;
  box.textContent = f.ok
    ? `${what} ${ago(f.at)}: ${f.changed === false ? 'no change' : `new listings, ${f.channels} channels, ${f.programmes} programmes`}`
    : `${what} ${ago(f.at)} failed: ${f.error}`;
}

const GUIDE_NAMES = {
  GRID240: 'GRID240', GRID206: 'GRID 206', GRID268: 'GRID268', GRID: 'GRID', GRID366: 'GRID366',
  GRIDSCROLLING164: 'GRID SCROLLING164', GRIDSCROLLING118: 'GRID SCROLLING118', GRIDSCROLLING90: 'GRID SCROLLING90',
  GRIDTRANSPARENT118: 'GRID TRANSPARENT118', GRIDPAGING118: 'GRID PAGING118', GRIDPAGING90: 'GRID PAGING90',
  GRIDFULLSCROLL: 'GRID FullScroll', GRIDOSM206: 'GRID OSM 206',
  MINIGUIDE: 'Mini guide, red (2008)', MINIGUIDEBLACK: 'Mini guide, black (2010)',
};
const isMini = (key) => /^MINIGUIDE/.test(key);
const THEME_GUIDE = { silver: [240, 460], black: [366, 456], yellow: [252, 484], blue: [252, 484] };

function themeGuide(theme) {
  const [top, bottom] = isGenre(theme) ? [366, 484] : THEME_GUIDE[baseOf(theme)] || [240, 460];
  const { sizes = {} } = customTheme(theme) || {};
  // the SWO screens come with their own split of the silver grid (guideRect in renderer/guide.js)
  if (state.settings.topHalf.mode === 'swo' && (sizes.top ?? top) === 240 && (sizes.bottom ?? bottom) === 460) return [264, 480];
  return [sizes.top ?? top, sizes.bottom ?? bottom];
}

function guideLines(key, theme) {
  if (!key) return themeGuide(theme);
  if (key === 'GRID' && baseOf(theme) === 'black') return [322, 448];
  return state.guides[key];
}

function previewGuide() {
  const theme = (document.querySelector('input[name=theme]:checked') || {}).value || state.settings.theme;
  const [top, bottom] = guideLines($('guide-size').value, theme);
  const b = Math.min(480, bottom);
  const mini = isMini($('guide-size').value);
  $('mini-opts').classList.toggle('d-none', !mini);
  $('guide-note').classList.toggle('d-none', mini);
  $('scene-opts').classList.toggle('d-none', mini);
  $('pv-video').setAttribute('height', mini ? 480 : top);
  $('pv-guide').setAttribute('y', top);
  $('pv-guide').setAttribute('height', Math.max(0, b - top));
  $('pv-guide').setAttribute('fill', { silver: '#b0b4ba', black: '#444', yellow: '#f2c46b', blue: '#728a9e' }[baseOf(theme)] || '#b0b4ba');
  $('pv-label').setAttribute('y', top / 2);
  $('pv-label').textContent = top < 100 ? '' : state.settings.topHalf.mode === 'swo' && !mini ? 'SWO cycle' : 'video';
}

function showTopMode() {
  $('top-opts').classList.toggle('d-none', !$('top-swo').checked);
}

function renderTop() {
  const t = state.settings.topHalf;
  $(t.mode === 'swo' ? 'top-swo' : 'top-video').checked = true;
  $('top-screens').replaceChildren(...Object.entries(state.topHalf.screens).map(([key, name]) => {
    const col = document.createElement('div');
    col.className = 'col form-check';
    const input = Object.assign(document.createElement('input'), { className: 'form-check-input', type: 'checkbox', id: `top-screen-${key}`, value: key, checked: t.show.includes(key) });
    const label = Object.assign(document.createElement('label'), { className: 'form-check-label', htmlFor: input.id, textContent: name });
    col.append(input, label);
    return col;
  }));
  $('top-brand').replaceChildren(...Object.entries(state.topHalf.brands).map(([key, name]) => new Option(name, key)));
  $('top-brand').value = t.brand;
  $('top-seconds').value = t.seconds;
  [$('top-prime-from').value, $('top-prime-to').value] = t.primeTime.map((x) => x.padStart(5, '0'));
  showTopMode();
}

function renderLayout() {
  const sel = $('guide-size');
  sel.replaceChildren();
  const theme = state.settings.theme;
  const def = document.createElement('option');
  def.value = '';
  const [t0, b0] = themeGuide(theme);
  def.textContent = `Theme default (lines ${t0}-${Math.min(480, b0)})`;
  sel.append(def);
  for (const [key, [top, bottom]] of Object.entries(state.guides)) {
    const o = document.createElement('option');
    o.value = key;
    const [t, b] = key === 'GRID' && baseOf(theme) === 'black' ? [322, 448] : [top, bottom];
    o.textContent = `${GUIDE_NAMES[key] || key}: lines ${t}-${Math.min(480, b)}${t < 100 ? ', no video' : ''}`;
    sel.append(o);
  }
  sel.value = state.settings.guide || '';
  $('guide-note').textContent = state.settings.customGuide
    ? 'config.json has a custom size (top/bottom lines); picking one here replaces it.'
    : 'The grid sizes stored in the original guide database. The video fills the space above the guide.';
  $('mini-seconds').value = state.settings.miniGuide.seconds;
  $('mini-messages').value = state.settings.miniGuide.messages.join('\n');
  previewGuide();

  const box = $('scenes');
  box.replaceChildren();
  for (const [key, [label, themes]] of Object.entries(state.scenes)) {
    const list = themes.split(' ');
    const has = list.includes(baseOf(theme)) || (isGenre(theme) && list.includes('blackgenre'));
    const col = document.createElement('div');
    col.className = 'col';
    const wrap = document.createElement('div');
    wrap.className = 'form-check';
    const input = document.createElement('input');
    input.className = 'form-check-input';
    input.type = 'checkbox';
    input.id = `scene-${key}`;
    input.value = key;
    input.checked = !state.settings.disable.includes(key);
    const lab = document.createElement('label');
    lab.className = `form-check-label${has ? '' : ' text-body-tertiary'}`;
    lab.htmlFor = input.id;
    lab.textContent = label;
    if (!has) lab.title = `Not in the ${themeName(theme)} theme`;
    wrap.append(input, lab);
    col.append(wrap);
    box.append(col);
  }
}

const PAUSE_FLAGS = ['eachRow', 'expandedRows', 'messages', 'weather', 'logo'];
function showScrollMode() {
  const page = $('mode-page').checked;
  const tulsa = $('mode-tulsa').checked;
  $('tulsa-opts').classList.toggle('d-none', !tulsa);
  $('speed-opts').classList.toggle('d-none', tulsa);
  $('scroll-opts').classList.toggle('d-none', page);
  $('page-opts').classList.toggle('d-none', !page);
}
function showTulsaRate() {
  const rate = (60000 / 1001) * Number($('tulsa-lines').value) / Number($('tulsa-fields').value);
  $('tulsa-rate').textContent = Number.isFinite(rate) && rate > 0 ? `${rate.toFixed(1)} lines a second.` : '';
}
function renderScroll() {
  const st = state.settings;
  $(`mode-${st.scrollMode}`).checked = true;
  $('scroll-speed').value = st.scrollSpeed;
  $('tulsa-lines').value = st.tulsa.lines;
  $('tulsa-fields').value = st.tulsa.fields;
  showTulsaRate();
  $('page-secs').value = st.pageSeconds;
  $('pause-rows').value = st.pauses.everyRows || 0;
  $('pause-secs').value = st.pauses.seconds || 3;
  for (const k of PAUSE_FLAGS) $(`pause-${k}`).checked = !!st.pauses[k];
  showScrollMode();
}

const weatherSponsors = () => [...$('weather-sponsors').querySelectorAll('input')].filter((c) => c.checked).map((c) => c.value);
function previewWeather() {
  const turns = $('weather-panel').value === 'turns';
  $('weather-sponsors').classList.toggle('d-none', !turns);
  $('weather-preview').replaceChildren(...(turns ? weatherSponsors() : [$('weather-panel').value]).map((id) => {
    const picture = (of) => Object.assign(document.createElement('img'), { src: `/weather-panel/${encodeURIComponent(of)}`, alt: `${state.weatherPanels[of]} weather panel`, className: 'rounded w-100' });
    const panel = picture(id);
    panel.style.cssText = 'aspect-ratio:10;object-fit:cover';
    if (!id.startsWith('own:')) return panel;
    // as in the guide (weatherPanel in renderer/guide.js): a wide image is the panel, another a logo on a plain one
    const box = document.createElement('div');
    box.className = 'position-relative';
    panel.style.objectFit = 'fill';
    panel.addEventListener('load', () => {
      if (panel.naturalWidth >= panel.naturalHeight * 7) return;
      const plain = picture('network');
      plain.style.cssText = 'aspect-ratio:10;object-fit:cover';
      plain.alt = '';
      panel.className = 'position-absolute top-0 start-0 h-100 rounded-start';
      panel.style.cssText = 'width:40.3%;object-fit:contain;background:#f4f4f4;padding:.8% 1.7% .8% 8.3%';
      box.prepend(plain);
    }, { once: true });
    box.append(panel);
    return box;
  }));
}
const previewCable = () => { $('cable-preview').src = `/cobrand/${$('cable-company').value}`; };

const OUTPUT_FIELDS = ['hls', 'port', 'udp', 'fps', 'bitrate'];
function renderSettings() {
  const { video, weather, theme } = state.settings;
  $('black-style').value = state.settings.blackStyle || 'gold';
  $('video-url').value = video.url || '';
  $('video-fit').value = video.fit || 'cover';
  $('video-letterbox').checked = video.letterbox !== false;
  $('video-enhanced').checked = !!video.enhanced;

  const themes = $('themes');
  themes.replaceChildren();
  for (const t of state.themes) {
    const own = customTheme(t);
    const about = own ? own.about || `Your theme, based on ${themeName(own.base)}` : THEME_INFO[t][1];
    const col = document.createElement('div');
    col.className = "col-6 col-xl-3";
    col.innerHTML = `<input type="radio" class="btn-check" name="theme" autocomplete="off">
      <label class="card p-2 h-100" role="button"><div class="theme-swatch mb-2"></div>
      <div class="fw-semibold"></div><div class="small text-body-secondary"></div></label>`;
    const input = col.querySelector('input');
    input.id = `theme-${t}`;
    input.value = t;
    input.checked = t === theme;
    const label = col.querySelector('label');
    label.htmlFor = input.id;
    label.querySelector('.theme-swatch').classList.add(`theme-${baseOf(t)}`);
    label.querySelector('.fw-semibold').textContent = themeName(t);
    label.querySelector('.small').textContent = about;
    if (own && own.problems.length) {
      const note = document.createElement('div');
      note.className = 'small text-warning mt-1 text-break';
      note.textContent = own.problems.join('; ');
      label.append(note);
    }
    themes.append(col);
  }

  const out = state.settings.output;
  $('output-hls').checked = out.hls;
  $('output-port').value = out.port;
  $('output-udp').value = out.udp;
  $('output-fps').replaceChildren(...[...new Set([30, 60, out.fps])].sort((a, b) => a - b).map((n) => new Option(n, n)));
  $('output-fps').value = out.fps;
  $('output-bitrate').value = out.bitrate;
  for (const k of OUTPUT_FIELDS) $(`output-${k}`).disabled = out.locked.includes(k);
  $('output-locked').classList.toggle('d-none', !out.locked.length);

  renderLayout();
  renderTop();
  renderScroll();
  $('blue-header').value = state.settings.blueHeader || 'times';
  const logo = state.settings.logo || 'network';
  const radio = document.querySelector(`input[name=logo][value="${logo}"]`);
  if (radio) radio.checked = true;
  $('special-cells').value = state.settings.specialCells;
  $('cable-company').replaceChildren(...Object.entries(state.cableCompanies).map(([id, name]) => new Option(name, id)));
  $('cable-company').value = state.settings.cableCompany;
  previewCable();
  $('logo-custom').disabled = !state.settings.hasCustomLogo;
  $('logo-preview').classList.toggle('d-none', !state.settings.hasCustomLogo);
  $('logo-empty').classList.toggle('d-none', !!state.settings.hasCustomLogo);
  if (state.settings.hasCustomLogo) $('logo-preview').src = `/custom/logo?v=${state.settings.logoVersion}`;

  const z = state.settings.zap2it;
  $('zap-enabled').checked = !!z.enabled;
  $('zap-zip').value = z.zipCode || '';
  $('zap-country').value = z.country || 'USA';
  $('zap-lineup').value = z.lineupId || '';
  $('zap-headend').value = z.headendId || '';
  $('zap-device').value = z.device || '';
  $('zap-channels').value = z.channels || '';
  $('zap-days').value = z.guideDays || 2;
  $('zap-hours').value = z.refreshHours || 12;
  $('zap-user').value = z.username || '';
  $('zap-pass').value = '';
  $('zap-pass').placeholder = z.hasPassword ? 'saved (type to change)' : 'password';

  $('xmltv-url').value = state.settings.xmltv.url || '';
  $('xmltv-every').value = state.settings.xmltv.refreshMinutes || 60;
  renderToken();

  $('weather-lat').value = weather.lat ?? '';
  $('weather-lon').value = weather.lon ?? '';
  $('weather-city').value = weather.city || '';
  $('weather-units').value = weather.units || 'F';
  $('weather-panel').replaceChildren(...Object.entries(state.weatherPanels).map(([id, name]) => new Option(name, id)), new Option('Take turns', 'turns'));
  $('weather-panel').value = weather.background;
  $('weather-sponsors').replaceChildren(...Object.entries(state.weatherPanels).map(([key, name]) => {
    const col = document.createElement('div');
    col.className = 'col form-check';
    const input = Object.assign(document.createElement('input'), { className: 'form-check-input', type: 'checkbox', id: `weather-sponsor-${key}`, value: key, checked: weather.sponsors.includes(key) });
    const label = Object.assign(document.createElement('label'), { className: 'form-check-label', htmlFor: input.id, textContent: name });
    col.append(input, label);
    return col;
  }));
  previewWeather();

  const own = Object.entries(state.weatherPanels).filter(([id]) => id.startsWith('own:'));
  $('own-sponsors').replaceChildren(...own.map(([id, name]) => {
    const row = Object.assign(document.createElement('li'), { className: 'list-group-item d-flex justify-content-between align-items-center text-break', textContent: name });
    const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-sm btn-outline-danger ms-2', textContent: 'Remove', ariaLabel: `Remove ${name}` });
    remove.addEventListener('click', () => removeSponsor(id, name));
    row.append(remove);
    return row;
  }));

  const list = $('channel-list');
  list.replaceChildren(...(state.channels || []).map((c) => {
    const o = document.createElement('option');
    o.value = c.name;
    o.label = `${c.number} ${c.name}`;
    return o;
  }));
}

// datetime-local wants "YYYY-MM-DDTHH:MM"; messages.json takes any local date and time
const toLocalInput = (v) => {
  if (!v) return '';
  const s = String(v).trim();
  if (/^\d{4}-\d\d-\d\d$/.test(s)) return `${s}T00:00`;
  const m = /^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)/.exec(s);
  return m ? `${m[1]}T${m[2]}` : '';
};

function addMessage(m = {}) {
  const node = $('message-template').content.firstElementChild.cloneNode(true);
  const where = m.at ? m.at : m.before !== undefined ? 'before' : 'after';
  node.querySelector('[data-k=text]').value = m.text || '';
  node.querySelector('[data-k=where]').value = where;
  node.querySelector('[data-k=channel]').value = m.after ?? m.before ?? '';
  node.querySelector('[data-k=from]').value = toLocalInput(m.from);
  node.querySelector('[data-k=until]').value = toLocalInput(m.until);
  const sync = () => {
    const anchored = ['after', 'before'].includes(node.querySelector('[data-k=where]').value);
    const ch = node.querySelector('[data-k=channel]');
    ch.disabled = !anchored;
    ch.required = anchored;
  };
  node.querySelector('[data-k=where]').addEventListener('change', sync);
  node.querySelector('[data-remove]').addEventListener('click', () => { node.remove(); emptyNote(); setDirty('messages'); });
  sync();
  $('messages').append(node);
  emptyNote();
}

const emptyNote = () => $('no-messages').classList.toggle('d-none', $('messages').children.length > 0);

function renderMessages() {
  $('messages').replaceChildren();
  (state.messages || []).forEach(addMessage);
  emptyNote();
}

function collectMessages() {
  return [...$('messages').children].map((row) => {
    const get = (k) => row.querySelector(`[data-k=${k}]`).value.trim();
    const where = get('where');
    const m = { text: get('text') };
    if (where === 'start' || where === 'end') m.at = where;
    else m[where] = get('channel');
    if (get('from')) m.from = get('from');
    if (get('until')) m.until = get('until');
    return m;
  });
}

async function load(all = true) {
  state = await api('GET', '/api/state');
  renderStatus();
  renderFetch();
  renderOutput();
  if (all) { keepUnsaved(renderSettings); if (!dirty.has('messages')) renderMessages(); }
}

async function save(section, what, body, done) {
  try {
    await api('POST', '/api/settings', body);
    setDirty(section, false);
    toast(done);
    await load();
  } catch (err) {
    toast(`${what}: ${err.message}`, false);
  }
}

$('video-form').addEventListener('submit', (e) => {
  e.preventDefault();
  save('video', 'Input', { video: { url: $('video-url').value.trim(), fit: $('video-fit').value, letterbox: $('video-letterbox').checked, enhanced: $('video-enhanced').checked } },
    'Input saved; the guide is restarting with it');
});
$('output-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const values = { hls: $('output-hls').checked, port: Number($('output-port').value), udp: $('output-udp').value.trim(), fps: Number($('output-fps').value), bitrate: $('output-bitrate').value.trim() };
  const { locked } = state.settings.output;
  save('output', 'Output', { output: Object.fromEntries(Object.entries(values).filter(([k]) => !locked.includes(k))) }, 'Output saved')
    .then(() => setTimeout(() => load(false).catch(() => {}), 4000));
});
$('theme-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const picked = document.querySelector('input[name=theme]:checked');
  if (picked) {
    save('theme', 'Theme', { theme: picked.value, blueHeader: $('blue-header').value, blackStyle: $('black-style').value, specialCells: $('special-cells').value },
      `Theme set to ${themeName(picked.value)}`);
  }
});
$('weather-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const turns = $('weather-panel').value === 'turns';
  save('weather', 'Weather', { weather: { ...(turns ? { sponsors: weatherSponsors() } : {}), lat: $('weather-lat').value, lon: $('weather-lon').value, city: $('weather-city').value, units: $('weather-units').value, background: $('weather-panel').value } },
    'Weather saved');
});
for (const id of ['weather-panel', 'weather-sponsors']) $(id).addEventListener('change', previewWeather);
$('guide-size').addEventListener('change', previewGuide);
for (const id of ['mode-page', 'mode-continuous', 'mode-tulsa']) $(id).addEventListener('change', showScrollMode);
for (const id of ['tulsa-lines', 'tulsa-fields']) $(id).addEventListener('input', showTulsaRate);
$('scroll-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const pauses = { everyRows: Number($('pause-rows').value) || 0, seconds: Number($('pause-secs').value) || 3 };
  for (const k of PAUSE_FLAGS) pauses[k] = $(`pause-${k}`).checked;
  const mode = ['page', 'tulsa'].find((m) => $(`mode-${m}`).checked) || 'continuous';
  save('scroll', 'Scrolling', {
    scrollMode: mode, tulsa: { lines: Number($('tulsa-lines').value) || 1, fields: Number($('tulsa-fields').value) || 3 },
    scrollSpeed: Number($('scroll-speed').value) || 22,
    pageSeconds: Number($('page-secs').value) || 7, pauses,
  }, `${{ page: 'Paging', tulsa: 'Tulsa scrolling', continuous: 'Scrolling' }[mode]} saved; the guide is restarting`);
});
document.addEventListener('change', (e) => { if (e.target.name === 'theme') previewGuide(); });
for (const [id, on] of [['scenes-all', true], ['scenes-none', false]]) {
  $(id).addEventListener('click', (e) => {
    e.preventDefault();
    for (const c of $('scenes').querySelectorAll('input')) c.checked = on;
    setDirty('layout');
  });
}
$('layout-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const disable = [...$('scenes').querySelectorAll('input')].filter((c) => !c.checked).map((c) => c.value);
  const miniGuide = { seconds: Number($('mini-seconds').value) || 6, messages: $('mini-messages').value.split('\n') };
  save('layout', 'Layout', { guide: $('guide-size').value, disable, miniGuide }, 'Guide size and scenes saved; the guide is restarting');
});
for (const id of ['top-video', 'top-swo']) $(id).addEventListener('change', showTopMode);
$('top-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const picked = [...$('top-screens').querySelectorAll('input')].filter((c) => c.checked).map((c) => c.value);
  // an order of their own, set in config.json, stays while the same screens are ticked
  const { show: before } = state.settings.topHalf;
  const same = picked.length === new Set(before).size && picked.every((k) => before.includes(k));
  const mode = $('top-swo').checked ? 'swo' : 'video';
  save('top', 'Top half', {
    topHalf: { mode, show: same ? before : picked, brand: $('top-brand').value, seconds: Number($('top-seconds').value), primeTime: [$('top-prime-from').value, $('top-prime-to').value] },
  }, `${mode === 'swo' ? 'SWO cycle' : 'Video'} saved; the guide is restarting`);
});
$('logo-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const picked = document.querySelector('input[name=logo]:checked');
  if (picked) save('logo', 'Logo', { logo: picked.value, cableCompany: $('cable-company').value }, 'Logo choice saved');
});
$('cable-company').addEventListener('change', () => { $('logo-cable').checked = true; previewCable(); });
$('logo-file').addEventListener('change', async () => {
  const file = $('logo-file').files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { toast('Logo: the file is over 2 MB', false); return; }
  try {
    const res = await fetch('/api/logo', {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Requested-With': 'hollywood' },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    toast('Logo uploaded; the guide is restarting with it');
    $('logo-file').value = '';
    setDirty('logo', false);
    await load();
  } catch (err) {
    toast(`Logo: ${err.message}`, false);
  }
});

async function searchPlace() {
  const q = $('place-q').value.trim();
  const list = $('places');
  list.replaceChildren();
  if (q.length < 2) return;
  $('place-search').disabled = true;
  try {
    const { places } = await api('GET', `/api/places?q=${encodeURIComponent(q)}`);
    if (!places.length) {
      const none = document.createElement('div');
      none.className = 'list-group-item text-body-secondary small';
      none.textContent = 'No US places found. Try "City, ST" or a ZIP code.';
      list.append(none);
    }
    for (const p of places) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'list-group-item list-group-item-action d-flex justify-content-between';
      const name = document.createElement('span');
      name.textContent = p.label;
      const where = document.createElement('span');
      where.className = 'text-body-secondary small font-monospace';
      where.textContent = `${p.lat}, ${p.lon}`;
      b.append(name, where);
      b.addEventListener('click', () => {
        $('weather-lat').value = p.lat;
        $('weather-lon').value = p.lon;
        $('weather-city').value = p.name;
        setDirty('weather');
        list.replaceChildren();
        toast(`${p.label} picked. Save weather to use it.`);
      });
      list.append(b);
    }
  } catch (err) {
    toast(err.message, false);
  } finally {
    $('place-search').disabled = false;
  }
}
$('place-search').addEventListener('click', searchPlace);
$('place-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); searchPlace(); } });

$('xmltv-form').addEventListener('submit', (e) => {
  e.preventDefault();
  save('xmltv', 'Listings', { xmltv: { url: $('xmltv-url').value.trim(), refreshMinutes: Number($('xmltv-every').value) || 60 } },
    $('xmltv-url').value.trim() ? 'Listings address saved; fetching now' : 'Listings download turned off');
});
$('xmltv-now').addEventListener('click', async () => {
  $('xmltv-now').disabled = true;
  try {
    const r = await api('POST', '/api/xmltv/fetch', {});
    toast(r.changed === false ? 'Listings unchanged' : `New listings: ${r.channels} channels`);
  } catch (err) {
    toast(`Listings: ${err.message}`, false);
  } finally {
    $('xmltv-now').disabled = false;
    load(false).catch(() => {});
  }
});
$('zap-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const zap2it = {
    enabled: $('zap-enabled').checked, zipCode: $('zap-zip').value.trim(), country: $('zap-country').value,
    lineupId: $('zap-lineup').value.trim(), headendId: $('zap-headend').value.trim(), device: $('zap-device').value.trim(),
    channels: $('zap-channels').value.trim(), guideDays: Number($('zap-days').value) || 2, refreshHours: Number($('zap-hours').value) || 12,
    username: $('zap-user').value.trim(),
  };
  if ($('zap-pass').value) zap2it.password = $('zap-pass').value;
  save('zap', 'Zap2it', { zap2it }, zap2it.enabled ? 'Zap2it settings saved; grabbing now' : 'Zap2it settings saved (grabber off)')
    .then(() => setTimeout(() => load(false).catch(() => {}), 1500));
});
$('zap-find').addEventListener('click', async () => {
  const zip = $('zap-zip').value.split(',')[0].trim();
  const box = $('zap-providers');
  box.replaceChildren();
  if (!zip) { toast('Enter a ZIP code first', false); return; }
  $('zap-find').disabled = true;
  try {
    const { providers } = await api('GET', `/api/zap2it/providers?zip=${encodeURIComponent(zip)}&country=${$('zap-country').value}`);
    if (!providers.length) toast('No providers found for that code', false);
    for (const p of providers) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'list-group-item list-group-item-action';
      const top = document.createElement('div');
      top.className = 'd-flex justify-content-between';
      const name = document.createElement('span');
      name.textContent = `${p.name}${p.location ? ` (${p.location})` : ''}`;
      const type = document.createElement('span');
      type.className = 'badge text-bg-secondary';
      type.textContent = p.type;
      top.append(name, type);
      const ids = document.createElement('div');
      ids.className = 'small text-body-secondary font-monospace';
      ids.textContent = `${p.lineupId} · ${p.headendId} · ${p.device}`;
      b.append(top, ids);
      b.addEventListener('click', () => {
        $('zap-lineup').value = p.lineupId;
        $('zap-headend').value = p.headendId;
        $('zap-device').value = p.device;
        setDirty('zap');
        box.replaceChildren();
        toast(`${p.name} picked. Save to use it.`);
      });
      box.append(b);
    }
  } catch (err) {
    toast(err.message, false);
  } finally {
    $('zap-find').disabled = false;
  }
});
$('zap-now').addEventListener('click', async () => {
  try {
    await api('POST', '/api/zap2it/grab', {});
    toast('Grabbing from zap2it; this takes a minute or two');
    setTimeout(() => load(false).catch(() => {}), 1000);
  } catch (err) { toast(err.message, false); }
});

for (const [id, off] of [['token-new', false], ['token-off', true]]) {
  $(id).addEventListener('click', async () => {
    try {
      const r = await api('POST', '/api/xmltv/token', { off });
      state.settings.uploadToken = r.uploadToken;
      renderToken();
      toast(off ? 'Uploads turned off' : 'New upload token made; update your grabber');
    } catch (err) { toast(err.message, false); }
  });
}

// The guide uses a new sponsor straight away, so the form shows what is in use even if it has unsaved changes.
async function sponsorsChanged() {
  await load();
  $('weather-panel').value = state.settings.weather.background;
  previewWeather();
}
async function addSponsor() {
  const file = $('sponsor-file').files[0];
  if (!file) { toast('Choose an image first', false); return; }
  if (file.size > 2 * 1024 * 1024) { toast('Sponsor: the file is over 2 MB', false); return; }
  const name = $('sponsor-name').value.trim() || file.name.replace(/\.[^.]*$/, '');
  $('sponsor-add').disabled = true;
  try {
    const res = await fetch(`/api/sponsor?name=${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Requested-With': 'hollywood' },
      body: file,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    toast('Sponsor added; the guide is restarting with it');
    $('sponsor-file').value = '';
    $('sponsor-name').value = '';
    await sponsorsChanged();
  } catch (err) {
    toast(`Sponsor: ${err.message}`, false);
  } finally {
    $('sponsor-add').disabled = false;
  }
}
async function removeSponsor(id, name) {
  if (!window.confirm(`Remove ${name}? Its image is deleted.`)) return;
  try {
    await api('POST', '/api/sponsor/remove', { id });
    toast(`${name} removed`);
    await sponsorsChanged();
  } catch (err) {
    toast(`Sponsor: ${err.message}`, false);
  }
}
$('sponsor-add').addEventListener('click', addSponsor);
$('sponsor-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSponsor(); } });

$('weather-off').addEventListener('click', () => {
  $('weather-lat').value = '';
  $('weather-lon').value = '';
  save('weather', 'Weather', { weather: { lat: '', lon: '' } }, 'Weather turned off');
});
$('add-message').addEventListener('click', () => {
  addMessage();
  setDirty('messages');
  $('messages').lastElementChild.querySelector('textarea').focus();
});
$('messages-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const r = await api('PUT', '/api/messages', collectMessages());
    setDirty('messages', false);
    toast(`${r.count} message${r.count === 1 ? '' : 's'} saved`);
    await load();
  } catch (err) {
    toast(`Messages: ${err.message}`, false);
  }
});
$('refresh').addEventListener('click', async () => {
  try { await api('POST', '/api/refresh', {}); toast('Listings refreshing'); setTimeout(() => load(false), 2500); } catch (err) { toast(err.message, false); }
});
$('restart').addEventListener('click', async () => {
  try { await api('POST', '/api/refresh', { restart: true }); toast('Guide restarting'); setTimeout(() => load(false), 4000); } catch (err) { toast(err.message, false); }
});

load().catch((err) => { $('status').textContent = `Can't reach the guide: ${err.message}`; });
setInterval(() => load(false).catch(() => {}), 15000);
setInterval(() => { if (state && state.status && state.status.fetch && state.status.fetch.running) load(false).catch(() => {}); }, 3000);
