window.RPDeskPages = window.RPDeskPages || {};
window.RPDeskPages.changelog = (() => {
'use strict';
const {head,esc,formatDate,badge} = window.RPDesk;
const APP_VERSION = '2.8';
const CHANGELOG = [
 {version:"2.8",date:"2026-12-17",type:"minor",changes:["Optionale Stream-Deck-Anbindung mit Freigabe je Tab, Charakter und Modul."]},
 {version:"2.7",date:"2026-12-17",type:"minor",changes:["StateV für eigene Firmen und Immobilien mit Lagerplanung, Einkaufsliste und Produktionsrezepten", "Eigene Rezepte ohne Premium, optionale StateV-Rezepte und bestätigte Kartenpositionen pro Charakter", "Karte mit direkter Bildskalierung und bis zu 12-fachem Standardzoom. Beim Verschieben und Zoomen entfallen die Speichermeldungen."]},
 {version:"2.6",date:"2026-12-17",type:"minor",changes:["Schnellnotiz und Taschenrechner über das Stiftsymbol oder Alt+N", "RP-Karte unter Werkzeuge mit PLZ- und Straßensuche sowie GTA-Standardkalibrierung", "Eigene Marker-Kategorien und temporäre Marker", "Zentrierte Pfeile in der Navigation"]},
 {version:"2.5",date:"2026-12-17",type:"minor",changes:["Nachtmodus mit Vinewood-Panorama und roter Akzentfarbe", "Geschützte Backup-Übernahme und Warnung bei Änderungen in anderen Tabs", "Korrigierte Charakterauswahl und Leasing-Treffer in der Suche"]},
 {version:"2.4",date:"2026-12-17",type:"minor",changes:["Neues Farbschema Schreibtisch, Bereichsmenüs und persönliche Übersicht mit angehefteter Notiz und abhakbaren Aufgaben"]},
 {version:"2.3",date:"2026-11-28",type:"minor",changes:["Rollenvorlagen für die Charaktererstellung mit anpassbarer Tool-Sichtbarkeit"]},
 {version:"2.2",date:"2026-11-28",type:"minor",changes:["Medic-Patientenliste mit Geburtstagsanzeige und Modul-Backup"]},
 {version:"2.1",date:"2026-11-12",type:"minor",changes:["GTA-V-Kartenmodul mit manueller Kalibrierung, Markern und Kartenobjekten"]},
 {version:"2.0",date:"2026-11-12",type:"major",changes:["Akten, zentrale Verknüpfungen, globale Suche, Fristen, RP-Karte, konfigurierbares Dashboard und installierbare PWA"]},
 {version:'1.2',date:'2026-11-12',type:'minor',changes:[
  'Neue Workspace-Werkzeuge: Leasing- und Ratenverwaltung, Notizen, Zeitrechner, Aufgaben, Einsatz-Timeline und Textbausteine.',
  'Minigolf wurde um Scorekarten, mehrere Spieler und anpassbare Bahnen erweitert.',
  'Lagerbestand, Kostenrechner sowie Einnahmen- und Ausgabenverwaltung ergänzt.',
  'Werkzeuge lassen sich pro Charakter ein- und ausblenden; die zugehörigen Daten bleiben erhalten.',
  'Backups und Datenstruktur verbessert: ältere Daten werden migriert und ungültige Datenstände vor dem Überschreiben geschützt.',
  'Neuer Changelog-Reiter sowie ein Release-Befehl, der Version, Changelog und Cache-Buster gemeinsam aktualisiert.'
 ]},
 {version:'1.1',date:'2026-10-14',type:'minor',changes:[
  'Bildansicht für Pinnwände mit Zoom- und Vergrößerungssteuerung hinzugefügt.',
  'Minigolf-Tracking mit Spielerkarten und Live-Zwischenstand eingeführt.',
  'Farbauswahl um eine Live-Vorschau und die Anzeige des HEX-Werts ergänzt.'
 ]}
];

function pageChangelog(){
 return `${head('Changelog','Hier findest du die Neuerungen der letzten Updates.')}
 <div class="grid">${CHANGELOG.map(entry=>`<article class="panel panel-pad span-12">
  <div class="panel-head"><h2>Version ${esc(entry.version)}</h2>${badge(entry.type==='major'?'Major Update':'Kleines Update',entry.type==='major'?'amber':'')}</div>
  <p class="hint">Veröffentlicht am ${esc(formatDate(entry.date))}</p>
  <ul>${entry.changes.map(change=>`<li>${esc(change)}</li>`).join('')}</ul>
 </article>`).join('')}</div>`;
}

return {APP_VERSION,pageChangelog};
})();
