import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { kontrolliereUpload, erhalteMetadaten, importiereJahresdateien, pruefeFreigaben } from '../src/lib/publikumspreis-jahresimport.js';

const muster = (jahr = 2027) => ({
  schemaVersion: '2.0', jahr, status: 'entwurf', datenquelle: 'einzelbewertungen-import',
  statistik: { abgegebeneBewertungen: 25, auswertbareBewertungen: 25, bewerteteSpiele: 2 },
  spiele: [
    { id: 'spiel-a', titel: 'Spiel A', anzahlBewertungen: 15, bewertungssumme: 75 },
    { id: 'spiel-b', titel: 'Spiel B', anzahlBewertungen: 10, bewertungssumme: 40 }
  ]
});
const schreiben = (p, j) => { fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, JSON.stringify(j, null, 2)); };
function testrepo(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-cms-test-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const basis = path.join(root, 'src/content/publikumspreis-final');
  const eingang = path.join(root, 'src/content/publikumspreis-upload');
  fs.mkdirSync(eingang, {recursive: true});
  schreiben(path.join(basis, 'freigaben.json'), { schemaVersion: '2.0', aktuellesBewertungsjahr: 2028,
    umfrageLink: 'https://forms.gle/test', veroeffentlichteJahre: [] });
  return {root, basis, eingang};
}

test('Akzeptiert technisch korrekte, aggregierte Top-10-Jahresdatei', () => {
  assert.doesNotThrow(() => kontrolliereUpload(muster(), 2027));
});

test('Blockiert falsches Jahr, Status, Rohdaten und unbekannte Felder', () => {
  assert.throws(() => kontrolliereUpload(muster(), 2026), /Nur die.*JJJJ/);
  assert.throws(() => kontrolliereUpload({...muster(), status:'freigegeben'}, 2027), /Nur die.*JJJJ/);
  assert.throws(() => kontrolliereUpload({...muster(), einzelbewertungen: []}, 2027), /Unbekanntes Feld/);
  const spiel = muster(); spiel.spiele[0].einzelnoten=[5,5];
  assert.throws(() => kontrolliereUpload(spiel, 2027), /Unbekanntes Feld/);
});

test('Blockiert fehlerhafte Statistik, Rangliste und Mindestgrenze', () => {
  const falsch = muster(); falsch.statistik.auswertbareBewertungen = 24;
  assert.throws(() => kontrolliereUpload(falsch, 2027), /Statistik/);
  const sortiert = muster(); sortiert.spiele.reverse();
  assert.throws(() => kontrolliereUpload(sortiert, 2027), /sortiert/);
  const zuWenig = muster(); zuWenig.spiele[0].anzahlBewertungen = 9;
  assert.throws(() => kontrolliereUpload(zuWenig, 2027), /Mindestgrenze/);
});

test('Cover und Redaktionelles bleiben beim Import desselben Jahres erhalten', () => {
  const vorher = {...muster(),status:'freigegeben'};
  vorher.spiele[0].cover='/bilder/publikumspreis/spiele/SpielA.png';
  vorher.spiele[0].autor='Autor';
  vorher.spiele[0].beschreibung='Beschreibung';
  const neu = muster();
  const {jahr,erhalten}=erhalteMetadaten(neu,vorher);
  assert.equal(jahr.status,'freigegeben');
  assert.equal(jahr.spiele[0].cover,vorher.spiele[0].cover);
  assert.equal(jahr.spiele[0].beschreibung,'Beschreibung');
  assert.equal(erhalten,1);
  assert.equal(neu.status,'entwurf');
});

test('Gültiger CMS-Upload wird veröffentlicht und Eingang entfernt', t => {
  const {root,basis,eingang}=testrepo(t);
  schreiben(path.join(eingang,'2027.json'),muster());
  const ergebnis=importiereJahresdateien(root);
  assert.deepEqual(ergebnis.map(x=>x.jahr),[2027]);
  assert.equal(fs.existsSync(path.join(eingang,'2027.json')),false);
  assert.equal(JSON.parse(fs.readFileSync(path.join(basis,'2027.json'),'utf8')).status,'freigegeben');
  assert.deepEqual(pruefeFreigaben(root),[2027]);
  assert.deepEqual(importiereJahresdateien(root),[]);
});

test('Ungültiger zweiter Upload verhindert jede Übernahme',t=>{
  const {root,basis,eingang}=testrepo(t);
  schreiben(path.join(eingang,'2027.json'),muster());
  schreiben(path.join(eingang,'2028.json'),{...muster(2028),status:'freigegeben'});
  assert.throws(()=>importiereJahresdateien(root),/Nur die.*JJJJ/);
  assert.equal(fs.existsSync(path.join(basis,'2027.json')),false);
  assert.equal(fs.existsSync(path.join(eingang,'2027.json')),true);
});

test('Benennt Eingangsdateien ausschließlich als JJJJ.json',t=>{
  const {root,eingang}=testrepo(t);
  schreiben(path.join(eingang,'2027 (5).json'),muster());
  assert.throws(()=>importiereJahresdateien(root),/Ungültiger Dateiname/);
});
