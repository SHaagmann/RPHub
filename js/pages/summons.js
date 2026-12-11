window.RPDeskPages = window.RPDeskPages || {};
window.RPDeskPages.summons = (() => {
'use strict';
const {head,esc,field,textareaField,btn,empty,ico,val,badge,today,datetimeLocal,formatDate,db,ui,char,persist,toast,copyText,download}=window.RPDesk;

const DEPARTMENTS = {
 lspd:{name:'Mission Row Police Department',address:'Sinner Street 3220, Los Santos',phone:'1822-'},
 bcso:{name:'Sandy Shores Sheriff\'s Office',address:'Alhambra Drive 3004, Sandy Shores',phone:'1822-'}
};

const TEMPLATES = {
 lspd_suspect:`Vorladung

Hiermit werden Sie [Name der Person] gebeten nach §26 Abs 1 CCP Rechtsverbindlich am [Datum] um [Uhrzeit] Uhr beim Mission Row Police Department zu erscheinen.

Grund der Vorladung: Tatverdächtiger

Aktenzeichen: [AZ2026/xxx]

Ort: Sinner Street 3220, Los Santos

Datum: [Datum]

Uhrzeit: [Uhrzeit]

Bitte beachten Sie:
• Ihre Anwesenheit ist zur Klärung des Sachverhalts erforderlich.
• Bitte bringen Sie alle relevanten Unterlagen oder Beweismittel mit, die Sie besitzen könnten.
• Sollten Sie verhindert sein, informieren Sie uns bitte umgehend schriftlich.
• Bitte beachten Sie die Hausordnung des Mission Row Police Department.

[Unterschrift des Detective]
Phone: 1822-
Los Santos Police Department`,

 lspd_witness:`Vorladung

Hiermit werden Sie [Name der Person] nach §26 Abs 2 CCP als [Zeugen/Geschädigter] Rechtsverbindlich am [Datum] um [Uhrzeit] Uhr beim Mission Row Police Department zu erscheinen.

Grund der Vorladung: Zeuge/Geschädigter

Aktenzeichen: [AZ2026/xxx]

Ort: Sinner Street 3220, Los Santos

Datum: [Datum]

Uhrzeit: [Uhrzeit]

Bitte beachten Sie:
• Ihre Anwesenheit ist zur Klärung des Sachverhalts erforderlich.
• Bitte bringen Sie alle relevanten Unterlagen oder Beweismittel mit, die Sie besitzen könnten.
• Sollten Sie verhindert sein, informieren Sie uns bitte umgehend schriftlich.
• Bitte beachten Sie die Hausordnung des Mission Row Police Department.

[Unterschrift des Detective]
Phone: 1822-
Los Santos Police Department`,

 bcso_suspect:`Vorladung

Hiermit werden Sie, [Name der Person], gemäß §26 Abs 1 CCP rechtsverbindlich aufgefordert, am [Datum] um [Uhrzeit] Uhr beim Sandy Shores Sheriff's Office zu erscheinen.

Grund der Vorladung: Tatverdächtiger

Aktenzeichen: [AZ2026/xxx]

Ort: Alhambra Drive 3004, Sandy Shores

Datum: [Datum]

Uhrzeit: [Uhrzeit]

Bitte beachten Sie:

• Ihre Anwesenheit ist zur Klärung des Sachverhalts erforderlich.
• Bitte bringen Sie alle relevanten Unterlagen oder Beweismittel mit, die Sie besitzen könnten.
• Sollten Sie verhindert sein, informieren Sie uns bitte umgehend schriftlich.
• Bitte beachten Sie die Hausordnung des Sandy Shores Sheriff's Office.

[Unterschrift des Detectives]
Phone: 1822-
Blaine County Sheriff's Office`,

 bcso_witness:`Vorladung

Hiermit werden Sie, [Name der Person], gemäß §26 Abs 2 CCP als [Zeuge/Geschädigter] rechtsverbindlich aufgefordert, am [Datum] um [Uhrzeit] Uhr beim Sandy Shores Sheriff's Office zu erscheinen.

Grund der Vorladung: Zeuge/Geschädigter

Aktenzeichen: [AZ2026/xxx]

Ort: Alhambra Drive 3004, Sandy Shores

Datum: [Datum]

Uhrzeit: [Uhrzeit]

Bitte beachten Sie:

• Ihre Anwesenheit ist zur Klärung des Sachverhalts erforderlich.
• Bitte bringen Sie alle relevanten Unterlagen oder Beweismittel mit, die Sie besitzen könnten.
• Sollten Sie verhindert sein, informieren Sie uns bitte umgehend schriftlich.
• Bitte beachten Sie die Hausordnung des Sandy Shores Sheriff's Office.

[Unterschrift des Detectives]
Phone: 1822-
Blaine County Sheriff's Office`
};

function getSummons(){
 if(!char())return [];
 let summons=char().summons||[];
 if(!Array.isArray(summons))summons=[];
 return summons.sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
}

function setSummons(summons){
 if(!char())return;
 char().summons=summons;
}

function generateTemplate(templateKey,data){
 let template=TEMPLATES[templateKey]||'';
 template=template.replace(/\[Name der Person\]/g,data.personName||'[Name der Person]');
 template=template.replace(/\[Datum\]/g,data.date||'[Datum]');
 template=template.replace(/\[Uhrzeit\]/g,data.time||'[Uhrzeit]');
 template=template.replace(/\[AZ2026\/xxx\]/g,data.caseNumber||'[AZ2026/xxx]');
 template=template.replace(/\[Zeugen\/Geschädigter\]/g,data.role||'Zeuge');
 template=template.replace(/\[Unterschrift des Detective(s?)\]/g,data.detective||'[Unterschrift des Detective]');
 return template;
}

function pageSummons(){
 if(!char()){
  return `${head('Vorladungen','Erstelle und verwalte Vorladungen an Tatverdächtige, Zeugen und Geschädigte.')}${empty('Bitte lege zuerst einen Charakter an.')}`;
 }

 let summons=getSummons();
 let selected=summons.find(s=>s.id===ui.selection.summons)||null;
 const dept=selected?.department||'lspd';
 const deptInfo=DEPARTMENTS[dept]||DEPARTMENTS.lspd;
 const summonType=selected?.type||'suspect';
 const templateKey=`${dept}_${summonType}`;

 return `${head('Vorladungen','Erstelle und verwalte Vorladungen. Diese Vorlagen werden per E-Mail versendet.')}
 <div class="list-detail">
  <section class="panel list-pane">
   <div class="panel-head"><h2>Vorladungen</h2><span class="badge">${summons.length}</span></div>
   <div class="entry-list">
    ${summons.map(s=>`<button class="entry ${selected?.id===s.id?'selected':''}" data-select-summons="${esc(s.id)}">
     <strong>${esc(s.personName||'Unbekannt')}</strong>
     <small>${esc(DEPARTMENTS[s.department]?.name||'Unbekannte Behörde')} · ${esc(s.type==='suspect'?'Tatverdächtiger':'Zeuge/Geschädigter')} · ${esc(formatDate(s.createdAt))}</small>
    </button>`).join('')||empty('Noch keine Vorladungen erstellt.')}
   </div>
   <hr class="section-separator">
   <h2 class="mb-12">Neue Vorladung</h2>
   <form data-form="summons-create">
    <div class="form-grid">
     ${field('Name der Person','personName','','text','required maxlength="120"')}
     <div class="field">
      <label>Dienststelle</label>
      <select name="department" required>
       <option value="lspd">Mission Row Police Department (LSPD)</option>
       <option value="bcso">Sandy Shores Sheriff's Office (BCSO)</option>
      </select>
     </div>
     <div class="field">
      <label>Art der Vorladung</label>
      <select name="type" required>
       <option value="suspect">Tatverdächtiger (§26 Abs 1 CCP)</option>
       <option value="witness">Zeuge/Geschädigter (§26 Abs 2 CCP)</option>
      </select>
     </div>
     ${field('Aktenzeichen','caseNumber','','text','maxlength="40" placeholder="AZ2026/xxx"')}
     ${field('Datum','date','','date','required')}
     ${field('Uhrzeit','time','','time','required')}
     ${field('Rolle (bei Zeuge/Geschädigter)','role','Zeuge','text','maxlength="40"')}
     ${field('Unterschrift / Name Detective','detective',char()?.name||'','text','maxlength="80"')}
    </div>
    <div class="form-actions">
     <button class="button">${ico('plus',15)} Vorladung erstellen</button>
    </div>
   </form>
  </section>

  <section class="panel detail-pane">
   ${selected?`
   <div class="panel-head">
    <h2>${esc(selected.personName)}</h2>
    <span class="badge">${esc(DEPARTMENTS[selected.department]?.name||'Dienststelle')}</span>
   </div>

   <div class="form-grid">
    <div class="field">
     <label>Name</label>
     <div class="field-static">${esc(selected.personName)}</div>
    </div>
    <div class="field">
     <label>Dienststelle</label>
     <div class="field-static">${esc(DEPARTMENTS[selected.department]?.name||'–')}</div>
    </div>
    <div class="field">
     <label>Art</label>
     <div class="field-static">${esc(selected.type==='suspect'?'Tatverdächtiger (§26 Abs 1 CCP)':'Zeuge/Geschädigter (§26 Abs 2 CCP)')}</div>
    </div>
    <div class="field">
     <label>Aktenzeichen</label>
     <div class="field-static">${esc(selected.caseNumber||'–')}</div>
    </div>
    <div class="field">
     <label>Datum & Uhrzeit</label>
     <div class="field-static">${esc(selected.date||'–')} um ${esc(selected.time||'–')} Uhr</div>
    </div>
    <div class="field">
     <label>Erstellt am</label>
     <div class="field-static">${esc(formatDate(selected.createdAt,true))}</div>
    </div>
   </div>

   <hr class="section-separator">

   <div class="panel-head">
    <h2>Vorlage (per E-Mail zu versenden)</h2>
   </div>

   <div class="summons-template">
    <textarea id="summons-text" readonly style="width:100%;border:1px solid var(--border);border-radius:6px;padding:12px;font-family:monospace;font-size:12px;line-height:1.6;min-height:400px;background:var(--input-bg);color:inherit;resize:vertical">${esc(generateTemplate(templateKey,selected))}</textarea>
   </div>

   <div class="form-actions mt-18">
    <button class="button button-quiet" data-action="summons-copy" data-id="${esc(selected.id)}">${ico('copy',15)} In Zwischenablage kopieren</button>
    <button class="button button-quiet" data-action="summons-download" data-id="${esc(selected.id)}">${ico('arrow',15)} TXT exportieren</button>
    ${btn('summons-delete','Löschen','button-danger',`data-id="${esc(selected.id)}`)}
   </div>
   `:empty('Erstelle eine Vorladung oder wähle eine aus der Liste.')}
  </section>
 </div>
 `;
}

return {pageSummons,getSummons,setSummons,generateTemplate};
})();
