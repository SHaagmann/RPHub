(function(root){
'use strict';

const base='https://api.statev.de/req/';
const invalid=()=>{throw failure('Ungültige StateV-Daten.')};
const field=test=>value=>test(value)?value:invalid();
const nullable=read=>value=>value==null?null:read(value);
const list=read=>values=>Array.isArray(values)?values.map(read):invalid();

// Build new objects from documented fields only. In particular, never pass
// arbitrary response metadata, remote icons or raw API errors to the UI.
const record=fields=>value=>{
 if(!value||typeof value!=='object'||Array.isArray(value))invalid();
 return Object.fromEntries(Object.entries(fields).map(([key,read])=>[key,read(value[key])]));
};
const text=field(value=>typeof value==='string');
const name=field(value=>typeof value==='string'&&value.trim()!=='');
const id=field(value=>typeof value==='string'&&/^[a-zA-Z0-9_-]+$/.test(value));
const amount=field(value=>Number.isFinite(value)&&value>=0);
const count=field(value=>Number.isSafeInteger(value)&&value>=0);
const building={id,hash:nullable(text),label:nullable(text),address:nullable(text)};
const stock={item:name,amount,singleWeight:amount,totalWeight:amount};
const inventory=record({totalWeight:amount,items:list(record(stock))});
const offer={
 item:name,pricePerUnit:amount,totalPrice:amount,availableAmount:amount,
 createdAt:field(value=>typeof value==='string'&&Number.isFinite(Date.parse(value)))
};

// These are the only paths allowed to receive a token. The suffix :id is
// replaced with a validated path component for the selected company/building.
const resources={
 factories:{
  path:'factory/list/',scope:'factory',
  read:list(record({id,name,isOpen:nullable(field(value=>typeof value==='boolean')),address:nullable(text),type:nullable(text)}))
 },
 buildings:{path:'building/list',scope:'building',read:list(record(building))},
 buildingDetails:{
  path:'building/details/:id',scope:'building.details',
  read:record({...building,area:nullable(text),garageSlots:count,price:nullable(amount),totalRooms:count,occupiedRooms:count,freeRooms:count})
 },
 buildingRooms:{
  path:'building/rooms/:id',scope:'building.rooms',
  read:list(record({id,hash:text,name:nullable(text),rent:amount,occupied:field(value=>typeof value==='boolean'),interior:text}))
 },
 inventory:{path:'factory/inventory/:id',scope:'factory.inventory',read:inventory},
 machine:{path:'factory/machine/:id',scope:'factory.inventory',read:inventory},
 counter:{
  path:'factory/counter/:id',scope:'factory.counter',
  read:record({totalWeight:amount,items:list(record({...stock,price:amount}))})
 },
 sell:{path:'factory/marketoffers/sell/:id',scope:'market',read:list(record(offer))},
 buy:{path:'factory/marketoffers/buy/:id',scope:'market',read:list(record({...offer,listPrice:amount}))},
 productions:{
  path:'factory/productions/:id',scope:'factory.productions',
  read:list(record({itemName:name,neededItems:list(record({name,amount}))}))
 }
};

function failure(message,status=0){
 return Object.assign(new Error(message),{status});
}
function cancelled(){
 return Object.assign(failure('StateV-Verbindung getrennt.'),{name:'AbortError'});
}
function limitError(retryAt){
 const seconds=Math.max(1,Math.ceil((retryAt-Date.now())/1000));
 return Object.assign(failure(`Zu viele Anfragen. Bitte in ${seconds} Sekunden erneut versuchen.`,429),{retryAt});
}
function retryTime(value){
 const now=Date.now();
 const wait=/^\d+$/.test(value)?Number(value)*1000:Date.parse(value)-now;
 return now+(Number.isFinite(wait)&&wait>0?wait:60000);
}
function httpError(status,scope){
 if(status===401)return failure('StateV verweigert den Zugriff. Prüfe den API-Key und die Berechtigungen.',status);
 if(status===400||status===403){
  const hint=scope==='factory.productions'?' Für Rezepte ist Premium nötig.':scope==='factory.counter'?' Die Firma muss eine Theke unterstützen.':'';
  return failure(`Zugriff nicht möglich. Prüfe die Berechtigung „${scope}“ im VNET.${hint}`,status);
 }
 if(status===404)return failure('StateV konnte den angeforderten Eintrag nicht finden.',status);
 return failure(`Anfrage an StateV fehlgeschlagen (HTTP ${status}).`,status);
}

function createClient(key){
 key=typeof key==='string'?key.trim():'';
 if(!/^[!-~]+$/.test(key))throw failure('Bitte nur den API-Key aus dem VNET eingeben.');
 const active=new Set();
 let retryAt=0;

 function close(){
  key='';
  for(const controller of active)controller.abort();
  active.clear();
 }

 async function get(resource,entryId){
  if(!key)throw cancelled();
  if(Date.now()<retryAt)throw limitError(retryAt);
  if(!Object.hasOwn(resources,resource))throw failure('Unbekannter StateV-Bereich.');
  const {path,read,scope}=resources[resource];
  const url=base+(path.endsWith(':id')?path.replace(':id',id(entryId)):path);
  const controller=new AbortController();
  active.add(controller);
  const timer=setTimeout(()=>controller.abort(),15000);
  function checkActive(){
   if(!key)throw cancelled();
   if(controller.signal.aborted)throw failure('Zeitüberschreitung bei StateV. Bitte erneut versuchen.');
  }
  try{
   let response;
   try{
    response=await fetch(url,{
     method:'GET',headers:{Authorization:'Bearer '+key},signal:controller.signal,
     cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'
    });
   }catch{
    throw failure('StateV ist nicht erreichbar. Prüfe deine Verbindung und den Browserzugriff.');
   }
   if(response.status===429){
    retryAt=Math.max(retryAt,retryTime(response.headers?.get?.('Retry-After')));
    throw limitError(retryAt);
   }
   if(!response.ok)throw httpError(response.status,scope);
   let result;
   try{
    result=read(await response.json());
    if(resource==='buildingDetails'&&result.id!==entryId)invalid();
   }catch{
    throw failure('Die Antwort von StateV ist unvollständig oder ungültig.');
   }
   // Ignore late results if the connection closed during JSON parsing.
   checkActive();
   return result;
  }catch(error){
   checkActive();
   throw error;
  }finally{
   clearTimeout(timer);
   active.delete(controller);
  }
 }
 return {get,close};
}

const api={createClient};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.RPStateVApi=api;
})(typeof window!=='undefined'?window:globalThis);
