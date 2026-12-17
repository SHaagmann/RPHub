const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function fixture(saved=true){
 const profile={id:'a'},ui={page:'map'},elements=new Map();
 function $(selector){
  if(!elements.has(selector))elements.set(selector,{
   matches:name=>selector===name,style:{setProperty(){}},scrollIntoView(){},
   getBoundingClientRect:()=>({left:0,top:0,width:400,height:600}),
   offsetWidth:400,offsetHeight:600,clientWidth:400,clientHeight:600
  });
  return elements.get(selector);
 }
 const rp={ui,$,char:()=>profile,persist:async()=>saved,toast(){},esc:s=>s.replaceAll('<','&lt;')};
 const context=vm.createContext({window:{RPDesk:rp},document:{},setTimeout(){},clearTimeout(){}});
 for(const name of ['addresses','map-engine','map']){
  vm.runInContext(fs.readFileSync('js/pages/'+name+'.js','utf8'),context);
 }
 const map=context.window.RPDeskPages.map;
 const action=mapAction=>map.handleAction({dataset:{mapAction}});
 const pick=()=>map.handleClick({clientX:100,clientY:200,target:{closest:selector=>['[data-map-world]','[data-map-stage]'].includes(selector)}});
 return {map,action,pick,profile,ui,$};
}
const company={kind:'factory',id:'1',name:'A < B'};

test('StateV zeigt Straßenvorschläge ohne ungefragtes Speichern',()=>{
 const {map,profile,ui,$}=fixture();
 for(const [query,label] of [['  pOwEr Street 12a','Power Street'],['Route 68','Route 68'],["Adams Apple Boulevard #21",'Adam’s Apple Boulevard'],['8016','8016']]){
  assert.ok(map.locateAddress(query,company));
  assert.equal(ui.mapTarget.label,label);
  assert.equal($('[data-address]').value,label);
 }
 assert.equal(profile.statevLocations,undefined);
 assert.ok(!map.locateAddress('Sinner 42',company));
 assert.equal($('[data-address]').value,'Sinner');
 assert.equal(ui.mapTarget,null);
 assert.equal($('.address-pin').hidden,true);
 assert.match($('[data-sv-location]').innerHTML,/A &lt; B/);
});

test('Manuelle Positionen gelten pro Charakter, Art und ID und ersetzen den Vorschlag',async()=>{
 const {map,profile,ui,action,pick,$}=fixture();
 assert.equal(map.locateAddress('',company),false);
 action('sv-pick');
 pick();
 assert.equal(profile.statevLocations,undefined);
 action('sv-save');
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(Object.keys(profile.statevLocations),['factory:1']);
 const point=profile.statevLocations['factory:1'];
 assert.equal(point.x,0.25);
 assert.ok(Math.abs(point.y-1/3)<1e-10);
 assert.ok(map.locateAddress('Power Street 12',company));
 assert.equal(ui.mapTarget.x,point.x);
 assert.equal(ui.mapTarget.y,point.y);
 assert.equal(map.locateAddress('',{...company,kind:'building'}),false);
 assert.equal(map.locateAddress('',{...company,id:'2'}),false);
 map.clearStateVTarget();
 assert.equal($('[data-sv-location]').innerHTML,'');
 assert.equal($('[data-address]').value,'');
 const other=fixture();
 assert.equal(other.map.locateAddress('',company),false);
});

test('Abbruch und fehlgeschlagene Speicherung hinterlassen keinen Standort',async()=>{
 const {map,action,pick,profile,ui}=fixture(false);
 map.locateAddress('Power Street',company);
 action('sv-pick');
 map.clearStateVTarget();
 pick();
 assert.equal(ui.mapTarget,null);
 map.locateAddress('Power Street',company);
 action('sv-save');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(profile.statevLocations,undefined);
});
