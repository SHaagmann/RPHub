window.RPDeskPages = window.RPDeskPages || {};
window.RPDeskPages.statev = (()=>{
'use strict';
const {$,char,ui,esc,head,ico,empty,badge,fmtMoney,formatDate,toolVisible,copyText,persist,toast}=window.RPDesk;
const planning=window.RPStateVPlanning;

// Sessions are private to this tab, never part of db, ui, or a backup.
// Use the character object itself so a restored profile can't inherit an old key.
const sessions=new Map();
const lists={factories:'Firmen',buildings:'Immobilien'};
const resources={...lists,inventory:'Lager',machine:'Maschinenlager',counter:'Theke',
 productions:'Rezepte',sell:'Verkauf',buy:'Ankauf',buildingDetails:'Immobiliendetails',buildingRooms:'Zimmer'};
const stamp=date=>new Date(date).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'medium'});
const button=(action,label,attrs='',style='button-quiet')=>
 `<button type="button" class="button button-small ${style}" data-sv-action="${action}" ${attrs}>${label}</button>`;
const alertBox=text=>text?`<p class="notice warning" role="alert">${esc(text)}</p>`:'';
const labelOf=item=>item.name||item.label||item.address||item.hash||'Immobilie';

function disconnect(profile){
 sessions.get(profile)?.client?.close();
 sessions.delete(profile);
 if(profile===char())window.RPDeskPages.map?.clearStateVTarget?.();
}
function disconnectAll(){
 for(const profile of sessions.keys())disconnect(profile);
}
function refresh(profile){
 if(ui.page==='statev'&&profile===char())$('#content').innerHTML=pageStateV();
}
window.addEventListener?.('pagehide',()=>{
 disconnectAll();
 if(ui.page==='statev')refresh(char());
});

function signIn(s){
 const choice=key=>`<label class="tool-setting"><input type="checkbox" name="${key}" ${!s||s.sources.includes(key)?'checked':''}>${lists[key]}</label>`;
 return `<div class="grid">
  <section class="panel panel-pad span-7">
   <div class="panel-head"><h2>VNET verbinden</h2>${badge('Nur Lesezugriff')}</div>
   <form autocomplete="off" data-form="statev-connect" class="sv-connect">
    <label class="field">StateV-API-Key für ${esc(char().name)}
     <input type="password" data-sv-key autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="API-Key aus dem VNET einfügen">
    </label>
    <div class="tool-settings">${choice('factories')}${choice('buildings')}</div>
    ${alertBox(s?.error)}
    <div><button class="button">${ico('network',16)} Verbinden und Übersicht laden</button></div>
   </form>
   <p class="hint">Nur eigene Firmen und Immobilien sind abrufbar. Die Verbindung gilt für diesen Charakter in diesem Tab. Beim Trennen oder Neuladen werden Schlüssel und abgerufene Daten verworfen.</p>
  </section>
  <aside class="panel panel-pad span-5">
   <h2>Welche Rechte brauche ich?</h2>
   <p class="hint">Erstelle im VNET im Browser unter Einstellungen einen API-Key. Wähle nur die benötigten Berechtigungen. Ein API-Secret wird nicht benötigt.</p>
   <dl class="sv-scopes">
    <dt>Firmen</dt><dd>factory</dd><dt>Adresse und Status</dt><dd>factory.details</dd>
    <dt>Lager und Maschinen</dt><dd>factory.inventory</dd><dt>Theke</dt><dd>factory.counter</dd>
    <dt>Eigene Angebote</dt><dd>market</dd><dt>Rezepte mit Premium</dt><dd>factory.productions</dd>
    <dt>Immobilien</dt><dd>building</dd><dt>Belegung und Preis</dt><dd>building.details</dd>
    <dt>Zimmer und Miete</dt><dd>building.rooms</dd>
   </dl>
   <a class="button-link" href="https://api.statev.de/getting-started/scopes/" target="_blank" rel="noopener noreferrer">StateV-Dokumentation ↗</a>
  </aside>
 </div>`;
}

function localSettings(profile){
 if(!profile.statevPlans?.length&&!Object.keys(profile.statevLocations||{}).length)return '';
 return `<details class="sv-local panel panel-pad"><summary>Lokale Daten von ${esc(profile.name)}</summary>
  <p class="hint">Eigene Rezepte, Mindestbestände und Preise für ${profile.statevPlans?.length||0} Firmen sowie ${Object.keys(profile.statevLocations||{}).length} bestätigte Kartenpunkte bleiben nach dem Trennen in deinem Profil und in dessen Backups erhalten.</p>
  ${button('clear','Planung und Kartenpunkte löschen','','button-danger')}</details>`;
}

function overview(s){
 return `<div class="grid">${s.sources.map(key=>{
  const list=s[key];
  const kind=key==='factories'?'factory':'building';
  const cards=list?.data.map((item,index)=>{
   const attrs=`data-list="${key}" data-index="${index}"`;
   const status=item.isOpen==null?'':item.isOpen?badge('Geöffnet','green'):badge('Geschlossen');
   return `<article class="sv-card">
    <div class="sv-line"><h3>${esc(labelOf(item))}</h3>${status}</div>
    <div class="hint">${esc([item.type,item.address].filter(Boolean).join(' · ')||'Keine Adresse verfügbar')}</div>
    <div class="form-actions">${button('select',kind==='factory'?'Firma öffnen':'Immobilie öffnen',attrs,'')}
    ${toolVisible('map')?button('locate',ico('pin',14)+' RP-Karte',attrs):''}</div>
   </article>`;
  }).join('');
  return `<section class="panel panel-pad span-12">
   <div class="panel-head"><h2>${lists[key]} ${list?badge(list.data.length):''}</h2><span class="hint">${list?'Stand '+stamp(list.at):''}</span></div>
   ${alertBox(s.errors[key])}
   ${list?.data.length?`<div class="sv-cards">${cards}</div>`:list?empty('Keine eigenen '+lists[key]+' gefunden.') :''}
  </section>`;
 }).join('')}</div>`;
}

function market(data){
 return ['sell','buy'].map(key=>{
  const offers=data[key],title=key==='sell'?'Verkauf':'Ankauf';
  if(!offers)return '';
  const total=offers.reduce((sum,row)=>sum+row.totalPrice,0);
  return `<section class="panel panel-pad span-12">
   <div class="panel-head"><h2>${title} · ${offers.length}</h2><strong>${fmtMoney(total)}</strong></div>
   ${offers.length?`<div class="table-wrap"><table class="mini-table">
    <thead><tr><th>Artikel</th><th>Menge</th><th>Stückpreis</th><th>Gesamt</th><th>Erstellt</th></tr></thead>
    <tbody>${offers.map(row=>`<tr><td>${esc(row.item)}</td><td>${row.availableAmount.toLocaleString('de-DE')}</td>
     <td>${fmtMoney(row.pricePerUnit)}</td><td>${fmtMoney(row.totalPrice)}</td><td>${esc(formatDate(row.createdAt,true))}</td></tr>`).join('')}</tbody>
   </table></div>`:'<p class="hint">Keine Angebote vorhanden.</p>'}
  </section>`;
 }).join('');
}
function roomList(rooms){
 if(!rooms)return '';
 if(!rooms.length)return '<section class="panel panel-pad span-12">Keine Zimmer vorhanden.</section>';
 const available=rooms.filter(room=>!room.occupied).length;
 return `<section class="panel panel-pad span-12">
  <div class="panel-head"><h2>Zimmer</h2>${badge(available+' von '+rooms.length+' frei')}</div>
  <div class="table-wrap"><table class="mini-table">
   <thead><tr><th>Zimmer</th><th>Status</th><th>Miete</th><th>Einrichtung</th></tr></thead>
   <tbody>${rooms.map(room=>`<tr><td>${esc(room.name||room.hash)}</td>
    <td>${room.occupied?badge('Belegt'):badge('Frei','green')}</td>
    <td>${fmtMoney(room.rent)}</td><td>${esc(room.interior)}</td></tr>`).join('')}</tbody>
  </table></div>
 </section>`;
}
function buildingInfo(item){
 if(!item)return '';
 const occupancy=item.totalRooms?Math.round(item.occupiedRooms*100/item.totalRooms)+' %':'–';
 return `<section class="panel panel-pad span-12"><h2>${esc(item.area||'Immobilie')}</h2>
  <div class="metric-strip">${[['Belegt',item.occupiedRooms+' / '+item.totalRooms],['Auslastung',occupancy],['Frei',item.freeRooms],
    ['Garagenplätze',item.garageSlots],['Preis',item.price==null?'–':fmtMoney(item.price)]].map(([label,value])=>
    `<div class="metric"><span>${label}</span><b>${value}</b></div>`).join('')}</div>
 </section>`;
}

function planFor(s){
 return char().statevPlans?.find(plan=>plan.id===s.item.id)||{id:s.item.id,items:[]};
}
function planningData(s){
 const detail=s.detail,plan=planFor(s),localRecipes=plan.recipes||[];
 return {...detail.stock?.data,plans:plan.items,localRecipes,
  productions:[...localRecipes,...(detail.production?.data.productions||[])],
  recipeIndex:detail.recipeIndex,runs:detail.runs,editIndex:detail.editIndex,draft:detail.draft};
}
const tabs={stock:'Lager',production:'Produktion',market:'Marktplatz',building:'Immobilie',rooms:'Zimmer'};
const descriptions={
 stock:'Lager und Maschinenlager benötigen factory.inventory. Die optionale Theke benötigt factory.counter.',
 production:'Eigene Rezepte kannst du ohne Premium anlegen. StateV-Rezepte benötigen Premium und factory.productions. Bestände und Einkaufspreise aktualisierst du im Lager.',
 market:'Eigene An- und Verkaufsangebote deiner Firma. Benötigte Berechtigung: market.',
 building:'Belegung, Garagenplätze und Preis der Immobilie. Benötigte Berechtigung: building.details.',
 rooms:'Belegung, Miete und Einrichtung pro Zimmer. Benötigte Berechtigung: building.rooms.'
};
const loadLabels={stock:'Bestände laden',production:'Premium-Rezepte laden',market:'Angebote laden',building:'Details laden',rooms:'Zimmer laden'};
const factoryTabs=['stock','production','market'],buildingTabs=['building','rooms'];
function details(s){
 const {tab,item,detail}=s,group=detail[tab];
 const options=buildingTabs.includes(tab)?buildingTabs:factoryTabs;
 let body='';
 if(tab==='stock'&&group)body=planning.renderStock(planningData(s));
 if(tab==='production'){
  const data=planningData(s);
  body=planning.renderRecipeEditor(data);
  if(data.productions.length||group?.at)body+=planning.renderProduction(data);
 }
 if(tab==='market'&&group)body=market(group.data);
 if(tab==='building'&&group)body=buildingInfo(group.data.buildingDetails);
 if(tab==='rooms'&&group)body=roomList(group.data.buildingRooms);
 const stockError=tab==='production'?detail.stock?.error:'';
 const status=group?.at?`Stand ${stamp(group.at)}`:'';
 return `<div class="grid">
  <section class="panel panel-pad span-12">
   <div class="panel-head">
    <div><h2>${esc(labelOf(item))}</h2><span class="hint">${esc(item.address)}</span></div>
    ${button('back','← Übersicht')}
   </div>
   <div class="sv-tabs">${options.map(name=>button('tab',tabs[name],`data-tab="${name}" aria-pressed="${tab===name}"`,tab===name?'':'button-quiet')).join('')}</div>
   <p class="hint">${descriptions[tab]}</p>
   <form data-form="statev-load" class="sv-line">
    ${tab==='stock'?`<label class="tool-setting"><input name="counter" type="checkbox" ${detail.counter?'checked':''}>Theke einbeziehen</label>`:''}
    <button class="button button-small">${group?.at?(tab==='production'?'Premium-Rezepte aktualisieren':'Aktualisieren'):loadLabels[tab]}</button>
    ${tab==='production'&&!detail.stock?.at?button('base-stock','Bestände laden'):''}
    <small class="hint">${status}${tab==='production'&&detail.stock?.at?' · Lager '+stamp(detail.stock.at):''}</small>
   </form>
   ${alertBox(group?.error)}${alertBox(stockError)}
  </section>
  ${body}
 </div>`;
}

function pageStateV(){
 const profile=char();
 if(!profile)return head('StateV','Verbinde deine Firmen und Immobilien.')+empty('Lege zuerst einen Charakter an.');
 const s=sessions.get(profile),connected=!!s?.client;
 const actions=connected?
  ((!s.item&&!s.busy?button('refresh','Übersicht aktualisieren'):'')+button('disconnect','Trennen')):'';
 const sub=connected?`Verbindung für <strong>${esc(profile.name)}</strong> · Manueller Abruf`:'Firmen und eigene Immobilien aus dem VNET abrufen und lokal planen.';
 const content=s?.busy?`<div class="panel panel-pad sv-loading" role="status">${esc(s.busy)} …</div>`:
  !connected?signIn(s):s.item?details(s):overview(s);
 return `<div class="sv-page">${head('StateV',sub,actions)}${content}${s?.busy?'':localSettings(profile)}</div>`;
}

// Never mix past and current values in a stock total. A failed refresh
// retains a previous complete snapshot and clearly marks it as outdated.
async function batch(client,keys,id){
 const data={},errors=[];
 for(const key of keys){
  try{data[key]=await client.get(key,id)}
  catch(error){
   if(error.name==='AbortError')throw error;
   data[key]=null;
   errors.push(resources[key]+' · '+error.message);
  }
 }
 return {data,at:keys.some(key=>data[key]!==null)?Date.now():null,error:errors.join(' ')};
}
function snapshot(previous,next){
 if(next.error&&previous?.at&&!previous.error)return {...previous,error:next.error+' Letzter erfolgreicher Stand wird angezeigt.',stale:true};
 if(next.error&&previous?.stale)return {...previous,error:next.error+' Letzter erfolgreicher Stand wird angezeigt.'};
 return next;
}
async function loadOverview(s){
 s.errors={};
 for(const source of s.sources){
  const next=await batch(s.client,[source]);
  if(next.error){
   s.errors[source]=next.error+(s[source]?' Letzter erfolgreicher Stand wird angezeigt.':'');
   continue;
  }
  s[source]={data:next.data[source],at:next.at};
  const ids=new Set(s[source].data.map(item=>item.id));
  for(const key of s.cache.keys())if(key.startsWith(source+':')&&!ids.has(key.slice(source.length+1)))s.cache.delete(key);
 }
 if(!s.sources.some(key=>s[key])){
  s.client.close();
  s.client=null;
  s.error=[...new Set(Object.values(s.errors))].join(' ');
 }
}
async function loadDetail(s,tab,withCounter=false){
 const {item,detail,client}=s;
 if(tab==='stock'){
  const keys=withCounter?['inventory','machine','counter']:['inventory','machine'];
  const next=await batch(client,keys,item.id);
  detail.stock=snapshot(withCounter===detail.counter?detail.stock:null,next);
  detail.counter=withCounter;
  return;
 }
 const keys={production:['productions'],market:['sell','buy'],building:['buildingDetails'],rooms:['buildingRooms']};
 detail[tab]=snapshot(detail[tab],await batch(client,keys[tab],item.id));
 if(tab==='production'&&!detail.production.error)detail.recipeIndex=0;
}
async function run(s,operation){
 const profile=char();
 s.busy=s.item?tabs[s.tab]+' wird aktualisiert':'Übersicht wird abgerufen';
 refresh(profile);
 try{await operation()}
 catch(error){
  if(error.name!=='AbortError'&&sessions.get(profile)===s){
   disconnect(profile);
   refresh(profile);
   toast('StateV-Abruf fehlgeschlagen. Bitte erneut verbinden.',true);
  }
 }finally{
  s.busy='';
  if(sessions.get(profile)===s)refresh(profile);
 }
}
// Keep unsaved prices in the current company's tab session across refreshes.
function draft(input){
 const detail=sessions.get(char())?.detail,row=input.closest('tr');
 if(!detail||!row)return;
 detail.draft??=new Map();
 detail.draft.set($('[name=item]',row).value,{
  minimum:$('[name=minimum]',row).value,price:$('[name=price]',row).value
 });
 $('[data-sv-draft]',input.form).hidden=false;
}
async function updateLocal(changes,afterSave){
 const profile=char(),previous={};
 for(const [key,value] of Object.entries(changes)){
  previous[key]=profile[key];
  if(value===undefined)delete profile[key];
  else profile[key]=value;
 }
 if(!await persist()){
  for(const [key,value] of Object.entries(previous)){
   if(profile[key]!==changes[key])continue;
   if(value===undefined)delete profile[key];
   else profile[key]=value;
  }
  toast('StateV-Planung konnte nicht gespeichert werden.',true);
  return;
 }
 afterSave();
 refresh(profile);
}
function updatePlan(plan,afterSave){
 const plans=(char().statevPlans||[]).filter(row=>row.id!==plan.id);
 if(plan.items.length||plan.recipes?.length)plans.push(plan);
 return updateLocal({statevPlans:plans},afterSave);
}
function saveRecipe(s,form){
 const fields=new FormData(form),itemName=fields.get('itemName')?.trim(),amounts=fields.getAll('amount');
 const neededItems=fields.getAll('material').map((name,i)=>({name:name.trim(),amount:Number(amounts[i])}));
 if(!itemName||!neededItems.length||neededItems.some(row=>!row.name||!Number.isFinite(row.amount)||row.amount<=0)){
  toast('Bitte Rezept und Materialien mit positiven Mengen eintragen.',true);return;
 }
 const plan=planFor(s),detail=s.detail;
 const recipes=[...(plan.recipes||[])],index=detail.editIndex??recipes.length;
 if(recipes.some((r,i)=>i!==index&&r.itemName===itemName)){
  toast('Ein eigenes Rezept mit diesem Namen ist bereits vorhanden.',true);return;
 }
 recipes[index]={itemName,neededItems};
 return updatePlan({...plan,recipes},()=>{
  detail.recipeIndex=index;
  delete detail.editIndex;
  toast('Rezept lokal gespeichert.');
 });
}
function savePlans(s,form){
 const values=new FormData(form),minimums=values.getAll('minimum'),prices=values.getAll('price');
 const items=values.getAll('item').map((item,i)=>({
  item,minimum:Number(minimums[i]),price:prices[i]===''?null:Number(prices[i])
 })).filter(row=>row.minimum!==0||row.price!==null);
 if(items.some(row=>!Number.isSafeInteger(row.minimum)||row.minimum<0||
  row.price!==null&&(!Number.isFinite(row.price)||row.price<0))){
  toast('Bitte gültige Mindestbestände und Preise eingeben.',true);return;
 }
 const detail=s.detail;
 return updatePlan({...planFor(s),items},()=>{
  delete detail.draft;
  toast('Planungswerte lokal gespeichert.');
 });
}
function submit(form){
 const profile=char();
 if(ui.page!=='statev'||!profile)return;
 const s=sessions.get(profile);
 if(s?.busy)return;
 if(form.dataset.form==='statev-connect'&&!s?.client){
  const input=$('[data-sv-key]',form);
  const values=new FormData(form);
  const sources=Object.keys(lists).filter(key=>values.has(key));
  if(!sources.length){toast('Bitte Firmen oder Immobilien auswählen.',true);return}
  let client;
  try{client=window.RPStateVApi.createClient(input.value)}
  catch(error){toast(error.message,true);return}
  finally{input.value=''}
  const session={client,sources,cache:new Map()};
  sessions.set(profile,session);
  return run(session,()=>loadOverview(session));
 }
 if(!s?.item)return;
 if(form.dataset.form==='statev-load'){
  const counter=new FormData(form).has('counter');
  return run(s,()=>loadDetail(s,s.tab,counter));
 }
 if(form.dataset.form==='statev-recipe'&&s.tab==='production')return saveRecipe(s,form);
 if(form.dataset.form==='statev-plans'&&s.tab==='stock')return savePlans(s,form);
 if(form.dataset.form==='statev-production'&&s.tab==='production'){
  const values=new FormData(form),index=Number(values.get('recipeIndex')),runs=Number(values.get('runs'));
  if(!planningData(s).productions[index]||!Number.isSafeInteger(runs)||runs<1||runs>100000)return;
  s.detail.recipeIndex=index;s.detail.runs=runs;
  refresh(profile);
 }
}

function action(el,navigate){
 const profile=char(),s=sessions.get(profile);
 if(!profile||ui.page!=='statev')return;
 const {svAction:key,list,index,tab}=el.dataset;
 if(key==='disconnect'){disconnect(profile);refresh(profile);return}
 if(s?.busy)return;
 if(key==='clear'){
  if(!confirm('Alle lokalen StateV-Planungswerte und bestätigten Kartenpunkte dieses Charakters löschen?'))return;
  return updateLocal({statevPlans:undefined,statevLocations:undefined},()=>{
   for(const detail of s?.cache?.values()||[]){
    delete detail.editIndex;
    delete detail.draft;
    detail.recipeIndex=0;
   }
   window.RPDeskPages.map?.clearStateVTarget?.();
  });
 }
 if(!s?.client)return;
 if(key==='refresh')return run(s,()=>loadOverview(s));
 if(key==='back'){s.item=null;s.detail=null;refresh(profile);return}
 const options=buildingTabs.includes(s.tab)?buildingTabs:factoryTabs;
 if(key==='tab'&&options.includes(tab)){
  s.tab=tab;refresh(profile);return;
 }
 if(key==='discard'){delete s.detail.draft;refresh(profile);return}
 if(s.tab==='production'&&s.item){
  if(key==='base-stock')return run(s,()=>loadDetail(s,'stock'));
  if(key==='add-material'||key==='remove-material')return planning.changeMaterialRow(el);
  const detail=s.detail,plan=planFor(s);
  if(key==='cancel-recipe'){delete detail.editIndex;refresh(profile);return}
  if(key==='edit-recipe'&&plan.recipes?.[index]){
   detail.editIndex=Number(index);
   refresh(profile);return;
  }
  if(key==='delete-recipe'&&plan.recipes?.[index]&&confirm('Eigenes Rezept löschen?')){
   const recipes=plan.recipes.filter((_,i)=>i!==Number(index));
   return updatePlan({...plan,recipes},()=>{
    delete detail.editIndex;
    detail.recipeIndex=0;
   });
  }
 }
 if(key==='copy-shopping'){
  const text=planning.shoppingText(planningData(s));
  if(text)copyText(text);
  return;
 }
 const item=s[list]?.data?.[index];
 if(!item)return;
 if(key==='locate'&&toolVisible('map')){
  navigate('map');
  window.RPDeskPages.map.locateAddress(item.address||'',{
   kind:list==='factories'?'factory':'building',id:item.id,name:labelOf(item)
  });
 }
 if(key==='select'){
  s.item=item;
  s.tab=list==='factories'?'stock':'building';
  const id=list+':'+item.id;
  if(!s.cache.has(id))s.cache.set(id,{counter:false});
  s.detail=s.cache.get(id);
  refresh(profile);
 }
}
return {pageStateV,submit,action,draft,disconnect,disconnectAll};
})();
