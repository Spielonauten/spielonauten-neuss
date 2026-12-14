/**
 * Visueller Isolationscheck für neuen Publikumspreis 2.0.
 * Seiten werden ausschließlich in dist/ des GitHub-Actions-Runners gebaut.
 * Testdaten dienen nur der Layout-Prüfung (2025 simuliert; 2026 noch nicht persönlich freigegeben).
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync,writeFileSync,existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=join(root,'pp-final-pruefbilder');mkdirSync(out,{recursive:true});
const base='http://127.0.0.1:8767';
const profiles=[{name:'desktop-1440',width:1440,height:900},{name:'tablet-768',width:768,height:1024},
  {name:'smartphone-390',width:390,height:844},{name:'smartphone-320',width:320,height:720}];
const pass=[];const warn=[];const shots=[];
const server=spawn('python3',['-m','http.server','8767','--bind','127.0.0.1','--directory',join(root,'dist')],{cwd:root,stdio:'ignore'});
let browser=null;
const p = (message) => {pass.push(message);console.log('PASS '+message)};
function w(message){warn.push(message);console.warn('WARNUNG '+message)}
async function ready() {for(let n=0;n<60;n++){try{const r=await fetch(base+'/pp-final-verify-single/');if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,200));}throw new Error('Runner-Testserver nicht erreichbar');}
async function snapshot(page,name,locator=null){
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(el=>el.getClientRects().length).map(el=>el.decode().catch(()=>null)))});
  const path=join(out,name);if(locator)await locator.screenshot({path,animations:'disabled'});else await page.screenshot({path,fullPage:true,animations:'disabled'});
  shots.push(name);
}
async function common(page,profile,archiv){
  const url=`${base}/pp-final-verify-${archiv?'archive':'single'}/`;
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const res=await page.goto(url,{waitUntil:'load'});assert.ok(res?.ok(),'Runner-Route fehlt');
  assert.equal(await page.locator('.pp-final-page h1').count(),1);
  assert.equal((await page.locator('.pp-final-page h1').innerText()).trim(),'Der Publikumspreis der Spielonauten Neuss');
  assert.equal(await page.locator('.pp-final-band').count(),5,'Es muss genau fünf Abschnitte geben');
  const farben=await page.locator('.pp-final-band').evaluateAll(nodes=>nodes.map(x=>getComputedStyle(x).backgroundColor));
  assert.deepEqual(farben,['rgb(149, 213, 239)','rgb(255, 255, 255)','rgb(149, 213, 239)','rgb(255, 255, 255)','rgb(149, 213, 239)']);
  assert.equal(await page.locator('.pp-final-button').count(),1,'Exakt ein Abstimmungsbutton');
  assert.equal(await page.locator('.pp-final-winner').count(),1,'Genau ein Preisträger in Testdaten');
  assert.equal(await page.locator('.pp-final-ranking__table').count(),1,'Genau eine Ranglistentabelle');
  assert.equal(await page.locator('[class*=medal], [class*=medaille], [alt*=medaille i]').count(),0,'Medaillen müssen entfallen');
  assert.equal(await page.getByText('Silberner Spielonaut').count(),0);
  assert.equal(await page.locator('.pp-final-archive__year').count(),archiv?1:0);
  const doublon=await page.locator('[id]').evaluateAll(nodes=>{const ids=nodes.map(n=>n.id);return ids.filter((id,i)=>ids.indexOf(id)!==i)});
  assert.deepEqual(doublon,[],'Doppelte HTML-IDs');
  const sz=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(sz.scroll<=sz.w+2,`Horizontaler Überlauf ${sz.scroll-sz.w}px bei ${profile.width}px`);
  const nowrap=await page.locator('.pp-final-ranking__table tr>:first-child,.pp-final-ranking__table tr>:nth-child(3),.pp-final-ranking__table tr>:nth-child(4)')
   .evaluateAll(cells=>cells.every(el=>getComputedStyle(el).whiteSpace==='nowrap'));
  assert.ok(nowrap,'Rang, Anzahl und Durchschnitt dürfen nicht umbrechen');
  for(const image of await page.locator('.pp-final-page img').all()){
    await image.scrollIntoViewIfNeeded();
    const good=await image.evaluate(async(el)=>{try{await el.decode()}catch{}return el.complete&&el.naturalWidth>0});
    assert.ok(good,`Bild fehlt: ${await image.getAttribute('src')}`);
  }
  assert.deepEqual(errors,[],'Browser-JavaScript-Fehler');
  const faq=page.locator('.pp-final-faq__item').first();await faq.locator('summary').click();assert.ok(await faq.locator('p').isVisible());await faq.locator('summary').click();
  if(archiv){const details=page.locator('.pp-final-archive__year').first();await details.locator('summary').click();assert.ok(await details.locator('li').first().isVisible());}
}
try{
 assert.ok(existsSync(join(root,'dist/pp-final-verify-single/index.html')),'Integrationstest muss vorher bauen');
 await ready();browser=await chromium.launch({headless:true});
 for(const profile of profiles){
   const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},deviceScaleFactor:1,reducedMotion:'reduce',isMobile:profile.width<=390,hasTouch:profile.width<=390});
   try{const page=await context.newPage();await common(page,profile,false);
     await snapshot(page,`2026-${profile.name}-gesamt-NUR-TEST.png`);
     await snapshot(page,`2026-${profile.name}-gewinner-NUR-TEST.png`,page.locator('.pp-final-winners'));
     await snapshot(page,`2026-${profile.name}-rangliste-NUR-TEST.png`,page.locator('.pp-final-ranking'));
     p(`2026 ${profile.name}: 5 Abschnitte, 1 Button, 1 Preisträger, 1 Rangliste, Tabellen-NOWRAP, Bilder und FAQ`);
   }finally{await context.close();}
 }
 for(const profile of [profiles[0],profiles[2],profiles[3]]){
   const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},deviceScaleFactor:1,reducedMotion:'reduce',isMobile:profile.width<=390,hasTouch:profile.width<=390});
   try{const page=await context.newPage();await common(page,profile,true);
     await snapshot(page,`archiv-${profile.name}-gesamt-SIMULIERT.png`);
     await snapshot(page,`archiv-${profile.name}-top3-SIMULIERT.png`,page.locator('.pp-final-archive'));
     p(`Archiv ${profile.name}: 2025 nur als simulierte Top 3, ohne Cover, aufklappbar`);
   }finally{await context.close();}
 }
 p('AP-Abnahme technisch erfolgreich – PERSÖNLICHE FREIGABE VON RESULTATEN OFFEN; DIE JSON IST AKTUELL, EINZELBEWERTUNGEN NICHT UNABHÄNGIG NACHGERECHNET');
} finally {
 if(browser) await browser.close();server.kill('SIGTERM');
 writeFileSync(join(out,'pruefbericht.json'),JSON.stringify({art:'Publikumspreis 2.0 neuer Entwurf',
   basis:process.env.GITHUB_SHA ?? 'lokal',testdaten:'2025 vollständig simuliert; 2026 basiert auf dem bestätigten 896/284-Aggregatimport; Original-Einzelbewertungen wurden nicht unabhängig nachgerechnet',
   bereitstellung:'Runner-only; kein Deployment',status:'Automatische Prüfungen, persönliche und fachliche Abnahme offen',pass,warnungen:warn,screenshots:shots},null,2));
 writeFileSync(join(out,'BITTE-LESEN.txt'),['NUR LAYOUT-TEST – KEINE ECHTEN FREIGEGEBENEN V2-JAHRESDATEN',
 '2025 ist ausschließlich simuliert.', '2026 benutzt den aktuellen Import (896 Bewertungen / 284 Spielnamen); Original-Einzelbewertungen sind nicht Teil dieses Tests.',
 'Die öffentliche V1-Seite wurde nicht geändert. Keine öffentliche V2-Testseite.', ...pass,...warn.map(s=>'WARNUNG '+s)].join('\n'));
}
