const test=require('node:test');
const assert=require('node:assert/strict');
const {createClient}=require('../js/statev-api.js');

const exampleKey='example-test-key';
const factory={id:'f1',name:'Werkstatt'};
const building={id:'b1',hash:'alta_1',label:null,address:'Alta Street 12'};
const room={id:'r1',hash:'room_1',name:null,rent:450,occupied:true,interior:'Motelzimmer'};
const details={...building,area:null,garageSlots:2,price:null,totalRooms:3,occupiedRooms:2,freeRooms:1};
const item={item:'Mehl',amount:3,singleWeight:0.5,totalWeight:1.5};
const stock={totalWeight:1.5,items:[item]};
const offer={item:'Mehl',pricePerUnit:3,totalPrice:12,availableAmount:4,createdAt:'2026-06-05T12:00:00Z'};

test('StateV sendet den Key nur im Header an die erlaubten GET-Pfade und gibt nur Nutzdaten zurück',async t=>{
 const client=createClient(exampleKey);
 const cases=[
  ['factories',undefined,'factory/list/',[{...factory,extra:'ignored'}],[{...factory,address:null,isOpen:null,type:null}]],
  ['buildings',undefined,'building/list',[building]],
  ['buildingDetails','b1','building/details/b1',details],
  ['buildingRooms','b1','building/rooms/b1',[
   {...room,interiorImage:'https://example.invalid/room.webp',interiorDetails:{},tenantName:'Privat'}
  ],[room]],
  ['inventory','f1','factory/inventory/f1',{...stock,items:[{...item,icon:'https://example.invalid/icon.png'}]},stock],
  ['machine','f1','factory/machine/f1',stock],
  ['counter','f1','factory/counter/f1',{...stock,items:[{...item,price:7}]}],
  ['buy','f1','factory/marketoffers/buy/f1',[{...offer,listPrice:5}]],
  ['sell','f1','factory/marketoffers/sell/f1',[offer]],
  ['productions','f1','factory/productions/f1',[{itemName:'Brot',neededItems:[{name:'Mehl',amount:2}]}]]
 ];
 const stub=t.mock.method(globalThis,'fetch',async()=>{});
 for(const [resource,id,path,data,expected=data] of cases){
  stub.mock.mockImplementation(async()=>Response.json(data));
  assert.deepEqual(await client.get(resource,id),expected);
  const [url,options]=stub.mock.calls.at(-1).arguments;
  assert.equal(url,'https://api.statev.de/req/'+path);
  assert.equal(options.headers.Authorization,'Bearer '+exampleKey);
  assert.equal(options.method,'GET');
  assert.equal(options.cache,'no-store');
  assert.equal(options.redirect,'error');
  assert.equal(options.credentials,'omit');
  assert.equal(options.referrerPolicy,'no-referrer');
 }
 assert.equal(JSON.stringify(client),'{}');
});

test('StateV weist ungültige Keys, Pfade, IDs und unpassende Antworten ab',async t=>{
 const stub=t.mock.method(globalThis,'fetch',async()=>Response.json([]));
 for(const key of ['',null,'Bearer '+exampleKey,'abc\nxyz'])assert.throws(()=>createClient(key));
 const client=createClient(exampleKey);
 await assert.rejects(client.get('constructor'));
 await assert.rejects(client.get('https://example.invalid'));
 for(const id of ['','../','?bad','..',undefined])await assert.rejects(client.get('inventory',id));
 assert.equal(stub.mock.callCount(),0);
 for(const [resource,body] of [
  ['buildingDetails',{...details,id:'wrong'}],
  ['buildingRooms',[{...room,occupied:'false'}]],
  ['buildingRooms',[{...room,rent:-1}]],
  ['inventory',{totalWeight:1,items:[{...item,amount:-3}]}],
  ['counter',stock],
  ['sell',[{...offer,createdAt:'unbekannt'}]],
  ['productions',[{itemName:'Brot',neededItems:[{amount:'2'}]}]],
  ['factories',[{...factory,isOpen:'yes'}]]
 ]){
  stub.mock.mockImplementation(async()=>Response.json(body));
  await assert.rejects(client.get(resource,'b1'),/ungültig/);
 }
});

test('Fehler bleiben verständlich und verraten weder Serverinhalt noch API-Key',async t=>{
 const client=createClient(exampleKey);
 const stub=t.mock.method(globalThis,'fetch',async()=>{throw new Error(exampleKey)});
 await assert.rejects(client.get('factories'),/nicht erreichbar/);
 for(const status of [200,400,401,403,404,500]){
  stub.mock.mockImplementation(async()=>new Response(exampleKey,{status}));
  await assert.rejects(client.get('productions','f1'),error=>{
   assert.equal(error.status,status===200?0:status);
   assert.ok(!error.message.includes(exampleKey));
   if(status===400||status===403)assert.match(error.message,/factory\.productions.*Premium/);
   return true;
  });
 }
});

test('429 beachtet Retry-After auch bei weiteren Ressourcen',async t=>{
 const client=createClient(exampleKey);
 const stub=t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:429,headers:{'Retry-After':'120'}}));
 const now=Date.now();
 for(const resource of ['factories','buildings']){
  await assert.rejects(client.get(resource),error=>error.status===429&&error.retryAt>=now+120000);
 }
 assert.equal(stub.mock.callCount(),1);
});

test('Trennen bricht laufende Anfragen ab und verwirft verspätete Ergebnisse',async t=>{
 const client=createClient(exampleKey);
 const stub=t.mock.method(globalThis,'fetch',async()=>Response.json([factory]));
 const pending=client.get('factories');
 client.close();
 assert.equal(stub.mock.calls[0].arguments[1].signal.aborted,true);
 await assert.rejects(pending,{name:'AbortError'});
 await assert.rejects(client.get('factories'),{name:'AbortError'});
 assert.equal(stub.mock.callCount(),1);
});

test('Eine ausbleibende Antwort wird abgebrochen, danach bleibt der Client nutzbar',async t=>{
 const client=createClient(exampleKey);
 let timeout;
 t.mock.method(globalThis,'setTimeout',fn=>{timeout=fn});
 const stub=t.mock.method(globalThis,'fetch',(_,options)=>new Promise((resolve,reject)=>{
  options.signal.addEventListener('abort',()=>reject(new Error()));
 }));
 const pending=client.get('factories');
 timeout();
 await assert.rejects(pending,/Zeitüberschreitung/);
 stub.mock.mockImplementation(async()=>Response.json([]));
 assert.deepEqual(await client.get('factories'),[]);
});
