/* Gemeinsame Logik für Gruppenfinder (Browser) und Pflege-Report (Node).
   Entscheidet, welche ChurchTools-Gruppe in welchem Bereich und welcher Art erscheint. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GruppenLogik = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

// Die vier Visionsbereiche (Farben: Styleguide 2026, Entwurf). "match" wird gegen den Namen der ChurchTools-Gruppe (Gruppentyp 5) geprüft.
const BEREICHE = [
  { slug: 'leben-mit-gott',          match: 'mit gott',       name: 'Leben mit Gott',          short: 'Gebet & Glauben',        color: '#70141e', tint: '#f6e1e3', arrow: 'up',     text: 'Wir lieben Gott mit unserem ganzen Sein und nehmen uns Zeit, seine Stimme zu hören.' },
  { slug: 'leben-in-transformation', match: 'transformation', name: 'Leben in Transformation', short: 'Wachsen & Jüngerschaft', color: '#7d6620', tint: '#f3ecd2', arrow: 'cycle',  text: 'Wir stehen in einem Prozess, Jesus in unserem ganzen Wesen ähnlicher zu werden.' },
  { slug: 'leben-in-gemeinschaft',   match: 'gemeinschaft',   name: 'Leben in Gemeinschaft',   short: 'Hauskreise & Treffs',    color: '#5a6e3c', tint: '#e6f1d6', arrow: 'down',   text: 'Als Gottes Familie teilen wir Leben, wachsen geistlich und geben Raum für alle Menschen.' },
  { slug: 'leben-in-der-welt',       match: 'welt',           name: 'Leben in der Welt',       short: 'Mission & Diakonie',     color: '#147067', tint: '#dcefec', arrow: 'branch', text: 'Wir gehen auf Menschen zu und tragen die Gute Nachricht in Wort und Tat in die Welt.' },
];
// Tags mit Sonderbedeutung – erscheinen nicht als Filter
// Art-Tags (klein geschrieben); „Mitarbeit“ und „Mitarbeiten“ zählen gleich
const TYP_TAGS = { angebot: ['angebot', 'angebote'], mitarbeit: ['mitarbeit', 'mitarbeiten'] };
const TEAM_GROUP_TYPE = 2;
// Kleingruppen und Jüngerschaftsgruppen erscheinen gebündelt in ihrer Elterngruppe gleichen Typs
const BUNDLE_GROUP_TYPES = [1, 7];

// Vereinbarte Zielgruppen-Tags (siehe Tag-Liste); andere Tags meldet der Pflege-Report
const ZIELGRUPPEN = ['Einsteiger', 'Familie & Kinder', 'Jugend', 'Frauen', 'Männer', 'Senioren'];

const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
// ChurchTools speichert Markdown: Zeilenumbruch als "\" am Zeilenende, Sonderzeichen als "\-", "\*" usw.
// Nur für die Anzeige im Gruppenfinder bereinigt – data/gruppen.json (und damit der Kiosk) bleibt unverändert.
const cleanNote = md => md
  ? md.replace(/\\[ \t]*(\r?\n|$)/g, '$1').replace(/\\([\\`*_{}\[\]()#+\-.!>|~])/g, '$1').trim() || null
  : md;
const plain = md => (md || '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^\s*[-•]\s*/gm, '').replace(/\s+/g, ' ').trim();

// Bereichs-Tag wie "Leben in der Welt" → Slug (Schreibweise und Leerzeichen egal)
const tagKey = t => norm(t).replace(/[^a-z0-9]+/g, ' ').trim();
const BEREICH_BY_TAG = new Map(BEREICHE.map(b => [tagKey(b.name), b.slug]));
const isSpecialTag = t => BEREICH_BY_TAG.has(tagKey(t)) || Object.values(TYP_TAGS).flat().includes(norm(t));

// Liefert bereicheOf(g) für einen Datenbestand
function bereichResolver(groups) {
  const byId = new Map(groups.map(g => [g.id, g]));
  const vbIds = new Map();
  for (const g of groups) {
    if (g.groupTypeId !== 5) continue;
    const b = BEREICHE.find(b => norm(g.name).includes(b.match));
    if (b) vbIds.set(g.id, b.slug);
  }

  const tagBereiche = g => (g.tags || []).map(t => BEREICH_BY_TAG.get(tagKey(t))).filter(Boolean);

  // Bereiche einer Gruppe: eigene Bereichs-Tags haben Vorrang. Sonst zählen
  // Bereichs-Tags und Visionsbereiche aller Vorfahren (zyklensicher).
  function bereicheOf(g) {
    const own = tagBereiche(g);
    if (own.length) return BEREICHE.map(b => b.slug).filter(s => own.includes(s));
    const found = new Set(), seen = new Set(), stack = [...(g.parentGroupIds || [])];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      if (vbIds.has(id)) found.add(vbIds.get(id));
      const p = byId.get(id);
      if (!p) continue;
      tagBereiche(p).forEach(s => found.add(s));
      stack.push(...(p.parentGroupIds || []));
    }
    return BEREICHE.map(b => b.slug).filter(s => found.has(s));
  }
  return bereicheOf;
}

// Art(en) einer Gruppe: Tags Angebot/Mitarbeiten, sonst nach Gruppentyp
function typenOf(g) {
  const tagsNorm = (g.tags || []).map(norm);
  const typen = Object.keys(TYP_TAGS).filter(k => TYP_TAGS[k].some(t => tagsNorm.includes(t)));
  return typen.length ? typen : [g.groupTypeId === TEAM_GROUP_TYPE ? 'mitarbeit' : 'angebot'];
}
const hasTypTag = g => (g.tags || []).some(t => Object.values(TYP_TAGS).flat().includes(norm(t)));

// Kann die Gruppe als Karte erscheinen (Bereich vorausgesetzt)?
const isCandidate = g => g.groupTypeId !== 5 && !!g.description && !!g.publicUrl && !g.settings?.isHidden;

// Aus den Rohdaten die Karten für Gäste ableiten
function prepare(groups) {
  const bereicheOf = bereichResolver(groups);
  const cards = groups
    .filter(isCandidate)
    .map(g => {
      // Eine Gruppe kann Angebot UND Mitarbeit sein (beide Tags) und erscheint dann in beiden Ansichten
      const typen = typenOf(g);
      // Nur selbst gehostete Bilder – keine Requests an church.tools aus dem Browser der Besucher
      const image = g.imageUrl && !/^https?:/i.test(g.imageUrl) ? g.imageUrl : null;
      return {
        id: g.id,
        name: g.name.trim(),
        description: cleanNote(g.description),
        url: g.publicUrl,
        image,
        typen,
        tags: (g.tags || []).filter(t => !isSpecialTag(t)),
        meeting: g.meeting || {},
        bereiche: bereicheOf(g),
        haystack: norm([g.name, plain(cleanNote(g.description)), ...(g.tags || [])].join(' ')),
        groupTypeId: g.groupTypeId,
        parentIds: g.parentGroupIds || [],
        members: [],
      };
    })
    .filter(g => g.bereiche.length)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));

  // Bündeln: Kind mit gleichem Typ wie eine sichtbare Elterngruppe wandert in deren Karte
  const cardById = new Map(cards.map(c => [c.id, c]));
  const bundled = new Set();
  for (const c of cards) {
    if (!BUNDLE_GROUP_TYPES.includes(c.groupTypeId)) continue;
    const parent = c.parentIds.map(id => cardById.get(id)).find(p => p && p.groupTypeId === c.groupTypeId);
    if (!parent) continue;
    parent.members.push(c);
    bundled.add(c.id);
  }
  for (const c of cards) {
    c.filterTags = [...new Set([...c.tags, ...c.members.flatMap(m => m.tags)])];
    if (c.members.length) c.haystack += ' ' + c.members.map(m => m.haystack).join(' ');
  }
  return cards.filter(c => !bundled.has(c.id));
}

const isKnownTag = t => isSpecialTag(t) || ZIELGRUPPEN.some(z => tagKey(z) === tagKey(t));

return { BEREICHE, TYP_TAGS, TEAM_GROUP_TYPE, BUNDLE_GROUP_TYPES, ZIELGRUPPEN, norm, plain, cleanNote, tagKey, isSpecialTag, isKnownTag, bereichResolver, typenOf, hasTypTag, isCandidate, prepare };
});
