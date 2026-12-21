#!/usr/bin/env node
'use strict';

// Holt die nächsten Termine aus den öffentlichen ChurchTools-Kalendern
// und schreibt sie nach data/termine.json.
//
// Datenschutz (DSGVO): Es werden nur Titel, Zeit, Ort, Kurztext, Bild und Link
// übernommen – keine Personen, keine internen Notizen, keine internen Termine.
// Bilder werden lokal abgelegt, damit Besucher keine Verbindung zu church.tools aufbauen.

const BASE_URL = 'https://gemeindekonkordia.church.tools';
const API_BASE = `${BASE_URL}/api`;
const TOKEN    = process.env.CHURCHTOOLS_TOKEN;
const fs       = require('fs');
const path     = require('path');
const OUT_PATH = path.join(__dirname, '..', 'data', 'termine.json');
const IMG_DIR  = path.join(__dirname, '..', 'assets', 'images');
const IMG_EXT  = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

// Welche Kalender angezeigt werden und zu welcher Gruppe sie gehören.
// Teens stehen im Jugendkalender und werden am Wort „Teens“ im Titel erkannt.
const KALENDER = [
  { id: 10, key: 'kinder', name: 'Kinder', gruppeId: 8 },   // Konkordia Kids
  { id: 3,  key: 'jugend', name: 'Jugend', gruppeId: 26 },  // Jugend (mit Teens)
  { id: 33, key: 'senioren', name: 'Senioren', gruppeId: 291 }, // Konkordia Senioren
  // Gemeinde-Veranstaltungen: keine feste Gruppe. Beginnt der Titel mit dem Namen einer Gruppe
  // (z. B. „Alpha Jünger“, „Espresso & mehr…“), wird der Termin dieser Gruppe zugeordnet.
  { id: 1,  key: 'gemeinde', name: 'Gemeinde', gruppeId: null },  // „Sonstige Veranstaltung“
];
// Nicht aufnehmen: „Intern“ (38), „Bandproben“ (5), „Vermietungen extern“ (19).
const WOCHEN = 12;
const { tagKey } = require('../assets/gruppen-logik.js');

// Gruppen mit Beschreibung (also im Finder sichtbar), längster Name zuerst
function gruppenNamen() {
  try {
    const { groups } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'gruppen.json'), 'utf8'));
    return groups.filter(g => g.description && !g.settings?.isHidden)
      .map(g => ({ id: g.id, key: tagKey(g.name) }))
      .filter(g => g.key.length >= 4)
      .sort((a, b) => b.key.length - a.key.length);
  } catch { return []; }
}
function gruppeNachTitel(gruppen, titel) {
  const t = tagKey(titel);
  return gruppen.find(g => t === g.key || t.startsWith(g.key + ' '))?.id ?? null;
}

if (!TOKEN) {
  console.error('Fehler: CHURCHTOOLS_TOKEN ist nicht gesetzt.');
  process.exit(1);
}

async function apiGet(endpoint) {
  const res = await fetch(`${API_BASE}${endpoint}`, {
    headers: { Authorization: `Login ${TOKEN}`, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`API ${res.status} ${endpoint}`);
  return res.json();
}

const clean = s => String(s ?? '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/[ \t]+/g, ' ')
  .replace(/\n\s*\n+/g, '\n')
  .trim();

function kurz(text, max = 280) {
  const t = clean(text);
  if (t.length <= max) return t || null;
  return t.slice(0, max).replace(/\s+\S*$/, '') + ' …';
}

// Adresse kann Objekt oder Text sein; Felder defensiv lesen
function ortText(a) {
  if (!a) return null;
  if (typeof a === 'string') return clean(a) || null;
  const stadt = [a.zip, a.city].filter(Boolean).join(' ');
  const teile = [a.meetingAt || a.name, a.street, stadt].map(clean).filter(Boolean);
  return [...new Set(teile)].join(', ') || null;
}

function bildUrl(img) {
  if (!img) return null;
  if (typeof img === 'string') return img;
  // imageUrl liefert das Bild direkt; fileUrl ist ein Download mit unklarem Dateityp
  return img.imageUrl || img.fileUrl || img.url || null;
}

const EXT_NAME = { jpg: 'jpg', jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif' };

async function downloadImage(id, url, name) {
  const previous = () => fs.readdirSync(IMG_DIR).find(f => f.startsWith(`termin-${id}.`)) || null;
  try {
    const abs = url.startsWith('http') ? url : `${BASE_URL}${url}`;
    const res = await fetch(abs, { headers: { Authorization: `Login ${TOKEN}` } });
    if (!res.ok) return previous();
    const ext = IMG_EXT[(res.headers.get('content-type') || '').split(';')[0].trim()]
      || EXT_NAME[String(name || '').split('.').pop().toLowerCase()];
    if (!ext) return previous();
    const buf  = Buffer.from(await res.arrayBuffer());
    const file = `termin-${id}.${ext}`;
    const full = path.join(IMG_DIR, file);
    if (!fs.existsSync(full) || !buf.equals(fs.readFileSync(full))) fs.writeFileSync(full, buf);
    return file;
  } catch {
    return previous();
  }
}

function pruneImages(keep) {
  for (const file of fs.readdirSync(IMG_DIR)) {
    if (/^termin-\d+\.\w+$/.test(file) && !keep.has(file)) fs.unlinkSync(path.join(IMG_DIR, file));
  }
}

async function main() {
  const von = new Date();
  const bis = new Date(Date.now() + WOCHEN * 7 * 864e5);
  const day = d => d.toISOString().slice(0, 10);
  const termine = [];
  const images = new Set();
  const gruppen = gruppenNamen();

  for (const k of KALENDER) {
    let items = [];
    try {
      const res = await apiGet(`/calendars/appointments?calendar_ids[]=${k.id}&from=${day(von)}&to=${day(bis)}`);
      items = res.data ?? [];
    } catch (err) {
      console.warn(`  Kalender ${k.name} nicht abrufbar: ${err.message}`);
      continue;
    }

    for (const it of items) {
      const b = it.base ?? it.appointment ?? it;
      if (b.isInternal) continue;
      const start = it.calculated?.startDate ?? b.startDate;
      const ende  = it.calculated?.endDate ?? b.endDate;
      if (!start || new Date(ende || start) < von) continue;

      const titel = clean(b.title ?? b.caption);
      const untertitel = clean(b.subtitle) || null;
      const url = bildUrl(b.image);
      const bild = url ? await downloadImage(b.id, url, b.image?.name) : null;
      if (bild) images.add(bild);

      termine.push({
        id: `${b.id}-${start}`,
        kalender: k.key,
        gruppeId: k.gruppeId ?? gruppeNachTitel(gruppen, titel),
        titel,
        untertitel,
        start,
        ende: ende ?? null,
        ganztags: !!b.allDay,
        ort: ortText(b.address),
        text: kurz(b.description ?? b.information),
        bild: bild ? `assets/images/${bild}` : null,
        link: /^https?:\/\//.test(b.link || '') ? b.link : null,
        teens: /teen/i.test(`${titel} ${untertitel ?? ''}`),
        serie: !!b.repeatId,
      });
    }
    console.log(`${k.name}: ${termine.filter(t => t.kalender === k.key).length} Termine`);
  }

  termine.sort((a, b) => a.start.localeCompare(b.start));
  pruneImages(images);

  const output = {
    generatedAt: new Date().toISOString(),
    von: day(von),
    bis: day(bis),
    kalender: KALENDER.map(({ key, name, gruppeId }) => ({ key, name, gruppeId })),
    termine,
  };
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Gespeichert: ${OUT_PATH} (${termine.length} Termine)`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
