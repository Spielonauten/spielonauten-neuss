# Publikumspreis 2.0 – Jahresdaten (keine Einzelbewertungen)

Dieses öffentliche Repository enthält ausschließlich zusammengefasste Jahreswerte. **Originale Excel-Dateien mit Einzelbewertungen, private Tabellen und interne Auswertungen dürfen hier nicht hochgeladen werden.**

## Ergebnisdaten 2026 – finale Datenlieferung, noch keine V2-Veröffentlichung

Die bisherige vorläufige Ergebnisdatei wurde durch den vom Nutzer am 14.12.2026 ausdrücklich als **final** bezeichneten Excel-Importdatensatz ersetzt (Originaldatei `2026(1).json`).

- Bewertungsjahr: **2026**.
- Abgegebene und auswertbare Bewertungen: **896 / 896**.
- Unterschiedliche Spielnamen im Import: **284**.
- Zulassung zur Top 10: **mindestens 10 gültige Einzelbewertungen** pro Spiel.
- Preisträger nach importiertem Ergebnis: **Bomb Busters**, 15 Bewertungen / 71 Punkte (Ø 4,73).
- Rangfolge: Bomb Busters; Moon Colony Bloodbath; Das politische Talent; Got Five; Jungo; Rebirth; Die große Reise; Artengarten (geteilter Rang 8); Toy Battle (geteilter Rang 8); Parks (Rang 10).
- Die hochgeladene Original-JSON enthält **nur die aggregierten Top-10-Werte**. Die darin genannten 896 Einzelbewertungen und die verschiedenen Schreibweisen der 284 Spielnamen sind damit allein nicht unabhängig nachprüfbar.
- Cover sowie bereits redaktionell vorhandene Spielmetadaten wurden aus der bisherigen V2-Jahresdatei **ohne Veränderung der neuen Bewertungsergebnisse** übernommen.

**Historische Abweichung zu V1:** Im weiterhin produktiven V1-Datensatz stehen noch 888 abgegebene, 887 auswertbare Bewertungen und 223 Spiele. Das ist eine bewusste Trennung der beiden Stände, keine Gleichheit der Datenbestände. Die neue Datenlieferung gilt aufgrund der Nutzerbestätigung als inhaltliche Endfassung; eine unabhängige Prüfung der Original-Einzelbewertungen kann aus der JSON-Datei nicht erfolgen.

## Veröffentlichungsschutz

Die Endfassung bleibt vorerst mit `"status": "entwurf"` hinterlegt, weil die technische **V2-Aktivierung und fachliche Freigabe im Repository** noch separat erfolgen. In `src/content/publikumspreis-final/freigaben.json` muss `"veroeffentlichteJahre": []` bleiben, bis eine ausdrückliche Aktivierung erfolgt.

Die Website zeigt nur Jahre, für die beide Voraussetzungen erfüllt sind:

1. Die jeweilige Jahresdatei hat `"status": "freigegeben"`.
2. Das Jahr steht zusätzlich in `freigaben.json` unter `veroeffentlichteJahre`.

Neue Jahre werden lokal mit `tools/publikumspreis-import.html` aus Excel importiert; der Import erzeugt eine aggregierte Jahres-JSON mit Status `entwurf`. Redaktionelle Daten wie Cover und Beschreibung werden in Pages CMS ergänzt. Vorjahre erscheinen nur als Top-3-Rückblick ohne Cover.

## Archiv-Sonderfall

Für alte Jahre mit ausschließlich den ersten drei Spielen kann `datenquelle: historischer-top3` verwendet werden, sofern Anzahl und Summe der Bewertungen je Spiel vorliegen. Solche Kurzdatensätze dürfen nicht das aktuelle Ergebnisjahr sein.

**Achtung:** `tests/fixtures/publikumspreis-2025-NUR-TEST-SIMULIERT.json` enthält keine echten Ergebnisse.
