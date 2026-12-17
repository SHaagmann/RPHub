// Run with node --test tests/desk.test.cjs from the repository root.
// Each VM represents a tab with independent views and shared browser storage.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const read = file => readFileSync(file, 'utf8');
const scripts = [...read('index.html').matchAll(/<script src="([^?"]+)/g)].map(match => match[1]);
const dataKey = 'rp-desk-data-v1';

function tab(storage = new Map(), locks = navigator.locks) {
  const elements = new Map(), events = {}, classes = new Set(), downloads = [];
  const listen = (event, fn) => (events[event] ??= []).push(fn);
  const emit = (event, payload) => Promise.all((events[event] || []).map(fn => fn(payload)));
  function element() {
    return {
      value: '', style: {setProperty(){}, getPropertyValue(){return ''}},
      classList: {remove(){}, add(){}, toggle(key, on){on ? classes.add(key) : classes.delete(key)}},
      getBoundingClientRect(){return {width: 1024, height: 768}},
      append(){}, close(){}, click(){}, remove(){}, setAttribute(key, value){this[key] = value},
      querySelectorAll(){return []}, addEventListener(key, fn){this[key] = fn}
    };
  }
  function select(key) {
    if (!elements.has(key)) elements.set(key, element());
    return elements.get(key);
  }
  const context = vm.createContext({
    FormData: class extends Map {constructor(form){super(Object.entries(form.fields))}},
    Blob, URL: {createObjectURL(blob){downloads.push(blob);return "blob:test"}},
    crypto: webcrypto, console, navigator: {locks}, scrollTo(){}, addEventListener: listen,
    setTimeout(){return 1}, clearTimeout(){},
    document: {
      body: {appendChild(){}}, documentElement: element(), querySelector: select, querySelectorAll(){return []},
      createElement: element, addEventListener: listen
    },
    localStorage: {getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value)}
  });
  context.window = context;
  for (const file of scripts) vm.runInContext(read(file), context, {filename: file});
  function click(selector, dataset) {
    const target = {dataset, matches(){return false}, closest: key => key === selector ? target : null};
    return emit('click', {target});
  }
  return {downloads, map:context.RPDeskPages.map, api: context.RPDesk, select, classes, emit, storage,
    nav: nav => click('[data-nav]', {nav}),
    open: openEntity => click('[data-open-entity]', {openEntity}),
    action: action => click('[data-action]', {action})};
}

async function profile(t) {
  t.api.db.characters.push({id:'a', name:'Alex', color:'#26573e', bgColor:'#f7f3e9'});
  t.api.ui.charId = 'a';
  assert.ok(await t.api.persist());
}

test('night switch survives reload and leaves character colors unchanged', async () => {
  const t = tab();
  await profile(t);
  const before = t.storage.get(dataKey);
  t.select('#night-toggle').click();
  assert.ok(t.classes.has('night'));
  assert.equal(t.storage.get(dataKey), before);
  const next = tab(t.storage);
  assert.ok(next.classes.has('night'));
  for (const night of [true, false]) {
    if (!night) next.select('#night-toggle').click();
    for (const group of next.api.CATEGORIES) {
      for (const [page] of group.items) {
        next.nav(page);
        assert.equal(next.api.ui.page, page);
        assert.equal(next.classes.has('night'), night);
        assert.ok(next.select('#content').innerHTML.length > 100);
      }
    }
  }
  assert.ok(next.classes.has('paper'));
});

test('search switches profiles without showing a stale case', async () => {
  const t = tab();
  await profile(t);
  const {db, ui, createEntity} = t.api;
  db.characters.push({id:'b', name:'Bea'});
  const first = createEntity('case','a',{title:'Alpha'});
  const second = createEntity('case','b',{title:'Bravo'});
  const person = createEntity('person','b',{name:'Pat'});
  t.open(first.id);
  t.open(person.id);
  assert.equal(ui.selection.case, undefined);
  ui.selection.case = first.id; // also simulate a stale stored selection
  t.nav('cases');
  assert.equal(ui.selection.case, second.id);
  assert.doesNotMatch(t.select('#content').innerHTML, /Alpha/);
});

test('lease search opens the matching contract, ordinary vehicles open the directory', async () => {
  const t = tab();
  await profile(t);
  t.api.db.leases.push({id:'l',charId:'a',vehicle:'Sultan',plate:'LS-AB-12',payments:[]});
  await t.api.persist();
  const [hit] = t.api.searchEntities('lsab12');
  t.open(hit.id);
  assert.equal(t.api.ui.page,'leases');
  assert.equal(t.api.ui.selection.leases,'l');
  t.open(t.api.createEntity('vehicle','a',{name:'Rhinehart'}).id);
  assert.equal(t.api.ui.page,'directory');
});

test('failed import preserves stored and active data and keeps the preview open', async () => {
  const t = tab();
  await profile(t);
  const before = t.storage.get(dataKey);
  const incoming = t.api.defaultData();
  incoming.characters.push({id:'b',name:'Bea'});
  t.api.ui.pendingBackup = incoming;
  t.storage.set = () => {throw Error('QuotaExceededError')};
  await t.action('confirm-import-replace');
  assert.equal(t.api.char().id,'a');
  assert.equal(t.storage.get(dataKey),before);
  assert.equal(t.api.ui.pendingBackup,incoming);
  assert.match(t.select('#backup-error').textContent,/QuotaExceededError/);
  delete t.storage.set;
  await t.action('confirm-import-replace');
  assert.equal(tab(t.storage).api.char().id,'b');
});

test('invalid layouts are rejected before replacement', async () => {
  const t = tab();
  await profile(t);
  for (const invalid of [{dashboardWidgets:'tasks'}, {quickLinks:[null]}, {favoriteModules:42}, {dashboardWidgetSizes:{note:'huge'}}]) {
    const candidate = t.api.defaultData();
    candidate.characters.push({id:'b',name:'Bea',...invalid});
    await assert.rejects(() => t.api.replaceData(candidate));
    assert.equal(t.api.char().id,'a');
  }
});

test('stale tab cannot overwrite edits even before a storage event arrives', async () => {
  const a = tab();
  await profile(a);
  const b = tab(a.storage);
  a.api.char().dashboardNote = 'first';
  await a.api.persist();
  b.api.char().dashboardNote = 'second';
  assert.equal(await b.api.persist(),false);
  await assert.rejects(() => b.api.replaceData(b.api.defaultData()));
  assert.equal(tab(a.storage).api.char().dashboardNote,'first');
  assert.equal(b.select('#storage-warning').hidden,false);
});

test('text changes are batched and flushed on pagehide', async () => {
  const t = tab();
  await profile(t);
  for (const value of ['one','two']) {
    t.api.char().dashboardNote = value;
    t.api.scheduleSave();
  }
  assert.equal(JSON.parse(t.storage.get(dataKey)).characters[0].dashboardNote,undefined);
  t.emit('pagehide');
  await navigator.locks.request(dataKey, () => {});
  assert.equal(JSON.parse(t.storage.get(dataKey)).characters[0].dashboardNote,'two');
});

test('character export includes each minigolf round once', async () => {
  const t = tab();
  await profile(t);
  t.api.db.minigolf.push({id:'m1',charId:'a',course:'Park'});
  await t.api.persist();
  t.action('export-character');
  const backup = JSON.parse(await t.downloads[0].text());
  assert.equal(backup.minigolf.length,1);
  assert.ok(t.api.validImport(backup));
});

test('duplicate IDs within a collection cannot replace a valid backup', async () => {
  const t = tab();
  await profile(t);
  const before = t.storage.get(dataKey);
  const data = JSON.parse(before);
  data.notes = [{id:'n',charId:'a'}, {id:'n',charId:'a'}];
  assert.equal(t.api.validImport(data),false);
  await assert.rejects(t.api.replaceData(data));
  assert.equal(t.storage.get(dataKey),before);
  assert.equal(t.api.db.notes.length,0);
});

test('missing Web Locks never allows an unprotected write', async () => {
  const t = tab(new Map(), null);
  assert.equal(await t.api.persist(),false);
  await assert.rejects(t.api.replaceData(t.api.defaultData()), /Web Locks/);
  assert.equal(t.storage.has(dataKey),false);
  assert.match(t.select('#storage-warning').textContent,/Web Locks/);
});

test('concurrent tabs recheck storage under the same exclusive lock', async () => {
  const a = tab();
  await profile(a);
  const b = tab(a.storage);
  const before = a.storage.get(dataKey);
  let writes;
  await navigator.locks.request(dataKey, () => {
    a.api.char().dashboardNote = 'first';
    b.api.char().dashboardNote = 'second';
    writes = Promise.all([a.api.persist(), b.api.persist()]);
    assert.equal(a.storage.get(dataKey),before);
  });
  assert.deepEqual(await writes,[true,false]);
  assert.equal(JSON.parse(a.storage.get(dataKey)).characters[0].dashboardNote,'first');
  assert.equal(b.api.char().dashboardNote,'second');
});

test('Karte steht einmal unter Werkzeugen und ist für alle Rollenvorlagen verfügbar',async()=>{
 const t=tab();
 await profile(t);
 const groups=t.api.CATEGORIES.filter(group=>group.items.some(([id])=>id==='map'));
 assert.equal(groups.length,1);
 assert.match(groups[0].heading,/TOOLS/);
 for(const role of Object.keys(t.api.ROLE_PRESETS))assert.equal(t.api.roleTools(role).filter(([id])=>id==='map').length,1);
 t.nav('map');
 assert.match(t.select('#content').innerHTML,/GTA-V-Standard/);
});

test('Schnellnotiz synchronisiert sich mit dem Dashboard und lässt sich ins Notizbuch kopieren',async()=>{
 const t=tab();
 await profile(t);
 t.select('#quick-note').value='Rückruf';
 t.select('#quick-note').input();
 assert.equal(t.api.char().dashboardNote,'Rückruf');
 assert.equal(t.select('[data-dashboard-note]').value,'Rückruf');
 await t.action('quick-copy');
 assert.equal(t.api.db.notes.at(-1).body,'Rückruf');
 assert.equal(t.api.db.notes.at(-1).charId,'a');
 assert.equal(t.api.char().dashboardNote,'Rückruf');
});

test('Rechner unterstützt Klammern, Komma und Punkt vor Strich',()=>{
 const calculate=require('../js/quick.js');
 assert.equal(calculate('2 + 3 × (4,5 - 1)'),12.5);
 assert.equal(calculate('0,1+0,2'),0.3);
 for(const input of ['1/0','3+.','2 3','alert(1)','2+('])assert.throws(()=>calculate(input));
});

test('PLZ und Straßen springen zum Kartenbild, eigene Kategorien und Ablauf funktionieren',async()=>{
 const t=tab();
 await profile(t);
 t.nav('map');
 t.select('[data-map-stage]').scrollIntoView=()=>{};
 const submit=(form,fields)=>t.map.handleSubmit({dataset:{form},fields});
 submit('map-address',{address:'8016'});
 assert.equal(t.select('[data-address-label]').textContent,'8016');
 assert.ok(Math.abs(parseFloat(t.select('.address-pin').style.left)-51)<0.2);
 submit('map-address',{address:'sinner st'});
 assert.equal(t.select('[data-address-label]').textContent,'Sinner Street');
 submit('map-category-create',{name:'Klinik',icon:'✚',color:'#abcdef'});
 assert.match(t.select('#content').innerHTML,/Klinik/);
 submit('map-marker',{title:'Übergabe',category:'Klinik',duration:'15',x:'50',y:'40'});
 const marker=t.api.db.entities.find(item=>item.type==='location');
 assert.match(t.select('#content').innerHTML,/✚ Klinik/);
 assert.equal(marker.fields.icon,'✚');
 assert.equal(marker.fields.category,'Klinik');
 assert.ok(Math.abs(marker.fields.expiresAt-Date.now()-900000)<5000);
 const other=t.api.createEntity('event','a',{name:'Besprechung'});
 t.api.linkEntities(marker.id,other.id,'Ort');
 assert.ok(t.api.relatedEntities(other.id).length);
 marker.fields.expiresAt=Date.now()-1;
 assert.equal(t.api.searchEntities('Übergabe').length,0);
 t.map.afterRender();
 assert.ok(!t.api.db.entities.includes(marker));
 assert.ok(t.api.db.entities.includes(other));
 assert.equal(t.api.relatedEntities(other.id).length,0);
 t.map.handleSubmit({dataset:{form:'map-marker',id:marker.id},fields:{title:'Übergabe',duration:'keep',x:'50',y:'40'}});
 assert.ok(!t.api.db.entities.some(item=>item.type==='location'));
});

test('Adressindex enthält nur Positionen im Bild und löst mehrdeutige Eingaben nicht stillschweigend auf',async()=>{
 const context={window:{}};
 vm.runInNewContext(read('js/pages/addresses.js'),context);
 const addresses=context.window.RPAddresses;
 for(const [name,[x,y]] of Object.entries(addresses)){
  assert.ok(x>=0&&x<6144&&y>=0&&y<9216,name);
 }
 assert.equal(addresses['8016'][0],3138);
 assert.ok(addresses['Sinner Street']);
 const t=tab();
 await profile(t);
 t.nav('map');
 t.map.handleSubmit({dataset:{form:'map-address'},fields:{address:'sinner'}});
 assert.equal(t.api.ui.mapTarget,undefined);
});

test('Kartenimport übernimmt eigene Kategorien und schützt lokale Einträge bei ungültigen Daten',async()=>{
 const t=tab();
 await profile(t);
 t.nav('map');
 t.api.char().mapCategoryStyles={Depot:{icon:'✦',color:'#abcdef'}};
 const backup={format:'rp-desk-map',version:1,categoryStyles:{Klinik:{icon:'✚',color:'#aabbcc'}},areas:[],routes:[],markers:[]};
 const load=()=>t.map.readMapBackup(new Blob([JSON.stringify(backup)]));
 await load();
 assert.deepEqual(Object.keys(t.api.char().mapCategoryStyles).sort(),['Depot','Klinik']);
 backup.categoryStyles={Andere:{icon:'✦',color:'#112233'}};
 backup.markers=[{type:'location',id:'bad',fields:{name:'Fehler',x:10,y:15,expiresAt:'abc'}}];
 await load();
 assert.equal(t.api.char().mapCategoryStyles.Andere,undefined);
 assert.ok(!t.api.entity('bad'));
});

test('Koordinatensprung prüft Grenzen und bevorzugt eine eigene Kalibrierung',async()=>{
 const t=tab();
 await profile(t);
 t.nav('map');
 t.select('[data-map-stage]').scrollIntoView=()=>{};
 const jump=(gtaX,gtaY)=>t.map.handleSubmit({dataset:{form:'map-jump'},fields:{gtaX,gtaY}});
 jump('5001','0');
 assert.equal(t.api.ui.mapTarget,undefined);
 jump('0','0');
 assert.ok(Math.abs(t.api.ui.mapTarget.x-4160/9000)<1e-8);
 const points=[{imageX:0,imageY:0,gtaX:0,gtaY:0},{imageX:1,imageY:0,gtaX:100,gtaY:0},{imageX:0,imageY:1,gtaX:0,gtaY:100}];
 t.api.char().mapCalibration={points,transform:t.map.fitAffine(points)};
 jump('10,5','25');
 assert.ok(Math.abs(t.api.ui.mapTarget.x-0.105)<1e-8);
 assert.ok(Math.abs(t.api.ui.mapTarget.y-0.25)<1e-8);
});
