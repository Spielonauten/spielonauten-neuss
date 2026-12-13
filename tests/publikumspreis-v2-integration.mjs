/**
 * AP 05 – isolierter Astro-Integrationstest.
 * Erzeugt Test-Routen NUR auf dem GitHub-Actions-Runner, nie im Repository.
 * Kein Pages-Upload, kein Deploy. Temporäre Quellen werden im finally gelöscht.
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pages = join(root, 'src/pages');
const slugSingle = '__pp-v2-verify-single';
const slugArchive = '__pp-v2-verify-archive';
const generated = [slugSingle, slugArchive].map(slug => join(pages, `${slug}.astro`));
const textFor = (archive) => `---
import Layout from '../layouts/Layout.astro';
import PreisSeiteV2 from '../components/publikumspreis/PreisSeiteV2.astro';
import { bereitePublikumspreisVor } from '../data/publikumspreis-v2.js';
import konfiguration from '../content/publikumspreis/konfiguration.json';
import texte from '../content/publikumspreis/texte.json';
import jahr2026 from '../content/publikumspreis/2026.json';
const k = structuredClone(konfiguration);
const dateien = [structuredClone(jahr2026)];
${archive ? `k.veroeffentlichteJahre = [2026, 2025];
dateien.push({ ...structuredClone(jahr2026), jahr: 2025 });` : ''}
const modell = bereitePublikumspreisVor({ konfiguration: k, texte, dateien });
---
<Layout title="Interner V2-Test" robots="noindex, nofollow">
  <PreisSeiteV2 modell={modell} />
</Layout>
`;

function check(slug, expectedColors, archive) {
  const file = join(root, 'dist', slug, 'index.html');
  assert.ok(existsSync(file), `Astro hat ${file} nicht erzeugt`);
  const html = readFileSync(file, 'utf8');
  assert.ok(html.includes('Bomb Busters'), `Gewinner fehlt (${slug})`);
  assert.ok(html.includes('Cat Between Us'), `Silbergewinner fehlt (${slug})`);
  assert.ok(html.includes('Der Publikumspreis der Spielonauten Neuss'), 'CMS-Titel fehlt');
  assert.ok(html.includes('Zur aktuellen Abstimmung'), 'Abstimmungsbutton fehlt');
  assert.ok(html.includes('pp-v2-winner-card__medal'), 'Jahresmedaillen fehlen');
  assert.ok(html.includes('pp-v2-ranking__table'), 'Ranglistentabelle fehlt');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual([...new Set(duplicates)], [], `Doppelte HTML-IDs: ${duplicates.join(', ')}`);
  const bands = [...html.matchAll(/<section\b[^>]*\bclass="([^"]*)"/g)]
    .map(m => m[1]).filter(x => x.split(/\s+/).includes('pp-v2-band'))
    .map(x => x.includes('pp-v2-band--blue') ? 'blue' : x.includes('pp-v2-band--white') ? 'white' : '?');
  // Bei mehreren Jahresgruppen existieren zusätzliche, zunächst versteckte Bänder.
  const visibleBands = archive ? bands.filter((_, i) => ![5, 6, 7].includes(i)) : bands;
  assert.deepEqual(visibleBands, expectedColors, `Falsche Abschnittsfarben (${slug})`);
  assert.equal(html.includes('data-pp-v2-archive'), archive, 'Archivstatus falsch');
  if (archive) {
    assert.ok(html.includes('data-preis-year="2025"'), 'Archivjahr 2025 fehlt');
    assert.ok(html.includes('id="preistraeger-2025"'), 'Eindeutige Gewinner-ID 2025 fehlt');
    assert.ok(html.includes('id="top10-2025"'), 'Eindeutige Ranglisten-ID 2025 fehlt');
  }
  console.log(`PASS ${slug}: Astro, Inhalte, HTML-IDs, Farben und Archiv`);
}

for (const path of generated) assert.ok(!existsSync(path), `Testdatei existiert bereits: ${path}`);
try {
  mkdirSync(pages, { recursive: true });
  writeFileSync(generated[0], textFor(false));
  writeFileSync(generated[1], textFor(true));
  execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
  check(slugSingle, ['blue','white','blue','white','blue','white','blue'], false);
  check(slugArchive, ['blue','white','blue','white','blue','white','blue','white'], true);
  console.log('PASS AP 05: reine Runner-Testseiten, kein Deployment');
} finally {
  for (const path of generated) rmSync(path, { force: true });
}
