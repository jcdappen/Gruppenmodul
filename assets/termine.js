/* Termine aus data/termine.json darstellen – genutzt von termine-embed.html und gruppenfinder.html.
   Alle Zeiten in deutscher Zeit (Europe/Berlin), egal wo der Besucher ist. */
(function (root) {
  'use strict';

  const TZ = 'Europe/Berlin';
  const fmt = opts => new Intl.DateTimeFormat('de-DE', { timeZone: TZ, ...opts });
  const fTag   = fmt({ day: 'numeric' });
  const fMonat = fmt({ month: 'short' });
  const fWtag  = fmt({ weekday: 'short' });
  const fTagMonat = fmt({ day: 'numeric', month: 'long' });
  // „So, 10. Januar“ – ohne Punkt nach dem Wochentag, wie in der Zeitangabe
  const fDatum = { format: d => `${fWtag.format(d).replace(/\.$/, '')}, ${fTagMonat.format(d)}` };
  const fZeit  = fmt({ hour: '2-digit', minute: '2-digit' });
  const fKey   = fmt({ year: 'numeric', month: '2-digit', day: '2-digit' });

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ohnePunkt = s => s.replace(/\.$/, '');

  async function laden(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const jetzt = Date.now();
    data.termine = (data.termine || []).filter(t => new Date(t.ende || t.start).getTime() >= jetzt);
    return data;
  }

  // k: 'kinder' | 'jugend' | 'teens' | 'senioren' | 'gemeinde' | 'alle'
  function filtern(termine, k) {
    if (!k || k === 'alle') return termine;
    if (k === 'teens') return termine.filter(t => t.kalender === 'jugend' && t.teens);
    return termine.filter(t => t.kalender === k);
  }

  function wannText(t) {
    const s = new Date(t.start);
    const e = t.ende ? new Date(t.ende) : null;
    const mehrtaegig = e && fKey.format(s) !== fKey.format(t.ganztags ? new Date(e.getTime() - 1) : e);
    if (mehrtaegig) {
      const ende = t.ganztags ? new Date(e.getTime() - 1) : e;
      return `${fDatum.format(s)} – ${fDatum.format(ende)}`;
    }
    if (t.ganztags) return `${fDatum.format(s)}, ganztägig`;
    const zeit = e && e > s ? `${fZeit.format(s)}–${fZeit.format(e)} Uhr` : `${fZeit.format(s)} Uhr`;
    return `${ohnePunkt(fWtag.format(s))}, ${zeit}`;
  }

  function karte(t, { mitText = true } = {}) {
    const s = new Date(t.start);
    const badge = t.teens ? '<span class="termin-badge">Teens</span>' : '';
    const titel = t.link
      ? `<a href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">${esc(t.titel)}</a>`
      : esc(t.titel);
    return `<article class="termin">
      <div class="termin-datum" aria-hidden="true"><b>${fTag.format(s)}</b><span>${esc(ohnePunkt(fMonat.format(s)))}</span></div>
      <div class="termin-info">
        <h3 class="termin-titel">${titel}${badge}</h3>
        ${t.untertitel ? `<p class="termin-unter">${esc(t.untertitel)}</p>` : ''}
        <p class="termin-meta"><span class="sr-only">${esc(fDatum.format(s))}, </span>${esc(wannText(t))}${t.ort ? ` · ${esc(t.ort)}` : ''}</p>
        ${mitText && t.text ? `<p class="termin-text">${esc(t.text)}</p>` : ''}
      </div>
      ${t.bild ? `<img class="termin-bild" src="${esc(t.bild)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
    </article>`;
  }

  // Für kurze Leisten: einmalige Veranstaltungen zuerst, jede Serie höchstens einmal, dann nach Datum
  function auswahl(termine, anzahl) {
    const serieId = t => String(t.id).split('-')[0];
    const gesehen = new Set();
    const einmal = termine.filter(t => !t.serie);
    const serien = termine.filter(t => t.serie && !gesehen.has(serieId(t)) && gesehen.add(serieId(t)));
    return [...einmal.slice(0, anzahl), ...serien]
      .slice(0, anzahl)
      .sort((a, b) => a.start.localeCompare(b.start));
  }

  root.Termine = { laden, filtern, wannText, karte, auswahl };
})(typeof window !== 'undefined' ? window : globalThis);
