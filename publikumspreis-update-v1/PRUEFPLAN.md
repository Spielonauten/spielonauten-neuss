# Publikumspreis – Prüfliste vor Freigabe

Dieses Paket wird **nicht** auf `main` veröffentlicht.

## Technische Checks
- [ ] Feature-Branch existiert und `main` ist unverändert.
- [ ] Branch-Prüfung (`node tests/publikumspreis.test.mjs` und `npm run build`) grün.
- [ ] Neue Seite `/publikumspreis/` nur in isolierter Vorschau aufrufbar.
- [ ] Header-Links Desktop/Mobil und aktiver Menüpunkt korrekt.
- [ ] Keine externen Spielcover, BGG- oder Verlagslinks.
- [ ] Zwei Kennzahlen sichtbar: 888 Bewertungen und 223 Spiele.
- [ ] 2026 Top 10 aus JSON, Gold: Bomb Busters, Silber: Cat Between Us.
- [ ] Silber-Gleichstände 2/2 (Greenwood/Harmonies), 4/4 (Agricola/Heat).
- [ ] Gold-Gewinner nicht in Silber; Gold-Rang 2 darf in Silber auftauchen.
- [ ] Cover nur für Gewinner und Rang 1–3, sonst Tabellen ohne Cover.
- [ ] Fehlende Cover als neutrale Platzhalter, echte Bilder nicht frei erfinden.
- [ ] 2027 nur Abstimmungsjahr, weder 2027- noch 2028-Ergebnis sichtbar.
- [ ] Archiv fehlt bei nur einem veröffentlichten Jahr.
- [ ] FAQ geschlossen, Sprungziele korrekt, CTA führt zur bestätigten Umfrage.
- [ ] Keine internen Rohdaten oder Excel-Dateien im Branch.

## Responsive / Accessibility
- [ ] 320px: kein Horizontal-Scroll, Tabellen/Zahlen lesbar.
- [ ] 375px: Gewinnerporträts und Medaillen gut angeordnet.
- [ ] 768px: Karten, Header und Navigation umgebrochen.
- [ ] 1440px: hellblaue/weiße Abschnitte und zweispaltige Karten.
- [ ] Tastatur: Navigation, Sprunglinks, FAQ, Jahresauswahl (ab 2027).
- [ ] Bilder mit passenden Alternativtexten, Fokus sichtbar.

## Redaktionelle Freigabe vor Veröffentlichung
- [ ] Goldmedaillen-Schriftzug kontrolliert.
- [ ] Bildrechte, richtige Ausgaben und echte Cover bestätigt.
- [ ] Gewinner-Metadaten bestätigt, insbesondere Cat Between Us.
- [ ] Texte, Zahlen und Mobilansicht vom Projektverantwortlichen freigegeben.
- [ ] Ausdrückliche Freigabe für Merge und Veröffentlichung erteilt.
