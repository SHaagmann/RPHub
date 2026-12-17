const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

function fixture(){
 const profile={id:'a',mapView:{zoom:2,panX:0,panY:0}},ui={page:'map'};
 const elements=new Map(),timers=new Set(),messages=[];
 const $=selector=>{
  if(!elements.has(selector))elements.set(selector,{
   style:{setProperty(key,value){this[key]=value}},matches:s=>s===selector,
   offsetWidth:400,offsetHeight:600,clientWidth:400,clientHeight:600,scrollIntoView(){},
   getBoundingClientRect:()=>({left:0,top:0,width:400,height:600})
  });
  return elements.get(selector);
 };
 let writes=0;
 const rp={ui,$,db:{entities:[]},char:()=>profile,persist:async()=>{writes++;return true},entity:()=>null,esc:String,toast:msg=>messages.push(msg)};
 const context=vm.createContext({
  window:{RPDesk:rp},document:{documentElement:$('root'),querySelectorAll:()=>[]},
  setTimeout(fn){timers.add(fn);return fn},clearTimeout(fn){timers.delete(fn)}
 });
 for(const name of ['addresses','map-engine','map']){
  vm.runInContext(fs.readFileSync('js/pages/'+name+'.js','utf8'),context);
 }
 const map=context.window.RPDeskPages.map;
 const pointer=(x,y,pointerId=1)=>({
  pointerId,clientX:x,clientY:y,preventDefault(){},
  target:{closest:key=>['[data-map-world]','[data-map-stage]'].includes(key)?$(key):null}
 });
 const flush=()=>{for(const fn of timers)fn();timers.clear();return writes};
 map.afterRender();
 return {map,profile,ui,$,messages,pointer,flush};
}

test('Suche und Zoom ändern die Bildgröße ohne eine hochskalierte Übersichtsebene',()=>{
 const {map,profile,$,pointer,messages}=fixture();
 const style=$('[data-map-world]').style;
 assert.equal(style.width,'800px');
 for(const address of ['8016','Sinner Street','8016']){
  assert.ok(map.locateAddress(address));
  map.handleWheel({...pointer(200,300),deltaY:-1});
 }
 assert.equal(style.transform,undefined);
 assert.ok(parseFloat(style.width)>2000);
 assert.equal(parseFloat(style.width),400*profile.mapView.zoom);
 assert.equal(parseFloat(style.height),600*profile.mapView.zoom);
 map.handlePointerMove(pointer(200,300));
 assert.match($('[data-map-coordinates]').textContent,/Bild 3138, 6359/);
 const pin=$('.address-pin');
 assert.ok(Math.abs(parseFloat(style.left)+parseFloat(pin.style.left)*parseFloat(style.width)/100)<0.001);
 map.handleInput({target:{matches:s=>s==='[data-map-zoom-input]',value:99}});
 assert.equal(profile.mapView.zoom,12);
 profile.mapSettings={maxZoom:3};
 assert.ok(map.locateAddress('8016'));
 assert.equal(profile.mapView.zoom,3);
 assert.deepEqual(messages,[]);
});

test('Zoom hält den Punkt unter dem Mauszeiger und speichert nur den letzten Ausschnitt',()=>{
 const {map,$,pointer,flush,messages}=fixture();
 const event=pointer(120,395);
 map.handlePointerMove(event);
 const before=$('[data-map-coordinates]').textContent;
 for(let i=0;i<4;i++)map.handleWheel({...event,deltaY:-1});
 map.handlePointerMove(event);
 assert.equal($('[data-map-coordinates]').textContent,before);
 assert.equal(flush(),1);
 assert.deepEqual(messages,[]);
});

test('Klicks und minimale Bewegungen speichern nichts, Verschieben und Pinch bleiben leise',async()=>{
 const {map,profile,pointer,flush,messages}=fixture();
 const first=pointer(100,300),second=pointer(300,300,2);
 map.handlePointerDown(first);
 map.handlePointerMove(pointer(102,301));
 map.handlePointerUp(first);
 assert.equal(profile.mapView.panX,0);
 assert.equal(flush(),0);
 map.handlePointerDown(first);
 map.handlePointerMove(pointer(115,300));
 map.handlePointerUp(first);
 assert.equal(profile.mapView.panX,15);
 assert.equal(flush(),1);
 map.handlePointerDown(first);
 map.handlePointerDown(second);
 map.handlePointerMove(pointer(350,300,2));
 map.handlePointerUp(second);
 map.handlePointerUp(first);
 assert.equal(profile.mapView.zoom,2.5);
 assert.equal(flush(),2);
 map.handleAction({dataset:{mapAction:'zoom-reset'}});
 assert.equal(profile.mapView.zoom,1);
 assert.equal(flush(),3);
 await Promise.resolve();
 assert.deepEqual(messages,[]);
});
