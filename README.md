# RP Desk – lokale Rollenspiel-Toolbox

Statische Website ohne Build-Schritt, Backend, externe Bibliotheken oder Tracking. Eigene Einträge liegen im **localStorage** des jeweiligen Browsers. Die optionale StateV-Anbindung hält abgerufene Daten nur im Arbeitsspeicher.

## Enthaltene Module

- Interaktive Ermittlungs-Pinnwand (Knoten, Beziehungen, Notizen, mehrere Boards)
- Vernehmungs-Assistent (Fragen, Antworten, Markierungen, kopierbares Protokoll und TXT-Export)
- Evidence-Vergleich für Hülsen mit importierbaren Laborberichten, Vergleichsverlauf und offenen Vergleichspaaren
- Minigolf-Tracking mit standardmäßig 12 Bahnen (alternativ 9 oder 18), mehreren Spielern, editierbarem Par und Live-Zwischenstand
- Leasing- & Ratenmanager (Zahlungen, Restbetrag, Vorauszahlung, nächste Rate)
- Notizblock, Zeitrechner, Textbausteine mit Platzhaltern
- Einsatz-Timeline, Aufgabenverwaltung, Charakter-Dashboard
- Navigationsbereiche für PD-Hub, Freizeit und gemeinsame Werkzeuge; Tool-Sichtbarkeit pro Charakter einstellbar
- StateV für eigene Firmen und Immobilien mit Lagerplanung, Einkaufsliste, Produktionsrezepten und Kartenpositionen
- Lagerbestand mit Mengen, Stückpreisen und Gesamtwert sowie ein separater Kostenrechner
- Einnahmen und Ausgaben mit Saldo und bearbeitbarer Buchungshistorie
- Medic-Patientenliste mit Privatpatienten-Datum, Blutgruppe, Allergien, Notizen, Markierung und heutigen Geburtstagen
- Ermittlungsakten mit Status, Priorität, Maßnahmen aus der bestehenden Aufgabenliste, Chronologie und TXT-/JSON-/Druckexport
- Zentrale Verknüpfungen zwischen Akten, Personen, Fahrzeugen, Gruppierungen, Beweismitteln, Fristen, Standorten und vorhandenen Modulen
- Globale Command-Palette mit `Strg+K` / `Cmd+K`, Datensatz- und Charakterfiltern sowie Kennzeichensuche ohne Bindestriche
- Fristen mit benutzerdefinierten Typen, Fälligkeitsgruppen, Erinnerungsanzeige und Verknüpfungen
- GTA-V-Kartenmodul mit der mitgelieferten lokalen Karte, zoombarer/verschiebbarer Ansicht, Ermittlungsmarkern, Filtern, Verknüpfungen, Gebieten, Routen und Karten-Backups
- Charakterbezogen konfigurierbares Dashboard mit neun Widgets, Favoriten, eigenen Schnellzugriffen und Notizfeld
- Getrennte Charakterprofile; JSON-Backup und -Wiederherstellung
- Rollenvorlagen bei der Charaktererstellung für Polizei, Medic, Mechaniker und Zivilisten; weitere Tools können jederzeit aktiviert werden
- Changelog mit Versionshistorie und automatischer Versionspflege
- Installierbare PWA mit lokalem App-Shell-Cache und Update-Hinweis
- Optionale Stream-Deck-Anbindung mit Freigabe je Tab, Charakter und Modul

## Schnellwerkzeuge und Kartensuche

Über das Stiftsymbol in der Kopfzeile oder `Alt+N` öffnest du die Schnellnotiz und den Taschenrechner. Die Schnellnotiz ist mit dem Notizfeld der Übersicht des aktiven Charakters verknüpft. „Als neue Notiz kopieren“ legt eine eigene Kopie im Notizblock an und verwendet die erste Zeile als Titel. Der Rechner unterstützt die vier Grundrechenarten, Klammern und Dezimalzahlen mit Komma oder Punkt.

Unter **Werkzeuge → RP-Karte** findest du die Suche nach PLZ und Straßennamen. Bei mehreren Treffern wählst du einen Vorschlag aus. „Auf Karte zeigen“ hebt die Position mit einem Ring hervor. Die Suche verwendet 580 PLZ und 226 Straßen und Routen aus der lokalen Karte. Eine Straße hat jeweils einen Suchpunkt. Abweichende Serverkarten können andere PLZ verwenden. Für die Suche ist keine Verbindung zu einem Kartendienst erforderlich.

Unter der Karte kannst du eigene Marker-Kategorien mit Namen, Farbe und Symbol anlegen. Farben und Symbole lassen sich in den Karteneinstellungen ändern. Marker gelten standardmäßig dauerhaft. Alternativ kannst du 15 Minuten, 1 Stunde, 6 Stunden oder 24 Stunden auswählen. Nach Ablauf entfernt die App den Marker und seine Verknüpfungen, auch beim nächsten Start nach einer Pause. Verknüpfte Datensätze bleiben erhalten. Die Ablaufzeit eines temporären Markers bleibt beim Bearbeiten und im Backup erhalten.

Beim Zoomen zeichnet die RP-Karte das Bild in der gewünschten Größe. Ohne eigenes Limit kannst du bis auf 12× vergrößern. Die Detailtiefe ist durch das Kartenbild mit 6144 × 9216 Pixeln begrenzt. Die App merkt sich den letzten Ausschnitt beim Verschieben und Zoomen ohne Bestätigungsmeldung. Kleine Bewegungen beim Klicken bleiben folgenlos.

## Stream Deck

Ab RP Desk 2.8 ist der Adapter enthalten. Den separaten Patch aus dem Plugin-Repository brauchst du für diese Version nicht.

1. Installiere unter Windows 11 den lokalen Helfer, die Erweiterung für Chrome oder Edge und das [Plugin für Stream Deck](https://github.com/SHaagmann/RP-Desk-Integration#einrichtung). Die Beta 0.1.0-beta.1 setzt Stream Deck Desktop ab 7.1 voraus.
2. Öffne [RP Desk](https://shaagmann.github.io/RPHub/) im selben Browserprofil wie deine RP-Daten. Wähle **Mein Bereich → Tool-Einstellungen → Stream Deck**.
3. Markiere den aktiven Charakter und wähle unter **Module auswählen** die gewünschten Bereiche. Für Profilwechsel gib zusätzlich **Charaktere** und das Zielprofil frei. Klicke **Stream Deck Integration aktivieren**.
4. Wähle im Menü der Erweiterung **GitHub Pages verbinden** oder für den lokalen Test **localhost:4173 verbinden**. Sobald oben **Stream Deck · Verbunden** steht, kannst du die Tasten belegen. Die IDs für Akten, Beschlussvorlagen und Lagerartikel findest du im selben Einstellungsbereich.

Über die **Einsatz-Timeline** erlaubst du das Setzen von Zeitmarken. Für das Kopieren einer Vorlage muss der Tab im Vordergrund sein. Platzhalter bleiben erhalten. Ausgeblendete Module bleiben gesperrt. Bei einem Konflikt prüfe offene Eingaben und andere Tabs vor einem erneuten Tastendruck.

**Deck trennen**, ein Neuladen und eine erfolgreiche Backup-Übernahme beenden die Freigabe. Die Auswahl gilt nur für diesen Tab und wird nicht in Backups gespeichert.

Für lokale Tests starte `python -m http.server 4173 --bind 127.0.0.1` im Projektordner und öffne `http://localhost:4173/`. Der Adapter ist ausschließlich hier und unter der oben verlinkten GitHub-Pages-Adresse aktiv. Auf anderen Hosts, Ports und beim Öffnen über `file://` bleibt die Anbindung aus.

## StateV für eigene Firmen und Immobilien

Unter **Werkzeuge → StateV** kannst du eigene Firmen und Immobilien abrufen. Eine Anstellung oder eine gemietete Wohnung reicht laut [StateV-Dokumentation](https://api.statev.de/) nicht aus. Falls der Menüpunkt fehlt, kannst du ihn in den Tool-Einstellungen des Charakters aktivieren.

1. Erstelle in den Einstellungen der VNET-Browserversion einen [API-Key](https://api.statev.de/getting-started/authentication/) mit den benötigten [Berechtigungen](https://api.statev.de/getting-started/scopes/). Ein API-Secret ist nicht erforderlich.
2. Wähle im RP Desk den richtigen Charakter und markiere „Firmen“, „Immobilien“ oder beides. Gib den Key ausschließlich ins Schlüsselfeld ein und lade die Übersicht.
3. Öffne eine Firma oder Immobilie. Lade die gewünschten Daten einzeln und beachte den angezeigten Zeitpunkt. Es gibt keine automatische Aktualisierung. Bei einem fehlgeschlagenen Abruf kennzeichnet der RP Desk ältere Daten oder lässt die betroffenen Summen offen.

| Bereich | Benötigte Berechtigungen |
| --- | --- |
| [Eigene Firmen](https://api.statev.de/reference/factory/) | `factory`, für Adresse, Typ und Öffnungsstatus zusätzlich `factory.details` |
| Lager und Maschinenlager | `factory` und `factory.inventory` |
| Theke bei unterstützten Firmen | `factory` und `factory.counter` |
| Eigene An- und Verkaufsangebote | `factory` und `market` |
| StateV-Rezepte | `factory` und `factory.productions` sowie StateV Premium |
| [Eigene Immobilien](https://api.statev.de/reference/building/) | `building`, für Auslastung, Preis und Garagenplätze zusätzlich `building.details` |
| Zimmer mit Miete, Einrichtung und Belegung | `building` und `building.rooms` |

**Lager und Einkauf.** Hinterlege Mindestbestände und Einkaufspreise und wähle „Planung speichern“. So erhältst du eine kopierbare Einkaufsliste mit Fehlmengen. Für den Lagerwert muss jeder vorrätige Artikel einen Einkaufspreis haben. Die Theke kannst du beim Abruf einbeziehen. Der manuelle Lagerbestand unter „Freizeit“ bleibt unabhängig.

**Produktion.** Lege ein eigenes Rezept mit den genauen Artikelnamen aus dem Lager an oder lade optional Premium-Rezepte. Wähle die Anzahl der Durchläufe. Der RP Desk berechnet Bedarf, Fehlmengen und mögliche Durchläufe aus Lager und Maschinenlager. Waren auf der Theke zählen für die Produktion nicht mit. Einkaufspreise aus der Lagerplanung liefern die Material- und Zukaufkosten.

**Karte.** Die Adresssuche kennt Straßen, aber keine Hausnummern. Prüfe den Vorschlag oder wähle den Punkt auf der Karte selbst. Erst „Position speichern“ ordnet den Punkt dem Objekt im aktuellen Profil zu.

**Datenschutz.** Nur auf Anforderung sendet der Browser lesende Anfragen direkt an `https://api.statev.de/req/`. Der Schlüssel wird im Authorization-Header übertragen. RP Desk ruft weder Bankdaten noch Mieternamen ab. Jede Verbindung ist an einen Charakter und den aktuellen Tab gebunden. Beim Trennen oder Neuladen verwirft die App den Schlüssel und alle abgerufenen Daten einschließlich der Premium-Rezepte. Sie gelangen weder in den App-Cache noch in Backups.

Gespeicherte Mindestbestände, Einkaufspreise, Artikelnamen, eigene Rezepte und bestätigte Kartenpunkte bleiben mit den zugehörigen Objekt-IDs im lokalen Profil. Vollständige Sicherungen und Charakter-Backups enthalten diese Angaben. Über „Lokale Daten“ auf der StateV-Seite kannst du sie für den aktiven Charakter löschen. Bereits exportierte Sicherungen und in die Zwischenablage kopierte Einkaufslisten bleiben davon unberührt.

## Quellcode-Aufteilung

- `js/core.js` enthält gemeinsame Hilfsfunktionen, versionierte Migrationen, den lokalen Datenspeicher und Entitäten-/Verknüpfungsdienste.
- `js/integration.js` prüft Freigaben und führt Deck-Befehle aus. `js/desk-protocol.js` und `tests/desk-v1.json` entsprechen dem Protokoll und den Testdaten der Browser-Erweiterung.
- `js/pages/` enthält die Ansichten für Dashboard/Charaktere, Ermittlungen, Akten, Personen, Fristen und Karte sowie bestehende Organisationstools. `map-engine.js` berechnet die affine Koordinatenumrechnung unabhängig von der UI.
- `js/quick.js` steuert Schnellnotiz und Taschenrechner. `js/pages/addresses.js` enthält die Suchpositionen als Pixelkoordinaten der unveränderten Kartendatei.
- `js/statev-api.js` steuert den lesenden Zugriff auf StateV. `js/pages/statev.js` verwaltet die Sitzungen pro Charakter und `js/pages/statev-planning.js` berechnet Lager- und Produktionsbedarf.
- `app.js` verbindet die Seiten mit Navigation, Formularen, Aktionen und Eingabeereignissen.
- `index.html` lädt die klassischen Skripte in Abhängigkeitsreihenfolge. Die Toolbox bleibt auch direkt über `file://` nutzbar; Service Worker und PWA-Installation benötigen HTTPS oder localhost.
- `sw.js`, `manifest.webmanifest` und `assets/` enthalten PWA-Konfiguration, App-Symbol und Kartenressource. Die Karte `assets/los-santos-custom.png` (6144 × 9216 Pixel) wird unverändert lokal verwendet und für den Offline-Betrieb mit gecacht; sie ist rund 26 MB groß.

## Datenmodell und Migration

Das bestehende Backup-Format (`version: 1`) bleibt kompatibel. `schemaVersion` entwickelt sich davon unabhängig und steht aktuell auf `4`. Bestehende Moduldatensätze werden bei der Migration mit stabilen Quellverweisen als typisierte Entitäten registriert; ihre Inhalte werden nicht doppelt gespeichert. Beim Lesen einer verknüpften Entität werden Titel und Suchfelder aus der bestehenden Modulsammlung aufgelöst. Zentrale Datensätze wie Akten, Fristen und Orte werden direkt als Entitäten geführt. Beziehungen referenzieren Entitäts-IDs und sind in beide Richtungen auffindbar.

Die Kartenansicht speichert Bildpositionen und Kartenobjekte charakterbezogen. Die GTA-V-Standardzuordnung ist eine Näherung anhand von Del Perro Pier, Bolingbroke und Paleto Bay auf der mitgelieferten Karte. Eine berechnete eigene Kalibrierung mit mindestens drei nicht kollinearen Punkten hat Vorrang. Zurücksetzen aktiviert wieder den Standard. Karten-Backups verwenden ein eigenes Format (`rp-desk-map`, Version 1), enthalten gemeinsame Marker und ihre Verknüpfungen und werden vor dem Speichern validiert. Verknüpfte Datensätze müssen beim Import bereits vorhanden sein; für einen vollständigen Gerätewechsel zuerst das vollständige Backup wiederherstellen.

Der synchron genutzte lokale Speicher bleibt vorerst `localStorage`, damit bestehende Module und `file://`-Nutzung kompatibel bleiben. Größere Bilder und Datenmengen bleiben daher durch das Browser-Speicherlimit beschränkt; IndexedDB ist ein möglicher späterer Wechsel, würde aber eine asynchrone Speicher- und UI-Migration erfordern. Unbekannte oder beschädigte vorhandene Daten werden beim Start nicht überschrieben. Ein Backup-Import zeigt zuerst eine Vorschau und kann bestehende Daten ersetzen oder per ID zusammenführen. Charakter- und Modulsicherungen schließen die jeweils verknüpften Entitäten und Beziehungen ein. Tests lassen sich ohne zusätzliche Abhängigkeiten mit `node --test` ausführen.

## GitHub Pages – ohne Build

1. Neues GitHub-Repository anlegen, z. B. `rp-desk`.
2. **Alle Dateien und Ordner aus diesem Verzeichnis** ins Hauptverzeichnis (`/`) des Repositorys hochladen, insbesondere auch den Ordner `js/` mit den Seitenmodulen.
3. Unter **Settings → Pages** als Quelle **Deploy from a branch**, Branch `main`, Ordner `/(root)` auswählen und speichern.
4. GitHub veröffentlicht die Seite anschließend typischerweise unter `https://DEIN-NAME.github.io/rp-desk/`.

Es ist keine npm-Installation notwendig. Die App funktioniert auch mit einfachem statischem Hosting. Für lokale Entwicklung z. B. im Verzeichnis starten:

```bash
python -m http.server 8000
```

Dann `http://localhost:8000` öffnen.

## Version und Changelog

Nach einer Änderung einen kleinen Release-Schritt mit `minor` oder eine größere Überarbeitung mit `major` anlegen. Der Befehl erhöht die Version, ergänzt den Changelog und aktualisiert die Cache-Buster in `index.html` gemeinsam:

```bash
node scripts/release.js minor "Kurze Beschreibung der Neuerung"
node scripts/release.js major "Kurze Beschreibung der größeren Überarbeitung"
```

`minor` zählt zum Beispiel von `1.2` auf `1.3` hoch; `major` wechselt von `1.3` auf `2.0`. Der Changelog-Eintrag wird mit dem aktuellen Datum erstellt. Änderungen werden damit nicht automatisch erkannt oder beschrieben: Der Release-Befehl wird bewusst nach den Änderungen mit einer passenden Zusammenfassung ausgeführt.

## Wo liegen meine Daten?

Der RP Desk speichert Profile und eigene Einträge lokal im Browser. Die optionale StateV-Verbindung ist oben beschrieben. **GitHub Pages synchronisiert weder Daten noch Nutzerkonten.** Unterschiedliche Browser, Geräte, Domains oder Browserprofile besitzen getrennte Datensätze. Im Tab **Charaktere** vollständige, charakterbezogene oder ausgewählte Modul-Backups exportieren und auf dem anderen Gerät wiederherstellen.

Bei Löschen der Browserdaten, Privatmodus, Browserwechsel oder Speicherbegrenzung können Daten verloren gehen. Daher regelmäßig Backups herunterladen. Beim Import kann der Datenstand ersetzt oder zusammengeführt werden. Keine automatische Synchronisierung. Sensible reale Daten bitte nicht hinterlegen: Website-Code ist öffentlich, lokale Daten sind nur vor gewöhnlichen Besuchern getrennt, aber nicht verschlüsselt.

Unter **Tool-Einstellungen** lassen sich Werkzeuge für den aktiven Charakter ausblenden und jederzeit wieder einblenden; die zugehörigen Daten bleiben erhalten. Lagerbestand und Finanzbuchungen sind unabhängig: Änderungen am Lager erzeugen keine Einnahmen oder Ausgaben. Der Kostenrechner legt ebenfalls keine Einträge an. Beide neuen Sammlungen und die Sichtbarkeitseinstellungen sind im JSON-Backup enthalten; ältere Backups bleiben importierbar.

## Hinweise zum Leasing-Rechner

Der erste reguläre Ratenzeitpunkt ist das Vertrags-Startdatum. Bei einer Wochenrate von 5.000 $ gelten 10.000 $ als zwei vollständig gedeckte Raten; die nächste Zahlung liegt **14 Tage nach dem Startdatum**. Nicht volle Raten werden als Guthaben angerechnet. Durch den Parameter „Ratenabstand in Wochen“ lassen sich längere Perioden abbilden. Dies ist ein RP-Planer und keine rechtsverbindliche Zahlungs-/Buchhaltungssoftware.

## Datenschutz und Sicherheit

- Die Stream-Deck-Anbindung ist anfangs ausgeschaltet. Bei aktiver Verbindung erhält das lokale Plugin die freigegebenen Charakternamen und IDs sowie je nach Modul Zähler, Fälligkeiten, Raten, Bestände oder die aktuelle Minigolfbahn. Akteninhalte, Vorlagentexte und StateV-Daten bleiben vom Plugin getrennt. Das Kopieren einer Vorlage erfolgt direkt im Browser.
- Die App lädt die statischen Webdateien vom Host. Nur bei manueller Nutzung der StateV-Anbindung stellt sie externe API-Anfragen. Sie verwendet keine Telemetrie oder Cookies.
- Keine externen Webfonts, CDN-Bibliotheken oder Analytics.
- Texte werden vor dem Einfügen ins HTML escaped.
- Export/Import erfolgen lokal im Browser.
- Durch JavaScript muss der Browser lokale Webspeicherung erlauben.

Entwickelt als eigenständige RP-Toolbox.
