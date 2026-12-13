import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bereitePublikumspreisVor, pruefePublikumspreis, bildUrl } from '../src/data/publikumspreis-v2.js';
import { jahresErgebnisse } from '../src/lib/publikumspreis.js';

const root = new URL('../', import.meta.url);
const read = p => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const year = read('src/content/publikumspreis/2026.json');
const config = read('src/content/publikumspreis/konfiguration.json');
const texte = read('src/content/publikumspreis/texte.json');
const all = () => ({konfiguration:structuredClone(config), texte:structuredClone(texte), dateien:[structuredClone(year)]});

function imageExists(url) {
  const decoded = decodeURIComponent(url);
  return existsSync(fileURLToPath(new URL(`public${decoded}`, root)));
}

test('2026: Datenvertrag und Freigabe', () => {
  const pruefung = pruefePublikumspreis(all());
  assert.deepEqual(pruefung.fehler, []);
  assert.equal(pruefung.ok, true);
  const m = bereitePublikumspreisVor(all());
  assert.deepEqual(m.jahre.map(j=>j.jahr), [2026]);
  assert.equal(m.archivAktiv, false);
  assert.equal(m.abstimmung.jahr, 2027);
  assert.equal(m.abstimmung.link, config.umfrageLink);
  assert.equal(m.abstimmung.buttonText, texte.abstimmungButton);
  assert.equal(m.aktuellesErgebnis.statistik.abgegebeneBewertungen, 888);
  assert.equal(m.aktuellesErgebnis.statistik.auswertbareBewertungen, 887);
  assert.equal(m.aktuellesErgebnis.statistik.bewerteteSpiele, 223);
  assert.equal(m.aktuellesErgebnis.goldGewinner[0].titel, 'Bomb Busters');
  assert.equal(m.aktuellesErgebnis.silberGewinner[0].titel, 'Cat Between Us');
});

test('Bestehende Rangfolge und Gleichstände bleiben unverändert', () => {
  const alt = jahresErgebnisse(year, config.maximaleRanglistenplatzierung);
  const neu = bereitePublikumspreisVor(all()).aktuellesErgebnis;
  for (const k of ['gold', 'silber', 'goldGewinner', 'silberGewinner']) {
    assert.deepEqual(neu[k].map(({id, rang, mittelwert}) => ({id, rang, mittelwert})),
      alt[k].map(({id, rang, mittelwert}) => ({id, rang, mittelwert})));
  }
  assert.deepEqual(neu.silber.map(s=>s.rang), [1,2,2,4,4,6,7,8,9,10]);
});

test('Bilddateien für 2026 liegen tatsächlich vor', () => {
  const m = bereitePublikumspreisVor(all());
  for (const category of ['gold', 'silber']) {
    assert.ok(m.aktuellesErgebnis.medaillenBilder[category]);
    assert.ok(imageExists(m.aktuellesErgebnis.medaillenBilder[category]), category);
  }
  for (const s of year.spiele) if (s.cover) {
    const url = bildUrl(s.cover, 'cover');
    assert.ok(url && imageExists(url), s.id);
  }
});

test('Bildpfade unterstützen Leerzeichen, aber kein Traversal und keine externen URLs', () => {
  assert.equal(bildUrl('/bilder/publikumspreis/Goldener Spielonaut Publikumspreis 2026.png', 'medaille'),
    '/bilder/publikumspreis/Goldener%20Spielonaut%20Publikumspreis%202026.png');
  assert.equal(bildUrl('/bilder/publikumspreis/spiele/Moon Colony Bloodbath.jpg', 'cover'),
    '/bilder/publikumspreis/spiele/Moon%20Colony%20Bloodbath.jpg');
  for (const bad of ['../test.png', 'https://example.com/x.png', 'x.png?hack=1', '/bilder/andere/x.png', 'a/b.png']) {
    assert.equal(bildUrl(bad, 'medaille'), null);
  }
});

test('Doppelfreigabe: veröffentlichte ungeprüfte Jahre verhindern die Aufbereitung', () => {
  const input = all();
  input.dateien[0].status = 'entwurf';
  assert.equal(pruefePublikumspreis(input).ok, false);
  assert.throws(() => bereitePublikumspreisVor(input), /nicht fachlich freigegeben/);
});

test('Nicht freigegebene Jahre bleiben unsichtbar', () => {
  const input = all();
  input.dateien.push({...structuredClone(year), jahr:2027, status:'entwurf'});
  const m = bereitePublikumspreisVor(input);
  assert.deepEqual(m.jahre.map(j=>j.jahr), [2026]);
});

test('Fehler bei doppelten Spielkennungen und unzulässigen Bewertungen', () => {
  const a = all();
  a.dateien[0].spiele.push({...a.dateien[0].spiele[0]});
  assert.equal(pruefePublikumspreis(a).ok, false);
  const b = all();
  b.dateien[0].spiele[0].bewertungssumme = 99999;
  assert.equal(pruefePublikumspreis(b).ok, false);
});

test('Korrekt fehlende Medaille: leere Bildreferenz wird als null ausgegeben', () => {
  const input = all();
  input.dateien[0].medaillen.gold = null;
  const m = bereitePublikumspreisVor(input);
  assert.equal(m.aktuellesErgebnis.medaillenBilder.gold, null);
});

test('Die Aufbereitung verändert keine Eingabedateien', () => {
  const input = all();
  const vorher = structuredClone(input);
  bereitePublikumspreisVor(input);
  assert.deepEqual(input, vorher);
});
