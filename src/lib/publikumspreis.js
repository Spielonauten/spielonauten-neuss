// Reine Funktionen: serverseitig und mit node --test überprüfbar.
export function vergleicheSpiele(a, b) {
  const links = a.bewertungssumme * b.anzahlBewertungen;
  const rechts = b.bewertungssumme * a.anzahlBewertungen;
  if (links !== rechts) return rechts - links;
  return b.anzahlBewertungen - a.anzahlBewertungen || a.titel.localeCompare(b.titel, 'de');
}

export function gleicheBewertung(a, b) {
  return a.bewertungssumme * b.anzahlBewertungen === b.bewertungssumme * a.anzahlBewertungen
    && a.anzahlBewertungen === b.anzahlBewertungen;
}

export function rangliste(spiele, mindestens, ausgeschlossen = new Set()) {
  const sortiert = spiele.filter(s => !ausgeschlossen.has(s.id) && s.anzahlBewertungen >= mindestens)
    .sort(vergleicheSpiele);
  let letzter = null;
  return sortiert.map((spiel, index) => {
    const rang = letzter && gleicheBewertung(letzter.spiel, spiel) ? letzter.rang : index + 1;
    letzter = { spiel, rang };
    return { ...spiel, rang, mittelwert: spiel.bewertungssumme / spiel.anzahlBewertungen };
  });
}

export function jahresErgebnisse(jahr, maximum = 10) {
  const methodik = jahr.methodik;
  const goldAlle = rangliste(jahr.spiele, methodik.mindestbewertungenGold);
  const goldGewinner = goldAlle.filter(s => s.rang === 1);
  const ausschluss = new Set(goldGewinner.map(s => s.id));
  const silberAlle = rangliste(jahr.spiele, methodik.mindestbewertungenSilber, ausschluss);
  return {
    jahr: jahr.jahr,
    statistik: jahr.statistik,
    medaillen: jahr.medaillen,
    gold: goldAlle.filter(s => s.rang <= maximum),
    silber: silberAlle.filter(s => s.rang <= maximum),
    goldGewinner,
    silberGewinner: silberAlle.filter(s => s.rang === 1),
  };
}

export const dezimal = (zahl) => new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(zahl);

export const ganzeZahl = (zahl) => new Intl.NumberFormat('de-DE').format(zahl);

export function coverPfad(cover) {
  if (!cover || typeof cover !== 'string') return null;
  // In Pages CMS abgelegte lokale Dateinamen oder root-relative Bildpfade.
  const bereinigt = cover.replace(/^\/+/, '');
  if (bereinigt.includes('..') || /^https?:/i.test(bereinigt)) return null;
  if (bereinigt.startsWith('bilder/publikumspreis/')) return `/${bereinigt}`;
  return `/bilder/publikumspreis/spiele/${bereinigt}`;
}
export function medaillenPfad(datei) {
  if (!datei || typeof datei !== 'string') return null;
  if (/^\/bilder\/publikumspreis\/[a-z0-9._ -]+\.(?:png|webp|jpg)$/i.test(datei)) {
    return encodeURI(datei);
  }
  if (!/^[a-z0-9._ -]+\.(?:png|webp|jpg)$/i.test(datei)) {
    return null;
  }
  return `/bilder/publikumspreis/${encodeURIComponent(datei)}`;
}
}
