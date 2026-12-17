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
  return {downloads, api: context.RPDesk, select, classes, emit, storage,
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
