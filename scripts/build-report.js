#!/usr/bin/env node
'use strict';

// Erzeugt pflege.html: Was fehlt in ChurchTools, damit der Gruppenfinder vollständig ist?
// Enthält nur Gruppennamen und Tags – keine Personendaten. Seite ist nicht verlinkt (noindex).

const fs   = require('fs');
const path = require('path');
const L    = require('../assets/gruppen-logik.js');

const ROOT = path.join(__dirname, '..');
const CT   = 'https://gemeindekonkordia.church.tools';
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'gruppen.json'), 'utf8'));
const groups = data.groups || [];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const bereicheOf = L.bereichResolver(groups);
const bereichName = slug => L.BEREICHE.find(b => b.slug === slug)?.name ?? slug;

// Nur öffentliche, nicht versteckte Gruppen sind für die Website relevant (Visionsbereiche ausgenommen)
const pub = groups.filter(g => g.groupTypeId !== 5 && g.publicUrl && !g.settings?.isHidden);
const hasBereichTag = g => (g.tags || []).some(t => L.BEREICHE.some(b => L.tagKey(b.name) === L.tagKey(t)));

const sections = [
  {
    title: 'Getaggt, aber ohne Beschreibung',
    hint: 'Diese Gruppen sollen erscheinen, sind aber unsichtbar. Beschreibung in ChurchTools ergänzen.',
    rows: pub.filter(g => !g.description && (g.tags || []).length),
  },
  {
    title: 'Mit Beschreibung, aber ohne Bereich',
    hint: 'Erscheinen nicht. Bereichs-Tag vergeben – oder bewusst so lassen, wenn die Gruppe nicht auf die Website gehört.',
    rows: pub.filter(g => g.description && !bereicheOf(g).length),
  },
  {
    title: 'Sichtbar, aber ohne Art-Tag',
    hint: 'Erscheinen trotzdem (Teams/Dienste → Mitarbeiten, sonst Dabei sein). Für Klarheit „Angebot“ oder „Mitarbeiten“ setzen.',
    rows: pub.filter(g => L.isCandidate(g) && bereicheOf(g).length && !L.hasTypTag(g)),
    extra: g => 'gilt als: ' + L.typenOf(g).map(t => t === 'mitarbeit' ? 'Mitarbeiten' : 'Dabei sein').join(' + '),
  },
  {
    title: 'Sichtbar, aber ohne Wochentag oder Uhrzeit',
    hint: 'Gäste sehen nicht, wann sich die Gruppe trifft. In ChurchTools unter Gruppeninfo „Wochentag“ und „Uhrzeit“ eintragen.',
    rows: pub.filter(g => L.isCandidate(g) && bereicheOf(g).length && (!g.meeting?.weekday || !g.meeting?.time)),
    extra: g => [g.meeting?.weekday ? null : 'Wochentag fehlt', g.meeting?.time ? null : 'Uhrzeit fehlt'].filter(Boolean).join(', '),
  },
];

const unknown = new Map();
for (const g of groups) for (const t of g.tags || []) if (!L.isKnownTag(t)) unknown.set(t, [...(unknown.get(t) || []), g]);

// Übersicht: sichtbare Karten pro Bereich und Art (gebündelte Gruppen zählen in ihrer Elternkarte)
const cards = L.prepare(groups);
const count = (slug, typ) => cards.filter(c => c.bereiche.includes(slug) && c.typen.includes(typ)).length;

const groupLink = g => `<a href="${CT}/groups/${g.id}/dashboard" target="_blank" rel="noopener">${esc(g.name.trim())}</a>`;
const tagList = g => (g.tags || []).map(t => `<span class="tag">${esc(t)}</span>`).join(' ');

const now = new Date(data.generatedAt || Date.now());
const stand = now.toLocaleString('de-DE', { timeZone: 'Europe/Berlin', dateStyle: 'long', timeStyle: 'short' });
const total = sections.reduce((n, s) => n + s.rows.length, 0) + unknown.size;

const html = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Pflege-Report Gruppenfinder</title>
<style>
  /* Styleguide 2026 (Entwurf), Schriften lokal */
  @font-face { font-family: 'Archivo'; src: url('assets/fonts/Archivo-Variable.woff2') format('woff2'); font-weight: 100 900; font-display: swap; }
  @font-face { font-family: 'Archivo Expanded'; src: url('assets/fonts/ArchivoExpanded-Variable.woff2') format('woff2'); font-weight: 100 900; font-display: swap; }
  :root { --rot: #bb2232; --ink: #1f1a17; --mut: #6b625a; --line: #d6ccbf; --bg: #faf7f2; --sand: #efe8dc; }
  * { box-sizing: border-box; min-width: 0; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.55 'Archivo', Arial, Helvetica, sans-serif; }
  header { background: var(--rot); color: #fff; padding: 32px max(5vw, 16px); }
  main { padding: 24px max(5vw, 16px) 48px; max-width: 1100px; }
  h1, h2 { font-family: 'Archivo Expanded', 'Archivo', Arial, sans-serif; margin: 0 0 6px; line-height: 1.1; }
  h1 { font-size: clamp(28px, 5vw, 44px); font-weight: 800; text-transform: uppercase; }
  h2 { font-size: 22px; font-weight: 700; margin-top: 32px; }
  h2 small { font: 700 13px 'Archivo', Arial, sans-serif; background: var(--ink); color: #fff; padding: 2px 8px; border-radius: 6px; vertical-align: 3px; }
  .hint { color: var(--mut); margin: 0 0 10px; }
  .ok { color: #147067; font-weight: 700; }
  ul { list-style: none; padding: 0; margin: 0; background: #fff; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
  li { padding: 10px 12px; border-top: 1px solid var(--line); display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: baseline; }
  li:first-child { border-top: 0; }
  li a { color: var(--rot); font-weight: 700; }
  .tag { font-size: 13px; background: var(--sand); border-radius: 6px; padding: 1px 7px; }
  .x { font-size: 15px; color: var(--mut); }
  .wrap { overflow-x: auto; }
  table { border-collapse: separate; border-spacing: 0; background: #fff; width: 100%; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; }
  th, td { padding: 8px 12px; border-top: 1px solid var(--line); text-align: left; }
  tr:first-child th { border-top: 0; }
  td.n { text-align: right; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
<header>
  <h1>Pflege-Report Gruppenfinder</h1>
  <p>Stand: ${esc(stand)} · ${total === 0 ? 'Alles gepflegt.' : `${total} offene Punkte`}. Wird beim täglichen Abruf neu erzeugt.</p>
</header>
<main>
  <h2>Übersicht: Karten im Gruppenfinder</h2>
  <div class="wrap"><table>
    <tr><th>Bereich</th><th>Dabei sein</th><th>Mitarbeiten</th></tr>
    ${L.BEREICHE.map(b => `<tr><td>${esc(b.name)}</td><td class="n">${count(b.slug, 'angebot')}</td><td class="n">${count(b.slug, 'mitarbeit')}</td></tr>`).join('')}
  </table></div>
${sections.map(s => `
  <h2>${esc(s.title)} <small>${s.rows.length}</small></h2>
  <p class="hint">${esc(s.hint)}</p>
  ${s.rows.length ? `<ul>${s.rows.sort((a, b) => a.name.localeCompare(b.name, 'de')).map(g => `<li>${groupLink(g)} ${tagList(g)}${s.extra ? `<span class="x">${esc(s.extra(g))}</span>` : ''}</li>`).join('')}</ul>` : '<p class="ok">Nichts offen.</p>'}`).join('')}

  <h2>Tags, die nicht in der Tag-Liste stehen <small>${unknown.size}</small></h2>
  <p class="hint">Jeder Tag wird auf der Website zum Filter-Knopf. Unbekannte Tags umbenennen, löschen oder nach Absprache in die Tag-Liste aufnehmen.</p>
  ${unknown.size ? `<ul>${[...unknown].map(([t, gs]) => `<li><span class="tag">${esc(t)}</span><span class="x">an ${gs.map(g => esc(g.name.trim())).join(', ')}</span></li>`).join('')}</ul>` : '<p class="ok">Nichts offen.</p>'}
</main>
</body>
</html>
`;

fs.writeFileSync(path.join(ROOT, 'pflege.html'), html);
console.log(`pflege.html geschrieben (${total} offene Punkte).`);
