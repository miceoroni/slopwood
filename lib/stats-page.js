'use strict';
// The /stats pages: plain HTML tables with no script or style sheet, for any browser.
// What the figures are and where their names come from: lib/stats.js.
const { stamp } = require('./stats');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const table = (heads, rows, empty = 'None') => `<table border="1" cellpadding="3" cellspacing="0">
<tr>${heads.map((h) => `<th align="left">${esc(h)}</th>`).join('')}</tr>
${rows.length ? rows.map((r) => `<tr valign="top">${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n') : `<tr><td colspan="${heads.length}">${esc(empty)}</td></tr>`}
</table>`;
const row = (...cells) => cells.map(esc);
const LOG_TYPES = ['Error', 'Warning', 'Information', 'Success'];

function uptime(ms) {
  const m = Math.floor(ms / 60000);
  return `${Math.floor(m / 1440)} days ${Math.floor(m / 60) % 24} hours ${m % 60} minutes`;
}

const eventRow = (e) => [...row(stamp(e.at), e.source, e.code, e.type, e.category),
  [e.message, ...e.values.map((v) => `${v.name} = ${v.value}`)].map(esc).join('<br>')];
const EVENT_HEADS = ['Time', 'Source', 'Event', 'Type', 'Category', 'Message'];

function layout(title, body, at) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="30">
<title>${esc(title)}</title>
</head>
<body bgcolor="#ffffff" text="#000000">
<h1>${esc(title)}</h1>
<p><a href="/stats">Statistics</a> | <a href="/stats/log">Event log</a> | <a href="/stats/pulls">Grid pulls</a> |
<a href="/stats/memory.csv">Memory statistics (CSV)</a> | <a href="/stats/report.xml">Health report (XML)</a> | <a href="/">Slopwood Configuration Tool</a></p>
${body}
<hr>
<p><small>${esc(stamp(at))}. This page reloads every 30 seconds.</small></p>
</body>
</html>
`;
}

const PULL_HEADS = ['Logged', 'Display type', 'Code', 'Message', 'Rows', 'Err flag', 'Event time'];
const pullRow = (p) => row(stamp(p.at), p.type, p.code, p.message, p.rows, p.err, stamp(p.eventAt));

/** s: createStats().snapshot(); info: { settings: [[name, value]], sceneNames: { key: name } }. */
function statsPage(s, info = {}) {
  const names = info.sceneNames || {};
  const health = s.health.flatMap((r) => [
    ...r.data.map((d) => row(stamp(r.time), r.source, d.name, d.value, d.units)),
    ...r.errors.map((e) => [...row(stamp(r.time), r.source, e.name), `<b>Error:</b> ${esc(e.text)}`, '']),
  ]);
  const v = s.video;
  const service = [
    ['Service', 'Hollywood'], ['Started', stamp(s.startedAt)], ['Running for', uptime(s.at - s.startedAt)],
    ...(info.settings || []),
    ['Channels', s.channels],
    ['Video', v.error ? `Error: ${v.error}` : v.playing ? `Playing ${v.address} since ${stamp(v.since)}` : v.address ? `Waiting for ${v.address}` : 'None'],
    ['Video received', `${(v.bytes / 1048576).toFixed(1)} MBytes, started ${v.starts} times`],
  ];
  const scenes = Object.entries(s.shown.scenes).sort((a, b) => b[1].count - a[1].count);
  return layout('Hollywood Statistics', `
<h2>Service</h2>
${table(['Name', 'Value'], service.map((r) => row(...r)))}
<h2>System health</h2>
${table(['Time', 'Source', 'Name', 'Value', 'Units'], health)}
<h2>Memory usage statistics</h2>
${table(['Current Pagefile', 'Average Pagefile', 'Peak Pagefile'], [row(`${s.memory.current}K`, `${s.memory.average}K`, `${s.memory.peak}K`)])}
<h2>Prevue Grid</h2>
${table(['Trips through the lineup', 'Channel rows shown', 'Message blocks shown'], [row(s.shown.passes, s.shown.channels, s.shown.messages)])}
<br>
${table(['Scene', 'Times shown', 'Last shown'], scenes.map(([k, x]) => row(names[k] || k, x.count, stamp(x.last))), 'No scene has been shown yet')}
<h2>Grid pulls</h2>
${table(PULL_HEADS, s.pulls.slice(0, 5).map(pullRow))}
<p><a href="/stats/pulls">Last 24 hours (${s.pulls.length})</a></p>
<h2>Events by number</h2>
${table(['Count', 'Source', 'Event', 'Type', 'Message', 'Last'], s.totals.map((t) => row(t.count, t.source, t.code, t.type, t.message, stamp(t.at))))}
<h2>Latest events</h2>
${table(EVENT_HEADS, s.events.slice(0, 10).map(eventRow))}
<p><a href="/stats/log">Whole log (${s.events.length})</a></p>`, s.at);
}

function logPage(s, type) {
  const only = LOG_TYPES.includes(type) ? type : '';
  const list = s.events.filter((e) => !only || e.type === only);
  const links = ['', ...LOG_TYPES].map((t) => (t === only ? `<b>${t || 'All'}</b>` : `<a href="/stats/log${t ? `?type=${t}` : ''}">${t || 'All'}</a>`));
  return layout('Hollywood Event Log', `<p>Show: ${links.join(' | ')}</p>\n${table(EVENT_HEADS, list.map(eventRow))}`, s.at);
}

const pullsPage = (s) => layout('Hollywood Grid Pulls', table(PULL_HEADS, s.pulls.map(pullRow)), s.at);

/** The memory statistics file: the original's columns, one line every 15 minutes. */
const memoryCsv = (s) => ['Datetime,Pagefile,Avg Pagefile,Peak Pagefile',
  ...s.memory.log.slice().reverse().map((m) => [stamp(m.at), m.current, m.average, m.peak].join(',')), ''].join('\r\n');

/** The health monitor's reports with its own element and attribute names. */
const reportXml = (s) => `<?xml version="1.0" encoding="utf-8"?>
<reports>
${s.health.map((r) => `  <report source="${esc(r.source)}" time="${new Date(r.time).toISOString()}">
${[...r.data.map((d) => `    <datum name="${esc(d.name)}" type="${esc(d.type)}" units="${esc(d.units)}">${esc(d.value)}</datum>`),
    ...r.errors.map((e) => `    <error datumname="${esc(e.name)}" code="${esc(e.code)}">${esc(e.text)}</error>`)].join('\n')}
  </report>`).join('\n')}
</reports>
`;

module.exports = { statsPage, logPage, pullsPage, memoryCsv, reportXml };
