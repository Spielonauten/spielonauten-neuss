/**
 * Baut Test-Routen NUR IM RUNNER, entfernt sie danach sofort wieder.
 * Die fiktive Archivvorschau enthält keine echten 2025er Daten.
 * Die 2026er 10+-Ergebnisdatei ist noch ein Entwurf und wird nur für Tests temporär als freigegeben behandelt.
 */
import { readFileSync,writeFileSync,mkdirSync,rmSync,existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const pages=join(root,'src/pages');
const names=['pp-final-verify-single','pp-final-verify-archive'];
const paths=names.map(n=>join(pages,n+'.astro'));
const template = archiv => `---
import Layout from '../layouts/Layout.astro';
import PreisSeiteFinal from '../components/publikumspreis/PreisSeiteFinal.astro';
import {bereitePublikumspreisVor} from '../lib/publikumspreis-final.js';
import konfiguration from '../content/publikumspreis-final/freigaben.json';
import texte from '../content/publikumspreis-final/texte.json';
import jahr2026Entwurf from '../content/publikumspreis-final/2026.json';
import jahr2025 from '../../tests/fixtures/publikumspreis-2025-NUR-TEST-SIMULIERT.json';
const modell=bereitePublikumspreisVor({konfiguration:{...konfiguration,veroeffentlichteJahre:[2026${archiv?',2025':''}]},texte,dateien:[{...jahr2026Entwurf,status:'freigegeben'}${archiv?',jahr2025':''}]});
---
<Layout title="Nur interner Runner-Test" robots="noindex, nofollow">
  <PreisSeiteFinal modell={modell}/>
  <div data-simulation="true" style="position:fixed;z-index:2000;bottom:0;right:0;background:#fff2b6;border:2px solid #222;padding:7px;font:700 12px Arial">NUR ISOLIERTER AP-TEST · 2025 SIMULIERT · 2026 NICHT FREIGEGEBEN</div>
</Layout>`;
for(const p of paths)assert.ok(!existsSync(p),'Testdatei bereits vorhanden: '+p);
try {
 mkdirSync(pages,{recursive:true});
 writeFileSync(paths[0],template(false));writeFileSync(paths[1],template(true));
 execFileSync('npm',['run','build'],{cwd:root,stdio:'inherit'});
 for(let i=0;i<names.length;i++){
   const f=join(root,'dist',names[i],'index.html'); assert.ok(existsSync(f),'Testseite nicht gebaut: '+f);
   const html=readFileSync(f,'utf8');
   assert.ok(html.includes('Bomb Busters'));
   assert.ok(html.includes('Unser Preisträger 2026'));
   assert.ok(html.includes('Top 10 – 2026'));
   assert.ok(!html.includes('Silberner Spielonaut'));
   assert.ok(!html.includes('pp-final-medal'));
   assert.equal((html.match(/class="pp-final-band /g)||[]).length,5);
   assert.equal((html.match(/class="pp-final-button"/g)||[]).length,1);
   assert.equal(html.includes('pp-final-archive__year'),i===1);
 }
 console.log('PASS V2-final Astro Integration – nur isolierte Runner-Testseiten, keine Veröffentlichung');
} finally {for(const p of paths)rmSync(p,{force:true});}
