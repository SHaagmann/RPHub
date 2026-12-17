const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {webcrypto}=require('node:crypto');

function hub(){
 const storage=new Map(),elements=new Map(),events={},calls=[];
 function select(selector){
  if(!elements.has(selector))elements.set(selector,{
   style:{setProperty(){},getPropertyValue(){return ''}},classList:{add(){},remove(){},toggle(){}},
   addEventListener(){},append(){},setAttribute(){},querySelectorAll(){return []},
   getBoundingClientRect(){return {width:1024,height:768}}
  });
  return elements.get(selector);
 }
 const replies={
  'factory/list/':[{id:'f',name:'Werkstatt <b>Nord</b>'},{id:'g',name:'Süd'}],
  'building/list':[{id:'b',hash:'pillbox',address:'Alta Street 20'}],
  'building/details/b':{id:'b',area:'Los Santos',garageSlots:2,totalRooms:10,occupiedRooms:4,freeRooms:6,price:7000},
  'factory/inventory/f':{totalWeight:5,items:[{item:'Stahl',amount:5,singleWeight:1,totalWeight:5}]},
  'factory/machine/f':{totalWeight:2,items:[{item:'Stahl',amount:2,singleWeight:1,totalWeight:2}]},
  'factory/productions/f':[{itemName:'Tür',neededItems:[{name:'Stahl',amount:2}]}]
 };
 const context=vm.createContext({
  console,crypto:webcrypto,navigator:{locks:{request:(_,fn)=>fn()}},
  localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},
  document:{querySelector:select,querySelectorAll:()=>[],createElement:()=>select('new'),
   body:select('body'),documentElement:select('root'),addEventListener(){}},
  addEventListener(key,fn){events[key]=fn},scrollTo(){},confirm:()=>true,
  FormData:class extends URLSearchParams{constructor(form){super(form.fields)}},
  fetch:async(url,options)=>{
   assert.equal(options.headers.Authorization,'Bearer test-session-only');
   const path=url.slice('https://api.statev.de/req/'.length);
   calls.push(path);
   const answer=replies[path];
   if(typeof answer==='function')return answer();
   if(!answer)return new Response('private-error',{status:403});
   return Response.json(answer);
  },
  AbortController,setTimeout(){return 1},clearTimeout(){}
 });
 context.window=context;
 const read=file=>fs.readFileSync(file,'utf8');
 for(const [,file] of read('index.html').matchAll(/<script src="([^?"]+)/g))vm.runInContext(read(file),context,{filename:file});
 const api=context.RPDesk,sv=context.RPDeskPages.statev;
 api.db.characters.push({id:'a',name:'Alex'},{id:'b',name:'Bea'});
 api.ui.charId='a';api.ui.page='statev';
 const action=(key,data={})=>sv.action({dataset:{svAction:key,...data}});
 const submit=(kind,fields)=>sv.submit({querySelector:select,dataset:{form:'statev-'+kind},fields});
 const connect=(fields={factories:'on',buildings:'on'})=>{
  select('[data-sv-key]').value='test-session-only';
  return submit('connect',fields);
 };
 const open=(index=0,list='factories')=>action('select',{list,index});
 return {api,sv,storage,select,events,calls,replies,action,submit,connect,open,page:()=>sv.pageStateV()};
}

test('StateV trennt Sitzungen nach Charakter, lädt nur Gewähltes und speichert nur eigene Planungswerte',async()=>{
 const h=hub();
 assert.match(h.page(),/VNET verbinden/);
 assert.equal(h.calls.length,0);
 await h.connect();
 assert.equal(h.select('[data-sv-key]').value,'');
 assert.deepEqual(h.calls,['factory/list/','building/list']);
 assert.match(h.page(),/Werkstatt &lt;b&gt;Nord&lt;\/b&gt;/);
 h.open();
 await h.submit('load');
 assert.deepEqual(h.calls.slice(2),['factory/inventory/f','factory/machine/f']);
 await h.submit('plans',{item:'Stahl',minimum:'15',price:'12.50'});
 assert.match(h.page(),/Einkauf gesamt · 100 \$/);
 const data=JSON.parse(h.storage.get('rp-desk-data-v1'));
 assert.equal(h.api.validImport(data),true);
 assert.deepEqual(data.characters[0].statevPlans,[{id:'f',items:[{item:'Stahl',minimum:15,price:12.5}]}]);
 assert.doesNotMatch(JSON.stringify(data),/test-session-only|Werkstatt|Alta Street|totalWeight|singleWeight/);
 assert.deepEqual(data.inventory,[]);
 h.action('back');h.open(1);
 assert.doesNotMatch(h.page(),/Stahl|Einkauf gesamt/);
 h.api.ui.charId='b';
 assert.match(h.page(),/VNET verbinden/);
 assert.doesNotMatch(h.page(),/Werkstatt|Stahl/);
 h.api.ui.charId='a';
 h.action('back');h.open();
 assert.match(h.page(),/Einkauf gesamt/);
 h.action('disconnect');
 assert.match(h.page(),/VNET verbinden/);
 assert.doesNotMatch(h.page(),/Werkstatt|Stahl/);
 assert.equal(h.api.char().statevPlans.length,1);
 data.characters[0].statevPlans[0].items[0].minimum=-1;
 assert.equal(h.api.validImport(data),false);
 await h.action('clear');
 assert.equal(h.api.char().statevPlans,undefined);
});

test('Teilzugriff, veraltete Bestände und fehlendes Premium bleiben erkennbar',async()=>{
 const h=hub();
 delete h.replies['building/list'];
 await h.connect();
 assert.match(h.page(),/Werkstatt/);
 assert.match(h.page(),/Berechtigung.*building/);
 h.open();
 await h.submit('load');
 delete h.replies['factory/machine/f'];
 await h.submit('load');
 assert.match(h.page(),/Letzter erfolgreicher Stand/);
 assert.match(h.page(),/>7<\/strong>/);
 await h.submit('load',{counter:'on'});
 assert.match(h.page(),/Bestandsdaten fehlen/);
 assert.doesNotMatch(h.page(),/Einkauf gesamt/);
 delete h.replies['factory/productions/f'];
 h.action('tab',{tab:'production'});
 await h.submit('load');
 assert.match(h.page(),/Premium/);
 assert.doesNotMatch(h.page(),/private-error|test-session-only/);
});

test('Immobilien, Angebote und Produktionsbedarf werden explizit abgerufen und nie an StateV zurückgeschrieben',async()=>{
 const h=hub();
 const offer={item:'Stahl',pricePerUnit:2,totalPrice:10,availableAmount:5,createdAt:'2026-01-01T10:00:00Z'};
 h.replies['factory/marketoffers/buy/f']=[{...offer,listPrice:3}];
 h.replies['factory/marketoffers/sell/f']=[];
 await h.connect();
 h.open(0,'buildings');
 await h.submit('load');
 assert.match(h.page(),/40 %/);
 h.action('back');h.open();
 h.action('tab',{tab:'market'});await h.submit('load');
 assert.match(h.page(),/Ankauf · 1/);
 h.action('tab',{tab:'production'});await h.submit('load');
 await h.action('base-stock');
 const before=h.calls.length;
 h.submit('production',{recipeIndex:0,runs:5});
 assert.match(h.page(),/Mögliche Durchläufe<\/span><b>3/);
 assert.match(h.page(),/badge-red">3</);
 assert.equal(h.calls.length,before);
 h.events.pagehide();
 assert.match(h.page(),/VNET verbinden/);
});

test('Trennen und Neuanmeldung während des Abrufs verwerfen die alte Antwort',async()=>{
 const h=hub();
 let release;
 h.replies['factory/list/']=()=>new Promise(resolve=>{release=resolve});
 const pending=h.connect({factories:'on'});
 h.action('disconnect');
 await h.connect({buildings:'on'});
 release(Response.json([{id:'lost',name:'Veraltet'}]));
 await pending;
 assert.match(h.page(),/Alta Street/);
 assert.doesNotMatch(h.page(),/Veraltet/);
});

test('Zimmer sind ein getrennter Abruf und enthalten keine Mieterdaten',async()=>{
 const h=hub();
 h.replies['building/rooms/b']=[{id:'one',hash:'zimmer_1',name:'Zimmer <1>',rent:500,occupied:false,interior:'Modern',tenantName:'Privat'}];
 await h.connect({buildings:'on'});
 h.open(0,'buildings');
 h.action('tab',{tab:'rooms'});
 assert.deepEqual(h.calls,['building/list']);
 await h.submit('load');
 assert.deepEqual(h.calls,['building/list','building/rooms/b']);
 assert.match(h.page(),/1 von 1 frei/);
 assert.match(h.page(),/Zimmer &lt;1&gt;/);
 assert.doesNotMatch(h.page(),/Privat/);
 assert.doesNotMatch(JSON.stringify(h.api.db),/zimmer_1|Modern|Privat/);
});

test('Eigene Rezepte funktionieren ohne Premium, lassen sich bearbeiten und lokal löschen',async()=>{
 const h=hub();
 await h.connect({factories:'on'});
 h.open();
 h.action('tab',{tab:'production'});
 await h.action('base-stock');
 const recipe={itemName:'Schloss',material:'Stahl',amount:'2'};
 await h.submit('recipe',recipe);
 await h.submit('production',{recipeIndex:0,runs:6});
 assert.match(h.page(),/Mögliche Durchläufe<\/span><b>3/);
 assert.match(h.page(),/badge-red">5</);
 assert.deepEqual(h.calls,['factory/list/','factory/inventory/f','factory/machine/f']);
 h.action('edit-recipe',{index:'0'});
 assert.match(h.page(),/value="Schloss"/);
 await h.submit('recipe',{...recipe,amount:'1'});
 assert.match(h.page(),/Mögliche Durchläufe<\/span><b>7/);
 await h.submit('load');
 assert.match(h.page(),/Tür · Premium/);
 assert.equal(h.calls.at(-1),'factory/productions/f');
 h.action('tab',{tab:'stock'});
 await h.submit('plans',{item:'Stahl',minimum:'12',price:'2'});
 const saved=JSON.parse(h.storage.get('rp-desk-data-v1'));
 assert.equal(h.api.validImport(saved),true);
 assert.equal(saved.characters[0].statevPlans[0].recipes[0].itemName,'Schloss');
 assert.doesNotMatch(JSON.stringify(saved),/Tür|totalWeight/);
 saved.characters[0].statevPlans[0].recipes[0].neededItems[0].amount=-1;
 assert.equal(h.api.validImport(saved),false);
 h.action('tab',{tab:'production'});
 await h.action('delete-recipe',{index:0});
 assert.doesNotMatch(h.page(),/Schloss/);
 assert.equal(h.api.char().statevPlans[0].items[0].minimum,12);
});

test('Fehler beim Speichern oder Löschen lassen die bisherigen Planungswerte unverändert',async()=>{
 const h=hub();
 await h.connect({factories:'on'});
 h.open();await h.submit('load');
 await h.submit('plans',{item:'Stahl',minimum:'4',price:'1'});
 const plans=h.api.char().statevPlans;
 h.storage.set=()=>{throw new Error('Speicher voll')};
 await h.submit('plans',{item:'Stahl',minimum:'100',price:'8'});
 assert.equal(h.api.char().statevPlans,plans);
 await h.action('clear');
 assert.equal(h.api.char().statevPlans,plans);
});
