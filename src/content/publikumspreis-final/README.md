# Publikumspreis 2.0 – Jahresdaten (ohne Einzelbewertungen)

Hier liegen **nur zusammengefasste, für die Veröffentlichung vorgesehene Jahreswerte**. Echte Excel-Rohdaten, Einzelbewertungen und private Analyseunterlagen dürfen niemals in dieses öffentliche Repository geladen werden.

## 2026: Entwurf mit korrekter neuer Mindestgrenze

`2026.json` enthält die Top 10 bei mindestens zehn Bewertungen. Die Werte wurden aus der **bereits in der privaten Übergabe enthaltenen vollständigen aggregierten 2026er Jahresauswertung** mit 223 Spielen und 887 gültigen Bewertungen abgeleitet. Durch die neue Schwelle rückt **Die große Reise (10 Bewertungen, 41 Punkte) auf Platz 9**; Artengarten steht auf Platz 10, Parks fällt heraus. Diese Werte wurden noch nicht neu fachlich abgenommen. Darum steht `status: entwurf` und in `freigaben.json` zunächst `veroeffentlichteJahre: []`.

## Veröffentlichungsschutz

Ein Jahr erscheint nur, wenn **beide** Voraussetzungen zutreffen:
1. Jahresdatei hat `"status": "freigegeben"`.
2. Jahr ist in `freigaben.json` unter `veroeffentlichteJahre` aufgeführt.

Es gibt keinen automatischen Upload der Excel-Datei. Der Import erfolgt lokal mit `tools/publikumspreis-import.html` und erzeugt eine JSON-Datei mit `status: entwurf`. Zusätzliche Spielbilder, Metadaten und Texte werden nach der Auswertung über Pages CMS gepflegt. Ältere Ergebnisjahre erscheinen automatisch nur mit Top 3 und ohne Cover.

## Archiv-Sonderfall

Für sehr alte Jahre, in denen ausschließlich die drei bestplatzierten Spiele vorliegen, darf `datenquelle: historischer-top3` verwendet werden; dabei müssen je Spiel Zahl und Summe der Bewertungen enthalten sein. Solche verkürzten Daten dürfen nicht das neueste vollständig dargestellte Jahr sein.

Die testweise simulierten 2025er Daten unter `tests/fixtures/` sind **keine echten Ergebnisse**.
