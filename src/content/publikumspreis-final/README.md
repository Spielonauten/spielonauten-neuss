# Publikumspreis – aktuelle V2-Jahresergebnisse

Die öffentliche Seite zeigt **einen Publikumspreis**, die Top 10 ab zehn Bewertungen und den Top-3-Rückblick auf frühere Jahre.

## Neues Ergebnisjahr veröffentlichen

1. Auf dem eigenen Computer die **eigenständige lokale HTML-Datei** `publikumspreis-import.html` öffnen. Die Excel-Datei mit den Einzelbewertungen einlesen und Schreibvarianten prüfen.
2. Die aggregierte Jahresdatei als **`JJJJ.json`** herunterladen, z. B. `2027.json`.
3. Unter [Pages CMS](https://app.pagescms.org/) im Medienbereich **Publikumspreis – Jahresdatei hochladen** die JSON-Datei hochladen.
4. Der GitHub-Workflow `.github/workflows/publikumspreis-abschluss.yml` kontrolliert die Daten und übernimmt sie nach `src/content/publikumspreis-final/JJJJ.json`. Dabei setzt er den Status auf `freigegeben`, aktualisiert die Freigabeliste und veröffentlicht die Webseite. Vorhandene Spielcover und redaktionelle Angaben werden soweit möglich übernommen.
5. Den Abschluss in GitHub Actions und auf der Publikumspreis-Seite kontrollieren. Bei ungültiger JSON bleibt die bereits veröffentlichte Webseite unverändert.

## Redaktionelle Pflege

Im CMS-Bereich **Publikumspreis – Ergebnisjahre und Spielinfos** können Cover und Beschreibungen ergänzt werden. Texte und Freigaben sind in den gesonderten V2-Bereichen editierbar.

## Datenschutz und Grenzen

Die Excel-Einzelbewertungen werden **nicht** hochgeladen. Die JSON-Datei enthält nur aggregierte Ergebnisse. Ein GitHub-Token ist für den jährlichen Ablauf nicht nötig. Der Workflow kontrolliert Format, Bewertungsskala, Mindestgrenze und Rangfolge; er kann die Rohdaten aus einer aggregierten Top-10-Datei nicht unabhängig rekonstruieren.

Die alten V1-Komponenten und Entwicklungsworkflows wurden in AP 07 entfernt. Das aktuelle Titelbild des Publikumspreises und das Startseitenbild bleiben unverändert.
