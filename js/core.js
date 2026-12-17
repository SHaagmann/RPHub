window.RPDesk = (() => {
/* RP Desk – Vanilla JS, optionale StateV-Anbindung, lokaler Datenspeicher. */
'use strict';
const STORAGE_KEY = 'rp-desk-data-v1';
const VERSION = 1;
const SCHEMA_VERSION = 4;
const ENTITY_TYPES = ['case','person','vehicle','organization','evidence','note','task','deadline','location','event','board'];
const CATEGORIES = [
  {heading:'ALLGEMEIN',items:[['dashboard','Übersicht','home'],['characters','Charaktere','users'],['settings','Tool-Einstellungen','check'],['changelog','Changelog','file']]},
  {heading:'PD-HUB',items:[['cases','Ermittlungsakten','file'],['directory','Personen & Fahrzeuge','users'],['deadlines','Fristen','calendar'],['board','Ermittlungs-Pinnwand','network'],['interviews','Vernehmungen','file'],['evidence','Evidence-Vergleich','search'],['timeline','Einsatz-Timeline','calendar'],['snippets','Beschlussvorlagen','copy'],['summons','Vorladungen','file']]},
  {heading:'MEDIC-HUB',items:[['medics','Patientenliste','medical']]},
  {heading:'FREIZEIT',items:[['inventory','Lager & Rechner','wallet'],['finances','Einnahmen & Ausgaben','wallet'],['minigolf','Minigolf-Tracking','flag']]},
  {heading:'ORGANISATION & TOOLS',items:[['map','RP-Karte','pin'],['statev','StateV','network'],['tasks','Aufgaben','check'],['notes','Notizen','note'],['leases','Leasing & Raten','wallet'],['time','Zeitrechner','clock']]}
];
const TITLES = Object.fromEntries(CATEGORIES.flatMap(g=>g.items.map(([id,title])=>[id,title])));
const ROLE_PRESETS = {
 all:{label:'Alle Tools',tools:null},
 police:{label:'Polizei',tools:['cases','directory','deadlines','map','board','interviews','evidence','timeline','snippets','summons','tasks','notes','time']},
 medic:{label:'Medic',tools:['medics','map','tasks','notes','time']},
 mechanic:{label:'Mechaniker',tools:['map','statev','inventory','finances','leases','tasks','notes','time']},
 civilian:{label:'Zivilist',tools:['map','statev','inventory','finances','minigolf','leases','tasks','notes','time']}
};
const roleTools = role => {const preset=ROLE_PRESETS[role]||ROLE_PRESETS.all;return CATEGORIES.slice(1).flatMap(group=>group.items).filter(([page])=>!preset.tools||preset.tools.includes(page))};
const ICONS = {
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  medical:'<path d="M12 3v18M3 12h18"/>',
  network:'<rect x="2" y="2" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="9" y="16" width="6" height="6" rx="1"/><path d="M8 5h8M5 8v4h7v4M19 8v4h-7"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  check:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
  note:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  wallet:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 9h18M17 15h2M6 5V3h12"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  flag:'<path d="M4 22V4m0 0c5-4 10 4 16 0v12c-6 4-11-4-16 0"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2m3 0-1 15H6L5 6M10 10v7M14 10v7"/>',
  alert:'<path d="M12 2 2 21h20zM12 9v4M12 17h.01"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>'
};
const ico = (name, size=18) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||ICONS.note}</svg>`;
const $ = (s,root=document) => root.querySelector(s);
const esc = x => String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const id = () => (typeof crypto!=='undefined'&&crypto.randomUUID) ? crypto.randomUUID() : `r${Date.now()}${Math.random().toString(36).slice(2)}`;
const today = () => {const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const datetimeLocal = (v=new Date()) => {const d=new Date(v);if(!Number.isFinite(d.getTime()))return '';return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`};
const formatDate = (v,includeTime=false) => {if(!v)return '–';const d= new Date(/T/.test(v)?v:v+'T12:00:00');return isNaN(d.getTime())?'–':new Intl.DateTimeFormat('de-DE',includeTime?{dateStyle:'short',timeStyle:'short'}:{dateStyle:'medium'}).format(d)};
const fmtMoney = n => new Intl.NumberFormat('de-DE',{maximumFractionDigits:2,minimumFractionDigits:0}).format(Number(n)||0)+' $';
const empty = (message='Noch keine Einträge vorhanden.') => `<div class="empty"><div class="empty-icon">◇</div>${esc(message)}</div>`;
const field = (label,name,value='',type='text',extra='')=> {
 if(type==='color'){
  const val = value || '#8aa6ff';
  return `<div class="field"><label>${esc(label)}</label><div class="color-input-wrap"><span class="color-preview-chip" style="background:${esc(val)}"></span><input class="color-native-input" name="${esc(name)}" type="color" value="${esc(val)}" ${extra}><span class="color-hex-text">${esc(val)}</span></div></div>`;
 }
 return `<div class="field"><label>${esc(label)}</label><input name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${extra}></div>`;
};
const textareaField = (label,name,value='',rows=4,extra='')=>`<div class="field full"><label>${esc(label)}</label><textarea name="${esc(name)}" rows="${rows}" ${extra}>${esc(value)}</textarea></div>`;
const btn = (action,label,cls='button-quiet',attr='')=>`<button type="button" class="button ${cls}" data-action="${esc(action)}" ${attr}>${label}</button>`;
const head = (title,description,actions='') => `<div class="page-head"><div><div class="eyebrow">RP DESK / ${esc(TITLES[ui.page]||'WORKSPACE')}</div><h1>${esc(title)}</h1><p>${description}</p></div><div class="head-actions">${actions}</div></div>`;
const uid = (p) => `${p}-${id()}`;
const THEME_PRESETS = [
 { id:'desk', name:'Schreibtisch', bg:'#f7f3e9', sidebar:'#faf7ef', card:'#fffdf7', border:'#d8d2c2', accent:'#26573e' },
 { id: 'midnight', name: 'Midnight Blue', bg: '#0b1019', sidebar: '#0e1420', card: '#121b29', border: '#273448', accent: '#8aa6ff' },
 { id: 'emerald', name: 'Emerald / LSPD Green', bg: '#0b1612', sidebar: '#0e1c17', card: '#13261f', border: '#234438', accent: '#41aa5b' },
 { id: 'crimson', name: 'Crimson Wine', bg: '#180b0f', sidebar: '#200e14', card: '#29121b', border: '#482734', accent: '#f87171' },
 { id: 'amber', name: 'Amber Gold', bg: '#18120b', sidebar: '#20180e', card: '#292012', border: '#483827', accent: '#fbbf24' },
 { id: 'cyber', name: 'Cyber Purple', bg: '#120b18', sidebar: '#180e20', card: '#221229', border: '#3d2748', accent: '#c084fc' },
 { id: 'stealth', name: 'Stealth Dark', bg: '#0f1115', sidebar: '#14171d', card: '#1c2028', border: '#2d3340', accent: '#94a3b8' }
];

function hexToRgb(hex){
 const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
 return m ? [parseInt(m[1],16), parseInt(m[2],16), parseInt(m[3],16)] : [138,166,255];
}
function rgbToHex(r,g,b){
 return '#' + [r,g,b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2,'0')).join('');
}
function mixColors(c1, c2, weight){
 const rgb1 = hexToRgb(c1), rgb2 = hexToRgb(c2);
 return rgbToHex(
  rgb1[0] * (1-weight) + rgb2[0] * weight,
  rgb1[1] * (1-weight) + rgb2[1] * weight,
  rgb1[2] * (1-weight) + rgb2[2] * weight
 );
}

let nightMode=false;
try{nightMode=localStorage.getItem('rp-desk-night')==='1'}catch{}
function toggleNight(){
 nightMode=!nightMode;
 try{localStorage.setItem('rp-desk-night',nightMode?'1':'0')}
 catch{toast('Nachtmodus gilt nur für diesen Tab.',true)}
 applyTheme(char()||'#8aa6ff');
}
function applyTheme(charObjOrColor){
 document.documentElement.classList.toggle('night',nightMode);
 const toggle=$('#night-toggle');
 if(toggle){
  toggle.setAttribute('aria-pressed',String(nightMode));
  toggle.title=nightMode?'Zurück zum Charakterdesign':'Nachtmodus einschalten';
 }
 const root = document.documentElement;
 let accent = '#8aa6ff';
 let bg = '#0b1019';
 let sidebar = null;
 let card = null;
 let border = null;

 if(typeof charObjOrColor === 'string'){
  accent = charObjOrColor;
 } else if(charObjOrColor && typeof charObjOrColor === 'object'){
  accent = charObjOrColor.color || charObjOrColor.accent || '#8aa6ff';
  bg = charObjOrColor.bgColor || '#0b1019';
  sidebar = charObjOrColor.sidebarColor || null;
  card = charObjOrColor.cardColor || null;
  border = charObjOrColor.borderColor || null;
 }

 const desk=THEME_PRESETS[0];
 // Map only the previous untouched defaults. Explicit dark presets have their own card colors.
 if(bg==='#0b1019' && !sidebar && !card && !border && accent==='#8aa6ff'){
  bg=desk.bg;
  accent=desk.accent;
 }
 const brightness=color=>hexToRgb(color).reduce((sum,v,i)=>sum+v*[.299,.587,.114][i],0);
 const light=brightness(bg)>155;
 root.classList.toggle('paper',light && !nightMode);
 if(light){
  sidebar ||= desk.sidebar;
  card ||= desk.card;
  border ||= desk.border;
  if(brightness(accent)>135)accent=mixColors(accent,'#112218',.47);
 }
 root.style.setProperty('--on-accent',brightness(accent)>145?'#101924':'#fff');
 if(!sidebar) sidebar = mixColors(bg, '#ffffff', 0.04);
 if(!card) card = mixColors(bg, '#ffffff', 0.08);
 if(!border) border = mixColors(bg, '#ffffff', 0.22);
 const cardHi = mixColors(card, light?'#554824':'#ffffff', light?.06:.08);
 const topbar = mixColors(bg, '#ffffff', 0.05);
 const inputBg = mixColors(bg, '#ffffff', 0.03);

 root.style.setProperty('--accent', accent);
 const rgb = hexToRgb(accent);
 root.style.setProperty('--accent-dim', `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.15)`);
 root.style.setProperty('--bg', bg);
 root.style.setProperty('--sidebar', sidebar);
 root.style.setProperty('--topbar', topbar);
 root.style.setProperty('--card', card);
 root.style.setProperty('--card-hi', cardHi);
 root.style.setProperty('--input-bg', inputBg);
 root.style.setProperty('--border', border);
 const themeMeta=document.querySelector('meta[name="theme-color"]');
 if(themeMeta)themeMeta.setAttribute('content',nightMode?'#101010':bg);
}
function compressImage(file, maxDimension = 1600, quality = 0.82){
 return new Promise((resolve, reject) => {
  if(!file || !file.type.startsWith('image/')) return reject(new Error('Keine gültige Bilddatei.'));
  const reader = new FileReader();
  reader.onload = ev => {
   const img = new Image();
   img.onload = () => {
    let w = img.width, h = img.height;
    if(w > maxDimension || h > maxDimension){
     if(w > h){ h = Math.round((h * maxDimension) / w); w = maxDimension; }
     else { w = Math.round((w * maxDimension) / h); h = maxDimension; }
    }
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    resolve(canvas.toDataURL('image/jpeg', quality));
   };
   img.onerror = () => reject(new Error('Bild konnte nicht verarbeitet werden.'));
   img.src = ev.target.result;
  };
  reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
  reader.readAsDataURL(file);
 });
}
function defaultSnippetsForChar(charId, authorName){
 const name = authorName || '[NAME]';
 return [
  {
   id: uid('snip'),
   charId,
   title: 'Antragsvorlage – Weiterer Besitz / Beschlagnahmung',
   body: `**Antragsvorlage**\n\nSehr geehrte Judiciary,\n\naufgrund des Verdachts auf weiteren Besitz von [GEGENSTAENDE] beantragt das SAPD die Durchsuchung von [DURCHSUCHUNGSZIEL].\n\nBegründung:\n\n[SUSPECT] wurde mit [GEGENSTAND] am [DATUM] aufgegriffen.\n\nVerstoß gegen [PARAGRAPH]\n\n[TICKETNUMMER]\n\nBest wishes,\n\n[NAME]`
  },
  {
   id: uid('snip'),
   charId,
   title: 'Antragsvorlage – Zeugensichtung & Gegenüberstellung',
   body: `### Sichtung einer Straftat durch bestätigte, glaubwürdige Zeugen\n**Suspect **wurde bei **Begehen **der **Straftat **von einem **Zeugen beobachtet**, welcher die Person sicher identifizieren kann. (Gegenüberstellung)\n\n**Antragsvorlage**\n\nSehr geehrte Judiciary,\n\naufgrund des Verdachts auf weiteren Besitz von [GEGENSTAENDE] beantragt das SAPD die Durchsuchung von [DURCHSUCHUNGSZIEL].\n\nBegründung:\n\n[SUSPECT] wurde beim Begehen der Straftat [PARAGRAPH] von [ZEUGE] in [TATORT] beobachtet und konnte in der Gegenüberstellung eindeutig als der genannte Tatverdächtige identifiziert werden.\n\nBest wishes,\n\n[NAME]`
  },
  {
   id: uid('snip'),
   charId,
   title: 'Antragsvorlage – Kausalkette (3 Straftaten in 4 Wochen)',
   body: `### Kausalkette\n**Suspect **hat in den **letzten 4 Wochen mindestens 3 Straftaten** (Waffenbesitz ohne Lizenz, Besitz von Betäubungsmitteln, Besitz von Hehlerware) begangen.\n\n**Antragsvorlage**\n\nSehr geehrte Judiciary,\n\naufgrund des Verdachts auf weiteren Besitz von [GEGENSTAENDE] beantragt das SAPD die Durchsuchung von [DURCHSUCHUNGSZIEL].\n\nBegründung:\n\n[TICKETNUMMER]\n\nBest wishes,\n\n[NAME]`
  },
  {
   id: uid('snip'),
   charId,
   title: 'Antragsvorlage – Beweismittelsicherung',
   body: `### Beweismittelsicherung\n**Hinweis zu ****[INDIZIEN]****:** Die aufgelisteten Indizien müssen insgesamt für den bearbeitenden Richter nachvollziehbar mit der vorgeworfenen Straftat in Verbindung stehen.\n\n**Antragsvorlage**\n\nSehr geehrte Judiciary,\n\naufgrund des Verdachts auf Besitz von [GEGENSTAENDE] beantragt das SAPD die Durchsuchung von [DURCHSUCHUNGSZIEL] zur Sicherung von Beweismitteln, die zur weiteren Strafverfolgung oder einem forensischen Abgleich notwendig sind.\n\nBegründung:\n\nEs liegen ausreichend Indizien vor: [INDIZIEN], dass [SUSPECT] an einer Straftat unter Verwendung von [GEGENSTAND] / an der Entwendung von [GEGENSTAND] am [DATUM] teilgenommen hat.\n\nVerstoß gegen [PARAGRAPH]\n\n[AZ]\n\nBest wishes,\n\n[NAME]`
  },
  {
     id: uid('snip'),
     charId,
     title: 'Antragsvorlage – Ausbau illegaler Fahrzeugveränderungen',
    body: `Greetings,\n\naufgrund des Verdachts auf illegales Tuning beantragt das SAPD den Ausbau potenziell gefundener illegaler Veränderungen aus dem Fahrzeug [FAHRZEUG] mit dem Kennzeichen [KENNZEICHEN] von [SUSPECT].\n\nBegründung:\n\n[SACHVERHALT]\n\nWeitere Details können dem entsprechenden Eintrag in der Akte "[SAMMELAKTE]" entnommen werden.\n\nVorwurf:\nVerstoß gegen [PARAGRAPH]\n\nBest regards,\n\n[NAME]`
    }
   ];
  }
const defaultData = () => ({
 version: VERSION,
 schemaVersion: SCHEMA_VERSION,
 characters: [],
 boards: [],
 interviews: [],
 leases: [],
 notes: [],
 timeline: [],
 tasks: [],
  snippets: [],
  minigolf: [],
  evidence: [],
  evidenceReports: [],
  weapons: [],
  inventory: [],
  finances: [],
  medics: [],
  entities: [],
  relationships: []
});
const REQUIRED_COLLECTIONS = ['characters','boards','interviews','leases','notes','timeline','tasks','snippets','minigolf'];
const OPTIONAL_COLLECTIONS = ['minigolf','evidence','evidenceReports','weapons','inventory','finances','medics'];
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
function validEntity(entity){
 return isRecord(entity)
  && typeof entity.id === 'string' && entity.id.length > 0
  && ENTITY_TYPES.includes(entity.type)
  && (entity.charId === null || typeof entity.charId === 'string')
  && typeof entity.createdAt === 'string'
  && typeof entity.updatedAt === 'string'
  && isRecord(entity.fields);
}
function validRelationship(relationship){
 return isRecord(relationship)
  && typeof relationship.id === 'string' && relationship.id.length > 0
  && typeof relationship.sourceId === 'string' && relationship.sourceId.length > 0
  && typeof relationship.targetId === 'string' && relationship.targetId.length > 0
  && typeof relationship.type === 'string' && relationship.type.length > 0
  && (relationship.description === undefined || typeof relationship.description === 'string')
  && typeof relationship.createdAt === 'string';
}
const LEGACY_ENTITY_TYPES={boards:'board',interviews:'event',leases:'vehicle',notes:'note',timeline:'event',tasks:'task',snippets:'note',evidence:'evidence',evidenceReports:'evidence',weapons:'evidence',inventory:'evidence',finances:'event',minigolf:'event'};
const LEGACY_SEARCH_FIELDS={
 boards:['name'],interviews:['subject','caseNumber','location','participants','notes'],leases:['vehicle','plate'],
 notes:['title','body'],timeline:['title','category','caseNumber','details'],tasks:['title','details','due'],
 snippets:['title','body'],evidence:['caseId','weaponType','serialNumber','suspect','notes'],
 evidenceReports:['caseId1','caseId2','result','reportId'],weapons:['weaponType','serialNumber','suspect','notes'],inventory:['name'],finances:['description','type','date'],minigolf:['course']
};
function legacyFields(collection,record){
 const fields={legacyCollection:collection,legacyId:record.id};
 for(const key of LEGACY_SEARCH_FIELDS[collection]||[]){
  const value=record[key];
  if(typeof value==='string'||typeof value==='number')fields[key]=value;
 }
 if(collection==='tasks')fields.done=Boolean(record.done);
 if(collection==='inventory'){fields.quantity=record.quantity;fields.price=record.price}
 return fields;
}
function syncLegacyEntities(data){
 if(!Array.isArray(data.entities))data.entities=[];
 if(!Array.isArray(data.relationships))data.relationships=[];
 const sources=new Map();
 for(const [collection,type] of Object.entries(LEGACY_ENTITY_TYPES)){
  for(const record of Array.isArray(data[collection])?data[collection]:[]){
   if(typeof record?.id!=='string')continue;
   sources.set(`${collection}:${record.id}`,{collection,type,record});
  }
 }
 const bySource=new Map();
 for(const entity of data.entities){
  const key=`${entity.fields?.legacyCollection}:${entity.fields?.legacyId}`;
  if(entity.fields?.legacyCollection&&entity.fields?.legacyId&&sources.has(key)&&!bySource.has(key))bySource.set(key,entity);
 }
 for(const [key,{collection,type,record}] of sources){
  const fields={legacyCollection:collection,legacyId:record.id},existing=bySource.get(key);
  if(existing){
   const changed=existing.charId!==(record.charId||null);
   existing.fields=fields;
   existing.charId=record.charId||null;
   if(changed){const sourceTime=Date.parse(record.updatedAt||'');existing.updatedAt=Number.isFinite(sourceTime)&&sourceTime>Date.parse(existing.updatedAt)?new Date(sourceTime).toISOString():new Date().toISOString()}
  }else{
   const createdAt=record.createdAt||record.updatedAt||new Date().toISOString();
   data.entities.push({id:uid('entity'),type,charId:record.charId||null,createdAt,updatedAt:record.updatedAt||createdAt,fields});
  }
 }
 const removedIds=new Set(data.entities.filter(entity=>entity.fields?.legacyCollection&&entity.fields?.legacyId&&!sources.has(`${entity.fields.legacyCollection}:${entity.fields.legacyId}`)).map(entity=>entity.id));
 if(removedIds.size){
  data.entities=data.entities.filter(entity=>!removedIds.has(entity.id));
  data.relationships=data.relationships.filter(relationship=>!removedIds.has(relationship.sourceId)&&!removedIds.has(relationship.targetId));
 }
}
function validDashboard(c){
 const strings=value=>Array.isArray(value)&&value.every(item=>typeof item==='string');
 const widgets=c.dashboardWidgets;
 return (widgets===undefined||(strings(widgets)&&new Set(widgets).size===widgets.length))
  && (c.dashboardWidgetSizes===undefined||(isRecord(c.dashboardWidgetSizes)&&Object.values(c.dashboardWidgetSizes).every(size=>['normal','compact','large'].includes(size))))
  && (c.dashboardNote===undefined||typeof c.dashboardNote==='string')
  && [c.favoriteModules,c.favoriteRecords].every(value=>value===undefined||strings(value))
  && (c.quickLinks===undefined||(Array.isArray(c.quickLinks)&&c.quickLinks.every(link=>isRecord(link)&&['id','page','label'].every(key=>typeof link[key]==='string'))));
}
function uniqueRecordIds(records){
 if(!Array.isArray(records))return false;
 const ids=new Set();
 for(const record of records){
  if(!isRecord(record)||typeof record.id!=='string'||ids.has(record.id))return false;
  ids.add(record.id);
 }
 return true;
}
// Only user-defined values and explicitly confirmed map points are persistent.
function validRecipes(recipes){
 return recipes===undefined||Array.isArray(recipes)&&recipes.every(recipe=>
  isRecord(recipe)&&typeof recipe.itemName==='string'&&recipe.itemName.trim()&&
  Array.isArray(recipe.neededItems)&&recipe.neededItems.length>0&&recipe.neededItems.every(row=>
   isRecord(row)&&typeof row.name==='string'&&row.name.trim()&&Number.isFinite(row.amount)&&row.amount>0));
}
function validStateVSettings({statevPlans, statevLocations}){
 if(statevLocations!==undefined&&(!isRecord(statevLocations)||!Object.entries(statevLocations).every(([key,p])=>
  /^(factory|building):[a-zA-Z0-9_-]+$/.test(key)&&isRecord(p)&&[p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1))))return false;
 if(statevPlans===undefined)return true;
 return uniqueRecordIds(statevPlans)&&statevPlans.every(plan=>/^[a-zA-Z0-9_-]+$/.test(plan.id)&&
  Array.isArray(plan.items)&&plan.items.every(row=>isRecord(row)&&typeof row.item==='string'&&row.item.trim()&&
   Number.isSafeInteger(row.minimum)&&row.minimum>=0&&(row.price===null||Number.isFinite(row.price)&&row.price>=0))&&
  new Set(plan.items.map(row=>row.item)).size===plan.items.length&&validRecipes(plan.recipes));
}
function validImport(v){
 if(!isRecord(v)||v.version!==VERSION
  ||(v.schemaVersion!==undefined&&(!Number.isInteger(v.schemaVersion)||v.schemaVersion<1||v.schemaVersion>SCHEMA_VERSION))
  ||!REQUIRED_COLLECTIONS.filter(k=>k!=='minigolf').every(k=>Array.isArray(v[k]))
  ||!OPTIONAL_COLLECTIONS.every(k=>v[k]===undefined||Array.isArray(v[k]))
  ||!Array.isArray(v.characters)
  ||!v.characters.every(c=>typeof c?.id==='string'&&typeof c?.name==='string'&&validDashboard(c)&&validStateVSettings(c)&&(c.hiddenTools===undefined||(Array.isArray(c.hiddenTools)&&c.hiddenTools.every(t=>typeof t==='string'))))
  ||new Set(v.characters.map(c=>c.id)).size!==v.characters.length
  ||Object.keys(LEGACY_ENTITY_TYPES).some(key=>v[key]!==undefined&&(!uniqueRecordIds(v[key])||!v[key].every(record=>v.characters.some(c=>c.id===record.charId))))
  ||!v.leases.every(lease=>lease.payments===undefined||(Array.isArray(lease.payments)&&lease.payments.every(isRecord)))
  ||!v.boards.every(b=>Array.isArray(b?.nodes)&&Array.isArray(b?.edges))
  ||(v.entities!==undefined&&(!Array.isArray(v.entities)||!v.entities.every(validEntity)))
  ||(v.relationships!==undefined&&(!Array.isArray(v.relationships)||!v.relationships.every(validRelationship)))
  ||(v.entities||[]).some(entity=>entity.charId!==null&&!v.characters.some(character=>character.id===entity.charId))
  ||(v.inventory&&!v.inventory.every(i=>typeof i?.id==='string'&&typeof i.charId==='string'&&typeof i.name==='string'&&Number.isInteger(i.quantity)&&i.quantity>=0&&i.quantity<=100000&&Number.isFinite(i.price)&&i.price>=0&&i.price<=1000000&&Math.abs(i.price*100-Math.round(i.price*100))<0.000001))
  ||(v.weapons&&!v.weapons.every(w=>typeof w?.id==='string'&&typeof w.charId==='string'&&typeof w.weaponType==='string'&&typeof w.serialNumber==='string'&&typeof w.notes==='string'&&(w.suspect===undefined||typeof w.suspect==='string')))
  ||(v.weapons||[]).some(w=>!v.characters.some(character=>character.id===w.charId))
  ||(v.medics&&!v.medics.every(patient=>typeof patient?.id==='string'&&typeof patient.charId==='string'&&v.characters.some(character=>character.id===patient.charId)&&['firstName','lastName','privateSince','birthday','bloodType','allergies','notes'].every(key=>typeof patient[key]==='string')&&(patient.nextCheckup===undefined||typeof patient.nextCheckup==='string')&&typeof patient.marked==='boolean'&&['','A+','A-','B+','B-','AB+','AB-','0+','0-'].includes(patient.bloodType)))
  ||(v.finances&&!v.finances.every(i=>typeof i?.id==='string'&&typeof i.charId==='string'&&typeof i.description==='string'&&['income','expense'].includes(i.type)&&Number.isFinite(i.amount)&&i.amount>=0.01&&i.amount<=1000000&&Math.abs(i.amount*100-Math.round(i.amount*100))<0.000001&&typeof i.date==='string')))return false;
 const ids=[...(v.entities||[]),...(v.relationships||[])].map(item=>item.id);
 const entityIds=new Set((v.entities||[]).map(entity=>entity.id));
 return new Set(ids).size===ids.length
  &&(v.relationships||[]).every(relationship=>entityIds.has(relationship.sourceId)&&entityIds.has(relationship.targetId));
}
function migrateData(data){
 const migrated={...data};
 let version=migrated.schemaVersion??1;
 while(version<SCHEMA_VERSION){
  if(version===1){
   migrated.entities=Array.isArray(migrated.entities)?migrated.entities:[];
   migrated.relationships=Array.isArray(migrated.relationships)?migrated.relationships:[];
   version=2;
   migrated.schemaVersion=version;
  }else if(version===2){
   syncLegacyEntities(migrated);
   version=3;
   migrated.schemaVersion=version;
  }else if(version===3){
   for(const item of migrated.entities||[])if(item.fields?.legacyCollection&&item.fields?.legacyId)item.fields={legacyCollection:item.fields.legacyCollection,legacyId:item.fields.legacyId};
   version=4;
   migrated.schemaVersion=version;
  }else throw new Error(`Nicht unterstützte Speicherversion: ${version}`);
 }
 migrated.schemaVersion=SCHEMA_VERSION;
 for(const key of ['contacts','duties','plates','radio'])delete migrated[key];
 for(const key of OPTIONAL_COLLECTIONS)if(!Array.isArray(migrated[key]))migrated[key]=[];
 syncLegacyEntities(migrated);
 return migrated;
}
function normalizeData(data){return migrateData(data)}
let persistenceBlocked=false;
let lastStored=null,unsaved=false,stale=false;
function storageStatus(message='',pending=false){
 const warning=$('#storage-warning');
 if(warning){warning.hidden=!message;warning.textContent=message}
 for(const indicator of document.querySelectorAll?.('[data-storage-status]')||[]){
  indicator.textContent=message?'Speicher prüfen':pending?'Speichert …':'Lokal gespeichert';
 }
}
function markStale(){
 stale=true;
 window.RPDeskIntegration?.changed();
 storageStatus('In einem anderen Tab wurden Daten geändert. Speichern ist hier pausiert. Sichere eigene Änderungen per Backup und lade diesen Tab neu.');
}
window.addEventListener?.('storage',event=>{
 if(event.key===STORAGE_KEY||event.key===null){
  try{if(localStorage.getItem(STORAGE_KEY)!==lastStored)markStale()}catch{markStale()}
 }
});
let saveTimer=null,pendingWrites=0;
function scheduleSave(){
 if(stale||persistenceBlocked){unsaved=true;return}
 clearTimeout(saveTimer);
 if(saveTimer===null)storageStatus('',true);
 saveTimer=setTimeout(flushSave,350);
}
function flushSave(){
 if(saveTimer!==null)persist();
}
window.addEventListener?.('pagehide',flushSave);
document.addEventListener?.('visibilitychange',()=>{if(document.hidden)flushSave()});
window.addEventListener?.('beforeunload',event=>{
 flushSave();
 if(unsaved||pendingWrites){event.preventDefault();event.returnValue=true}
});
function load(){
 let raw;
 try{raw=localStorage.getItem(STORAGE_KEY);lastStored=raw}catch(error){persistenceBlocked=true;console.warn('Lokaler Speicher konnte nicht gelesen werden',error);return defaultData()}
 if(raw===null)return defaultData();
 let data;
 try{data=JSON.parse(raw)}catch(error){persistenceBlocked=true;console.warn('Lokale Daten sind kein gültiges JSON und wurden beibehalten',error);return defaultData()}
 if(!validImport(data)){persistenceBlocked=true;console.warn('Lokale Daten haben ein unbekanntes Format und wurden beibehalten');return defaultData()}
 try{return migrateData(data)}catch(error){persistenceBlocked=true;console.warn('Lokale Daten konnten nicht migriert werden und wurden beibehalten',error);return defaultData()}
}
let db=load();
let ui={page:'dashboard',charId:db.characters[0]?.id||null,selection:{},search:{},taskFilter:'open',variables:{AZ:'',KZ:'',NAME:'',ORT:'',SUSPECT:'',DURCHSUCHUNGSZIEL:'',GEGENSTAND:'',PARAGRAPH:'',TICKETNUMMER:'',ZEUGE:'',TATORT:'',INDIZIEN:'',FAHRZEUG:'',KENNZEICHEN:'',SACHVERHALT:'',SAMMELAKTE:''},timeResult:null,boardZoom:1,boardPanX:0,boardPanY:0,pendingNodeImage:null};
// All writes, including imports and resets, share the same stale-snapshot check.
async function withStorageLock(commit){
 if(!navigator.locks?.request)throw new Error('Sicheres Speichern benötigt Web Locks. Bitte HTTPS oder localhost verwenden.');
 pendingWrites++;
 try{return await navigator.locks.request(STORAGE_KEY,async()=>commit())}
 finally{pendingWrites--}
}
// Only call inside the exclusive lock. Re-read storage after waiting for other tabs.
function writeSnapshot(data){
 const serialized=JSON.stringify(data);
 if(stale||localStorage.getItem(STORAGE_KEY)!==lastStored){
  markStale();
  throw new Error('Daten in anderem Tab geändert. Bitte neu laden.');
 }
 if(lastStored!==serialized)localStorage.setItem(STORAGE_KEY,serialized);
 lastStored=serialized;
 unsaved=false;
 storageStatus();
 window.RPDeskIntegration?.changed();
}
async function persist(){
 clearTimeout(saveTimer);saveTimer=null;
 if(persistenceBlocked){unsaved=true;storageStatus('Speichern blockiert. Prüfe den lokalen Speicher oder importiere ein gültiges Backup.');toast('Speichern blockiert: Unbekannte oder beschädigte vorhandene Daten wurden geschützt. Importiere ein Backup oder setze die Daten nach Prüfung bewusst zurück.',true);return false}
 try{
  syncLegacyEntities(db);
  await withStorageLock(()=>writeSnapshot(db));
  return true;
 }catch(error){
  unsaved=true;
  if(!stale)storageStatus(!navigator.locks?.request?error.message:'Nicht gespeichert. Prüfe den Browser-Speicher und exportiere ein Backup.');
  return false;
 }
}
function toast(message,error=false){const target=$('#toasts');const item=document.createElement('div');item.className='toast'+(error?' error':'');item.textContent=message;target.append(item);setTimeout(()=>item.remove(),3800)}
const char = () => db.characters.find(c=>c.id===ui.charId)||db.characters[0]||null;
const toolVisible = page => CATEGORIES[0].items.some(([id])=>id===page)||!char()?.hiddenTools?.includes(page);
const scoped = name => db[name].filter(x=>x.charId===char()?.id);
const collectionItem=(name,itemId)=>db[name].find(x=>x.id===itemId && x.charId===char()?.id);
function entity(idValue){return db.entities.find(item=>item.id===idValue)||null}
function entityForLegacy(collection,itemId){return db.entities.find(item=>item.fields?.legacyCollection===collection&&item.fields?.legacyId===itemId)||null}
function entityFields(item,index){
 const collection=item?.fields?.legacyCollection,legacyId=item?.fields?.legacyId;
 if(collection&&legacyId&&Array.isArray(db[collection])){
  if(index&&!index.has(collection))index.set(collection,new Map(db[collection].map(record=>[record.id,record])));
  const source=index?index.get(collection).get(legacyId):db[collection].find(record=>record.id===legacyId);
  if(source)return legacyFields(collection,source);
 }
 return item?.fields||{};
}
function entityLabel(item){return labelFromFields(item,entityFields(item))}
function labelFromFields(item,f){
 return f.title||f.name||f.subject||f.caseNumber||f.plate||f.caseId||f.vehicle||f.description||f.course||item?.type||'Datensatz';
}
function entityDescription(item){
 const f=entityFields(item);
 return f.description||f.details||f.notes||f.body||f.plate||f.caseNumber||'';
}
function visibleEntity(item,characterId=char()?.id){
 return item&&(item.charId===null||item.charId===characterId);
}
function createEntity(type,characterId,fields={}){
 if(!ENTITY_TYPES.includes(type)||!(characterId===null||db.characters.some(item=>item.id===characterId))||!isRecord(fields))throw new Error('Ungültiger Datensatz.');
 const now=new Date().toISOString();
 const item={id:uid('entity'),type,charId:characterId,createdAt:now,updatedAt:now,fields:{...fields}};
 db.entities.push(item);
 return item;
}
function updateEntity(entityId,fields){
 const item=entity(entityId);
 if(!item||!visibleEntity(item)||!isRecord(fields))throw new Error('Datensatz nicht gefunden oder nicht bearbeitbar.');
 if(item.fields.legacyCollection)throw new Error('Dieser Datensatz wird vom bestehenden Modul verwaltet.');
 item.fields={...item.fields,...fields};
 item.updatedAt=new Date().toISOString();
 return item;
}
function linkEntities(sourceId,targetId,type,description=''){
 const source=entity(sourceId),target=entity(targetId),label=String(type||'').trim();
 if(!source||!target||!visibleEntity(source)||!visibleEntity(target)||!label||source.id===target.id)throw new Error('Ungültige Verknüpfung.');
 if(source.charId&&target.charId&&source.charId!==target.charId)throw new Error('Datensätze unterschiedlicher Charaktere können nicht verknüpft werden.');
 const samePair=db.relationships.find(item=>(item.sourceId===sourceId&&item.targetId===targetId||item.sourceId===targetId&&item.targetId===sourceId)&&item.type===label);
 if(samePair)return samePair;
 const relationship={id:uid('relationship'),sourceId,targetId,type:label,description:String(description||'').trim(),createdAt:new Date().toISOString()};
 db.relationships.push(relationship);
 return relationship;
}
function unlinkRelationship(relationshipId){
 const before=db.relationships.length;
 db.relationships=db.relationships.filter(item=>item.id!==relationshipId);
 return before!==db.relationships.length;
}
function relatedEntities(entityId){
 return db.relationships.filter(item=>item.sourceId===entityId||item.targetId===entityId).map(relationship=>{
  const other=entity(relationship.sourceId===entityId?relationship.targetId:relationship.sourceId);
  return other?{relationship,entity:other}:null;
 }).filter(Boolean);
}
function searchEntities(query,{type='',characterId=char()?.id,allCharacters=false}={}){
 const terms=String(query||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/\s+/).filter(Boolean);
 if(!terms.length)return [];
 const clean=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const compact=value=>clean(value).replace(/[\s-]/g,'');
 const index=new Map();
 return db.entities.map(item=>{
  if(item.type==='location'&&item.fields?.expiresAt&&item.fields.expiresAt<=Date.now())return null;
  if((type&&item.type!==type)||(!allCharacters&&!visibleEntity(item,characterId)))return null;
  const fields=entityFields(item,index),values=[];const collect=value=>{if(typeof value==='string'||typeof value==='number')values.push(String(value));else if(Array.isArray(value))value.forEach(collect)};Object.values(fields).forEach(collect);
  const text=values.join(' '),normalized=clean(text),flat=compact(text);
  if(!terms.every(term=>normalized.includes(term)||flat.includes(compact(term))))return null;
  const label=clean(labelFromFields(item,fields));
  let score=0;
  for(const term of terms){
   if(label.startsWith(term))score+=8;
   else if(label.includes(term))score+=5;
   else if(flat.includes(compact(term)))score+=3;
   else score++;
  }
  return {entity:item,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||b.entity.updatedAt.localeCompare(a.entity.updatedAt)).map(result=>result.entity);
}
function sel(name){const entries=scoped(name);const existing=entries.find(e=>e.id===ui.selection[name]);if(existing)return existing;ui.selection[name]=entries[0]?.id||null;return entries[0]||null;}
function layoutBoardImages(){
 const svg=$('#board-svg');
 const b=sel('boards');
 if(!svg||!b)return;
 for(const node of b.nodes){
  if(!node.image)continue;
  const group=Array.from(svg.querySelectorAll('[data-node-id]')).find(item=>item.dataset.nodeId===node.id);
  if(!group)continue;
  const rects=group.querySelectorAll('rect'),image=group.querySelector('image'),texts=group.querySelectorAll('text');
  if(rects[0]){rects[0].setAttribute('width','230');rects[0].setAttribute('height','190')}
  if(image){image.setAttribute('x','8');image.setAttribute('y','8');image.setAttribute('width','214');image.setAttribute('height','132');image.setAttribute('tabindex','0');image.setAttribute('role','button');image.setAttribute('aria-label',`Bild vergrößern: ${node.label}`);image.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openImageViewer(node.image,node.label)}})}
  if(rects[1]){rects[1].setAttribute('x','12');rects[1].setAttribute('y','151');rects[1].setAttribute('height','28')}
  if(texts[0]){texts[0].setAttribute('x','25');texts[0].setAttribute('y','162')}
  if(texts[1]){texts[1].setAttribute('x','25');texts[1].setAttribute('y','181')}
 }
 for(const edge of b.edges){
  const from=b.nodes.find(node=>node.id===edge.from),to=b.nodes.find(node=>node.id===edge.to);
  const group=Array.from(svg.querySelectorAll('[data-edge-id]')).find(item=>item.dataset.edgeId===edge.id);
  const line=group?.querySelector('line'),text=group?.querySelector('text');
  if(!from||!to||!line||!text)continue;
  const ax=from.x+(from.image?115:90),ay=from.y+(from.image?95:27),bx=to.x+(to.image?115:90),by=to.y+(to.image?95:27);
  line.setAttribute('x1',ax);line.setAttribute('y1',ay);line.setAttribute('x2',bx);line.setAttribute('y2',by);
  text.setAttribute('x',(ax+bx)/2);text.setAttribute('y',(ay+by)/2-8);
 }
}
function openImageViewer(source,label){
 const dialog=$('#image-viewer'),image=$('#image-viewer-img');
 if(!dialog||!image)return;
 image.src=source;image.alt=label||'Pinnwand-Bild';
 $('#image-viewer-title').textContent=label||'Pinnwand-Bild';
 ui.viewerZoom=1;ui.viewerX=0;ui.viewerY=0;
 updateImageViewer();
 dialog.showModal();
}
function updateImageViewer(){
 const image=$('#image-viewer-img');
 if(!image)return;
 image.style.transform=`translate(${ui.viewerX||0}px,${ui.viewerY||0}px) scale(${ui.viewerZoom||1})`;
 $('#image-viewer-zoom').textContent=`${Math.round((ui.viewerZoom||1)*100)}%`;
}
function changeImageZoom(amount){
 ui.viewerZoom=Math.max(1,Math.min(5,Math.round(((ui.viewerZoom||1)+amount)*100)/100));
 if(ui.viewerZoom===1){ui.viewerX=0;ui.viewerY=0}
 updateImageViewer();
}
function copyText(txt){if(navigator.clipboard?.writeText&&location.protocol!=='file:'){navigator.clipboard.writeText(txt).then(()=>toast('In Zwischenablage kopiert.')).catch(()=>fallbackCopy(txt));}else fallbackCopy(txt)}
function fallbackCopy(text){const t=document.createElement('textarea');t.value=text;t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();try{if(!document.execCommand('copy'))throw Error('Kopieren nicht unterstützt');toast('In Zwischenablage kopiert.')}catch(e){toast('Kopieren nicht möglich – bitte HTTPS verwenden.',true)}t.remove()}
function download(filename,text,type='text/plain'){const blob=new Blob([text],{type});const url=URL.createObjectURL(blob);const anchor=document.createElement('a');anchor.href=url;anchor.download=filename;document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function dataField(collection,name,value,itemId){let it=collectionItem(collection,itemId);if(!it)return;it[name]=value;if(collection==='notes')it.updatedAt=new Date().toISOString();scheduleSave()}
function status(priority){return priority==='critical'?'<span class="badge badge-red">Kritisch</span>':priority==='high'?'<span class="badge badge-red">Hoch</span>':priority==='low'?'<span class="badge">Niedrig</span>':'<span class="badge badge-amber">Normal</span>'}
function val(f,key){return String(new FormData(f).get(key)||'').trim()}
function headlinePanel(text,right=''){return `<div class="panel-head"><h2>${text}</h2>${right}</div>`}
function listPane(name,items,labelFn,subtitleFn,addText,createForm,searchKey){let q=(ui.search[searchKey]||'').toLowerCase();const visible=items.filter(it=>JSON.stringify([labelFn(it),subtitleFn(it)]).toLowerCase().includes(q));return `<section class="panel list-pane">${headlinePanel(addText)}${createForm}<hr class="section-separator"><input class="search-field" type="search" data-search="${searchKey}" placeholder="Einträge suchen …" value="${esc(ui.search[searchKey]||'')}"><div class="entry-list">${visible.map(it=>`<button class="entry ${sel(name)?.id===it.id?'selected':''}" data-select="${name}" data-id="${esc(it.id)}"><strong>${esc(labelFn(it))}</strong><small>${esc(subtitleFn(it))}</small></button>`).join('')||empty('Keine passenden Einträge.')}</div></section>`;}
function renderDateTimeMeta(v){return formatDate(v,true)}
function badge(text,kind=''){return `<span class="badge ${kind?'badge-'+kind:''}">${esc(text)}</span>`}

async function replaceData(data){
 if(!validImport(data))throw new Error('Datenformat oder Speicherversion ist ungültig.');
 const normalized=normalizeData(JSON.parse(JSON.stringify(data)));
 if(!validImport(normalized))throw new Error('Backup enthält inkonsistente Daten.');
 // Do not touch the live object until the browser has accepted the replacement.
 const before=JSON.stringify(db);
 return withStorageLock(()=>{
  if(JSON.stringify(db)!==before)throw new Error('Daten wurden inzwischen geändert. Bitte erneut versuchen.');
  writeSnapshot(normalized);
  clearTimeout(saveTimer);saveTimer=null;
  for(const key of Object.keys(db))delete db[key];
  Object.assign(db,normalized);
  persistenceBlocked=false;
  // Imported character IDs may be identical to those from a previous data set.
  window.RPDeskIntegration?.stop();
  return db;
 });
}
// No access to raw storage from the integration transport.
function integrationProblem(){
 if(stale)return 'conflict';
 if(persistenceBlocked||unsaved)return 'save_failed';
 if(saveTimer!==null||pendingWrites)return 'conflict';
 return null;
}
async function saveMarker(title,guard){
 const problem=integrationProblem();
 if(problem)return problem;
 try{
  return await withStorageLock(()=>{
   if(pendingWrites!==1||saveTimer!==null||stale||unsaved||persistenceBlocked)return 'conflict';
   const denied=guard();
   if(denied)return denied;
   const event={id:uid('event'),charId:char().id,title,at:datetimeLocal(),category:'Einsatz',caseNumber:'',details:''};
   if(db.timeline.some(item=>item.id===event.id))return 'conflict';
   // Keep the live collections untouched until the storage write succeeds.
   const next={...db,timeline:[...db.timeline,event],entities:structuredClone(db.entities)};
   syncLegacyEntities(next);
   writeSnapshot(next);
   db.timeline=next.timeline;
   db.entities=next.entities;
   db.relationships=next.relationships;
   return null;
  });
 }catch{return stale?'conflict':'save_failed'}
}
return {integrationProblem,saveMarker,CATEGORIES,TITLES,ROLE_PRESETS,roleTools,ICONS,ico,$,esc,id,today,datetimeLocal,formatDate,fmtMoney,empty,field,textareaField,btn,head,uid,THEME_PRESETS,toggleNight,hexToRgb,rgbToHex,mixColors,applyTheme,compressImage,defaultSnippetsForChar,defaultData,SCHEMA_VERSION,ENTITY_TYPES,REQUIRED_COLLECTIONS,OPTIONAL_COLLECTIONS,validImport,normalizeData,load,db,ui,persist,scheduleSave,flushSave,toast,char,toolVisible,scoped,collectionItem,entity,entityForLegacy,entityFields,entityLabel,entityDescription,visibleEntity,createEntity,updateEntity,linkEntities,unlinkRelationship,relatedEntities,searchEntities,sel,layoutBoardImages,openImageViewer,updateImageViewer,changeImageZoom,copyText,fallbackCopy,download,dataField,status,val,headlinePanel,listPane,renderDateTimeMeta,badge,replaceData};
})();
