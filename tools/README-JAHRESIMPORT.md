# Publikumspreis – Jahresimport mit lokalem HTML und Pages CMS

## Jährlicher Ablauf

1. Die **eigenständige HTML-Datei** `publikumspreis-import.html` öffnen, die du auf deinem Computer gespeichert hast. Sie muss nicht auf GitHub liegen und funktioniert ohne GitHub-Token.
2. Jahr angeben und die Excel-Datei (`.xlsx`) auswählen. Sie benötigt das Tabellenblatt **Bewertungen** mit den Spalten **Spielname** und **Bewertung** (A/B, Überschriften in Zeile 1). Die Bewertungen müssen ganze Zahlen von 1 bis 5 sein.
3. Hinweise auf mögliche Doppel-Schreibweisen prüfen und gegebenenfalls in Excel vereinheitlichen. Die resultierende Datei als `JJJJ.json` herunterladen (etwa `2027.json`).
4. [Pages CMS](https://app.pagescms.org/) öffnen und die JSON unter **Publikumspreis – Jahresdatei hochladen** hochladen.
5. GitHub Actions führt die Fachprüfung und den Website-Build aus. Bei Erfolg werden die aggregierten Jahresdaten automatisch nach `src/content/publikumspreis-final/JJJJ.json` übernommen, bestehende Cover und Beschreibungen soweit vorhanden erhalten und das Ergebnis veröffentlicht. Die Datei verschwindet aus dem CMS-Eingangsordner.
6. Den GitHub-Actions-Lauf und die öffentliche Publikumspreis-Seite kontrollieren.

## Wichtig

- **Nur die JSON-Datei hochladen**, keine Excel-Einzelbewertungen.
- Das vom lokalen Werkzeug erzeugte JSON hat `schemaVersion: "2.0"` und `status: "entwurf"`.
- Eine Ranglistenplatzierung setzt mindestens **10 Bewertungen** voraus. Die Dublettenprüfung meldet auffällige Schreibvarianten, kann aber keine vollständige inhaltliche Namensprüfung ersetzen.
- Eine direkte GitHub-API-Übernahme oder ein persönlicher Token ist **nicht erforderlich**.
- Die im Repository noch vorhandene ältere Importbibliothek `tools/publikumspreis-import.js` dient ausschließlich als fachliche Testbasis. Das aktuelle lokale Ein-Datei-Werkzeug ist unabhängig davon.
