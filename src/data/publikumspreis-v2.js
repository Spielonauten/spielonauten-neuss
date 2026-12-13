/**
 * Publikumspreis 2.0 – eigenständige Datenvalidierung und Aufbereitung.
 * AP 03.1: wird von der bestehenden Live-Seite NICHT importiert.
 * Die unveränderte Fachberechnung bleibt in ../lib/publikumspreis.js.
 */
import { jahresErgebnisse } from '../lib/publikumspreis.js';

const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
const obj = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && value.trim().length > 0;
const integer = (value, min = 0) => Number.isSafeInteger(value) && value >= min;
const optionalPositive = value => value === undefined || integer(value, 1);
const imageExtension = /\.(?:png|jpe?g|webp)$/i;

/**
 * Interne Bildreferenzen: nur Dateien aus dem vorgesehenen Publikums­preis-Verzeichnis.
 * Akzeptiert auch Leerzeichen und Umlaute in Bilddateinamen.
 * Gibt eine sicher URL-kodierte URL zurück, niemals einen unbereinigten Pfad.
 */
export function bildUrl(referenz, art = 'cover') {
  if (!text(referenz)) return null;
  if (!['cover', 'medaille'].includes(art)) return null;
  const prefix = '/bilder/publikumspreis/';
  const base = art === 'cover' ? `${prefix}spiele/` : prefix;
  const value = referenz.trim();
  const raw = value.startsWith('/') ? value : `${base}${value}`;
  if (!raw.startsWith(base)) return null;
  const filename = raw.slice(base.length);
  if (!filename || filename === '.' || filename === '..' || filename.includes('..') ||
      /[\\/?#%\x00-\x1f\x7f]/.test(filename) || !imageExtension.test(filename)) return null;
  return `${base}${encodeURIComponent(filename)}`;
}

/**
 * Liefert strukturierte Fehlermeldungen, ohne die Eingabe zu verändern.
 * `dateien` ist ein Array geladener Jahres-JSON-Objekte, nicht die Gesamtmenge aller
 * ursprünglich bewerteten Spiele.
 */
export function pruefePublikumspreis({ konfiguration, texte, dateien }) {
  const fehler = [];
  const warnungen = [];
  const fail = (pfad, meldung) => fehler.push({ pfad, meldung });
  const warn = (pfad, meldung) => warnungen.push({ pfad, meldung });

  if (!obj(konfiguration)) fail('konfiguration', 'Objekt erforderlich');
  if (!obj(texte)) fail('texte', 'Objekt erforderlich');
  if (!Array.isArray(dateien)) fail('dateien', 'Array erforderlich');
  if (fehler.length) return { ok: false, fehler, warnungen };

  const k = konfiguration;
  if (k.schemaVersion !== '1.0') fail('konfiguration.schemaVersion', 'Erwartet: 1.0');
  if (!integer(k.aktuellesBewertungsjahr, 1945)) fail('konfiguration.aktuellesBewertungsjahr', 'Gültige Jahreszahl erforderlich');
  if (!text(k.umfrageLink) || !/^https:\/\/[^\s/]+(?:\/[^\s]*)?$/i.test(k.umfrageLink)) {
    fail('konfiguration.umfrageLink', 'Vollständiger HTTPS-Link erforderlich');
  } else {
    try { if (new URL(k.umfrageLink).protocol !== 'https:') throw new Error('Nicht HTTPS'); }
    catch { fail('konfiguration.umfrageLink', 'Ungültige HTTPS-URL'); }
  }
  if (!integer(k.maximaleRanglistenplatzierung, 1)) fail('konfiguration.maximaleRanglistenplatzierung', 'Positive Ganzzahl erforderlich');
  if (!Array.isArray(k.veroeffentlichteJahre) || !k.veroeffentlichteJahre.every(x => integer(x, 1945))) {
    fail('konfiguration.veroeffentlichteJahre', 'Liste von Jahreszahlen erforderlich');
  } else if (new Set(k.veroeffentlichteJahre).size !== k.veroeffentlichteJahre.length) {
    fail('konfiguration.veroeffentlichteJahre', 'Jahreszahlen müssen eindeutig sein');
  }

  const t = texte;
  for (const key of ['titel','heroBildAlt','abstimmungButton','auszeichnungenTitel','goldTitel',
    'goldErklaerung','silberTitel','silberErklaerung','jahresstatistikTitel','bewertungenLabel',
    'spieleLabel','gewinnerTitel','ranglistenTitel','goldRanglisteTitel','silberRanglisteTitel',
    'faqTitel','abschlussTitel','abschlussText','archivTitel','archivAuswahl']) {
    if (!text(t[key])) fail(`texte.${key}`, 'Nichtleerer Text erforderlich');
  }
  if (!Array.isArray(t.einleitung) || !t.einleitung.length || !t.einleitung.every(text)) fail('texte.einleitung', 'Mindestens ein nichtleerer Absatz erforderlich');
  if (!Array.isArray(t.faq) || !t.faq.every(e => obj(e) && text(e.frage) && text(e.antwort))) {
    fail('texte.faq', 'Liste mit Frage und Antwort erforderlich');
  }
  // Hero-Bilder liegen im bestehenden Medienverzeichnis /bilder/startseite/.
  if (!text(t.heroBild) || !t.heroBild.startsWith('/bilder/startseite/') ||
      !imageExtension.test(t.heroBild) || /[?#%\\]/.test(t.heroBild) || t.heroBild.includes('..')) {
    fail('texte.heroBild', 'Bildpfad unter /bilder/startseite/ erforderlich');
  }
  for (const veraltet of ['abstimmungBild','abstimmungBildAlt','abstimmungTitel','abstimmungText','ueberzeile','leitspruch','goldGratulation','silberGratulation']) {
    if (own(t, veraltet)) warn(`texte.${veraltet}`, 'Legacy-Feld: in AP 05 prüfen, noch nicht löschen');
  }

  const jahre = new Set();
  for (let i = 0; i < dateien.length; i++) {
    const j = dateien[i], root = `dateien[${i}]`;
    if (!obj(j)) { fail(root, 'Jahresobjekt erforderlich'); continue; }
    if (j.schemaVersion !== '1.0') fail(`${root}.schemaVersion`, 'Erwartet: 1.0');
    if (!integer(j.jahr, 1945)) fail(`${root}.jahr`, 'Gültige Jahreszahl erforderlich');
    else if (jahre.has(j.jahr)) fail(`${root}.jahr`, 'Doppelte Jahresdatei');
    else jahre.add(j.jahr);
    if (!['freigegeben','entwurf','in_pruefung','nicht_freigegeben'].includes(j.status)) {
      fail(`${root}.status`, 'Unbekannter Freigabestatus');
    }
    if (!obj(j.statistik)) fail(`${root}.statistik`, 'Objekt erforderlich');
    else {
      for (const key of ['abgegebeneBewertungen','auswertbareBewertungen','bewerteteSpiele']) {
        if (!integer(j.statistik[key])) fail(`${root}.statistik.${key}`, 'Nichtnegative Ganzzahl erforderlich');
      }
      if (integer(j.statistik.abgegebeneBewertungen) && integer(j.statistik.auswertbareBewertungen)
          && j.statistik.auswertbareBewertungen > j.statistik.abgegebeneBewertungen) {
        fail(`${root}.statistik`, 'Auswertbare Bewertungen übersteigen abgegebene Bewertungen');
      }
    }
    if (!obj(j.methodik)) fail(`${root}.methodik`, 'Objekt erforderlich');
    else {
      const m = j.methodik;
      if (m.verfahren !== 'arithmetischer_mittelwert') fail(`${root}.methodik.verfahren`, 'Nicht unterstütztes Verfahren');
      if (!integer(m.skalaMin, 1) || !integer(m.skalaMax, 1) || m.skalaMin >= m.skalaMax) fail(`${root}.methodik.skala`, 'Ungültige Skala');
      if (!integer(m.mindestbewertungenGold, 1) || !integer(m.mindestbewertungenSilber, 1)) fail(`${root}.methodik.mindestbewertungen`, 'Positive Ganzzahlen erforderlich');
      if (m.goldgewinnerAusSilberAusschliessen !== true) fail(`${root}.methodik.goldgewinnerAusSilberAusschliessen`, 'Nur Ausschluss der Goldgewinner unterstützt');
      if (m.gleichstand !== 'anzahl_bewertungen' || m.vollstaendigerGleichstand !== 'geteilter_rang') fail(`${root}.methodik.gleichstand`, 'Nicht unterstützte Gleichstandsregeln');
    }
    if (!obj(j.medaillen)) fail(`${root}.medaillen`, 'Objekt erforderlich');
    else for (const art of ['gold','silber']) {
      if (j.medaillen[art] != null && !bildUrl(j.medaillen[art], 'medaille')) fail(`${root}.medaillen.${art}`, 'Ungültiger Medaillenpfad');
      if (j.medaillen[art] == null) warn(`${root}.medaillen.${art}`, 'Kein Medaillenbild angegeben');
    }
    if (!Array.isArray(j.spiele)) { fail(`${root}.spiele`, 'Array erforderlich'); continue; }
    const ids = new Set();
    for (let n = 0; n < j.spiele.length; n++) {
      const s = j.spiele[n], p = `${root}.spiele[${n}]`;
      if (!obj(s)) { fail(p, 'Spielobjekt erforderlich'); continue; }
      if (!text(s.id) || !/^[a-z0-9][a-z0-9-]*$/.test(s.id)) fail(`${p}.id`, 'Ungültige eindeutige Spielkennung');
      else if (ids.has(s.id)) fail(`${p}.id`, 'Doppelte Spielkennung');
      else ids.add(s.id);
      if (!text(s.titel)) fail(`${p}.titel`, 'Nichtleerer Titel erforderlich');
      if (!integer(s.anzahlBewertungen, 1)) fail(`${p}.anzahlBewertungen`, 'Positive Ganzzahl erforderlich');
      if (!integer(s.bewertungssumme)) fail(`${p}.bewertungssumme`, 'Nichtnegative Ganzzahl erforderlich');
      if (obj(j.methodik) && integer(j.methodik.skalaMin, 1) && integer(j.methodik.skalaMax, 1) && integer(s.anzahlBewertungen, 1) && integer(s.bewertungssumme)) {
        if (s.bewertungssumme < s.anzahlBewertungen * j.methodik.skalaMin || s.bewertungssumme > s.anzahlBewertungen * j.methodik.skalaMax) fail(`${p}.bewertungssumme`, 'Punktesumme außerhalb der Bewertungsskala');
      }
      if (s.cover != null && !bildUrl(s.cover, 'cover')) fail(`${p}.cover`, 'Ungültiger Coverpfad');
      for (const key of ['spielerMin','spielerMax','spieldauerMin','spieldauerMax','alterMin','erscheinungsjahr']) if (!optionalPositive(s[key])) fail(`${p}.${key}`, 'Positive Ganzzahl erwartet');
      for (const [min,max] of [['spielerMin','spielerMax'],['spieldauerMin','spieldauerMax']]) if (integer(s[min],1) && integer(s[max],1) && s[min] > s[max]) fail(`${p}.${max}`, 'Maximum kleiner als Minimum');
    }
    // Keine Summenprüfung von j.spiele gegen statistik.bewerteteSpiele:
    // j.spiele ist lediglich die veröffentlichte Vereinigungsmenge beider Top-10-Listen.
  }
  if (Array.isArray(k.veroeffentlichteJahre)) for (const year of k.veroeffentlichteJahre) {
    const vorhanden = dateien.find(j => obj(j) && j.jahr === year);
    if (!vorhanden) fail('konfiguration.veroeffentlichteJahre', `Freigegebenes Jahr ${year} hat keine Jahresdatei`);
    else if (vorhanden.status !== 'freigegeben') fail('konfiguration.veroeffentlichteJahre', `Jahr ${year} ist nicht fachlich freigegeben`);
  }
  return { ok: fehler.length === 0, fehler, warnungen };
}

/**
 * Bereitet nur nach doppelter Freigabe veröffentlichte Jahre auf.
 * Bei invaliden Daten: keine stillschweigende Veröffentlichung.
 */
export function bereitePublikumspreisVor(eingabe) {
  const bericht = pruefePublikumspreis(eingabe);
  if (!bericht.ok) {
    throw new Error(`Publikumspreis: ${bericht.fehler.map(f => `${f.pfad}: ${f.meldung}`).join('; ')}`);
  }
  const { konfiguration: k, texte: t, dateien } = eingabe;
  const erlaubte = new Set(k.veroeffentlichteJahre);
  const jahre = dateien
    .filter(j => j.status === 'freigegeben' && erlaubte.has(j.jahr))
    .sort((a,b) => b.jahr - a.jahr)
    .map(j => {
      const ergebnis = jahresErgebnisse(j, k.maximaleRanglistenplatzierung);
      return {
        ...ergebnis,
        methodik: { ...j.methodik },
        medaillenBilder: {
          gold: bildUrl(j.medaillen.gold, 'medaille'),
          silber: bildUrl(j.medaillen.silber, 'medaille')
        },
        goldGewinner: ergebnis.goldGewinner.map(s => ({ ...s, coverUrl: bildUrl(s.cover, 'cover') })),
        silberGewinner: ergebnis.silberGewinner.map(s => ({ ...s, coverUrl: bildUrl(s.cover, 'cover') })),
        gold: ergebnis.gold.map(s => ({ ...s, coverUrl: bildUrl(s.cover, 'cover') })),
        silber: ergebnis.silber.map(s => ({ ...s, coverUrl: bildUrl(s.cover, 'cover') }))
      };
    });
  return {
    konfiguration: { ...k },
    texte: { ...t },
    abstimmung: {
      jahr: k.aktuellesBewertungsjahr,
      link: k.umfrageLink,
      buttonText: t.abstimmungButton
    },
    jahre,
    aktuellesErgebnis: jahre[0] ?? null,
    archivAktiv: jahre.length >= 2,
    warnungen: bericht.warnungen
  };
}
