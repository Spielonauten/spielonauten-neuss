import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bereitePublikumspreisVor, berechneRangliste, bildUrl, pruefeJahresdaten, MINDESTBEWERTUNGEN } from '../src/lib/publikumspreis-final.js';
import '../tools/publikumspreis-import.js';
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const original2026 = read('../src/content/publikumspreis-final/2026.json');
const jahr2026 = {...structuredClone(original2026),status:'freigegeben'};
const jahr2025 = read('./fixtures/publikumspreis-2025-NUR-TEST-SIMULIERT.json');
const texte = read('../src/content/publikumspreis-final/texte.json');
const config = read('../src/content/publikumspreis-final/freigaben.json');
const modell = (dateien=[jahr2026], freigegebene=[2026]) => bereitePublikumspreisVor({konfiguration:{...config,veroeffentlichteJahre:freigegebene},texte,dateien});

test('Verbindlich: mindestens 10, Skala 1–5', () => {
  assert.equal(MINDESTBEWERTUNGEN,10);
  assert.equal(pruefeJahresdaten(jahr2026).length,0);
  assert.equal(original2026.status,'entwurf');
  assert.equal(jahr2026.spiele[8].titel,'Die große Reise');
  assert.equal(jahr2026.spiele[9].titel,'Artengarten');
  const falsch=structuredClone(jahr2026); falsch.spiele[0].anzahlBewertungen=9;
  assert.match(pruefeJahresdaten(falsch).join(','),/Mindestgrenze/);
});
test('Genau eine Rangliste; Bomb Busters ist Gewinner der reinen Testdaten',()=>{
  const m=modell();
  assert.deepEqual(m.jahre.map(x=>x.jahr),[2026]);
  assert.equal(m.aktuellesErgebnis.gewinner[0].titel,'Bomb Busters');
  assert.equal(m.aktuellesErgebnis.top10.length,10);
  assert.equal(m.archivJahre.length,0);
});
test('Ältere Jahre zeigen höchstens Rang 3 (im Modell archivJahre)',()=>{
  const m=modell([jahr2026,jahr2025],[2026,2025]);
  assert.equal(m.archivJahre.length,1);
  assert.equal(m.archivJahre[0].jahr,2025);
  assert.ok(m.archivJahre[0].top3.every(x=>x.rang<=3));
});
test('Veröffentlichung nur bei Fachfreigabe UND Freigabeliste; keine automatische 2026er Veröffentlichung',()=>{
  assert.equal(modell([jahr2026],[]).aktuellesErgebnis,null);
  const draft=structuredClone(jahr2026);draft.status='entwurf';
  assert.throws(()=>modell([draft],[2026]),/nicht fachlich freigegeben/);
  assert.throws(()=>modell([],[2026]),/Ergebnisdatei fehlt/);
});
test('Exakte Gleichstände, Skala und Filtergrenze',()=>{
  const spiele=[{id:'a',titel:'A',anzahlBewertungen:10,bewertungssumme:40},
    {id:'b',titel:'B',anzahlBewertungen:10,bewertungssumme:40},
    {id:'c',titel:'C',anzahlBewertungen:9,bewertungssumme:45}];
  assert.deepEqual(berechneRangliste(spiele).map(s=>s.rang),[1,1]);
});
test('Bilddateien werden nur aus genehmigtem Verzeichnis geladen',()=>{
  assert.equal(bildUrl('Moon Colony Bloodbath.jpg'),'/bilder/publikumspreis/spiele/Moon%20Colony%20Bloodbath.jpg');
  assert.equal(bildUrl('../secret.jpg'),null);
  assert.equal(bildUrl('https://example.com/abc.jpg'),null);
});
test('Lokaler Import: nur Anzahl und Gesamtpunkte, keine Einzelzeilen',()=>{
  const r=globalThis.PPImport.auswerten(2027,[
    ...Array.from({length:10},(_,i)=>({zeile:i+2,name:'Spiel A',bewertung:'5'})),
    ...Array.from({length:9},(_,i)=>({zeile:i+12,name:'Spiel B',bewertung:'4'}))
  ]);
  assert.equal(r.ok,true);
  assert.equal(r.json.statistik.abgegebeneBewertungen,19);
  assert.equal(r.json.statistik.bewerteteSpiele,2);
  assert.equal(r.json.spiele.length,1);
  assert.equal(r.json.spiele[0].anzahlBewertungen,10);
  assert.equal(r.json.spiele[0].bewertungssumme,50);
  assert.equal(r.json.status,'entwurf');
  assert.ok(!JSON.stringify(r.json).includes('Spiel B'));
});
test('Fehlerhafte Einzelbewertungen verhindern die Übernahme vollständig',()=>{
  const r=globalThis.PPImport.auswerten(2027,[{zeile:2,name:'Spiel A',bewertung:'0'}]);
  assert.equal(r.ok,false);
});
test('Es werden keine eingebauten Testjahre in die Freigabeliste aufgenommen',()=>{
  assert.deepEqual(config.veroeffentlichteJahre,[]);
});
