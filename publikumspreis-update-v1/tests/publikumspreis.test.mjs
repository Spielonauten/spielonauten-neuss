import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { jahresErgebnisse, gleicheBewertung } from '../src/lib/publikumspreis.js';
const jahr = JSON.parse(readFileSync(new URL('../src/content/publikumspreis/2026.json', import.meta.url)));
const r = jahresErgebnisse(jahr, 10);
assert.equal(jahr.statistik.abgegebeneBewertungen,888);
assert.equal(jahr.statistik.bewerteteSpiele,223);
assert.equal(r.goldGewinner[0].titel, 'Bomb Busters');
assert.equal(r.silberGewinner[0].titel, 'Cat Between Us');
assert.deepEqual(r.gold.map(s=>s.rang),[1,2,3,4,5,6,7,8,9,10]);
assert.deepEqual(r.silber.map(s=>s.rang),[1,2,2,4,4,6,7,8,9,10]);
assert.equal(r.silber.some(s=>s.id==='bomb-busters'),false);
assert.ok(r.silber.some(s=>s.id==='moon-colony-bloodbath'));
assert.equal(gleicheBewertung({bewertungssumme:27,anzahlBewertungen:6},{bewertungssumme:27,anzahlBewertungen:6}),true);
const fict = {
 methodik:jahr.methodik, jahr:2099, statistik:jahr.statistik,
 spiele:[
 {id:'a',titel:'A',anzahlBewertungen:12,bewertungssumme:60},
 {id:'b',titel:'B',anzahlBewertungen:12,bewertungssumme:60},
 {id:'c',titel:'C',anzahlBewertungen:9,bewertungssumme:45},
 {id:'d',titel:'D',anzahlBewertungen:6,bewertungssumme:29},
 {id:'e',titel:'E',anzahlBewertungen:7,bewertungssumme:34},
 ], medaillen:{}
};
const fr=jahresErgebnisse(fict,10);
assert.equal(fr.goldGewinner.length,2);
assert.equal(fr.silberGewinner[0].titel,'C');
console.log('PASS 2026: Gold 1 Bomb Busters; Silber 1 Cat Between Us; Gleichstände 2/2 4/4; Gold ausgeschlossen.');
console.log('PASS fiktiver Test: vollständiger Gold-Gleichstand mit zwei Siegern und Silber-Ausschluss.');
