import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../tools/publikumspreis-import.js';
import '../tools/publikumspreis-github.js';

const I=globalThis.PPImport, G=globalThis.PPTransfer;
const config={schemaVersion:'2.0',aktuellesBewertungsjahr:2027,umfrageLink:'https://forms.gle/example',veroeffentlichteJahre:[]};
const original=JSON.parse(readFileSync(new URL('../src/content/publikumspreis-final/2026.json',import.meta.url)));
original.status='entwurf';
// Die Testdatei wird vor dem Test im Paket bereitgestellt; keine echten Rohdaten.
const TOKEN='github_pat_TESTMUSTER_FUER_ISOLIERTEN_TEST';
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64');
function fakeApi({existing=null,configValue=config,afterRead=null,putError=null}={}){
 const calls=[];let readCount=0;let saved=null;
 const fn=async (url,opt={})=>{
  const path=decodeURI(url.split('/contents/')[1].split('?')[0]);
  calls.push({url,opt});
  if(opt.method==='PUT'){
   if(putError)return {ok:false,status:409,json:async()=>({message:'Conflict'})};
   const d=JSON.parse(opt.body);saved={...d,json:JSON.parse(Buffer.from(d.content,'base64').toString('utf8'))};
   return {ok:true,status:200,json:async()=>({commit:{sha:'ab'.repeat(20)},content:{sha:'cd'.repeat(20)}})};
  }
  if(path.endsWith('/freigaben.json')) return {ok:true,status:200,json:async()=>({type:'file',sha: readCount++>0 && afterRead==='config'?'neuer-sha':'sha-config',content:b64(configValue)})};
  if(path.endsWith('/2026.json')||path.endsWith('/2027.json')){
   if(!existing)return {ok:false,status:404,json:async()=>({message:'Not Found'})};
   return {ok:true,status:200,json:async()=>({type:'file',sha:afterRead==='year'&&readCount>1?'neuer-jahr-sha':'sha-jahr',content:b64(existing)})};
  }
  throw Error('Unerwarteter API-Aufruf '+url);
 };
 return {fn,calls,getSaved:()=>saved};
}
const daten=(jahr=2027)=>{
 const rows=[...Array.from({length:11},(_,i)=>({zeile:i+2,name:'Spiel Alpha',bewertung:'5'})),
 ...Array.from({length:10},(_,i)=>({zeile:i+13,name:'Spiel Beta',bewertung:'4'}))];
 const r=I.auswerten(jahr,rows);assert.equal(r.ok,true);return r.json;
};

test('Lokale Bewertung: nur Top10, feste Skala und keine Rohdaten im JSON',()=>{
 const d=daten();assert.equal(d.statistik.abgegebeneBewertungen,21);assert.equal(d.status,'entwurf');
 assert.equal(d.spiele.length,2);assert.equal(d.spiele[0].anzahlBewertungen,11);
 assert.equal(d.spiele[0].bewertungssumme,55);
 assert.ok(!JSON.stringify(d).includes('zeile'));
 assert.ok(!JSON.stringify(d).includes('bewertungen:'));
});
test('Unterschiedliche Schreibweisen werden nicht unbemerkt als getrennte Spiele gezählt',()=>{
 const d=I.auswerten(2027,[{zeile:2,name:'Got Five!',bewertung:'5'},{zeile:3,name:'Got Five',bewertung:'4'}]);
 assert.equal(d.ok,false);assert.match(d.fehler.join(' '),/Doppel-Schreibweise/);
});
test('Ungültige Bewertung oder keine zehn Bewertungen blockieren den Import',()=>{
 assert.equal(I.auswerten(2027,[{zeile:2,name:'A',bewertung:'9'}]).ok,false);
 assert.equal(I.auswerten(2027,[{zeile:2,name:'A',bewertung:'5'}]).ok,false);
});
test('Neues Jahr wird als Entwurf ohne fremde Dateien direkt per API angelegt',async()=>{
 const f=fakeApi(),v=await G.vorbereiten(f.fn,TOKEN,daten());
 assert.equal(v.fileSha,null);assert.equal(v.json.status,'entwurf');assert.equal(v.json.spiele.length,2);
 const result=await G.uebernehmen(f.fn,TOKEN,v);const put=f.calls.filter(c=>c.opt.method==='PUT');
 assert.equal(put.length,1);assert.match(put[0].url,/\/src\/content\/publikumspreis-final\/2027.json$/);
 assert.equal(f.getSaved().branch,'main');assert.equal(f.getSaved().sha,undefined);
 assert.equal(f.getSaved().json.status,'entwurf');assert.equal(f.getSaved().json.spiele.length,2);
 assert.ok(!put[0].opt.body.includes(TOKEN));assert.ok(result.url.includes('/commit/'));
});
test('Vorhandener Entwurf: 2026er Cover und redaktionelle Daten bleiben erhalten',async()=>{
 const d=I.auswerten(2026,Array.from({length:15},(_,i)=>({zeile:i+2,name:'Bomb Busters',bewertung:'5'})));
 assert.equal(d.ok,true);
 const f=fakeApi({existing:original});const v=await G.vorbereiten(f.fn,TOKEN,d.json);
 assert.equal(v.fileSha,'sha-jahr');assert.equal(v.bearbeiteteSpiele,1);
 assert.equal(v.json.spiele[0].cover,'/bilder/publikumspreis/spiele/BomBBusters.png');
 assert.equal(v.json.spiele[0].autor,'Hisashi Hayashi');
 assert.equal(v.json.spiele[0].beschreibung,original.spiele[0].beschreibung);
 assert.equal(v.json.spiele[0].anzahlBewertungen,15);
 await G.uebernehmen(f.fn,TOKEN,v);
 assert.equal(f.getSaved().sha,'sha-jahr');assert.equal(f.getSaved().json.datenquelle,'einzelbewertungen-import');
});
test('Bereits veröffentlichtes Jahr oder freigegebener vorhandener Datensatz werden blockiert',async()=>{
 const published=fakeApi({configValue:{...config,veroeffentlichteJahre:[2027]}});
 await assert.rejects(G.vorbereiten(published.fn,TOKEN,daten()),/bereits zur Veröffentlichung/);
 assert.equal(published.calls.filter(c=>c.opt.method==='PUT').length,0);
 const freigegeben=fakeApi({existing:{...original,jahr:2027,status:'freigegeben'}});
 await assert.rejects(G.vorbereiten(freigegeben.fn,TOKEN,daten()),/kein Entwurf/);
});
test('Veränderung während der Kontrolle wird erkannt, kein Commit',async()=>{
 const f=fakeApi({afterRead:'config'});const v=await G.vorbereiten(f.fn,TOKEN,daten());
 await assert.rejects(G.uebernehmen(f.fn,TOKEN,v),/seit der Prüfung geändert/);
 assert.equal(f.calls.filter(c=>c.opt.method==='PUT').length,0);
});
test('GitHub-Konflikte erzeugen keine Erfolgsmeldung',async()=>{
 const f=fakeApi({putError:true});const v=await G.vorbereiten(f.fn,TOKEN,daten());
 await assert.rejects(G.uebernehmen(f.fn,TOKEN,v),/GitHub-Konflikt/);
});
test('Ungültige Repo-Jahresdaten und fehlender Token blockieren',async()=>{
 assert.throws(()=>G.merge({...daten(),status:'freigegeben'},null),/Entwurf|vollständige/);
 const f=fakeApi();await assert.rejects(G.vorbereiten(f.fn,'',daten()),/token/i);
 assert.equal(f.calls.length,0);
});
