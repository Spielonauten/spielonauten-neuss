/**
 * Nur für die spätere Aktivierung von V2 vorgesehen; produktive V1 importiert dieses Modul NICHT.
 * Daten werden nur bei doppelter Freigabe aufbereitet.
 */
import { bereitePublikumspreisVor } from '../lib/publikumspreis-final.js';
import konfiguration from '../content/publikumspreis-final/freigaben.json';
import texte from '../content/publikumspreis-final/texte.json';
const dateien = import.meta.glob('../content/publikumspreis-final/[0-9][0-9][0-9][0-9].json', {eager:true,import:'default'});
export const publikumspreisFinal = bereitePublikumspreisVor({konfiguration,texte,dateien:Object.values(dateien)});
