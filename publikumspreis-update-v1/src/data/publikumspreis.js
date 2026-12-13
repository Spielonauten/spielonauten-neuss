import konfiguration from '../content/publikumspreis/konfiguration.json';
import texte from '../content/publikumspreis/texte.json';
import { jahresErgebnisse } from '../lib/publikumspreis.js';

// Nur tatsächlich hinterlegte und doppelt freigegebene Jahre veröffentlichen.
const dateien = import.meta.glob('../content/publikumspreis/*.json', { eager: true, import: 'default' });
const erlaubteJahre = new Set(konfiguration.veroeffentlichteJahre);
const jahresdaten = Object.values(dateien)
  .filter(j => Number.isInteger(j.jahr) && j.status === 'freigegeben' && erlaubteJahre.has(j.jahr))
  .sort((a, b) => b.jahr - a.jahr);

export const preisConfig = konfiguration;
export const preisTexte = texte;
export const ergebnisJahre = jahresdaten.map(j => jahresErgebnisse(j, konfiguration.maximaleRanglistenplatzierung));
export const aktuellesErgebnis = ergebnisJahre[0] ?? null;
