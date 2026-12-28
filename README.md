# Gruppenmodul – Gemeinde in der Konkordia

Automatisch aktualisiertes Gruppenverzeichnis. Holt Gruppen-Daten aus ChurchTools und stellt sie als statische Webseite bereit.

---

## Datenfluss

```
ChurchTools API
    ↓ (täglich automatisch, 04:00 Uhr UTC)
scripts/fetch-groups.js
    ↓ schreibt
data/gruppen.json  ←  Einzige Wahrheitsquelle
    ↓ wird geladen von
gruppenfinder.html / index.html / embed.html
```

---

## Dateien

| Datei | Rolle |
|---|---|
| `scripts/fetch-groups.js` | Holt alle Gruppen von der ChurchTools-API, lädt die Gruppenbilder nach `assets/images/`, baut die Hierarchie auf und speichert alles in `gruppen.json` |
| `data/gruppen.json` | Alle Gruppen-Daten (Name, Beschreibung, Bild, Hierarchie) |
| `scripts/fetch-termine.js` | Holt die nächsten 12 Wochen aus den ChurchTools-Kalendern Kinder, Jugend, Senioren und Sonstige Veranstaltung nach `data/termine.json` |
| `termine-embed.html` | **Termin-Embed** für die Seiten Kinder, Jugend und Senioren (`?k=kinder`, `jugend`, `teens`, `senioren`, `gemeinde`) |
| `gruppenfinder.html` | **Gruppenfinder für Gäste** – Suche, die vier Visionsbereiche, Filter, Detailansicht. Empfohlene Version für die Homepage |
| `index.html` | Einfache Listenansicht mit Suchfunktion |
| `embed.html` | Einbettbare, gebrandete Version mit Tabs und Hierarchie – Produktiv-Version |
| `preview-design.html` | Design-Entwurf, noch nicht live |
| `.github/workflows/fetch-groups.yml` | Startet täglich den Sync automatisch |
| `.github/workflows/debug-api.yml` | Manuelle Diagnose bei API-Problemen |

---

## Gruppen-Datenstruktur

```json
{
  "generatedAt": "2026-05-13T06:43:36.286Z",
  "groups": [
    {
      "id": 321,
      "name": "Alpha-Kurs - 2026",
      "groupTypeId": 4,
      "parentGroupIds": [351],
      "childGroupIds": [],
      "description": "...",
      "publicUrl": "...",
      "imageUrl": "assets/images/group-321.jpg",
      "tags": ["Einsteiger"],
      "meeting": { "weekday": "Dienstag", "time": "19:00 Uhr", "targetGroup": null, "ageGroups": null },
      "settings": { "isHidden": false }
    }
  ]
}
```

Gruppen bilden eine Baumstruktur über `parentGroupIds` / `childGroupIds`.

---

## Gruppenfinder – Pflege in ChurchTools

> **Gestaltung:** Gruppenfinder, Pflege-Report und die Embeds (`embed.html`, `gruppen-embed.html`, `teams-embed.html`, `mitmachen-embed.html`) nutzen den **Styleguide-Entwurf 2026**: Schriften Archivo und Archivo Expanded (lokal in `assets/fonts/`, SIL OFL, siehe `OFL-Archivo.txt`), warme Neutraltöne und die Visionsfarben 2026 (Gott `#70141e`, Transformation `#7d6620`, Gemeinschaft `#5a6e3c`, Welt `#147067`), Radius 6/12 px, ohne Kreuz-Balken. Kiosk und PDFs nutzen weiter den Styleguide 2018.
>
> **Keine externen Anfragen (DSGVO):** Schriften und die QR-Code-Bibliothek (`assets/vendor/qrcode.min.js`, qrcodejs 1.0.0, MIT) liegen im Repo, es wird kein CDN geladen.

Alles, was Gäste im Gruppenfinder sehen, wird in ChurchTools gepflegt. Am nächsten Morgen (Sync 04:00 UTC) ist es online.

| Was | Wo in ChurchTools |
|---|---|
| **Bereich** | Tag `Leben mit Gott`, `Leben in Transformation`, `Leben in Gemeinschaft` oder `Leben in der Welt` an die Gruppe (mehrere möglich). Ein Tag an einer übergeordneten Gruppe gilt für alle Untergruppen (z. B. einmal an „Hauskreise in der Konkordia“ für alle Hauskreise). Eigene Tags einer Gruppe haben Vorrang. Ohne Bereichs-Tag zählt die Gruppenstruktur: Gruppen unterhalb eines Visionsbereichs (Gruppentyp *Visionsbereich*) gehören zu diesem Bereich. |
| **Dabei sein / Mitarbeiten** | Tag `Angebot` und/oder `Mitarbeiten` (auch `Mitarbeit` wird erkannt). Mit beiden Tags erscheint die Gruppe auf beiden Seiten (`/angebote` und `/mitmachen`). Fehlt beides, gilt: Gruppentyp *Teams / Dienste* → „Mitarbeiten“, alle anderen → „Dabei sein“. |
| **Für-wen-Filter** | Wo passend, höchstens zwei: `Einsteiger`, `Kinder`, `Jugend` (inkl. Teens), `Frauen`, `Männer`, `Senioren`. Jeder Tag wird automatisch zu einem Filter-Knopf, deshalb neue Tags nur nach Absprache. |
| **Text** | Gruppenbeschreibung (Notiz). `**fett**`, Listen mit `- ` und Links `[Text](https://…)` werden dargestellt. |
| **Bild** | Gruppenbild – wird beim Sync heruntergeladen und von hier aus ausgeliefert. |
| **Wann / Für wen** | Felder Wochentag, Uhrzeit, Zielgruppe, Altersgruppe der Gruppe (optional). |
| **Kontakt / Anmeldung** | Öffentliche ChurchTools-Gruppenseite (`publicgroup/{id}`). |

Eine Gruppe erscheint nur, wenn sie **eine Beschreibung hat**, **nicht versteckt** ist und **einen Bereichs-Tag hat oder unter einem der vier Bereiche** hängt. Zwischengruppen ohne Beschreibung (z. B. „Kurse“, „Gebet“) dienen nur der Sortierung.

**Kleingruppen und Jüngerschaftsgruppen** werden gebündelt: Eine Gruppe vom Typ *Kleingruppe* oder *Jüngerschaftsgruppe*, deren Elterngruppe denselben Gruppentyp hat und selbst sichtbar ist (z. B. „Hauskreise in der Konkordia“, „Jüngerschaftsgruppen in der Konkordia“), erscheint nicht als eigene Karte, sondern in der Detailansicht der Elterngruppe unter „Die Gruppen“ – mit eigenem Kontakt-Link. Bereich und Art kommen von der Elterngruppe; die einzelnen Gruppen brauchen nur ihre Zielgruppen-Tags (die Suche und der Zielgruppen-Filter berücksichtigen sie). `#gruppe-<ID>` einer einzelnen Gruppe öffnet die Elternkarte.

**Einbettung** – siehe [Einbetten auf SnapPages](#einbetten-auf-snappages). Der Gruppenfinder liest `?v=`, `?typ=`, `?z=` und `#gruppe-…` auch von der SnapPages-Seite, auf der er eingebettet ist.

Parameter: `?v=leben-mit-gott` (bzw. `leben-in-transformation`, `leben-in-gemeinschaft`, `leben-in-der-welt`) wählt einen Bereich vor, `?typ=mitarbeit` zeigt nur Teams zum Mitarbeiten (eigene Seite `/mitmachen`, ohne Umschalter), `#gruppe-321` öffnet eine Gruppe direkt. `?kopf=aus` blendet Dachzeile, Überschrift und Einleitung aus – empfohlen, wenn die SnapPages-Seite schon einen eigenen Titel hat (z. B. `gruppenfinder.html?kopf=aus` auf `/angebote`, `gruppenfinder.html?typ=mitarbeit&kopf=aus` auf `/mitmachen`). `?z=Frauen` wählt einen Zielgruppen-Tag vor (Schreibweise egal, kombinierbar mit `?v=`; mehrere Werte müssen alle passen).

**Pflege-Report:** Der tägliche Abruf erzeugt zusätzlich `pflege.html` (nicht verlinkt, `noindex`): getaggte Gruppen ohne Beschreibung, Gruppen ohne Bereich, ohne Art-Tag, ohne Wochentag/Uhrzeit, unbekannte Tags und eine Übersicht pro Bereich. Er enthält nur Gruppennamen und Tags. Finder und Report nutzen dieselbe Logik aus `assets/gruppen-logik.js`.

**Wochentag:** ChurchTools liefert ihn als Zahl (1 = Montag … 6 = Samstag, 0/7 = Sonntag); `fetch-groups.js` übersetzt sie.

## Termine – Pflege in ChurchTools

Die Teams tragen ihre Termine selbst in ChurchTools ein. Der tägliche Abruf holt die **nächsten 12 Wochen** und am nächsten Morgen stehen sie online.

| Kalender | gehört zu | Anzeige |
|---|---|---|
| Kinder (ID 10) | Konkordia Kids | `termine-embed.html?k=kinder` |
| Jugend (ID 3) | Jugend | `termine-embed.html?k=jugend` (alle) bzw. `?k=teens` (nur Teens) |
| Senioren (ID 33) | Konkordia Senioren | `termine-embed.html?k=senioren` |
| Sonstige Veranstaltung (ID 1) | der Gruppe, deren Name am **Anfang des Titels** steht (z. B. „Alpha Jünger“, „Espresso & mehr… Weihnachtsfeier“), sonst keiner | `termine-embed.html?k=gemeinde` |

**Wichtig:** Alles in diesen Kalendern ist öffentlich und erscheint auf der Website – auch Leitertreffen, Vorbereitungen oder Seelsorge-Termine, wenn sie dort stehen. Was nicht öffentlich sein soll, in ChurchTools als **intern** markieren oder in den Kalender „Intern“ eintragen. Nicht aufgenommen sind „Intern“, „Bandproben“ und „Vermietungen extern“.

- **Teens** stehen im Jugendkalender. Ein Termin zählt als Teens-Termin, wenn **„Teens“ im Titel oder Untertitel** steht (z. B. „Teens-Abend“); er bekommt dann das Schild „Teens“.
- Regelmäßige Treffen am besten als **Serie** eintragen.
- Angezeigt werden **Titel, Untertitel, Zeit, Ort, Beschreibung (gekürzt), Bild und Link**. Keine Namen von Personen in Titel oder Beschreibung schreiben – alles davon ist öffentlich. Interne Termine werden übersprungen, Notizen nie übernommen.
- Weitere Kalender kommen in `KALENDER` in `scripts/fetch-termine.js` dazu (Kalender-ID, Schlüssel, zugehörige Gruppen-ID). Den Kalender „Intern“ nie aufnehmen.

Termine erscheinen an zwei Stellen (allgemeine Veranstaltungen laufen über die News-Seite):
1. **Termin-Embed** auf den Seiten Kinder, Jugend und Senioren. `?n=6` legt fest, wie viele zuerst sichtbar sind (Standard 6), darunter „Alle Termine anzeigen“. Ohne Termine steht dort ein freundlicher Hinweis.
2. **Gruppenfinder, Detailansicht:** „Nächste Termine“ (bis zu 3) bei Konkordia Kids, Jugend, Konkordia Senioren und jeder Gruppe, der ein Termin über den Titel zugeordnet ist.

**Tags an Terminen in „Sonstige Veranstaltung“:**
- Ein **Für-wen-Tag** aus der vereinbarten Liste (`Kinder`, `Jugend`, `Frauen`, `Männer`, `Senioren`, `Einsteiger`) zeigt den Termin bei allen **Angeboten** mit diesem Tag unter „Nächste Termine“, z. B. `Frauen` → Frauenarbeit und Mamatreff. Auf `/mitmachen` (Mitarbeiten) erscheinen diese Termine nicht.
- Ein Tag mit dem **Namen eines Angebots** (z. B. `Exerzitien`, `Espresso & Mehr`, Schreibweise egal) ordnet den Termin genau diesem Angebot zu – zuverlässiger als die Zuordnung über den Titelanfang.
- Alle anderen Tags werden nicht veröffentlicht. In `data/termine.json` steht nur das Feld `zielgruppen`.

Einbettung: siehe [Einbetten auf SnapPages](#einbetten-auf-snappages), mit `termine-embed.html?k=kinder` (bzw. `jugend`, `teens`, `senioren`, `gemeinde`; optional `&n=4`).

## Einbetten auf SnapPages

In einen **HTML-/Code-Baustein** der SnapPages-Seite. Das Script lässt den Rahmen mit dem Inhalt mitwachsen und reicht beim Gruppenfinder `?v=`, `?typ=`, `?z=` und `#gruppe-…` der Seitenadresse weiter. So genügt **eine** Seite `/angebote` für alle Bereichs-Menüpunkte, z. B. `/angebote?v=leben-mit-gott`. Die Seite `/mitmachen` bekommt dasselbe Snippet mit `gruppenfinder.html?typ=mitarbeit` als `src`. Script **einmal pro Seite**, auch wenn mehrere Embeds darauf stehen; es steht immer **unter** den iframes.

```html
<iframe data-gidk src="https://jcdappen.github.io/Gruppenmodul/gruppenfinder.html"
  width="100%" height="0" frameborder="0" scrolling="no"
  style="border:none;width:100%;display:block;overflow:hidden;"></iframe>

<script>
  (function () {
    // Rahmenhöhe an den Inhalt anpassen
    window.addEventListener('message', function (e) {
      if (!e.data || e.data.type !== 'gidk-resize') return;
      document.querySelectorAll('iframe[data-gidk]').forEach(function (f) {
        if (f.contentWindow === e.source) f.style.height = e.data.height + 'px';
      });
    });
    // ?v= ?typ= ?z= und #gruppe-… der Seite an den Gruppenfinder weitergeben
    var seite = new URLSearchParams(location.search);
    var gruppe = /^#gruppe-\d+$/.test(location.hash) ? location.hash : '';
    document.querySelectorAll('iframe[data-gidk]').forEach(function (f) {
      if (f.src.indexOf('gruppenfinder.html') < 0) return;
      var url = new URL(f.src);
      ['v', 'typ'].forEach(function (k) { if (seite.get(k)) url.searchParams.set(k, seite.get(k)); });
      seite.getAll('z').forEach(function (z) { url.searchParams.append('z', z); });
      if (gruppe) url.hash = gruppe;
      if (url.href !== f.src) f.src = url.href;
    });
  })();
</script>
```

Für ein Termin-Embed nur den `src` tauschen, z. B. `https://jcdappen.github.io/Gruppenmodul/termine-embed.html?k=kinder`. Steht auf einer Seite schon ein Embed mit Script, kommt für weitere Embeds nur das `<iframe>` dazu.

### Datenschutz (DSGVO)

- Keine Leiter-/Personendaten in `gruppen.json` und `termine.json` – Kontakt läuft über die ChurchTools-Gruppenseite.
- Terminbilder werden wie Gruppenbilder heruntergeladen und selbst ausgeliefert (`assets/images/termin-*`).
- Gruppenbilder und Schriften werden selbst ausgeliefert; der Gruppenfinder lädt nichts von Drittanbietern, setzt keine Cookies und nutzt kein Tracking.
- Hinweis für die Datenschutzerklärung: Beim Hosting über GitHub Pages wird die IP-Adresse der Besucher an GitHub (USA, EU-US Data Privacy Framework) übermittelt. Alternative: den Ordner auf dem eigenen Webspace ausliefern – die Seiten sind rein statisch.

---

## Funktionen

### index.html
- Lädt `gruppen.json` und rendert alle Gruppen als Karten-Grid
- Echtzeit-Suche nach Name und Beschreibung
- Markdown-Lite in Beschreibungen: `**fett**`, Absätze, Zeilenumbrüche

### embed.html
- Einbettbar per iFrame auf externen Seiten
- URL-Parameter `?v=Gebet` filtert auf einen Visionsbereich
- Tabs für Untergruppen des Visionsbereichs
- Eigene Schriftarten (Gothic720, Gothic725, GrotesqueSC)
- Sendet per `postMessage` die aktuelle Höhe an den Eltern-Frame (automatisches Resize)
- Fallback-Bild (`assets/images/fallback.svg`) bei fehlenden Gruppenbildern

### embed.html?v=Gebet – Beispiel
```
Visionsbereich "Gebet"
 ├── Tab: Gebetskreis
 │    └── Gruppe A, Gruppe B
 └── Tab: Morgengebet
      └── Gruppe C
```

---

## ChurchTools API

**Base URL:** `https://gemeindekonkordia.church.tools/api`  
**Auth:** `Authorization: Login {TOKEN}` (als GitHub Secret `CHURCHTOOLS_TOKEN`)

| Endpoint | Zweck |
|---|---|
| `GET /groups` | Alle Gruppen paginiert (100/Seite) |
| `GET /groups/{id}` | Details: Bild, Beschreibung, Typ |
| `GET /groups/{id}/children` | Direkte Untergruppen-IDs |

---

## Deployment

- **Hosting:** GitHub Pages
- **Daten-Update:** Automatisch täglich via GitHub Actions
- **Kein Backend:** Alles statisch; Daten werden als JSON versioniert

---

## Gruppen-PDF (A4)

`node scripts/build-pdf.js` erzeugt `build/gruppen.pdf` (ca. 12 Seiten):

- **Dabei sein** – Angebote als Übergruppen (z. B. „Kleingruppen“, nicht jeder einzelne), je mit QR-Code
- **Mitarbeiten** – jedes Team einzeln mit Beschreibung, QR-Code und Leitung

Der Workflow `build-pdf.yml` läuft nur manuell (Actions → „Gruppen-PDF bauen“ → „Run workflow“) und legt das PDF als Artifact ab.
Die Leitung kommt aus `scripts/fetch-leaders.js` → `data/leiter.private.json`. Diese Datei enthält Namen,
ist per `.gitignore` ausgeschlossen und darf nie committet werden (GitHub Pages veröffentlicht das ganze Repo).
Ohne Leitung bauen: `OHNE_LEITER=1 node scripts/build-pdf.js`.

---

## Sichttafel-PDF (20 Seiten)

`node scripts/build-tafeln.js` erzeugt `build/sichttafeln.pdf` für das Sichttafelsystem (10 Tafeln, vorne und hinten = **genau 20 A4-Seiten**).
Das Skript bricht ab, wenn es mehr oder weniger Seiten werden oder ein Text nicht in seine Karte passt.

| Seite | Inhalt |
|---|---|
| 1–6 | Broschüre „Willkommen daheim“ (v6): Titel, Willkommen, Über uns, Vision, Auftrag, Freikirche |
| 7–15 | **Du kannst mitmachen**: alle Teams aus „Teams Verzeichnis“ mit Kurztext, Leitung und QR-Code |
| 16 | **Kleine Gruppen finden**: Kleingruppen und Jüngerschaftsgruppen (Übergruppen, QR-Code) |
| 17 | Sonstige Gruppen (Kinder der Gruppe „Gruppen“) |
| 18–20 | Häufige Fragen, Dein nächster Schritt, Alle Angebote (QR-Code zu `/mitmachen`) |

Die Broschürenseiten liegen als Bausteine in `design/broschuere/` (A5, werden auf A4 vergrößert).
Leitung und Datenschutz: wie beim Gruppen-PDF, `OHNE_LEITER=1` lässt die Namen weg.
