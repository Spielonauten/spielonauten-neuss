/**
 * Jahresimport aus Pages CMS. Keine Einzelbewertungen, keine GitHub-Tokens.
 * Das Modul ist auch in isolierten Tests mit einem temporären Projektverzeichnis nutzbar.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pruefeJahresdaten, berechneRangliste } from './publikumspreis-final.js';

const MAX_BYTES = 250 * 1024;
const DATEINAME = /^([12]\d{3})\.json$/;
const METADATEN = ['cover', 'autor', 'verlag', 'erscheinungsjahr', 'spielerMin', 'spielerMax', 'spieldauerMin', 'spieldauerMax', 'alterMin', 'beschreibung'];
const istObjekt = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const norm = v => String(v ?? '').trim().normalize('NFC').toLocaleLowerCase('de-DE');

function felderPruefen(objekt, erlaubte, ort) {
  if (!istObjekt(objekt)) throw new Error(`${ort}: JSON-Objekt erwartet.`);
  for (const feld of Object.keys(objekt)) {
    if (!erlaubte.includes(feld)) throw new Error(`${ort}: Unbekanntes Feld ${feld}. Bitte nur die erzeugte Jahres-JSON hochladen.`);
  }
}

export function kontrolliereUpload(daten, jahr) {
  felderPruefen(daten, ['schemaVersion', 'jahr', 'status', 'datenquelle', 'statistik', 'spiele'], 'Jahr');
  felderPruefen(daten.statistik, ['abgegebeneBewertungen', 'auswertbareBewertungen', 'bewerteteSpiele'], 'Statistik');
  if (!Array.isArray(daten.spiele)) throw new Error('Spiele-Liste fehlt.');
  daten.spiele.forEach((s, i) => felderPruefen(s, ['id', 'titel', 'anzahlBewertungen', 'bewertungssumme'], `Spiel ${i + 1}`));
  if (daten.jahr !== jahr || daten.schemaVersion !== '2.0' || daten.status !== 'entwurf' || daten.datenquelle !== 'einzelbewertungen-import') {
    throw new Error(`Jahr ${jahr}: Nur die vom lokalen Werkzeug erstellte JJJJ.json im Status "entwurf" ist erlaubt.`);
  }
  const fehler = pruefeJahresdaten(daten);
  if (fehler.length) throw new Error(`Jahr ${jahr}: ${fehler.join('; ')}`);
  if (!daten.spiele.length || daten.spiele.length > 100) throw new Error('Eine vollständige Top-10-Rangliste fehlt.');
  const s = daten.statistik;
  if (s.abgegebeneBewertungen !== s.auswertbareBewertungen || s.bewerteteSpiele < daten.spiele.length || s.auswertbareBewertungen < 10) {
    throw new Error(`Jahr ${jahr}: Statistik ist nicht mit einem vollständig geprüften Excel-Import vereinbar.`);
  }
  if (daten.spiele.reduce((n, x) => n + x.anzahlBewertungen, 0) > s.auswertbareBewertungen) {
    throw new Error('Mehr Top-10-Bewertungen als auswertbare Gesamtbewertungen.');
  }
  const rang = berechneRangliste(daten.spiele);
  if (rang.length !== daten.spiele.length || rang.length > s.bewerteteSpiele) {
    throw new Error('Top 10 enthält zusätzliche Einträge jenseits von Rang 10 oder unzulässige Spiele.');
  }
  if (rang.some((x, i) => x.id !== daten.spiele[i].id)) {
    throw new Error('Die Top 10 sind nicht nach dem verbindlichen Mittelwert und Gleichstandsverfahren sortiert.');
  }
}

export function erhalteMetadaten(neu, alt) {
  const nachId = new Map((alt?.spiele || []).map(s => [s.id, s]));
  const nachName = new Map((alt?.spiele || []).map(s => [norm(s.titel), s]));
  let erhalten = 0;
  const jahr = structuredClone(neu);
  jahr.status = 'freigegeben';
  jahr.spiele = jahr.spiele.map(s => {
    const vorher = nachId.get(s.id) || nachName.get(norm(s.titel));
    if (!vorher) return s;
    let hatDaten = false;
    for (const feld of METADATEN) {
      if (vorher[feld] !== undefined && vorher[feld] !== null && vorher[feld] !== '') {
        s[feld] = vorher[feld];
        hatDaten = true;
      }
    }
    if (hatDaten) erhalten++;
    return s;
  });
  return { jahr, erhalten };
}

/** Prüft alle Uploads, bevor eine Datei geschrieben oder entfernt wird. */
export function importiereJahresdateien(wurzel = process.cwd()) {
  const basis = path.join(wurzel, 'src/content/publikumspreis-final');
  const eingang = path.join(wurzel, 'src/content/publikumspreis-upload');
  const cfgP = path.join(basis, 'freigaben.json');
  const lesen = p => JSON.parse(fs.readFileSync(p, 'utf8'));
  const schreiben = (p, obj) => fs.writeFileSync(p, JSON.stringify(obj, null, 2) + '\n', 'utf8');

  const namen = fs.readdirSync(eingang, { withFileTypes: true })
    .filter(x => x.isFile() && x.name.toLowerCase().endsWith('.json')).map(x => x.name).sort();
  const cfg = lesen(cfgP);
  if (!Array.isArray(cfg.veroeffentlichteJahre) || !cfg.veroeffentlichteJahre.every(x => Number.isSafeInteger(x))) {
    throw new Error('Ungültige Veröffentlichungsdatei.');
  }
  const vor = [];
  for (const name of namen) {
    const m = DATEINAME.exec(name);
    if (!m) throw new Error(`Ungültiger Dateiname: ${name}. Erlaubt ist nur JJJJ.json.`);
    const jahr = Number(m[1]);
    const eingabePfad = path.join(eingang, name);
    if (fs.statSync(eingabePfad).size > MAX_BYTES) throw new Error(`${name} ist größer als 250 KB.`);
    const daten = lesen(eingabePfad);
    kontrolliereUpload(daten, jahr);
    const ausgabePfad = path.join(basis, name);
    const alt = fs.existsSync(ausgabePfad) ? lesen(ausgabePfad) : null;
    if (alt && alt.jahr !== jahr) throw new Error(`Bestehende Jahresdatei ${name} passt nicht zum Upload.`);
    const { jahr: fertig, erhalten } = erhalteMetadaten(daten, alt);
    const fehler = pruefeJahresdaten(fertig);
    if (fehler.length) throw new Error(`Ergebnisdatei ${name} wurde nach Metadatenübernahme ungültig: ${fehler.join('; ')}`);
    vor.push({ jahr, eingabePfad, ausgabePfad, fertig, erhalten });
  }
  for (const x of vor) {
    schreiben(x.ausgabePfad, x.fertig);
    if (!cfg.veroeffentlichteJahre.includes(x.jahr)) cfg.veroeffentlichteJahre.push(x.jahr);
    fs.unlinkSync(x.eingabePfad);
  }
  if (vor.length) {
    cfg.veroeffentlichteJahre.sort((a, b) => a - b);
    schreiben(cfgP, cfg);
  }
  return vor.map(x => ({ jahr: x.jahr, spiele: x.fertig.spiele.length, metadatenErhalten: x.erhalten }));
}

export function pruefeFreigaben(wurzel = process.cwd()) {
  const basis = path.join(wurzel, 'src/content/publikumspreis-final');
  const config = JSON.parse(fs.readFileSync(path.join(basis, 'freigaben.json'), 'utf8'));
  if (!Array.isArray(config.veroeffentlichteJahre)) throw new Error('Freigabeliste fehlt.');
  for (const jahr of config.veroeffentlichteJahre) {
    const p = path.join(basis, jahr + '.json');
    if (!fs.existsSync(p)) throw new Error(`Freigegebenes Jahr ${jahr} fehlt.`);
    const daten = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (daten.status !== 'freigegeben' || daten.jahr !== jahr || pruefeJahresdaten(daten).length) {
      throw new Error(`Jahr ${jahr} nicht fachlich freigegeben oder ungültig.`);
    }
  }
  return config.veroeffentlichteJahre;
}
