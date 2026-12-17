const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const file = path.join(__dirname,'../js/pages/statev-planning.js');
const {stockReport,productionReport} = require(file);
const window = {RPDesk:{
 esc:value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),
 fmtMoney:value=>value+' $'
}};
vm.runInNewContext(fs.readFileSync(file,'utf8'),{window});
const {renderStock,renderProduction,shoppingText} = window.RPStateVPlanning;

const inventory = {totalWeight:5.2,items:[{item:'Stahl',amount:3},{item:'Stahl',amount:4}]};
const machine = {totalWeight:1.6,items:[{item:'Stahl',amount:1},{item:'Holz',amount:4}]};
const counter = {totalWeight:0.2,items:[{item:'Stahl',amount:2,price:25}]};
const plans = [{item:'Stahl',minimum:12,price:2.55},{item:'Holz',minimum:3,price:0},{item:'Kupfer',minimum:4,price:1}];
const productions = [{itemName:'Werkzeug',neededItems:[{name:'Stahl',amount:2},{name:'Stahl',amount:1},{name:'Holz',amount:1}]}];

test('Bestände summieren gleiche Artikel, zählen auch fehlende Planartikel und trennen Ein- und Verkaufspreise',()=>{
 const data={inventory,machine,counter,plans};
 const {rows,weight,value,cost,shopping}=stockReport(data);
 assert.equal(rows.length,3);
 assert.equal(weight,7);
 assert.equal(value,25.5);
 assert.equal(cost,9.1);
 assert.deepEqual(shopping.map(r=>[r.item,r.total,r.shortage]),[['Kupfer',0,4],['Stahl',10,2]]);
 assert.match(shoppingText(data),/4 × Kupfer/);
 assert.match(shoppingText(data),/2 × Stahl/);
 assert.doesNotMatch(shoppingText(data),/Holz/);
 const html=renderStock(data);
 assert.match(html,/je 25 \$/);
 assert.match(html,/data-sv-action="copy-shopping"/);
 for(const name of ['item','minimum','price'])assert.equal(html.split('name="'+name+'"').length-1,3);
});

test('Nicht abgefragte Theke ist optional, fehlende Antworten verfälschen keine Einkaufsliste',()=>{
 assert.equal(stockReport({inventory,machine,plans}).cost,14.2);
 for(const data of [{inventory},{inventory,machine,counter:null},{machine,counter},{}]){
  const report=stockReport({...data,plans});
  assert.equal(report.value,null);
  assert.equal(report.weight,null);
  assert.equal(report.cost,null);
  assert.ok(report.rows.every(row=>row.total===null && row.shortage===null));
  assert.equal(shoppingText({...data,plans}),'');
  assert.match(renderStock(data),/Bestandsdaten fehlen/);
 }
});

test('Ein unbekannter Einkaufspreis verhindert unvollständige Kostensummen',()=>{
 const data={inventory,machine,plans:[{item:'Stahl',minimum:9,price:null}]};
 const report=stockReport(data);
 assert.equal(report.value,null);
 assert.equal(report.cost,null);
 assert.match(shoppingText(data),/Einkaufspreise unvollständig/);
});

test('Produktionsbedarf fasst doppelte Zutaten zusammen und lässt die Theke unberücksichtigt',()=>{
 const data={inventory,machine,counter,plans,productions,runs:3};
 const report=productionReport(data);
 assert.equal(report.capacity,2);
 assert.equal(report.cost,22.95);
 assert.equal(report.restock,2.55);
 assert.deepEqual(report.materials.map(r=>[r.item,r.required,r.total,r.shortage]),[['Holz',3,4,0],['Stahl',9,8,1]]);
 assert.match(renderProduction(data),/name="recipeIndex"/);
 assert.match(renderProduction(data),/name="runs"/);
 assert.equal(productionReport({...data,machine:null}).capacity,null);
 assert.equal(productionReport({...data,machine:null}).restock,null);
 assert.equal(productionReport({...data,runs:-1}),null);
 assert.equal(productionReport({}),null);
 assert.match(renderProduction({}),/Premium/);
 assert.match(renderProduction({productions:[]}),/keine Rezepte/);
});

test('Noch nicht vorhandene Materialien können geplant werden und die UI maskiert API-Texte',()=>{
 const hostile='<img src=x onerror="evil">';
 const data={inventory,machine,productions:[{itemName:hostile,neededItems:[{name:hostile,amount:2}]}]};
 assert.equal(productionReport(data).capacity,0);
 for(const html of [renderStock(data),renderProduction(data)]){
  assert.doesNotMatch(html,/<img|="evil"/);
  assert.match(html,/&lt;img/);
 }
});

test('Entwürfe bleiben nach einer Aktualisierung erhalten und beeinflussen erst gespeicherte Summen',()=>{
 const draft=new Map([['Kupfer',{minimum:'44',price:'23'}],['Sand',{minimum:'2',price:'7'}]]);
 const data={inventory,machine,plans,draft};
 const html=renderStock(data);
 assert.match(html,/value="44"/);
 assert.match(html,/value="Sand"/);
 assert.match(html,/Ungespeicherte Eingaben/);
 assert.equal(stockReport(data).cost,14.2);
});

test('Eigene Rezepte zeigen Materialvorschläge und maskieren eigene und abgerufene Eingaben',()=>{
 const unsafe='<img onerror="test">';
 const localRecipes=[{itemName:unsafe,neededItems:[{name:unsafe,amount:0.5}]}];
 const {renderRecipeEditor}=window.RPStateVPlanning;
 const html=renderRecipeEditor({localRecipes,editIndex:0,inventory,machine,plans});
 assert.doesNotMatch(html,/<img|="test"/);
 assert.match(html,/&lt;img/);
 assert.match(html,/value="Stahl"/);
 assert.match(html,/value="0.5"/);
 assert.match(html,/Rezept bearbeiten/);
 const mix=renderProduction({localRecipes,productions:[...localRecipes,...productions],inventory,machine,plans});
 assert.match(mix,/Eigenes Rezept/);
 assert.match(mix,/Werkzeug · Premium/);
});
