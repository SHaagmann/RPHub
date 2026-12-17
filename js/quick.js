(()=>{
'use strict';
function calculate(input){
 const source=input.replaceAll(',','.').replaceAll('×','*').replaceAll('÷','/').trim();
 if(source.length>120)throw Error();
 const tokens=source.match(/(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[^\s]/gi)||[];
 let i=0;
 function factor(){
  const token=tokens[i++];
  if(token==='-'||token==='+')return (token==='-'?-1:1)*factor();
  if(token==='('){
   const value=sum();
   if(tokens[i++]!==')')throw Error();
   return value;
  }
  if(!Number.isFinite(Number(token)))throw Error();
  return Number(token);
 }
 function product(){
  let value=factor();
  while(['*','/'].includes(tokens[i])){
   const op=tokens[i++],right=factor();
   if(op==='/'&&right===0)throw new RangeError();
   value=op==='*'?value*right:value/right;
  }
  return value;
 }
 function sum(){
  let value=product();
  while(['+','-'].includes(tokens[i]))value+=(tokens[i++]==='+'?1:-1)*product();
  return value;
 }
 const result=sum();
 if(i!==tokens.length||!Number.isFinite(result))throw Error();
 return Number(result.toPrecision(14));
}
if(typeof module!=='undefined'){module.exports=calculate;return}
const {$,char,scheduleSave,toolVisible}=window.RPDesk;
const dialog=$('#quick-tools'),note=$('#quick-note'),display=$('#quick-expression'),result=$('#quick-result');
function updateNoteActions(){
 $('#quick-copy').disabled=!note.value.trim();
 $('#quick-status').textContent='';
}
function openTools(){
 const current=char();
 note.value=current?.dashboardNote||'';
 note.disabled=!current;
 $('#quick-copy').hidden=!current||!toolVisible('notes');
 updateNoteActions();
 $('#quick-owner').textContent=current?.name||'Charakter erforderlich';
 dialog.showModal();
 (current?note:display).focus();
}
$('#quick-open').addEventListener('click',openTools);
document.addEventListener('keydown',event=>{
 if(event.altKey&&event.key.toLowerCase()==='n'&&!event.repeat){
  event.preventDefault();
  if(dialog.open)dialog.close();else openTools();
 }
 if(dialog.open)event.stopImmediatePropagation();
});
note.addEventListener('input',()=>{
 const current=char();
 if(!current)return;
 current.dashboardNote=note.value;
 updateNoteActions();
 const dashboard=$('[data-dashboard-note]');
 if(dashboard)dashboard.value=note.value;
 scheduleSave();
});
display.addEventListener('input',()=>{result.textContent=''});
function evaluate(){
 try{
  display.value=String(calculate(display.value)).replace('.',',');
  result.textContent='';
 }catch(error){result.textContent=error instanceof RangeError?'Division durch null ist nicht möglich.':'Bitte die Rechnung prüfen.'}
}
display.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();evaluate()}});
dialog.addEventListener('click',event=>{
 const key=event.target.dataset.key;
 if(!key)return;
 result.textContent='';
 if(key==='close'){dialog.close();return}
 if(key==='=')evaluate();
 else if(key==='C')display.value='';
 else if(key==='⌫')display.value=display.value.slice(0,-1);
 else if(display.value.length<120)display.value+=key;
 display.focus();
});
})();
