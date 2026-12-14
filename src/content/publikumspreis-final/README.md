# Publikumspreis 2.0 – Jahresergebnisse und automatischer CMS-Upload

Die öffentliche Webseite verwendet seit Aktivierung die neue V2-Gestaltung mit **einem Preis**, einer
**Top 10 ab zehn Bewertungen** und einem platzsparenden Top-3-Rückblick auf frühere Jahre.

## Jahresdaten hochladen

1. Die Excel-Auswertung lokal mit `tools/publikumspreis-import.html` (und JS im selben Verzeichnis)
   als aggregierte `JJJJ.json` erzeugen. Das lokale Werkzeug ist nur zur JSON-Erstellung nötig;
   der separate GitHub-Token-Schritt wird **nicht** verwendet.
2. In [Pages CMS](https://app.pagescms.org/) die Medienbibliothek
   **Publikumspreis – Jahresdatei hochladen** öffnen und die Datei `JJJJ.json` hochladen.
3. Sobald der vorhandene Webseiten-Deploy erfolgreich abgeschlossen ist, beginnt der
   Workflow `publikumspreis-abschluss.yml` mit der Prüfung. Bei Erfolg schreibt er die Jahresdaten
   nach `src/content/publikumspreis-final/JJJJ.json`, ergänzt vorhandene Cover und Beschreibungen,
   setzt `status: freigegeben`, ergänzt die Freigabeliste und veröffentlicht die neue Seite.
4. Die eingereichte Datei wird nach erfolgreicher Übernahme aus der CMS-Eingangsbibliothek entfernt.
   Bei ungültigen Daten bleibt der bereits veröffentlichte Stand erhalten; die Aktion schlägt sichtbar fehl.

Die jährliche Freigabe liegt im bewusst ausgelösten **Upload**. Die Kontrollregeln prüfen Format,
Skala 1–5, Mindestgrenze 10, Rangfolge und plausible Statistik. Aus einer JSON mit nur den Top 10
lassen sich die ursprünglich eingegebenen Einzelbewertungen nicht vollständig rekonstruieren.

## Redaktionelle Pflege

Im CMS-Bereich **Publikumspreis – Ergebnisjahre und Spielinfos** können Cover und Beschreibungen
bearbeitet werden. Die berechneten Zahlen bleiben gesperrt.

## Datenschutz und Schutzgrenzen

Keine Excel-Rohdaten, keine Einzelbewertungen und keine GitHub-Tokens in das öffentliche Repository
laden. Die Medienbibliothek erlaubt nur JSON-Dateien. Die öffentlich dargestellte Seite wird nur nach
positiver Fachprüfung und erfolgreichem Website-Build aktualisiert. Der alte V1-Code bleibt für einen
Rollback vorerst im Repository, ist aber nicht mehr als öffentliche Publikumspreis-Seite aktiv.
