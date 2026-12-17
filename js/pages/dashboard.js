window.RPDeskPages = window.RPDeskPages || {};
window.RPDeskPages.dashboard = (() => {
'use strict';
const {CATEGORIES,TITLES,ICONS,ico,$,esc,id,today,datetimeLocal,formatDate,fmtMoney,empty,field,textareaField,btn,head,uid,THEME_PRESETS,hexToRgb,rgbToHex,mixColors,applyTheme,compressImage,defaultSnippetsForChar,defaultData,REQUIRED_COLLECTIONS,OPTIONAL_COLLECTIONS,validImport,normalizeData,load,db,ui,persist,toast,char,scoped,collectionItem,sel,layoutBoardImages,openImageViewer,updateImageViewer,changeImageZoom,copyText,fallbackCopy,download,dataField,status,val,headlinePanel,listPane,renderDateTimeMeta,badge,entityLabel}=window.RPDesk;
const {toolVisible}=window.RPDesk;
function rolePresetField(){return `<div class="field full"><label for="character-role-preset">Rollenvorlage</label><select id="character-role-preset" name="rolePreset" data-role-preset>${Object.entries(window.RPDesk.ROLE_PRESETS).map(([key,preset])=>`<option value="${esc(key)}">${esc(preset.label)}</option>`).join('')}</select><p class="hint" data-role-preview>Sichtbar: ${esc(window.RPDesk.roleTools('all').map(([,title])=>title).join(', '))}</p><p class="hint">Weitere Tools lassen sich jederzeit unter Tool-Einstellungen aktivieren.</p></div>`}
const DEFAULT_DASHBOARD_WIDGETS=['tasks','note','deadlines','cases','activity','quick','finances','leases','inventory'];
const DASHBOARD_WIDGET_NAMES={cases:'Offene Ermittlungen',deadlines:'Anstehende Fristen',tasks:'Meine Aufgaben',activity:'Letzte Aktivitäten',quick:'Schnellzugriff',finances:'Finanzübersicht',leases:'Leasingübersicht',inventory:'Lagerübersicht',note:'Merkzettel'};
function dashboardWidget(type,index,total){
 const current=char(),items=window.RPDesk.db.entities.filter(item=>item.charId===null||item.charId===current?.id);
 const moduleByWidget={cases:'cases',deadlines:'deadlines',tasks:'tasks',finances:'finances',leases:'leases',inventory:'inventory'};
 if(moduleByWidget[type]&&!toolVisible(moduleByWidget[type]))return '';
 if(!DASHBOARD_WIDGET_NAMES[type])return '';
 const size=current.dashboardWidgetSizes?.[type]||'normal';
 const cases=items.filter(item=>item.type==='case'),deadlines=items.filter(item=>item.type==='deadline');
 const tasks=scoped('tasks'),openTasks=tasks.filter(item=>!item.done);
 const tools=[['cases','Ermittlungsakten','file'],['deadlines','Fristen','calendar'],['map','RP-Karte','pin'],['board','Pinnwand','network'],['interviews','Vernehmungen','file'],['evidence','Evidence-Vergleich','search'],['timeline','Timeline','calendar'],['leases','Leasing','wallet'],['inventory','Lager & Rechner','wallet'],['finances','Einnahmen & Ausgaben','wallet'],['minigolf','Minigolf','flag'],['snippets','Beschlussvorlagen','copy'],['time','Zeitrechner','clock'],['statev','StateV','network']].filter(([page])=>toolVisible(page));
 let content='';
 if(type==='cases'){
  const active=cases.filter(item=>!['Abgeschlossen','Archiviert'].includes(item.fields.status));
  const favorites=new Set(current.favoriteRecords||[]);
  content=`<div class="stat-number">${active.length}</div><div class="line-list">${active.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,3).map(item=>`<div class="line-item"><button class="link-result" data-open-entity="${esc(item.id)}"><strong>${esc(item.fields.caseNumber||item.fields.title||'Akte')}</strong><small>${esc(item.fields.status||'Offen')} · ${esc(item.fields.title||'')}</small></button><button class="button button-quiet button-small" data-action="favorite-record-toggle" data-value="${esc(item.id)}" aria-label="${favorites.has(item.id)?'Favorit entfernen':'Akte favorisieren'}">${favorites.has(item.id)?'★':'☆'}</button></div>`).join('')||'<p class="hint">Keine offenen Akten.</p>'}<div class="section-caption mt-12">FAVORISIERTE AKTEN</div>${cases.filter(item=>favorites.has(item.id)).map(item=>`<button class="button-link" data-open-entity="${esc(item.id)}">${esc(item.fields.caseNumber||item.fields.title)}</button>`).join(' · ')||'<p class="hint">Noch keine favorisierten Akten.</p>'}</div>`;
 }else if(type==='deadlines'){
  const pending=deadlines.filter(item=>!['done','cancelled'].includes(item.fields.status)).sort((a,b)=>Date.parse(a.fields.dueAt)-Date.parse(b.fields.dueAt));
  content=`<div class="line-list">${pending.slice(0,4).map(item=>{const late=Date.parse(item.fields.dueAt)<Date.now();return `<div class="line-item"><button class="link-result" data-open-entity="${esc(item.id)}"><strong>${esc(item.fields.title)}</strong><small>${late?'Überfällig · ':''}${esc(formatDate(item.fields.dueAt,true))}</small></button>${late?badge('Überfällig','red'):''}</div>`}).join('')||'<p class="hint">Keine offenen Fristen.</p>'}</div>`;
 }else if(type==='tasks'){
  const rank={critical:0,Kritisch:0,high:1,Hoch:1,normal:2,Normal:2,low:3,Niedrig:3},sorted=openTasks.slice().sort((a,b)=>(rank[a.priority]??4)-(rank[b.priority]??4));
  content=`${sorted.slice(0,5).map(item=>`<label class="line-item desk-task"><input type="checkbox" data-task-check="${esc(item.id)}"><strong>${esc(item.title)}</strong><small>${item.due?esc(formatDate(item.due)):''}</small>${badge(item.priority==='high'?'Hoch':item.priority==='low'?'Niedrig':item.priority==='critical'?'Kritisch':item.priority==='normal'?'Normal':item.priority||'Normal')}</label>`).join('')||'<p class="hint">Alles erledigt. Du hast gerade keine offenen Aufgaben.</p>'}<button class="button-link" data-nav="tasks">Aufgaben öffnen →</button>`;
 }else if(type==='activity'){
  content=`<div class="line-list">${items.slice().sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,5).map(item=>`<div class="line-item"><div class="line-item-main"><strong>${esc(entityLabel(item))}</strong><small>${esc(item.type)} · ${esc(formatDate(item.updatedAt,true))}</small></div></div>`).join('')||'<p class="hint">Noch keine Aktivitäten.</p>'}</div>`;
 }else if(type==='quick'){
  const favorites=new Set(current.favoriteModules||tools.slice(0,6).map(([page])=>page)),favoriteTools=tools.filter(([page])=>favorites.has(page)),quickLinks=current.quickLinks||[];
  const availableTools=tools.filter(([page])=>!favorites.has(page));
  content=`<div class="quick-grid">${favoriteTools.map(([page,title,icon])=>`<div class="quick-card"><button class="quick-link" data-nav="${page}"><span class="quick-icon">${ico(icon)}</span><span class="quick-link-label">${esc(title)}</span><span class="quick-link-arrow" aria-hidden="true">↗</span></button><button class="quick-remove" type="button" data-action="favorite-module-remove" data-value="${page}" aria-label="${esc(title)} aus Favoriten entfernen" title="Aus Favoriten entfernen">×</button></div>`).join('')||'<p class="hint">Noch keine favorisierten Module.</p>'}</div>
   <details class="quick-manager"><summary><span>Favoriten verwalten</span><small>${favoriteTools.length} ausgewählt</small></summary><div class="quick-manager-body"><div class="quick-manager-controls"><div class="field"><label for="dashboard-favorite-module">Modul hinzufügen</label><select class="control" id="dashboard-favorite-module" data-dashboard-favorite-module>${availableTools.map(([page,title])=>`<option value="${page}">${esc(title)}</option>`).join('')||'<option value="">Alle Module favorisiert</option>'}</select></div>${btn('favorite-module-add','Hinzufügen','button-small',availableTools.length?'':'disabled')}</div></div></details>
   <div class="quick-custom"><div class="quick-custom-head"><div><h4>Eigene Links</h4><small>${quickLinks.length ? `${quickLinks.length} persönliche Verknüpfungen` : 'Zu beliebigen Modulen springen'}</small></div><details class="quick-custom-add"><summary><span aria-hidden="true">＋</span> Link hinzufügen</summary><form data-form="quick-link-create" class="form-grid quick-custom-form">${field('Anzeigename','label','','text','required maxlength="60"')}<div class="field"><label>Modul</label><select name="page">${tools.map(([page,title])=>`<option value="${page}">${esc(title)}</option>`).join('')}</select></div><div class="field full"><button class="button button-small">Link speichern</button></div></form></details></div>
   <div class="quick-custom-grid">${quickLinks.map(link=>{const [pageTitle,,icon]=tools.find(([page])=>page===link.page)||[link.page,link.page,'arrow'];return `<div class="quick-custom-item"><button class="quick-custom-link" data-nav="${esc(link.page)}"><span class="quick-custom-icon">${ico(icon,15)}</span><span class="quick-custom-copy"><strong>${esc(link.label)}</strong><small>${esc(pageTitle)}</small></span><span class="quick-link-arrow" aria-hidden="true">↗</span></button><button class="quick-custom-remove" type="button" data-action="quick-link-delete" data-value="${esc(link.id)}" aria-label="${esc(link.label)} löschen" title="Link löschen">×</button></div>`}).join('')||'<p class="quick-custom-empty">Noch keine eigenen Links.</p>'}</div></div>`;
 }else if(type==='finances'){
  const entries=scoped('finances'),income=entries.filter(item=>item.type==='income').reduce((sum,item)=>sum+item.amount,0),expenses=entries.filter(item=>item.type==='expense').reduce((sum,item)=>sum+item.amount,0);
  content=`<div class="metric-strip"><div class="metric"><b>${fmtMoney(income-expenses)}</b><span>Saldo</span></div><div class="metric"><b>${fmtMoney(income)}</b><span>Einnahmen</span></div><div class="metric"><b>${fmtMoney(expenses)}</b><span>Ausgaben</span></div></div>`;
 }else if(type==='leases'){
  const leases=scoped('leases').map(item=>({...item,calc:window.RPDeskPages.workspace.leaseCalc(item)})),open=leases.filter(item=>item.calc.remaining>0);
  content=`<div class="stat-number">${open.length}</div><p class="hint">Offene Verträge · Restbetrag ${fmtMoney(open.reduce((sum,item)=>sum+item.calc.remaining,0))}</p>${open.slice(0,3).map(item=>`<div class="line-item"><div class="line-item-main"><strong>${esc(item.vehicle||item.name)}</strong><small>Nächste Rate ${esc(formatDate(item.calc.next))}</small></div>${badge(fmtMoney(item.calc.remaining),'amber')}</div>`).join('')}`;
 }else if(type==='inventory'){
  const entries=scoped('inventory');
  content=`<div class="metric-strip"><div class="metric"><b>${entries.length}</b><span>Artikel</span></div><div class="metric"><b>${fmtMoney(entries.reduce((sum,item)=>sum+item.quantity*item.price,0))}</b><span>Gesamtwert</span></div></div><p class="hint">${entries.filter(item=>item.quantity<=2).length} Artikel mit niedrigem Bestand (≤ 2)</p>`;
 }else if(type==='note'){
  content=`<textarea class="field dashboard-note" data-dashboard-note aria-label="Kurznotiz für dieses Dashboard" placeholder="Kurznotiz für ${esc(current?.name||'diesen Charakter')} …">${esc(current?.dashboardNote||'')}</textarea>`;
 }
 const controls=`<div class="dashboard-widget-tools">${index?`<button type="button" data-action="widget-up" data-value="${type}" aria-label="Widget nach oben">↑</button>`:''}${index<total-1?`<button type="button" data-action="widget-down" data-value="${type}" aria-label="Widget nach unten">↓</button>`:''}<button type="button" data-action="widget-size" data-value="${type}" aria-label="Widgetgröße ändern">↔</button><button type="button" data-action="widget-remove" data-value="${type}" aria-label="Widget entfernen">×</button></div>`;
 return `<section class="panel panel-pad dashboard-widget widget-${type} ${size==='large'?'large':size==='compact'?'compact':''}"><div class="dashboard-widget-head"><h3>${esc(DASHBOARD_WIDGET_NAMES[type])}</h3>${controls}</div>${content}</section>`;
}
function pageDashboard(){
 const c = char();
 if(!c){
  return `${head('Willkommen bei RP Desk','Lege deinen ersten Charakter an, um deine RP-Toolbox zu starten.')}
  <div class="panel panel-pad">
   <div class="empty mb-18"><div class="empty-icon">👤</div><strong>Noch kein Charakter angelegt</strong><p class="hint">Erstelle deinen ersten Charakter, um Notizen, Beschlussvorlagen, Pinnwände und Akten zu verwalten.</p></div>
   ${headlinePanel('Ersten Charakter anlegen')}
  <form data-form="character-create"><div class="form-grid">${field('Name','name','','text','required maxlength="80" placeholder="z. B. John Doe"')}${rolePresetField()}${field('Rolle / Beschreibung','subtitle','','text','placeholder="z. B. LSPD Detective"')}${field('Akzentfarbe','color','#26573e','color')}</div><div class="form-actions"><button class="button">Charakter jetzt anlegen</button></div></form>
  </div>`;
 }
 const selected=c.dashboardWidgets||DEFAULT_DASHBOARD_WIDGETS,available=Object.keys(DASHBOARD_WIDGET_NAMES).filter(name=>!selected.includes(name));
 const now=new Date(),hour=now.getHours();
 const greeting=hour<5||hour>=18?'Guten Abend':hour<11?'Guten Morgen':'Hallo';
 const initials=c.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
 return `<header class="desk-intro">
  <button class="monogram" data-nav="characters" aria-label="Charaktere verwalten">${esc(initials)}</button>
  <div><span class="city-label">Los Santos · San Andreas</span><h1>${greeting}, ${esc(c.name.trim().split(/\s+/)[0])}</h1>
   <p>${now.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'})}</p>
   <small>${esc(c.name)}${c.subtitle?' · '+esc(c.subtitle):''}</small></div>
  <img class="coast" src="assets/coast.webp" alt=""><img class="vinewood" src="assets/vinewood.webp" alt="">
 </header>
 <div class="desk-tools"><h2>Übersicht</h2>
 ${toolVisible('notes')?'<button class="button" data-nav="notes">Notizblock öffnen</button>':''}
 <details class="desk-edit"><summary>Layout anpassen</summary>
 <div class="dashboard-controls"><select class="control" id="dashboard-widget-select" aria-label="Widget hinzufügen">${available.map(name=>`<option value="${name}">${esc(DASHBOARD_WIDGET_NAMES[name])}</option>`).join('')||'<option value="">Alle Widgets hinzugefügt</option>'}</select>${btn('widget-add','Widget hinzufügen','button-small',available.length?'':'disabled')}${btn('widget-reset','Standardlayout','button-quiet button-small')}</div>
 </details></div>
 <div class="dashboard-grid">${selected.map((name,index)=>dashboardWidget(name,index,selected.length)).join('')}</div>`;
}
function pageSettings(){
 if(!char())return `${head('Tool-Einstellungen','Wähle für jeden Charakter die benötigten Tools aus.')}${empty('Bitte lege zuerst einen Charakter an.')}`;
 return `${head('Tool-Einstellungen','Tools für den aktiven Charakter ein- oder ausblenden. Die gespeicherten Daten bleiben erhalten.')}<div class="panel panel-pad">${CATEGORIES.slice(1).map(group=>`<div class="section-caption">${esc(group.heading)}</div><div class="tool-settings">${group.items.map(([page,title])=>`<label class="tool-setting"><input type="checkbox" data-tool-visibility="${esc(page)}" ${toolVisible(page)?'checked':''}> ${esc(title)}</label>`).join('')}</div><hr class="section-separator">`).join('')}</div>`;
}
function pageCharacters(){
 const c = char();
 const presetsHtml = THEME_PRESETS.map(p => `
  <button type="button" class="theme-preset-btn" data-action="apply-theme-preset" data-id="${esc(p.id)}">
   <span class="theme-preset-dot" style="background:${esc(p.accent)}"></span>
   <span>${esc(p.name)}</span>
  </button>
 `).join('');

 return `${head('Charaktere & Farbschema','Getrennte Daten für jeden Charakter. Sämtliche Module sind dem oben ausgewählten Charakter zugeordnet.')}
 <div class="grid"><div class="panel panel-pad span-8">${headlinePanel('Deine Charaktere')}<div class="grid">${db.characters.map(ch=>`<div class="span-6 character-card"><div class="character-avatar" style="background:${esc(ch.color||'#26573e')}22;color:${esc(ch.color||'#26573e')};border:1px solid ${esc(ch.color||'#26573e')}55">${esc(ch.name.slice(0,2).toUpperCase())}</div><strong>${esc(ch.name)}</strong><div class="hint mt-12">${esc(ch.subtitle||'Ohne Beschreibung')}</div><div class="form-actions"><button class="button button-small ${ch.id===c?.id?'button-quiet':'button-ghost'}" data-action="switch-char" data-id="${esc(ch.id)}">${ch.id===c?.id?'Aktiv':'Auswählen'}</button>${btn('delete-char','Löschen','button-danger button-small',`data-id="${esc(ch.id)}"`)}</div></div>`).join('')||'<div class="span-12 hint">Noch keine Charaktere vorhanden.</div>'}</div>${c ? `<hr class="section-separator">${headlinePanel('Aktiven Charakter bearbeiten')}<div class="form-grid">${field('Name','name',c.name,'text',`data-char-field="name" maxlength="80"`)}${field('Rolle / Beschreibung','subtitle',c.subtitle||'','text','data-char-field="subtitle"')}${textareaField('Biografie / Notizen','bio',c.bio||'',4,'data-char-field="bio"')}</div><hr class="section-separator"><div class="section-caption">FARBSCHEMA ANPASSEN</div><div class="theme-presets-row">${presetsHtml}</div><div class="form-grid">${field('Akzentfarbe','color',document.documentElement.style.getPropertyValue('--accent')||c.color||'#26573e','color','data-char-field="color"')}${field('Hintergrundfarbe (App)','bgColor',document.documentElement.style.getPropertyValue('--bg')||c.bgColor||'#f7f3e9','color','data-char-field="bgColor"')}${field('Karten / Boxen','cardColor',document.documentElement.style.getPropertyValue('--card')||c.cardColor||'#fffdf7','color','data-char-field="cardColor"')}${field('Seitenleiste','sidebarColor',document.documentElement.style.getPropertyValue('--sidebar')||c.sidebarColor||'#faf7ef','color','data-char-field="sidebarColor"')}${field('Rahmenfarbe (Borders)','borderColor',document.documentElement.style.getPropertyValue('--border')||c.borderColor||'#d8d2c2','color','data-char-field="borderColor"')}</div>` : ''}<hr class="section-separator">${headlinePanel('Neuer Charakter')}<form data-form="character-create"><div class="form-grid">${field('Name','name','','text','required maxlength="80"')}${rolePresetField()}${field('Rolle / Beschreibung','subtitle','')}${field('Akzentfarbe','color','#26573e','color')}${field('Hintergrundfarbe','bgColor','#f7f3e9','color')}</div><div class="form-actions"><button class="button">Charakter anlegen</button></div></form></div>
 <div class="panel panel-pad span-4">${headlinePanel('Backup & Datenschutz')}<p class="hint">Deine Einträge liegen im lokalen Browserspeicher. API-Key und StateV-Abrufe sind von der Sicherung ausgeschlossen. Eigene Planungswerte und bestätigte Kartenpunkte werden mitgesichert.</p><div class="form-actions">${btn('export','↓ Alle Daten sichern','button')}<button class="button button-quiet" data-action="export-character">Aktiven Charakter sichern</button><button class="button button-quiet" data-action="import">↑ JSON wiederherstellen</button></div><hr class="section-separator"><div class="section-caption">AUSGEWÄHLTES MODUL EXPORTIEREN</div><div class="field"><label for="backup-module-select">Modul</label><select class="control" id="backup-module-select">${Object.entries({cases:'Ermittlungsakten',directory:'Personen & Fahrzeuge',deadlines:'Fristen',map:'RP-Karte',boards:'Pinnwände',interviews:'Vernehmungen',evidence:'Evidence',notes:'Notizen',timeline:'Timeline',tasks:'Aufgaben',leases:'Leasing',inventory:'Lager',finances:'Finanzen',medics:'Patientenliste',minigolf:'Minigolf',snippets:'Textbausteine'}).map(([key,title])=>`<option value="${key}">${esc(title)}</option>`).join('')}</select></div><div class="form-actions">${btn('export-module','Modul-Backup herunterladen','button-quiet')}</div><hr class="section-separator"><div class="section-caption">SPEICHERN & SYNCHRONISIEREN</div><p class="hint">Auf Handy und PC sind die Speicherstände getrennt. Exportiere das JSON-Backup und importiere es auf dem anderen Gerät. Es findet keine automatische Synchronisierung statt.</p><div class="notice">Deine Browserdaten können beim Löschen von Websitedaten, im Privatmodus oder bei einem Browserwechsel verloren gehen. Regelmäßige Backups sind wichtig.</div><div class="form-actions">${btn('clear-data','Alle lokalen Daten zurücksetzen','button-danger')}</div></div></div>`;
}

return {DEFAULT_DASHBOARD_WIDGETS,pageDashboard,pageCharacters,pageSettings};
})();
