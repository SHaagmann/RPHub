(function(root){
'use strict';

const quantity = new Intl.NumberFormat('de-DE',{maximumFractionDigits:6});
const amount = value => value == null ? '–' : quantity.format(value);
const money = value => value == null ? '–' : root.RPDesk.fmtMoney(value);
const round = value => Number(value.toPrecision(14));
const priceOf = (count,price) => count === 0 ? 0 : price == null ? null : round(count * price);
function sum(values){
 return values.includes(null) ? null : round(values.reduce((total,x)=>total+x,0));
}

// A missing response does not imply an empty warehouse. Only the optional counter
// can be left out intentionally (undefined), as opposed to a failed request (null).
function stockReport({inventory,machine,counter,plans,productions,draft}){
 const sources = [
  {key:'inventory',label:'Lager',data:inventory},
  {key:'machine',label:'Maschinenlager',data:machine}
 ];
 if(counter !== undefined)sources.push({key:'counter',label:'Theke',data:counter});
 const missing = sources.filter(s=>!s.data).map(s=>s.label);
 const byName = new Map();
 function row(item){
  if(!byName.has(item))byName.set(item,{item,minimum:0,price:null,counterPrices:new Set(),
   counts:Object.fromEntries(sources.map(s=>[s.key,s.data ? 0 : null]))});
  return byName.get(item);
 }
 for(const source of sources){
  for(const entry of source.data?.items || []){
   const record = row(entry.item);
   record.counts[source.key] = round(record.counts[source.key]+entry.amount);
   if(source.key==='counter' && Number.isFinite(entry.price))record.counterPrices.add(entry.price);
  }
 }
 for(const plan of plans || []){
  const record = row(plan.item);
  record.minimum = plan.minimum || 0;
  record.price = plan.price ?? null;
 }
 // Include absent recipe inputs so the user can set prices before buying materials.
 for(const recipe of productions || [])for(const input of recipe.neededItems)row(input.name);
 for(const item of draft?.keys() || [])row(item);
 const rows = [...byName.values()].sort((a,b)=>a.item.localeCompare(b.item,'de'));
 for(const record of rows){
  record.total = sum(Object.values(record.counts));
  record.shortage = record.total == null ? null : Math.max(0, round(record.minimum-record.total));
 }
 const shopping = rows.filter(r=>r.shortage>0);
 return {
  sources,missing,rows,shopping,
  weight:sum(sources.map(s=>s.data?.totalWeight ?? null)),
  value:missing.length ? null : sum(rows.map(r=>priceOf(r.total,r.price))),
  cost:missing.length ? null : sum(shopping.map(r=>priceOf(r.shortage,r.price)))
 };
}

function shoppingText(data){
 const {shopping,cost} = stockReport(data);
 if(!shopping.length)return '';
 const lines = shopping.map(r=>`${amount(r.shortage)} × ${r.item}${r.price==null?'':` · ${money(priceOf(r.shortage,r.price))}`}`);
 return ['Einkaufsliste',...lines,cost==null?'Einkaufspreise unvollständig':`Gesamt ${money(cost)}`].join('\n');
}

function productionReport({inventory,machine,plans,productions,recipeIndex=0,runs=1}){
 const recipe = productions?.[recipeIndex];
 if(!recipe || !recipe.neededItems.length || !Number.isSafeInteger(runs) || runs<1 || runs>100000)return null;
 const inputs = new Map();
 for(const {name,amount} of recipe.neededItems){
  if(!(amount>0))return null;
  inputs.set(name,round((inputs.get(name)||0)+amount));
 }
 const stock = stockReport({inventory,machine,plans,productions:[recipe]});
 const materials = stock.rows.filter(r=>inputs.has(r.item)).map(row=>{
  const perRun = inputs.get(row.item);
  const required = round(perRun*runs);
  const shortage = row.total==null ? null : Math.max(0,round(required-row.total));
  return {...row,perRun,required,shortage};
 });
 return {
  materials,missing:stock.missing,
  capacity:stock.missing.length ? null : Math.min(...materials.map(r=>Math.floor(round(r.total/r.perRun)))),
  cost:sum(materials.map(r=>priceOf(r.required,r.price))),
  restock:stock.missing.length ? null : sum(materials.map(r=>priceOf(r.shortage,r.price)))
 };
}

function metric(label,value){
 return `<div class="metric"><span>${label}</span><b>${value}</b></div>`;
}
function table(headers,body){
 return `<div class="table-wrap"><table class="mini-table"><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}
function incomplete(missing){
 return missing.length ? `<p class="notice warning">Bestandsdaten fehlen für ${missing.join(' und ')}. Gesamtmengen und Fehlmengen lassen sich erst nach erfolgreichem Abruf berechnen.</p>` : '';
}
function shortageLabel(value){
 return value>0 ? `<span class="badge badge-red">${amount(value)}</span>` : amount(value);
}
function renderStock(data){
 const {esc} = root.RPDesk;
 const {sources,missing,rows,shopping,weight,value,cost} = stockReport(data);
 const body = rows.map(row=>{
  const name = esc(row.item);
  const draft = data.draft?.get(row.item);
  const counterPrices = [...row.counterPrices].map(money).join(' / ');
  return `<tr>
   <td><strong>${name}</strong><input type="hidden" name="item" value="${name}"></td>
   ${sources.map(s=>`<td>${amount(row.counts[s.key])}${s.key==='counter' && counterPrices?`<br><small>je ${counterPrices}</small>`:''}</td>`).join('')}
   <td><strong>${amount(row.total)}</strong></td>
   <td><input class="control sv-plan-value" type="number" min="0" step="1" name="minimum" aria-label="Mindestbestand für ${name}" placeholder="0" value="${esc(draft?.minimum ?? (row.minimum || ''))}"></td>
   <td><input class="control sv-plan-value" type="number" min="0" step="0.01" name="price" aria-label="Einkaufspreis für ${name} in Dollar" placeholder="–" value="${esc(draft?.price ?? row.price ?? '')}"></td>
   <td>${shortageLabel(row.shortage)}</td>
  </tr>`;
 }).join('');
 const shoppingList = shopping.length ? `
  <div class="panel-head mt-18"><h3>Einkaufsliste</h3>
   <button type="button" class="button button-quiet button-small" data-sv-action="copy-shopping">Liste kopieren</button>
  </div>
  ${table(['Artikel','Fehlmenge','Stückpreis','Einkaufskosten'],shopping.map(r=>`<tr>
    <td>${esc(r.item)}</td><td>${amount(r.shortage)}</td><td>${money(r.price)}</td><td>${money(priceOf(r.shortage,r.price))}</td>
   </tr>`).join(''))}
  <p>${cost==null?'Für die Gesamtkosten fehlen noch Einkaufspreise.':`<strong>Einkauf gesamt · ${money(cost)}</strong>`}</p>` : '';
 return `<section class="panel panel-pad span-12">
  <h2>Bestand und Einkauf</h2>
  ${incomplete(missing)}
  <div class="metric-strip finance-metrics">${metric('Gesamtgewicht',amount(weight))}${metric('Lagerwert',money(value))}${metric('Artikel unter Minimum',missing.length?'–':amount(shopping.length))}</div>
  ${rows.length?`<form data-form="statev-plans">
   <p class="hint">${data.counter===undefined?'Der Bestand umfasst Lager und Maschinenlager.':'Der Bestand umfasst Lager, Maschinenlager und Theke.'} Speichere die Mindestbestände und Einkaufspreise pro Stück, um die Einkaufsliste und den Lagerwert zu berechnen.</p>
   ${table(['Artikel',...sources.map(s=>s.label),'Gesamt','Minimum','Einkauf ($)','Fehlmenge'],body)}
   <div class="form-actions">
    <button class="button button-small">Planung speichern</button>
    <span class="hint" data-sv-draft ${data.draft?.size?'':'hidden'}>Ungespeicherte Eingaben
     <button type="button" class="button button-quiet button-small" data-sv-action="discard">Verwerfen</button>
    </span>
   </div>
  </form>`:missing.length?'':'<p class="hint">Keine Artikel vorhanden.</p>'}
  ${shoppingList}
 </section>`;
}
function materialRow(input={},single=false){
 const {esc} = root.RPDesk;
 return `<div class="field-row mt-12" data-sv-material>
  <label class="field" style="flex:1 1 8rem">Material
   <input required name="material" list="sv-materials" placeholder="z. B. Stahl" value="${esc(input.name ?? '')}">
  </label>
  <label class="field" style="flex:0 1 7rem">Menge
   <input type="number" required name="amount" min="0.000001" step="any" value="${esc(input.amount ?? 1)}">
  </label>
  <button type="button" class="button button-quiet button-small" data-sv-action="remove-material" ${single?'disabled':''}>Entfernen</button>
 </div>`;
}

function changeMaterialRow(el){
 const list = el.closest('form').querySelector('[data-sv-materials]');
 if(el.dataset.svAction==='add-material'){
  list.insertAdjacentHTML('beforeend',materialRow());
  list.lastElementChild.querySelector('[name="material"]').focus();
 }else if(list.childElementCount>1){
  el.closest('[data-sv-material]').remove();
 }
 for(const button of list.querySelectorAll('[data-sv-action="remove-material"]')){
  button.disabled = list.childElementCount===1;
 }
}

function renderRecipeEditor({localRecipes=[],editIndex,inventory,machine,plans}){
 const {esc} = root.RPDesk;
 const current = Number.isSafeInteger(editIndex) ? localRecipes[editIndex] : null;
 const inputs = current?.neededItems?.length ? current.neededItems : [{}];
 const {rows} = stockReport({inventory,machine,plans,productions:localRecipes});
 return `<section class="panel panel-pad span-12 sv-editor">
  <h2>Eigene Rezepte</h2>
  <p class="hint">Lege für diese Firma eigene Rezepte ohne Premium an. Sie bleiben lokal im Profil.</p>
  ${localRecipes.map((recipe,index)=>`<div class="line-item sv-line">
   <div class="line-item-main"><strong>${esc(recipe.itemName)}</strong>
    <small>${recipe.neededItems.map(i=>`${amount(i.amount)} × ${esc(i.name)}`).join(' · ')}</small>
   </div>
   <button type="button" class="button button-small button-quiet" data-sv-action="edit-recipe" data-index="${index}">Bearbeiten</button>
   <button type="button" class="button button-small button-danger" data-sv-action="delete-recipe" data-index="${index}">Löschen</button>
  </div>`).join('')}
  <details class="sv-local" ${current?'open':''}>
   <summary>${current?'Rezept bearbeiten':'Neues Rezept anlegen'}</summary>
   <form data-form="statev-recipe" class="mt-12">
    <label class="field">Produktname<input required name="itemName" placeholder="z. B. Reparaturkit" value="${esc(current?.itemName ?? '')}"></label>
    <p class="hint">Trage den Bedarf für einen Durchlauf ein. Verwende die Artikelnamen aus dem Lager, damit der Bestandsabgleich funktioniert.</p>
    <datalist id="sv-materials">${rows.map(r=>`<option value="${esc(r.item)}"></option>`).join('')}</datalist>
    <div data-sv-materials>${inputs.map(input=>materialRow(input,inputs.length===1)).join('')}</div>
    <div class="form-actions">
     <button type="button" class="button button-small button-quiet" data-sv-action="add-material">+ Material</button>
     <button class="button button-small">Rezept speichern</button>
     ${current?'<button type="button" class="button button-small button-quiet" data-sv-action="cancel-recipe">Abbrechen</button>':''}
    </div>
   </form>
  </details>
 </section>`;
}

function renderProduction(data){
 const {esc} = root.RPDesk;
 const {productions,localRecipes} = data;
 if(!productions?.length)return `<section class="panel panel-pad span-12"><h2>Produktion</h2><p class="hint">Es sind noch keine Rezepte verfügbar. Lege ein eigenes Rezept an oder lade Rezepte mit StateV Premium und der Berechtigung factory.productions.</p></section>`;
 const recipeIndex = Number.isSafeInteger(data.recipeIndex) && productions[data.recipeIndex] ? data.recipeIndex : 0;
 const runs = data.runs ?? 1;
 const report = productionReport({...data,recipeIndex,runs});
 return `<section class="panel panel-pad span-12">
  <h2>Produktionsplanung</h2>
  <p class="hint">Ein Durchlauf entspricht einem Rezept. Die Planung zählt Lager und Maschinenlager. Die Theke bleibt außen vor.</p>
  <form data-form="statev-production" class="form-grid">
   <label class="field">Rezept<select name="recipeIndex">${productions.map((recipe,index)=>`<option value="${index}" ${index===recipeIndex?'selected':''}>${esc(recipe.itemName)}${localRecipes ? (index<localRecipes.length?' · Eigenes Rezept':' · Premium') : ''}</option>`).join('')}</select></label>
   <label class="field">Durchläufe<input type="number" name="runs" required min="1" max="100000" step="1" value="${esc(runs)}"></label>
   <div class="field full"><button class="button button-small">Bedarf berechnen</button></div>
  </form>
  ${report?`
   ${incomplete(report.missing)}
   <div class="metric-strip finance-metrics">${metric('Mögliche Durchläufe',amount(report.capacity))}${metric('Materialkosten',money(report.cost))}${metric('Zukauf',money(report.restock))}</div>
   ${table(['Material','Pro Durchlauf','Bedarf','Bestand','Fehlmenge','Materialkosten'],report.materials.map(r=>`<tr>
    <td>${esc(r.item)}</td><td>${amount(r.perRun)}</td><td>${amount(r.required)}</td><td>${amount(r.total)}</td><td>${shortageLabel(r.shortage)}</td><td>${money(priceOf(r.required,r.price))}</td>
   </tr>`).join(''))}
   ${report.cost==null?'<p class="hint">Ergänze die fehlenden Einkaufspreise in der Lagerplanung.</p>':''}
  `:'<p class="hint">Für dieses Rezept fehlen gültige Mengenangaben.</p>'}
 </section>`;
}

const api = {renderStock,renderProduction,renderRecipeEditor,changeMaterialRow,shoppingText,stockReport,productionReport};
if(typeof module!=='undefined' && module.exports)module.exports=api;
else root.RPStateVPlanning=api;
})(typeof window==='undefined'?globalThis:window);
