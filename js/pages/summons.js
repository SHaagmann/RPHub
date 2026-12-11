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

function generateTemplate(templateKey,data){
 let template=TEMPLATES[templateKey]||'';
 template=template.replace(/\[Name der Person\]/g,data.personName||'[Name der Person]');
 template=template.replace(/\[Datum\]/g,data.date||'[Datum]');
 template=template.replace(/\[Uhrzeit\]/g,data.time||'[Uhrzeit]');
 template=template.replace(/\[AZ2026\/xxx\]/g,data.caseNumber||'[AZ2026/xxx]');
 template=template.replace(/\[Zeugen\/Geschädigter\]/g,data.role||'Zeuge');
 template=template.replace(/\[Zeuge\/Geschädigter\]/g,data.role||'Zeuge');
 template=template.replace(/\[Unterschrift des Detective(s?)\]/g,data.detective||'[Unterschrift des Detective]');
 return template;
}

function pageSummons(){
 if(!char()){
  return `${head('Vorladungen','Erstelle Vorladungen an Tatverdächtige, Zeugen und Geschädigte.')}${empty('Bitte lege zuerst einen Charakter an.')}`;
 }

 const currentData=ui.summonsDraft||{};
 const dept=currentData.department||'lspd';
 const summonType=currentData.type||'suspect';
 const templateKey=`${dept}_${summonType}`;
 const hasData=currentData.personName&&currentData.date&&currentData.time;
 const generatedText=hasData?generateTemplate(templateKey,currentData):'';

 return `${head('Vorladungen','Erstelle Vorladungen und versende sie per StateV E-Mail.')}
 <div class="panel panel-pad">
  <form data-form="summons-create">
   <div class="form-grid">
    <div class="field">
     <label>Name der Person</label>
     <input type="text" name="personName" value="${esc(currentData.personName||'')}" required maxlength="120" data-summons-field="personName">
    </div>
    <div class="field">
     <label>Dienststelle</label>
     <select name="department" required data-summons-field="department">
      <option value="lspd" ${dept==='lspd'?'selected':''}>Mission Row Police Department (LSPD)</option>
      <option value="bcso" ${dept==='bcso'?'selected':''}>Sandy Shores Sheriff's Office (BCSO)</option>
     </select>
    </div>
    <div class="field">
     <label>Art der Vorladung</label>
     <select name="type" required data-summons-field="type">
      <option value="suspect" ${summonType==='suspect'?'selected':''}>Tatverdächtiger (§26 Abs 1 CCP)</option>
      <option value="witness" ${summonType==='witness'?'selected':''}>Zeuge/Geschädigter (§26 Abs 2 CCP)</option>
     </select>
    </div>
    <div class="field">
     <label>Aktenzeichen</label>
     <input type="text" name="caseNumber" value="${esc(currentData.caseNumber||'')}" maxlength="40" placeholder="AZ2026/xxx" data-summons-field="caseNumber">
    </div>
    <div class="field">
     <label>Datum</label>
     <input type="date" name="date" value="${currentData.date||''}" required data-summons-field="date">
    </div>
    <div class="field">
     <label>Uhrzeit</label>
     <input type="time" name="time" value="${currentData.time||''}" required data-summons-field="time">
    </div>
    <div class="field">
     <label>Rolle (bei Zeuge/Geschädigter)</label>
     <input type="text" name="role" value="${esc(currentData.role||'Zeuge')}" maxlength="40" data-summons-field="role">
    </div>
    <div class="field">
     <label>Unterschrift / Name Detective</label>
     <input type="text" name="detective" value="${esc(currentData.detective||char()?.name||'')}" maxlength="80" data-summons-field="detective">
    </div>
   </div>
  </form>
 </div>

 ${hasData?`
 <div class="panel panel-pad mt-18">
  <div class="panel-head">
   <h2>Vorlage zum Versenden</h2>
   <span class="badge">Per E-Mail via StateV</span>
  </div>
  <div class="summons-template">
   <textarea id="summons-text" readonly style="width:100%;border:1px solid var(--border);border-radius:6px;padding:12px;font-family:monospace;font-size:12px;line-height:1.6;min-height:450px;background:var(--input-bg);color:inherit;resize:vertical">${esc(generatedText)}</textarea>
  </div>
  <div class="form-actions mt-18">
   <button class="button" data-action="summons-copy">${ico('copy',15)} In Zwischenablage kopieren</button>
   <button class="button button-quiet" data-action="summons-download">${ico('arrow',15)} TXT exportieren</button>
   <button class="button button-quiet button-small" data-action="summons-clear">Zurücksetzen</button>
  </div>
 </div>
 `:''}
 `;
}

return {pageSummons,generateTemplate};
})();
