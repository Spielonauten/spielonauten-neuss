/**
 * Publikumspreis 2.0 – neue, ausschließlich auf EINEN Preis ausgerichtete Auswertung.
 * Diese Datei ist frei von Browser-/Astro-APIs und kann direkt mit node --test geprüft werden.
 * Die aktive Ergebnisberechnung wird ausschließlich von der aktuellen V2 genutzt.
 */
export const MINDESTBEWERTUNGEN = 10;
export const SKALA_MIN = 1;
export const SKALA_MAX = 5;
export const LETZTER_RANG = 10;

const objekt = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const ganzzahl = (value, min = 0) => Number.isSafeInteger(value) && value >= min;
const text = value => typeof value === 'string' && value.trim().length > 0;

export function vergleicheSpiele(a, b) {
  // Exakter Bruchvergleich statt voreilig auf zwei Nachkommastellen zu runden.
  const links = a.bewertungssumme * b.anzahlBewertungen;
  const rechts = b.bewertungssumme * a.anzahlBewertungen;
  if (links !== rechts) return rechts - links;
  return b.anzahlBewertungen - a.anzahlBewertungen || a.titel.localeCompare(b.titel, 'de');
}

export function gleicherRang(a, b) {
  return a.bewertungssumme * b.anzahlBewertungen === b.bewertungssumme * a.anzahlBewertungen
    && a.anzahlBewertungen === b.anzahlBewertungen;
}

export function berechneRangliste(spiele) {
  const sortiert = spiele.filter(s => s.anzahlBewertungen >= MINDESTBEWERTUNGEN)
    .slice().sort(vergleicheSpiele);
  let letzter = null;
  return sortiert.map((spiel, index) => {
    const rang = letzter && gleicherRang(letzter.spiel, spiel) ? letzter.rang : index + 1;
    letzter = { rang, spiel };
    return { ...spiel, rang, mittelwert: spiel.bewertungssumme / spiel.anzahlBewertungen };
  }).filter(s => s.rang <= LETZTER_RANG);
}

export function bildUrl(referenz) {
  if (!text(referenz)) return null;
  const basis = '/bilder/publikumspreis/spiele/';
  const datei = referenz.startsWith(basis) ? referenz.slice(basis.length) : referenz;
  if (!datei || datei.includes('..') || /[\\/?#%\x00-\x1f\x7f]/.test(datei) ||
      !/\.(?:png|jpe?g|webp)$/i.test(datei)) return null;
  return `${basis}${encodeURIComponent(datei)}`;
}

export function pruefeJahresdaten(j) {
  const fehler = [];
  const fail = s => fehler.push(s);
  if (!objekt(j)) return ['Jahresdaten: JSON-Objekt fehlt'];
  if (j.schemaVersion !== '2.0') fail('schemaVersion: 2.0 erwartet');
  if (!ganzzahl(j.jahr, 1945) || j.jahr > 2500) fail('jahr: vierstellige Jahreszahl erwartet');
  if (!['entwurf', 'freigegeben'].includes(j.status)) fail('status: entwurf oder freigegeben erwartet');
  if (!['einzelbewertungen-import','aggregierte-freigabedaten','historischer-top3'].includes(j.datenquelle)) fail('datenquelle: unbekannte Datenquelle');
  if (!objekt(j.statistik) && j.datenquelle !== 'historischer-top3') fail('statistik: Objekt fehlt');
  else if (objekt(j.statistik)) {
    const st = j.statistik;
    for (const k of ['abgegebeneBewertungen', 'auswertbareBewertungen', 'bewerteteSpiele']) {
      if (!ganzzahl(st[k])) fail(`statistik.${k}: nichtnegative Ganzzahl erwartet`);
    }
    if (ganzzahl(st.abgegebeneBewertungen) && ganzzahl(st.auswertbareBewertungen)
        && st.auswertbareBewertungen > st.abgegebeneBewertungen) {
      fail('statistik: auswertbare > abgegebene Bewertungen');
    }
  }
  if (!Array.isArray(j.spiele)) fail('spiele: Liste fehlt');
  else {
    const ids = new Set();
    const namen = new Set();
    for (const s of j.spiele) {
      if (!objekt(s)) { fail('spiele: Eintrag ist kein Objekt'); continue; }
      if (!text(s.id) || !/^[a-z0-9][a-z0-9-]*$/.test(s.id) || ids.has(s.id)) fail(`Spielkennung ungültig oder doppelt: ${s.id}`);
      else ids.add(s.id);
      if (!text(s.titel) || namen.has(s.titel)) fail(`Spielname leer oder doppelt: ${s.titel}`);
      else namen.add(s.titel);
      if (!ganzzahl(s.anzahlBewertungen, MINDESTBEWERTUNGEN)) fail(`Mindestgrenze von 10 unterschritten: ${s.titel}`);
      if (!ganzzahl(s.bewertungssumme) || (ganzzahl(s.anzahlBewertungen) &&
          (s.bewertungssumme < s.anzahlBewertungen * SKALA_MIN || s.bewertungssumme > s.anzahlBewertungen * SKALA_MAX))) {
        fail(`Punktesumme außerhalb der Skala 1–5: ${s.titel}`);
      }
      if (s.cover != null && s.cover !== '' && !bildUrl(s.cover)) fail(`Unzulässiger Bildpfad: ${s.titel}`);
      for (const key of ['spielerMin','spielerMax','spieldauerMin','spieldauerMax','alterMin','erscheinungsjahr']) {
        if (s[key] != null && !ganzzahl(s[key], 1)) fail(`Ungültige Spielmetadaten: ${s.titel}/${key}`);
      }
    }
    if (j.datenquelle === 'historischer-top3' && j.spiele.length > 3) fail('Historischer Top-3-Datensatz enthält mehr als drei Spiele');
    if (j.spiele.length && objekt(j.statistik) && ganzzahl(j.statistik.bewerteteSpiele)
        && j.statistik.bewerteteSpiele < j.spiele.length) fail('statistik.bewerteteSpiele kleiner als Rangliste');
  }
  return fehler;
}

export function bereitePublikumspreisVor({ konfiguration, texte, dateien }) {
  if (!objekt(konfiguration) || !objekt(texte) || !Array.isArray(dateien)) throw new Error('V2-Konfiguration, Texte oder Jahresdaten fehlen');
  const veroeffentlichte = konfiguration.veroeffentlichteJahre;
  if (!Array.isArray(veroeffentlichte) || !veroeffentlichte.every(x => ganzzahl(x, 1945)) || new Set(veroeffentlichte).size !== veroeffentlichte.length) {
    throw new Error('V2-Freigabeliste unzulässig');
  }
  if (!ganzzahl(konfiguration.aktuellesBewertungsjahr, 1945) ||
      !/^https:\/\/[^\s]+$/i.test(konfiguration.umfrageLink ?? '')) {
    throw new Error('V2-Bewertungsjahr/Umfragelink ungültig');
  }
  const ids = new Set();
  for (const j of dateien) {
    const fehler = pruefeJahresdaten(j);
    if (fehler.length) throw new Error(`Jahresdaten ${j?.jahr ?? '?'}: ${fehler.join('; ')}`);
    if (ids.has(j.jahr)) throw new Error(`Doppeltes Ergebnisjahr: ${j.jahr}`);
    ids.add(j.jahr);
  }
  const jahre = veroeffentlichte.map(jahr => {
    const daten = dateien.find(d => d.jahr === jahr);
    if (!daten || daten.status !== 'freigegeben') throw new Error(`Jahr ${jahr} nicht fachlich freigegeben / Ergebnisdatei fehlt`);
    const top10 = berechneRangliste(daten.spiele).map(s => ({ ...s, coverUrl: bildUrl(s.cover) }));
    if (!top10.length) throw new Error(`Jahr ${jahr} ohne zulässige Top 10`);
    // Das Importwerkzeug erzeugt die Top 10; diese Kontrolle schützt gegen fehlerhafte CMS-Änderungen.
    if (daten.spiele.length !== top10.length) throw new Error(`Jahr ${jahr}: Rangliste enthält unzulässige oder zusätzliche Einträge`);
    return { jahr, statistik: daten.statistik ?? null, top10, top3: top10.filter(s => s.rang <= 3),
      gewinner: top10.filter(s => s.rang === 1), status: daten.status, datenquelle: daten.datenquelle };
  }).sort((a,b) => b.jahr - a.jahr);
  if (jahre[0]?.datenquelle === 'historischer-top3') throw new Error('Das jüngste Jahr benötigt einen vollständigen Einzelbewertungen-Import');
  if (!text(texte.titel) || !Array.isArray(texte.einleitung) || !texte.einleitung.every(text) ||
      !text(texte.abstimmungButton) || !Array.isArray(texte.faq)) throw new Error('V2-Seitentexte unvollständig');
  return { texte, abstimmung: { jahr:konfiguration.aktuellesBewertungsjahr, link:konfiguration.umfrageLink,
      buttonText:texte.abstimmungButton }, jahre, aktuellesErgebnis:jahre[0] ?? null,
    archivJahre: jahre.slice(1) };
}

export const dezimal = value => new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
export const ganzzahlFormatiert = value => new Intl.NumberFormat('de-DE').format(value);
