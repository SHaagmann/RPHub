const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function app(initialData) {
 const listeners = {};
 const elements = {};
 const storage = {};
 const downloads=[];
 if(initialData)storage['rp-desk-data-v1']=typeof initialData==='string'?initialData:JSON.stringify(initialData);
 function element(selector) {
  if(!elements[selector])elements[selector]={
   innerHTML:'',textContent:'',value:'',dataset:{},style:{setProperty(){},getPropertyValue(){return String()}},
   classList:{add(){},remove(){},toggle(){}},addEventListener(type,fn){this[type]=fn},
   append(){},remove(){},click(){},querySelector(selector){return element(selector)},setAttribute(){},focus(){},showModal(){this.open=true},close(){this.open=false}
  };
  return elements[selector];
 }
 const document = {
  querySelector:element,querySelectorAll(selector){if(selector==='#global-search-results [data-open-entity]')return [...(element('#global-search-results').innerHTML.matchAll(/data-open-entity="([^"]+)"/g))].map((match)=>({dataset:{openEntity:match[1]},classList:{toggle(){}},setAttribute(){}}));return []},
  createElement(){return element('created')},
  addEventListener(type,fn){listeners[type]=fn},
  documentElement:element('root'),body:{appendChild(){}}
 };
 const window = {scrollTo(){}};
 const context = vm.createContext({
  window,document,localStorage:{getItem:key=>storage[key]||null,setItem:(key,value)=>{storage[key]=value}},
  FormData:class {constructor(form){this.values=form.values} get(key){return this.values[key]??null} has(key){return Object.prototype.hasOwnProperty.call(this.values,key)}},
  confirm:()=>true,console:{warn(){}},setTimeout(){},clearTimeout(){},navigator:{locks:{request:(_,commit)=>commit()}},location:{protocol:'file:'},Intl,Date,Math,JSON,Number,String,Set,Map,Blob:globalThis.Blob,
  URL:{createObjectURL(blob){downloads.push(blob);return`blob:test-${downloads.length}`},revokeObjectURL(){}}
 });
 for(const file of ['js/core.js','js/pages/dashboard.js','js/pages/changelog.js','js/pages/investigations.js','js/pages/workspace.js','js/pages/leisure.js','js/pages/records.js','js/pages/map-engine.js','js/pages/map.js','app.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
 }
 function submit(kind,values,id,attrs={}) {
  const form={dataset:{form:kind,...(id?{id}:{}),...attrs},values,closest:()=>form};
  listeners.submit({target:form,preventDefault(){}});
 }
 function click(selector,dataset) {
  const target={dataset,closest(query){return query===selector?this:null}};
  return listeners.click({target});
 }
 function change(id,value) {
  listeners.change({target:{id,value,matches:()=>false}});
 }
 function changeEvidenceWeapon(id,value) {
  listeners.change({target:{value,dataset:{evidenceWeapon:id},matches:query=>query==='[data-evidence-weapon]'}});
 }
 function visibility(page,checked) {
  listeners.change({target:{dataset:{toolVisibility:page},checked,matches:query=>query==='[data-tool-visibility]'}});
 }
 function rolePreview(value){
  const preview={textContent:''},form={querySelector:()=>preview};
  listeners.change({target:{value,matches:query=>query==='[data-role-preset]',closest:()=>form}});
  return preview.textContent;
 }
 function input(selector,value){
  const target=element(selector);target.value=value;target.matches=query=>query===selector;target.selectionStart=String(value).length;
  listeners.input({target});
 }
 function inputEvidenceReport(value){
  const preview={innerHTML:''},form={querySelector:selector=>selector==='[data-evidence-report-preview]'?preview:null};
  const target={value,matches:query=>query==='[data-evidence-report-text]',closest:selector=>selector==='form'?form:null};
  listeners.input({target});
  return preview.innerHTML;
 }
 function keydown(event){listeners.keydown({...event,preventDefault:event.preventDefault||function(){}})}
 return {rp:window.RPDesk,pages:window.RPDeskPages,submit,click,change,changeEvidenceWeapon,visibility,rolePreview,input,inputEvidenceReport,keydown,elements,storage,downloads};
}

test('Patientenliste speichert Geburtstage und ist nach Charakter getrennt',()=>{
 const a=app();
 a.submit('character-create',{name:'Medic'});
 const first=a.rp.char().id, birthday=`1990-${a.rp.today().slice(5)}`;
 const nextCheckup=a.rp.today();
 a.submit('medic-save',{firstName:'Alex',lastName:'Muster',birthday,privateSince:'2025-01-01',nextCheckup,bloodType:'A+',allergies:'Laktose',notes:'Notiz',marked:'on'});
 const patient=a.rp.db.medics[0];
 a.click('[data-nav]',{nav:'medics'});
 assert.match(a.elements['#content'].innerHTML,/Heute[\s\S]*Alex Muster/);
 assert.match(a.elements['#content'].innerHTML,/Laktose/);
 assert.match(a.elements['#content'].innerHTML,/Nachkontrolle/);
 assert.match(a.elements['#content'].innerHTML,/NACHKONTROLLEN[\s\S]*Alex Muster[\s\S]*heute/);
 assert.match(a.elements['#content'].innerHTML,/medic-marked/);
 a.submit('medic-save',{firstName:'Alex',lastName:'Muster',birthday:'1990-01-01',nextCheckup:'',bloodType:'0-',allergies:'keine'},patient.id);
 assert.equal(patient.bloodType,'0-');
 assert.equal(patient.nextCheckup,'');
 assert.equal(patient.marked,false);
 assert.equal(a.rp.validImport(JSON.parse(a.storage['rp-desk-data-v1'])),true);
 const broken=JSON.parse(a.storage['rp-desk-data-v1']);broken.medics[0].lastName=null;
 assert.equal(a.rp.validImport(broken),false);
 a.elements['#backup-module-select']={value:'medics'};
 a.click('[data-action]',{action:'export-module'});
 assert.equal(a.downloads.length,1);
 a.submit('character-create',{name:'Andere'});
 assert.equal(a.rp.scoped('medics').length,0);
 a.change('character-select',first);
 assert.equal(a.rp.scoped('medics').length,1);
 assert.equal(JSON.parse(a.storage['rp-desk-data-v1']).medics.length,1);
 a.click('[data-action]',{action:'delete-medic',id:patient.id});
 assert.equal(a.rp.db.medics.length,0);
});

test('Changelog ist ohne Charakter erreichbar und zeigt die aktuelle Version',()=>{
 const a=app();
 assert.match(a.elements['#navigation'].innerHTML,/data-nav="changelog"/);
 const version=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').match(/app\.js\?v=(\d+\.\d+)/)[1];
 assert.equal(a.elements['#app-version'].textContent,'v'+version);
 a.click('[data-nav]',{nav:'changelog'});
 assert.equal(a.elements['#content'].innerHTML.match(/<h2>Version ([\d.]+)<\/h2>/)[1],version);
 assert.match(a.elements['#content'].innerHTML,/Version 2\.1/);
 assert.match(a.elements['#content'].innerHTML,/Version 2\.0/);
 assert.match(a.elements['#content'].innerHTML,/Changelog-Reiter sowie ein Release-Befehl/);
 assert.match(a.elements['#content'].innerHTML,/Version 1\.1/);
});

test('Lager, Rechner und Finanzen sind bearbeitbar und nach Charakter getrennt',()=>{
 const a=app();
 a.submit('character-create',{name:'Racer',color:'#8aa6ff'});
 const first=a.rp.char().id;
 a.submit('inventory-save',{name:'Turbolader',quantity:'3',price:'12.35'});
 const item=a.rp.db.inventory[0];
 a.submit('cost-calculate',{quantity:'3',price:'12.35'});
 assert.equal(a.rp.ui.costCalculation.total,37.05);
 a.click('[data-nav]',{nav:'inventory'});
 assert.match(a.elements['#content'].innerHTML,/37,05 \$/);
 a.submit('inventory-save',{name:'Turbo',quantity:'2',price:'15.50'},item.id);
 assert.equal(item.quantity,2);
 assert.match(a.elements['#content'].innerHTML,/31 \$/);
 a.submit('finance-save',{description:'Rennen',type:'income',amount:'100.10',date:'2026-11-12'});
 a.submit('finance-save',{description:'Tuning',type:'expense',amount:'25.05',date:'2026-11-12'});
 const expense=a.rp.db.finances[1];
 a.click('[data-nav]',{nav:'finances'});
 assert.match(a.elements['#content'].innerHTML,/75,05 \$/);
 a.submit('finance-save',{description:'Tuning',type:'expense',amount:'30.10',date:'2026-11-12'},expense.id);
 assert.match(a.elements['#content'].innerHTML,/70 \$/);
 a.submit('inventory-save',{name:'Fehler',quantity:'-1',price:'1'});
 assert.equal(a.rp.db.inventory.length,1);
 a.submit('character-create',{name:'Officer',color:'#8aa6ff'});
 assert.equal(a.rp.scoped('inventory').length,0);
 assert.equal(a.rp.scoped('finances').length,0);
 assert.equal(a.rp.ui.costCalculation,null);
 a.change('character-select',first);
 assert.equal(a.rp.scoped('inventory').length,1);
 a.click('[data-action]',{action:'delete-inventory',id:item.id});
 assert.equal(a.rp.db.inventory.length,0);
 a.click('[data-action]',{action:'delete-finance',id:expense.id});
 assert.equal(a.rp.db.finances.length,1);
});

test('Evidence-Import zeigt erkannte Waffentypen dem jeweiligen Fall zugeordnet',()=>{
 const a=app();
 a.submit('character-create',{name:'Ermittler',color:'#8aa6ff'});
 a.submit('case-create',{title:'Waffenfund',caseNumber:'2026/101'});
 const firstCase=a.rp.db.entities.find(item=>item.type==='case');
 a.submit('case-create',{title:'Raubüberfall',caseNumber:'2026/202'});
 const secondCase=a.rp.db.entities.find(item=>item.type==='case'&&item.id!==firstCase.id);
 a.submit('evidence-report-import',{caseRecordId:firstCase.id,reportText:'Probennummer: #a4f2871, #b5c3982\nHülse 1: Pistol\nHülse 2: Heavy Pistol\nErgebnis: Übereinstimmung'});
 a.submit('evidence-report-import',{caseRecordId:secondCase.id,reportText:'Probennummer: #c6d4093, #d7e5104\nHülse 1: Rifle\nHülse 2: Shotgun\nErgebnis: Übereinstimmung'});
 a.click('[data-nav]',{nav:'evidence'});
 const content=a.elements['#content'].innerHTML;
 assert.match(content,/Erkannte Waffen pro Fall/);
 assert.match(content,/2026\/101[\s\S]*?#a4f2871[\s\S]*?Pistol[\s\S]*?#b5c3982[\s\S]*?Heavy Pistol/);
 assert.match(content,/2026\/202[\s\S]*?#c6d4093[\s\S]*?Rifle[\s\S]*?#d7e5104[\s\S]*?Shotgun/);
 assert.equal(a.rp.db.evidence.every(item=>item.caseRecordId===firstCase.id||item.caseRecordId===secondCase.id),true);
});

test('Laborberichte verknüpfen passende Hülsen und trennen nicht passende Waffen',()=>{
 const a=app();
 a.submit('character-create',{name:'Ermittler',color:'#8aa6ff'});
 a.submit('evidence-report-import',{reportText:'Probennummer: #a4f2871, #b5c3982\nHülse 1: Pistol\nHülse 2: Pistol\nErgebnis: Die Hülsen weisen das selbe Profil auf'});
 const matched=a.rp.db.evidence;
 assert.equal(a.rp.db.weapons.length,1);
 assert.equal(matched[0].weaponId,matched[1].weaponId);
 a.submit('evidence-report-import',{reportText:'Probennummer: #c6d4093, #d7e5104\nHülse 1: Rifle\nHülse 2: Shotgun\nErgebnis: Die Hülsen weisen nicht das selbe Profil auf'});
 const unmatched=a.rp.db.evidence.slice(2);
 assert.equal(a.rp.db.weapons.length,3);
 assert.ok(unmatched[0].weaponId&&unmatched[1].weaponId);
 assert.notEqual(unmatched[0].weaponId,unmatched[1].weaponId);
 a.submit('evidence-report-import',{reportText:'Probennummer: #e8f6215, #f9a7326\nHülse 1: SMG\nHülse 2: Rifle\nErgebnis: Die Hülsen weisen eine unterschiedliche Waffe auf'});
 const different=a.rp.db.evidence.slice(4);
 assert.equal(a.rp.db.weapons.length,5);
 assert.notEqual(different[0].weaponId,different[1].weaponId);
});

test('Waffen lassen sich manuell verwalten und Evidence-Backups enthalten sie',()=>{
 const a=app();
 a.submit('character-create',{name:'Ermittler',color:'#8aa6ff'});
 a.submit('weapon-create',{weaponType:'9x19mm 92fs',serialNumber:'1234567890123456',suspect:'Alex'});
 const weapon=a.rp.db.weapons[0];
 a.submit('evidence-create',{caseId:'#a4f2871',weaponId:weapon.id});
 a.submit('evidence-create',{caseId:'#b5c3982'});
 const unassigned=a.rp.db.evidence[1];
 a.changeEvidenceWeapon(unassigned.id,weapon.id);
 assert.equal(unassigned.weaponId,weapon.id);
 assert.equal(a.rp.db.evidence[0].weaponId,weapon.id);
 a.submit('weapon-save',{weaponType:'9x19mm VF 226',serialNumber:'1234567890123456',suspect:'Alex',notes:'Laborzuordnung'},weapon.id);
 assert.equal(weapon.weaponType,'9x19mm VF 226');
 a.click('[data-nav]',{nav:'evidence'});
 assert.match(a.elements['#content'].innerHTML,/9x19mm VF 226[\s\S]*?Hülsen: #a4f2871/);
 a.click('[data-action]',{action:'delete-weapon',id:weapon.id});
 assert.equal(a.rp.db.weapons.length,0);
 assert.equal(a.rp.db.evidence.length,2);
 assert.ok(a.rp.db.evidence.every(item=>item.weaponId===''));
});

test('MATCH führt zwei zuvor getrennte Waffen zusammen und speichert die Berichtsnummer',()=>{
 const a=app();
 a.submit('character-create',{name:'Ermittler',color:'#8aa6ff'});
 a.submit('weapon-create',{weaponType:'Pistol'});
 const firstWeapon=a.rp.db.weapons[0];
 a.submit('weapon-create',{weaponType:'Pistol'});
 const secondWeapon=a.rp.db.weapons[1];
 a.submit('evidence-create',{caseId:'#a4f2871',weaponId:firstWeapon.id});
 a.submit('evidence-create',{caseId:'#b5c3982',weaponId:secondWeapon.id});
 a.submit('evidence-report-import',{reportId:'#123abcd',reportText:'Probennummer: #a4f2871, #b5c3982\nHülse 1: Pistol\nHülse 2: Pistol\nErgebnis: Die Hülsen weisen das selbe Profil auf'});
 assert.equal(a.rp.db.weapons.length,1);
 assert.equal(a.rp.db.evidence[0].weaponId,a.rp.db.evidence[1].weaponId);
 assert.equal(a.rp.db.evidenceReports[0].reportId,'#123abcd');
});

test('Ungültiger leerer Hülsentyp wird beim Laborbericht-Import zurückgewiesen',()=>{
 const a=app();
 a.submit('character-create',{name:'Ermittler',color:'#8aa6ff'});
 a.submit('evidence-report-import',{reportText:'Probennummer: #a4f2871, #b5c3982\nHülse 1: \nHülse 2: Pistol\nErgebnis: Übereinstimmung'});
 assert.equal(a.rp.db.evidence.length,0);
 assert.equal(a.rp.db.weapons.length,0);
});

test('Importvorschau, Laborbericht und Evidence-Berichte bleiben synchron',()=>{
 const a=app();
 a.submit('character-create',{name:'Ermittler',color:'#8aa6ff'});
 const reportText='Probennummer: #a4f2871, #b5c3982\nHülse 1: Pistol\nHülse 2: Pistol\nErgebnis: Die Hülsen weisen das selbe Profil auf';
 const preview=a.inputEvidenceReport(reportText);
 assert.match(preview,/#a4f2871[\s\S]*?#b5c3982[\s\S]*?Pistol[\s\S]*?Übereinstimmung/);
 a.submit('evidence-create',{caseId:'#a4f2871',weaponType:'Pistol'});
 a.submit('evidence-create',{caseId:'#b5c3982',weaponType:'Pistol'});
 const first=a.rp.db.evidence[0];
 a.submit('evidence-report-import',{reportId:'#123abcd',reportText});
 const comparison=a.rp.db.evidenceReports[0];
 assert.equal(a.rp.db.weapons.length,1);
 assert.equal(a.rp.db.evidence[0].weaponId,a.rp.db.evidence[1].weaponId);
 a.submit('evidence-report-save',{reportId:'#456def0'},comparison.id);
 assert.equal(comparison.reportId,'#456def0');
 a.submit('evidence-save',{caseId:'#c6d4093',weaponId:first.weaponId,weaponType:'Pistol'},first.id);
 assert.equal(comparison.caseId1,'#c6d4093');
 const summary=a.pages.investigations.evidenceSummaryReport(a.rp.scoped('weapons'),a.rp.scoped('evidence'),a.rp.scoped('evidenceReports'));
 assert.match(summary,/WAFFE 1[\s\S]*?#c6d4093[\s\S]*?#b5c3982[\s\S]*?Übereinstimmung/);
 a.click('[data-nav]',{nav:'evidence'});
 assert.match(a.elements['#content'].innerHTML,/data-evidence-report-preview/);
 assert.doesNotMatch(a.elements['#content'].innerHTML,/Manueller Vergleich|OFFENE VERGLEICHE/);
 assert.match(a.elements['#content'].innerHTML,/Bericht kopieren/);
 a.click('[data-action]',{action:'evidence-summary-export'});
 assert.equal(a.downloads.length,1);
});

test('Evidence-Modul-Backup enthält Waffen, Hülsen und Laborberichte',async()=>{
 const a=app();
 a.submit('character-create',{name:'Ermittler',color:'#8aa6ff'});
 a.submit('evidence-report-import',{reportText:'Probennummer: #a4f2871, #b5c3982\nHülse 1: Pistol\nHülse 2: Pistol\nErgebnis: Die Hülsen weisen das selbe Profil auf'});
 assert.equal(a.rp.db.weapons.length,1);
 a.rp.$('#backup-module-select').value='evidence';
 a.click('[data-action]',{action:'export-module'});
 const backup=JSON.parse(await a.downloads[0].text());
 assert.equal(backup.evidence.length,2);
 assert.equal(backup.weapons.length,1);
 assert.equal(backup.evidenceReports.length,1);
});

test('NO_MATCH trennt Hülsen, die zuvor derselben Waffe zugeordnet waren',()=>{
 const a=app();
 a.submit('character-create',{name:'Ermittler',color:'#8aa6ff'});
 a.submit('evidence-report-import',{reportText:'Probennummer: #a4f2871, #b5c3982\nHülse 1: Pistol\nHülse 2: Pistol\nErgebnis: Die Hülsen weisen das selbe Profil auf'});
 assert.equal(a.rp.db.evidence[0].weaponId,a.rp.db.evidence[1].weaponId);
 a.submit('evidence-report-import',{reportText:'Probennummer: #a4f2871, #b5c3982\nHülse 1: Pistol\nHülse 2: Pistol\nErgebnis: Die Hülsen weisen nicht das selbe Profil auf'});
 assert.notEqual(a.rp.db.evidence[0].weaponId,a.rp.db.evidence[1].weaponId);
});

test('Rollenvorlagen bestimmen die Sichtbarkeit und bleiben individuell veränderbar',()=>{
 const a=app();
 assert.match(a.elements['#content'].innerHTML,/name="rolePreset"[\s\S]*Polizei[\s\S]*Medic[\s\S]*Mechaniker[\s\S]*Zivilist/);
 assert.match(a.rolePreview('medic'),/Patientenliste/);
 assert.doesNotMatch(a.rolePreview('medic'),/Ermittlungsakten/);
 for(const [role,visible,hidden] of [['police','cases','medics'],['medic','medics','cases'],['mechanic','inventory','cases'],['civilian','minigolf','medics']]){
  a.submit('character-create',{name:role,rolePreset:role});
  assert.equal(a.rp.toolVisible(visible),true);
  assert.equal(a.rp.toolVisible(hidden),false);
  assert.equal(a.rp.toolVisible('settings'),true);
 }
 a.visibility('medics',true);
 assert.equal(a.rp.toolVisible('medics'),true);
 const reloaded=app(JSON.parse(a.storage['rp-desk-data-v1']));
 reloaded.change('character-select',a.rp.char().id);
 assert.equal(reloaded.rp.toolVisible('medics'),true);
 a.click('[data-nav]',{nav:'characters'});
 assert.match(a.elements['#content'].innerHTML,/name="rolePreset"/);
 a.submit('character-create',{name:'Alle',rolePreset:'all'});
 assert.equal(a.rp.char().hiddenTools.length,0);
});

test('Sichtbarkeit gilt pro Charakter, einschließlich Dashboard und Wechsel der aktiven Seite',()=>{
 const a=app();
 a.submit('character-create',{name:'A'});
 const first=a.rp.char().id;
 a.click('[data-nav]',{nav:'settings'});
 a.visibility('board',false);
 a.visibility('tasks',false);
 assert.doesNotMatch(a.elements['#navigation'].innerHTML,/data-nav="board"/);
 a.click('[data-nav]',{nav:'dashboard'});
 assert.doesNotMatch(a.elements['#content'].innerHTML,/data-nav="board"|go-tasks|OFFENE AUFGABEN/);
 a.submit('character-create',{name:'B'});
 assert.match(a.elements['#navigation'].innerHTML,/data-nav="board"/);
 a.click('[data-nav]',{nav:'board'});
 a.change('character-select',first);
 assert.equal(a.rp.ui.page,'dashboard');
 a.click('[data-nav]',{nav:'settings'});
 a.visibility('board',true);
 assert.match(a.elements['#navigation'].innerHTML,/data-nav="board"/);
 assert.equal(JSON.parse(a.storage['rp-desk-data-v1']).characters[0].hiddenTools.includes('board'),false);
});

test('Ältere Backups bleiben lesbar und neue Daten überstehen einen Neustart',()=>{
 const a=app();
 a.submit('character-create',{name:'A'});
 a.submit('inventory-save',{name:'Reifen',quantity:'4',price:'10'});
 a.submit('finance-save',{description:'Kauf',type:'expense',amount:'40',date:'2026-11-12'});
 a.visibility('evidence',false);
 const saved=JSON.parse(a.storage['rp-desk-data-v1']);
 const reloaded=app(saved);
 assert.equal(reloaded.rp.db.inventory[0].name,'Reifen');
 assert.equal(reloaded.rp.db.finances[0].amount,40);
 assert.equal(reloaded.rp.toolVisible('evidence'),false);
 delete saved.inventory;
 delete saved.finances;
 delete saved.characters[0].hiddenTools;
 assert.ok(reloaded.rp.validImport(saved));
 const legacy=app(saved);
 assert.equal(legacy.rp.db.inventory.length,0);
 assert.equal(legacy.rp.db.finances.length,0);
 assert.equal(legacy.rp.toolVisible('evidence'),true);
 saved.inventory=[{id:'bad'}];
 assert.equal(Boolean(reloaded.rp.validImport(saved)),false);
});

test('Schema-Migration ergänzt die Architekturversion idempotent und erhält alte Sammlungen',()=>{
 const legacy={
  version:1,
  characters:[{id:'char-1',name:'A'}],
  boards:[],interviews:[],leases:[],notes:[{id:'note-1',charId:'char-1',title:'Alt',body:'Notiz'}],
  timeline:[],tasks:[],snippets:[],minigolf:[]
 };
 const migrated=app(legacy);
 assert.equal(migrated.rp.db.schemaVersion,4);
 assert.equal(migrated.rp.db.entities.length,1);
 assert.equal(migrated.rp.db.entities[0].fields.legacyId,'note-1');
 assert.equal(migrated.rp.db.entities[0].fields.body,undefined);
 assert.equal(migrated.rp.entityLabel(migrated.rp.db.entities[0]),'Alt');
 assert.deepEqual(JSON.parse(JSON.stringify(migrated.rp.db.relationships)),[]);
 assert.equal(migrated.rp.db.notes[0].body,'Notiz');
 const stored=JSON.parse(migrated.storage['rp-desk-data-v1']);
 assert.equal(stored.schemaVersion,4);

 const reloaded=app(stored);
 assert.equal(reloaded.rp.db.schemaVersion,4);
 assert.equal(reloaded.rp.db.notes[0].id,'note-1');
 assert.equal(reloaded.rp.db.notes.length,1);
});

test('Ungültige oder unbekannte gespeicherte Daten werden beim Start nicht überschrieben',async()=>{
 const raw=JSON.stringify({version:99,characters:[{id:'char-1',name:'A'}]});
 const a=app(raw);
 assert.equal(a.storage['rp-desk-data-v1'],raw);
 assert.equal(await a.rp.persist(),false);
 assert.equal(a.storage['rp-desk-data-v1'],raw);

 await a.rp.replaceData(a.rp.defaultData());
 assert.equal(await a.rp.persist(),true);
 assert.equal(JSON.parse(a.storage['rp-desk-data-v1']).schemaVersion,4);
});

test('Zentrale Entitäten und Beziehungen werden im Backup strukturell validiert',()=>{
 const a=app();
 const backup=a.rp.defaultData();
 backup.entities=[{id:'entity-1',type:'person',charId:null,createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z',fields:{name:'A'}}];
 backup.relationships=[{id:'link-1',sourceId:'entity-1',targetId:'entity-1',type:'related',createdAt:'2026-01-01T00:00:00.000Z'}];
 assert.equal(a.rp.validImport(backup),true);
 backup.relationships[0].targetId='missing-entity';
 assert.equal(a.rp.validImport(backup),false);
 backup.relationships[0].targetId='entity-1';
 backup.entities[0].type='unknown';
 assert.equal(a.rp.validImport(backup),false);
});

test('Backup-Import ersetzt den Datenstand und Charakterlöschung entfernt nur eigene Einträge',async()=>{
 const a=app();
 a.submit('character-create',{name:'A'});
 const first=a.rp.char().id;
 a.submit('inventory-save',{name:'Reifen',quantity:'4',price:'10'});
 a.submit('finance-save',{description:'Kauf',type:'expense',amount:'40',date:'2026-11-12'});
 const backup=a.storage['rp-desk-data-v1'];
 a.submit('character-create',{name:'B'});
 const second=a.rp.char().id;
 a.submit('inventory-save',{name:'Motor',quantity:'1',price:'100'});
 a.submit('finance-save',{description:'Rennen',type:'income',amount:'200',date:'2026-11-12'});
 a.click('[data-action]',{action:'delete-char',id:first});
 assert.equal(a.rp.db.inventory.length,1);
 assert.equal(a.rp.db.inventory[0].charId,second);
 assert.equal(a.rp.db.finances.length,1);
 assert.equal(a.rp.db.finances[0].charId,second);
 const input=a.elements['#backup-import'];
 input.files=[{text:async()=>backup}];
 await input.change({target:input});
 await a.click('[data-action]',{action:'confirm-import-replace'});
 assert.equal(a.rp.char().id,first);
 assert.equal(a.rp.db.inventory[0].name,'Reifen');
 assert.equal(a.rp.db.finances[0].description,'Kauf');
 assert.equal(JSON.parse(a.storage['rp-desk-data-v1']).characters.length,1);
});

test('Dashboard zeigt bestehende Leasingverträge weiterhin an',()=>{
 const a=app();
 a.submit('character-create',{name:'A'});
 a.submit('lease-create',{vehicle:'Auto',total:'100',weeklyRate:'10',startDate:'2026-11-12'});
 assert.match(a.elements['#content'].innerHTML,/Leasingübersicht/);
 assert.match(a.elements['#content'].innerHTML,/Auto/);
 assert.match(a.elements['#content'].innerHTML,/Restbetrag 100 \$/);
});

test('Akten, Maßnahmen, zentrale Verknüpfungen, Alias-/Kennzeichensuche und Fristen funktionieren',()=>{
 const a=app();
 a.submit('character-create',{name:'Detective'});
 const charId=a.rp.char().id;
 a.submit('record-create',{type:'vehicle',name:'Buffalo',aliases:'Betsy, B-Unit',plate:'LS-123-AB',description:'Blau'},undefined);
 const car=a.rp.db.entities.find(item=>item.type==='vehicle');
 a.submit('case-create',{caseNumber:'2026-42',title:'Hafenüberfall',description:'Überfall am Hafen',occurredAt:'2026-11-12',investigator:'Detective',status:'Offen',priority:'Hoch',location:'Hafen'});
 const caseRecord=a.rp.db.entities.find(item=>item.type==='case');
 assert.equal(caseRecord.charId,charId);
 a.submit('relationship-create',{targetId:car.id,type:'Fahrzeug',description:'Sichtungsfahrzeug'},undefined,{sourceId:caseRecord.id});
 assert.equal(a.rp.relatedEntities(caseRecord.id)[0].entity.id,car.id);
 assert.equal(a.rp.relatedEntities(car.id)[0].entity.id,caseRecord.id);
 assert.equal(a.rp.searchEntities('123ab')[0].id,car.id);
 assert.equal(a.rp.searchEntities('Betsy')[0].id,car.id);
 a.submit('case-task',{title:'Fahrzeughalter überprüfen',details:'Halterdaten anfordern',due:'2026-11-13',priority:'Hoch'},undefined,{caseId:caseRecord.id});
 assert.equal(a.rp.db.tasks.length,1);
 assert.equal(a.rp.relatedEntities(caseRecord.id).some(link=>link.entity.type==='task'),true);
 a.submit('deadline-create',{title:'Beschluss läuft ab',dueAt:'2000-01-01T10:00',deadlineType:'Beschluss',priority:'Kritisch',reminderHours:'6'},undefined);
 const deadline=a.rp.db.entities.find(item=>item.type==='deadline');
 assert.equal(a.pages.records.deadlineState(deadline),'Überfällig');
 assert.deepEqual(JSON.parse(JSON.stringify(deadline.fields.reminderHours)),[6]);
 assert.equal(a.rp.validImport(JSON.parse(a.storage['rp-desk-data-v1'])),true);
});

test('RP-Karte speichert normalisierte Marker und die globale Suche öffnet Datensätze per Tastatur',()=>{
 const a=app();
 a.submit('character-create',{name:'Mapper'});
 a.submit('record-create',{type:'person',name:'Avery North',aliases:'Schatten'});
 const person=a.rp.db.entities.find(item=>item.type==='person');
 a.submit('location-save',{name:'Pier 400',category:'Tatort',x:'23.5',y:'71.2',description:'Lagerhalle'});
 const marker=a.rp.db.entities.find(item=>item.type==='location');
 assert.equal(marker.fields.x,23.5);
 assert.equal(marker.fields.y,71.2);
 a.click('[data-nav]',{nav:'map'});
 assert.match(a.elements['#content'].innerHTML,/data-map-marker=/);
 assert.equal(a.rp.searchEntities('Schatten')[0].id,person.id);
 a.keydown({key:'k',ctrlKey:true});
 assert.equal(a.elements['#global-search-dialog'].open,true);
 a.input('[data-global-search]','Schatten');
 assert.equal(a.elements['[data-global-search]'].value,'Schatten');
 assert.match(a.elements['#global-search-results'].innerHTML,/Avery North/);
 a.keydown({key:'Enter'});
 assert.equal(a.rp.ui.page,'directory');
 assert.equal(a.rp.ui.selection.directory,person.id);
});

test('Kartenkategorien speichern eigene Farben und Symbole; Marker-Backups importieren ohne Teiländerungen',async()=>{
 const a=app();
 a.submit('character-create',{name:'Mapper'});
 a.submit('map-settings',{
  markerSize:'32',labels:'on',markerScale:'on',showCoordinates:'on',animations:'on',boundaries:'on',cluster:'on',
  areaOpacity:'0.3',routeWidth:'5',zoomSpeed:'0.2',minZoom:'1',maxZoom:'8',background:'#101722',
  categoryColor0:'#123456',categoryIcon0:'▲'
 });
 assert.equal(a.rp.char().mapCategoryStyles.Tatort.color,'#123456');
 assert.equal(a.rp.char().mapCategoryStyles.Tatort.icon,'▲');
 a.submit('map-marker',{title:'Eigener Ort',category:'Tatort',x:'23',y:'71',customStyle:'on',color:'#abcdef',icon:'✦'});
 assert.equal(a.rp.db.entities.find(item=>item.type==='location').fields.customStyle,true);
 const incoming={
  format:'rp-desk-map',version:1,
  markers:[{id:'map-import',type:'location',charId:null,fields:{name:'Gemeinsamer Marker',coordinates:{system:'image',x:0.5,y:0.6}}}],
  relationships:[],areas:[],routes:[],categoryStyles:{Tatort:{color:'#654321',icon:'!'}}
 };
 await a.pages.map.readMapBackup({size:1,text:async()=>JSON.stringify(incoming)});
 assert.equal(a.rp.db.entities.find(item=>item.id==='map-import').charId,null);
 assert.equal(a.rp.char().mapCategoryStyles.Tatort.color,'#654321');
 const invalid={...incoming,markers:[{...incoming.markers[0],id:'must-not-import'}],relationships:[{id:'broken-link',sourceId:'must-not-import',targetId:'missing',type:'map'}]};
 const before=a.rp.db.entities.length;
 await a.pages.map.readMapBackup({size:1,text:async()=>JSON.stringify(invalid)});
 assert.equal(a.rp.db.entities.length,before);
 assert.equal(a.rp.db.entities.some(item=>item.id==='must-not-import'),false);
});

test('GTA-Koordinaten werden erst nach Nutzerkalibrierung berechnet',()=>{
 const a=app();
 a.submit('character-create',{name:'Mapper'});
 a.rp.ui.page='map';
 for(const point of [
  {imageX:0.1,imageY:0.2,gtaX:100,gtaY:500},
  {imageX:0.9,imageY:0.2,gtaX:900,gtaY:500},
  {imageX:0.1,imageY:0.8,gtaX:100,gtaY:-100}
 ]){
  a.rp.ui.mapPendingReference={x:point.imageX,y:point.imageY};
  a.submit('map-reference',{gtaX:String(point.gtaX),gtaY:String(point.gtaY)});
 }
 a.pages.map.handleAction({dataset:{mapAction:'calibration-fit'}});
 a.submit('map-marker',{title:'Kalibrierter Ort',category:'Tatort',coordinateSystem:'gta',x:'350',y:'100',z:'25'});
 const marker=a.rp.db.entities.find(item=>item.type==='location');
 assert.deepEqual(JSON.parse(JSON.stringify(marker.fields.coordinates)),{system:'gta',x:350,y:100,z:25});
 assert.equal(marker.fields.x,35);
 assert.ok(Math.abs(marker.fields.y-60)<1e-10);
});

test('Modul-Backup der Karte umfasst eigene und gemeinsame Marker, nicht fremde private Marker',async()=>{
 const a=app();
 a.submit('character-create',{name:'Eigener Charakter'});
 const ownId=a.rp.char().id;
 a.submit('character-create',{name:'Anderer Charakter'});
 const otherId=a.rp.db.characters.find(item=>item.name==='Anderer Charakter').id;
 a.rp.ui.charId=ownId;
 const own=a.rp.createEntity('location',ownId,{name:'Eigener Marker',coordinates:{system:'image',x:0.1,y:0.2}});
 const shared=a.rp.createEntity('location',null,{name:'Gemeinsamer Marker',coordinates:{system:'image',x:0.3,y:0.4}});
 a.rp.createEntity('location',otherId,{name:'Privater fremder Marker',coordinates:{system:'image',x:0.5,y:0.6}});
 a.rp.$('#backup-module-select').value='map';
 a.click('[data-action]',{action:'export-module'});
 const backup=JSON.parse(await a.downloads[0].text());
 assert.deepEqual(backup.entities.map(item=>item.id).sort(),[own.id,shared.id].sort());
});

test('Backup-Vorschau kann Daten zusammenführen, ohne vorhandene Charaktere oder Einträge zu verlieren',async()=>{
 const a=app();
 a.submit('character-create',{name:'Bestehend'});
 a.submit('note-create',{title:'Vorhanden'});
 const incoming=a.rp.defaultData();
 incoming.characters=[{id:'char-import',name:'Importiert'}];
 incoming.notes=[{id:'note-import',charId:'char-import',title:'Importnotiz',body:'Bleibt erhalten'}];
 const input=a.elements['#backup-import'];
 input.files=[{text:async()=>JSON.stringify(incoming)}];
 await input.change({target:input});
 await a.click('[data-action]',{action:'confirm-import-merge'});
 assert.deepEqual(a.rp.db.characters.map(item=>item.name).sort(),['Bestehend','Importiert']);
 assert.deepEqual(a.rp.db.notes.map(item=>item.title).sort(),['Importnotiz','Vorhanden']);
 assert.equal(a.rp.validImport(JSON.parse(a.storage['rp-desk-data-v1'])),true);
});

test('Dashboard-Widgets, Favoriten und eigene Schnellzugriffe bleiben charakterbezogen',()=>{
 const a=app();
 a.submit('character-create',{name:'A'});
 const first=a.rp.char();
 a.click('[data-action]',{action:'widget-remove',value:'note'});
 assert.equal(first.dashboardWidgets.includes('note'),false);
 a.submit('quick-link-create',{label:'Akten',page:'cases'});
 assert.equal(first.quickLinks[0].page,'cases');
 a.submit('character-create',{name:'B'});
 assert.equal(a.rp.char().dashboardWidgets,undefined);
 assert.equal(a.rp.char().quickLinks,undefined);
 a.click('[data-action]',{action:'switch-char',id:first.id});
 assert.equal(a.rp.char().dashboardWidgets.includes('note'),false);
 assert.equal(a.rp.char().quickLinks[0].label,'Akten');
 a.click('[data-nav]',{nav:'dashboard'});
 const dashboard=a.elements['#content'].innerHTML;
 assert.match(dashboard,/class="quick-card"/);
 assert.match(dashboard,/class="quick-manager"/);
 assert.match(dashboard,/class="quick-custom-item"/);
 assert.doesNotMatch(dashboard,/class="chip-row mt-12"/);
});
