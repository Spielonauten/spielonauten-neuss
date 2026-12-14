# Jahresimport 2.1 – lokale Oberfläche mit direkter GitHub-Übernahme

Öffne **`publikumspreis-import.html`** lokal im aktuellen Firefox oder Chrome/Edge. Alle drei Dateien `publikumspreis-import.html`, `publikumspreis-import.js` und `publikumspreis-github.js` müssen im **selben Ordner** liegen. Keine Installation oder Hosting dieser Seite erforderlich.

Der Import liest ausschließlich `.xlsx` mit einem Blatt namens `Bewertungen`, den Überschriften `Spielname` und `Bewertung` in A1/B1 und Einzelbewertungen von 1–5 ab Zeile 2. Der Import verlangt zehn oder mehr gültige Bewertungen für jedes Ranglistenspiel. Ungültige Zeilen und mögliche Schreibvarianten stoppen die Auswertung; fehlerhafte Einzelbewertungen werden nicht stillschweigend entfernt.

Eine neue Jahresdatei wird ohne manuelles Kopieren von JSON nach GitHub als `src/content/publikumspreis-final/YYYY.json` geschrieben. Jahrgangsauswahl und Datei passieren in der lokalen App. Auch bei einer Aktualisierung bleiben vorhandene Cover und Spieldaten erhalten. Das CMS erkennt die neue Datei in seiner bestehenden `Ergebnisjahre`-Sammlung. **Das Werkzeug ist keine Erweiterung innerhalb der gehosteten Pages-CMS-Oberfläche.**

Für die Übernahme wird ein auf das Repository beschränkter GitHub Fine-grained Personal Access Token benötigt (`Contents: Read and write`). Das Werkzeug verwendet ihn nur für API-Aufrufe und speichert ihn nicht. Nach erfolgreicher Übernahme wird das Eingabefeld geleert. Niemals den Token in Chat, Screenshots oder GitHub-Commits veröffentlichen.

Die GitHub-Prüfung liest vor jedem Schreiben die Veröffentlichungsliste und den vorhandenen Jahrgang. Bereits veröffentlichte Jahre sind gesperrt. Zwischenzeitliche Änderungen an der Konfiguration oder am Jahrgang sperren die Übernahme ebenfalls. Das neue Ergebnis bleibt **immer** `entwurf`, und der Import ändert weder die Veröffentlichungsliste noch die öffentliche Website.

Nach dem Import bei [Pages CMS](https://app.pagescms.org/) redaktionelle Angaben pflegen und danach die fachliche Freigabe und Veröffentlichung getrennt durchführen.
