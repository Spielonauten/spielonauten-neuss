/**
 * AP 06 – Visuelle und funktionale Abnahme im isolierten GitHub-Actions-Runner.
 * Voraussetzungen: `node tests/publikumspreis-v2-integration.mjs` hat die
 * temporären Testrouten gebaut und danach die Quellen aus src/pages entfernt.
 * Es wird nichts im Repository veröffentlicht oder dorthin zurückgeschrieben.
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'ap06-pruefbilder');
mkdirSync(out, { recursive: true });
const base = 'http://127.0.0.1:8765';
const site = {
  single: `${base}/pp-v2-verify-single/`,
  archive: `${base}/pp-v2-verify-archive/`,
};
const profiles = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'smartphone-390', width: 390, height: 844 },
  { name: 'smartphone-320', width: 320, height: 720 },
];
const summary = [];
const files = [];
const warnings = [];
const server = spawn('python3', ['-m', 'http.server', '8765', '--bind', '127.0.0.1', '--directory', join(root, 'dist')], {
  cwd: root, stdio: 'ignore',
});
let browser;

function record(note) { summary.push(note); console.log(note); }
function warning(note) { warnings.push(note); console.warn('WARNUNG: ' + note); }

async function ready() {
  for (let i = 0; i < 50; i++) {
    if (server.exitCode !== null) throw new Error('Lokaler Testserver wurde beendet');
    try {
      const response = await fetch(site.single);
      if (response.ok) return;
    } catch { /* Start des Servers abwarten */ }
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error('Temporärer lokaler Testserver antwortet nicht');
}

async function shot(page, name, locator = null) {
  const path = join(out, name);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img => img.getClientRects().length > 0)
      .map(img => img.decode().catch(() => undefined)));
  });
  if (locator) await locator.screenshot({ path, animations: 'disabled' });
  else await page.screenshot({ path, fullPage: true, animations: 'disabled' });
  files.push(name);
}

async function verifyCommon(page, profile, archive) {
  const url = archive ? site.archive : site.single;
  const res = await page.goto(url, { waitUntil: 'load' });
  assert.ok(res?.ok(), `Testseite nicht erreichbar: ${url}`);
  assert.equal(await page.locator('.pp-v2-page h1').count(), 1, 'Genau eine V2-Hauptüberschrift erforderlich');
  assert.equal((await page.locator('.pp-v2-hero__title').textContent())?.trim(),
    'Der Publikumspreis der Spielonauten Neuss');
  assert.equal(await page.locator('.pp-v2-button--primary').count(), 2,
    'Zwei aktuelle Abstimmungsbuttons erforderlich');
  for (const link of await page.locator('.pp-v2-button--primary').all()) {
    assert.equal(new URL(await link.getAttribute('href')).protocol, 'https:');
    assert.equal(await link.getAttribute('target'), '_blank');
    assert.match(await link.getAttribute('rel'), /noopener/);
  }
  assert.equal(await page.locator('.pp-v2-winner-card__medal:visible').count(), 2,
    'Gold- und Silbermedaille müssen sichtbar sein');
  assert.equal(await page.locator('.pp-v2-ranking:visible').count(), 2,
    'Gold- und Silberrangliste müssen sichtbar sein');
  assert.ok(await page.locator('[data-preis-year="2026"]').isVisible(), '2026 muss anfangs sichtbar sein');
  const heroLink = page.locator('.pp-v2-hero__actions a[href="#preistraeger"]');
  assert.equal(await heroLink.count(), 1, 'Hero-Sprunglink fehlt');
  assert.ok(await page.locator('#preistraeger').isVisible(), 'Ziel für Hero-Sprunglink nicht sichtbar');
  const colors = await page.locator('.pp-v2-band:visible').evaluateAll(elements => elements.map(el => {
    const bg = getComputedStyle(el).backgroundColor;
    if (bg === 'rgb(149, 213, 239)') return 'blau';
    if (bg === 'rgb(255, 255, 255)') return 'weiss';
    return `UNERWARTET:${bg}`;
  }));
  const expected = archive
    ? ['blau', 'weiss', 'blau', 'weiss', 'blau', 'weiss', 'blau', 'weiss']
    : ['blau', 'weiss', 'blau', 'weiss', 'blau', 'weiss', 'blau'];
  assert.deepEqual(colors, expected, `Sichtbare Abschnittsfarben (${profile.name}, Archiv ${archive})`);
  const ids = await page.locator('[id]').evaluateAll(nodes => nodes.map(n => n.id));
  assert.equal(new Set(ids).size, ids.length, 'Doppelte HTML-IDs festgestellt');
  const overflow = await page.evaluate(() => ({
    contentWidth: document.documentElement.scrollWidth,
    viewportWidth: document.documentElement.clientWidth,
  }));
  if (overflow.contentWidth > overflow.viewportWidth + 2) {
    warning(`${archive ? 'Archiv' : '2026'} ${profile.name}: horizontales Overflow um ${overflow.contentWidth - overflow.viewportWidth}px`);
  }
  // Prüft defekte sichtbare Bilder; unsichtbares Archivjahr bleibt außen vor.  
  // Sichtbare Bilder einschließlich Lazy-Loading vollständig laden.
  for (const image of await page.locator('.pp-v2-page img:visible').all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate(async img => {
      try {
        await img.decode();
      } catch {
        // Tatsächlich defekte Bilder erkennt die anschließende Prüfung.
      }
    });
  }
  const broken = await page.locator('.pp-v2-page img:visible').evaluateAll(images => images
    .filter(img => !img.complete || img.naturalWidth === 0)
    .map(img => img.getAttribute('src')));
  assert.deepEqual(broken, [], `Bilddateien fehlen (${profile.name}, Archiv: ${archive})`);
  return colors;
}

async function verifyFaq(page) {
  const details = page.locator('.pp-v2-faq__item').first();
  assert.ok(await details.isVisible(), 'FAQ fehlt');
  await details.locator('summary').click();
  assert.ok(await details.locator('p').isVisible(), 'FAQ-Antwort lässt sich nicht öffnen');
  assert.ok(await details.evaluate(el => el.hasAttribute('open')), 'FAQ-details nicht geöffnet');
  await details.locator('summary').click();
  assert.ok(!(await details.evaluate(el => el.hasAttribute('open'))), 'FAQ lässt sich nicht schließen');
}

async function verifyArchive(page) {
  const archive = page.locator('[data-pp-v2-archive]');
  assert.ok(await archive.isVisible(), 'Archiv fehlt bei zwei Ergebnisjahren');
  assert.ok(!(await page.locator('[data-preis-year="2025"]').isVisible()),
    'Simuliertes Jahr 2025 darf anfangs nicht sichtbar sein');
  await page.locator('[data-pp-v2-year-button="2025"]').click();
  assert.ok(await page.locator('[data-preis-year="2025"]').isVisible(), 'Jahresbutton aktiviert 2025 nicht');
  assert.ok(!(await page.locator('[data-preis-year="2026"]').isVisible()), '2026 nach Wechsel nicht verborgen');
  assert.equal(await page.locator('#pp-v2-year-select').inputValue(), '2025');
  assert.equal(await page.locator('[data-pp-v2-year-button="2025"]').getAttribute('aria-pressed'), 'true');
  assert.ok(await page.locator('#preistraeger-2025').isVisible(), '2025er Gewinner nicht sichtbar');
  await page.locator('#pp-v2-year-select').selectOption('2026');
  assert.ok(await page.locator('[data-preis-year="2026"]').isVisible(), 'Auswahl aktiviert 2026 nicht');
  assert.ok(!(await page.locator('[data-preis-year="2025"]').isVisible()), '2025 bleibt sichtbar');
}

async function watermark(page) {
  await page.evaluate(() => {
    const label = document.createElement('div');
    label.textContent = 'NUR TEST · 2025 IST SIMULIERT';
    label.setAttribute('data-ap06-watermark', '');
    Object.assign(label.style, {
      position: 'fixed', inset: 'auto 12px 12px auto', padding: '7px 12px',
      background: '#fff2ca', color: '#222', font: '700 13px Arial', border: '2px solid #222',
      zIndex: '2147483647', pointerEvents: 'none',
    });
    document.body.append(label);
  });
}

try {
  assert.ok(existsSync(join(root, 'dist', 'pp-v2-verify-single', 'index.html')),
    'AP 05 Integrationstest muss vor AP 06 ausgeführt sein');
  assert.ok(existsSync(join(root, 'dist', 'pp-v2-verify-archive', 'index.html')),
    'Archiv-Testausgabe fehlt');
  await ready();
  browser = await chromium.launch({ headless: true });
  for (const profile of profiles) {
    const context = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
      isMobile: profile.width <= 390,
      hasTouch: profile.width <= 390,
    });
    try {
      const page = await context.newPage();
      await verifyCommon(page, profile, false);
      assert.equal(await page.locator('[data-pp-v2-archive]').count(), 0,
        'Archiv darf bei nur einem Jahr nicht erscheinen');
      await shot(page, `2026-${profile.name}-gesamt.png`);
      await shot(page, `2026-${profile.name}-gewinner.png`, page.locator('.pp-v2-winners'));
      if (profile.width <= 390) {
        await shot(page, `2026-${profile.name}-rangliste.png`, page.locator('.pp-v2-rankings'));
      }
      await verifyFaq(page);
      record(`PASS 2026 ${profile.name}: Darstellung, Farben, Buttons, FAQ, Bilder, IDs`);
    } finally { await context.close(); }
  }
  for (const profile of [profiles[0], profiles[2]]) {
    const context = await browser.newContext({
      viewport: { width: profile.width, height: profile.height },
      deviceScaleFactor: 1, reducedMotion: 'reduce',
      isMobile: profile.width <= 390, hasTouch: profile.width <= 390,
    });
    try {
      const page = await context.newPage();
      await verifyCommon(page, profile, true);
      await watermark(page);
      await shot(page, `archiv-${profile.name}-2026.png`);
      await page.locator('[data-pp-v2-year-button="2025"]').click();
      assert.ok(await page.locator('[data-preis-year="2025"]').isVisible());
      await shot(page, `archiv-${profile.name}-2025-SIMULIERT.png`);
      await page.locator('#pp-v2-year-select').selectOption('2026');
      assert.ok(await page.locator('[data-preis-year="2026"]').isVisible());
      record(`PASS Archiv ${profile.name}: Jahresbuttons, Auswahlliste, Sichtbarkeit`);
    } finally { await context.close(); }
  }
  record('PASS AP 06: automatisierter Browserlauf abgeschlossen; visuelle menschliche Freigabe offen');
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
  const data = {
    art: 'Publikumspreis V2 – AP 06 isolierte visuelle Vorschau',
    basis: process.env.GITHUB_SHA ?? 'lokaler Test',
    simulation: 'Das Archivjahr 2025 ist ausschließlich künstlich aus den 2026-Daten erzeugt. Keine realen 2025er Ergebnisse.',
    bereitstellung: 'Nur im GitHub-Actions-Runner gebaut. Kein GitHub-Pages-Deployment.',
    status: 'Automatische Tests und Screenshots; keine menschliche visuelle Freigabe.',
    checks: summary, warnings, screenshots: files,
  };
  writeFileSync(join(out, 'pruefbericht.json'), JSON.stringify(data, null, 2));
  writeFileSync(join(out, 'BITTE-LESEN.txt'), [
    'PUBLIKUMSPREIS V2 – AP 06: NUR TESTBILDER',
    '',
    '2026: tatsächliche freigegebene Ergebnisdaten.',
    '2025 im Archiv: SIMULATION mit kopierten 2026-Daten – kein echtes Ergebnis.',
    'Bilddateien und Tests entstanden ausschließlich auf dem GitHub-Actions-Runner.',
    'Keine öffentliche Testseite, keine Aktivierung von V2.',
    'Ein grüner Test ersetzt nicht die visuelle Freigabe durch den Menschen.',
    '',
    ...summary, '', ...warnings.map(x => 'WARNUNG: ' + x),
  ].join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, [
      '## Publikumspreis V2 – AP 06',
      '',
      ...summary.map(x => '- ' + x),
      '',
      `**Screenshots:** ${files.length}`,
      `**Warnungen:** ${warnings.length}`,
      '',
      '> 2025 ist ein simuliertes Testjahr. Keine öffentliche Veröffentlichung.',
      '> Menschliche visuelle Freigabe steht aus.',
    ].join('\n'));
  }
}
