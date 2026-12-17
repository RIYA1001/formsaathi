import { browserTranslation, knownTerm, languageCodes, latinSuggestion, nameOrAddress, speechRecognition } from './language.mjs';

const el = id => document.getElementById(id);
const provider = browserTranslation();
const status = message => { el('status').textContent = message; };
const language = () => el('language').value;
const draft = () => drafts.get(form.questions[index].id) ?? {original:'',value:'',accepted:false};
const current = () => form.questions[index];
const drafts = new Map();
const localized = new Map();
let form, index = 0, loading, job, recognizer, speaking = false, submitting = false, sent = false;

async function call(body, signal) {
  const res = await fetch('/api/forms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  const data = await res.json();
  if (!res.ok) throw Error(data.error ?? 'FormSaathi could not complete the request.');
  return data;
}
function stopVoice() {
  const old = recognizer;
  recognizer = undefined;
  old?.abort();
  window.speechSynthesis?.cancel();
  el('speak').textContent='Speak';
}
function cancelWork() { job?.abort(); job = undefined; stopVoice(); }
function screen(id) {
  for (const name of ['onboard','workspace','review-page','result']) el(name).hidden=name!==id;
  el('clear').hidden=id==='onboard';
}
function reset() {
  if (submitting) return;
  loading?.abort(); cancelWork(); drafts.clear(); localized.clear();
  form=undefined; index=0; sent=false; screen('onboard'); status('');
  for (const id of ['summary','answer','navigator']) el(id).replaceChildren();
  el('original').value='';
  el('url').focus();
}
el('clear').onclick=reset;
el('loader').onsubmit=async event=>{
  event.preventDefault();
  if (loading) return;
  const controller = new AbortController();
  loading=controller; el('load').disabled=true; el('cancel').hidden=false;
  status('Fetching the form and parsing questions…');
  try {
    const result = await call({action:'load',url:el('url').value},AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]));
    form=result; index=0; drafts.clear(); localized.clear(); render(true); status('Form loaded. Review and confirm each answer.');
  } catch(error) { status(controller.signal.aborted?'Loading cancelled.':error.message); }
  finally {loading=undefined; el('load').disabled=false; el('cancel').hidden=true;}
};
el('cancel').onclick=()=>loading?.abort();

function label(text) { return localized.get(language()+'|'+text) ?? knownTerm(text,language()); }
function go(i) { cancelWork(); index=i; status(''); render(true); }
function progress() {
  const confirmed=[...drafts.values()].filter(d=>d.accepted).length;
  const supported=form.questions.filter(q=>q.type!=='unsupported').length;
  el('progress').max=supported || 1; el('progress').value=confirmed;
  el('progress-label').textContent=confirmed+' confirmed · '+form.questions.length+' questions · '+form.questions.filter(q=>q.required).length+' required · '+(form.questions.length-supported)+' unsupported';
  el('navigator').replaceChildren(...form.questions.map((q,i)=>{
    const button=document.createElement('button');
    button.textContent=(drafts.get(q.id)?.accepted?'✓ ':q.type==='unsupported'?'Unsupported · ':'')+q.label;
    button.setAttribute('aria-current',String(i===index)); button.onclick=()=>go(i);
    return button;
  }));
}
function render(focus=false) {
  if (!form) return;
  screen('workspace'); progress();
  const q=current(), d=draft(), section=form.sections[q.section];
  el('title').textContent=form.title; el('description').textContent=form.description.replace(/<br\s*\/?>/gi,'\n');
  el('original-link').href=form.url;
  el('warning').textContent=form.blocked?'This form requires manual submission in Google Forms because it has multiple pages, branching, or a required unsupported field. You can still prepare answers here.':'';
  el('section').textContent=[section.title,section.description].filter(Boolean).join(' · ');
  el('question').textContent=q.label+(q.required?' (required)':' (optional)');
  el('localized').textContent=language()==='en'?'':label(q.label) ?? 'Question translation unavailable until prepared. The original is shown above.';
  el('localized').lang=language();
  el('instructions').textContent=(q.instructions && label(q.instructions) && label(q.instructions)!==q.instructions ? label(q.instructions)+'\n' : '')+q.instructions;
  const supported=q.type!=='unsupported';
  el('support').textContent=q.reason ?? (d.accepted?'Answer confirmed. Editing it requires confirmation again.':'');
  el('original').value=d.original; el('original').disabled=!supported;
  el('speak').disabled=!supported; el('prepare').disabled=!supported;
  el('speak').textContent=({hi:'बोलें / Speak',gu:'બોલો / Speak',en:'Speak'})[language()];
  el('accept').disabled=!supported; el('localize').disabled=language()==='en';
  el('back').disabled=index===0; el('next').disabled=index===form.questions.length-1;
  const container=el('answer'); container.replaceChildren();
  if (q.options.length && supported) {
    if (q.type==='dropdown') {
      const select=document.createElement('select'); select.id='english';
      select.append(new Option('Choose an option',''),...q.options.map(o=>new Option(label(o)?label(o)+' · '+o:o,o)));
      select.value=d.value; container.append(select);
    } else {
      const group=document.createElement('fieldset');
      const legend=document.createElement('legend'); legend.textContent='Choose the original form options'; group.append(legend);
      for (const option of q.options) {
        const row=document.createElement('label'), input=document.createElement('input');
        input.type=q.type==='checkbox'?'checkbox':'radio'; input.name='choice'; input.value=option;
        input.checked=Array.isArray(d.value)?d.value.includes(option):d.value===option;
        row.append(input,document.createTextNode(' '+(label(option)?label(option)+' · ':'')+option)); group.append(row);
      }
      container.append(group);
    }
  } else {
    const input=document.createElement(q.type==='paragraph'?'textarea':'input');
    input.id='english'; input.disabled=!supported;
    if (input.tagName==='INPUT') input.type=['date','time','email','number'].includes(q.type)?q.type:'text';
    if (q.type==='number') input.step='any';
    input.value=d.value; container.append(input);
  }
  if(focus) el('question').focus();
}
function save(accepted=false) {
  const q=current();
  const choices=[...el('answer').querySelectorAll('input:checked')].map(i=>i.value);
  const value=q.type==='checkbox'?choices:el('english')?.value.trim() ?? choices[0] ?? '';
  drafts.set(q.id,{original:el('original').value,value,accepted});
  progress(); return value;
}
for (const id of ['original','answer']) el(id).oninput=()=>{job?.abort(); save();};
el('language').onchange=()=>{if (!form || !el('workspace').hidden) {cancelWork();render();}};
el('back').onclick=()=>go(index-1);
el('next').onclick=()=>go(index+1);
el('accept').onclick=()=>{
  const value=save(), input=el('english');
  if ((!value.length && current().required) || input?.validity?.valid===false) {status('Enter a valid answer for this question.');return;}
  save(true); status('Answer confirmed. Continue or review all answers.');
};
el('localize').onclick=async()=>{
  cancelWork(); const q=current(), lang=language(); const controller=new AbortController(); job=controller;
  status('Preparing the question language…');
  try {
    for(const text of [q.label,q.instructions,...q.options].filter(Boolean)) {
      if(!label(text)) localized.set(lang+'|'+text,await provider.translate(text,'en',lang,{signal:controller.signal}));
    }
    if(!controller.signal.aborted){render();status('Question language prepared.');}
  }catch(error){if(!controller.signal.aborted){render();status(error.message);}}
};
el('prepare').onclick=async()=>{
  cancelWork(); const q=current(), text=el('original').value.trim(), lang=language();
  if(!text){status('Speak or type your answer first.');return;}
  if(q.options.length){
    const get = part=>{
      const key=part.trim().replace(/[।.!?]+$/u,'').toLowerCase();
      const exact=q.options.filter(o=>[o,label(o)].some(v=>v?.toLowerCase()===key));
      if(exact.length)return exact;
      const digits=key.replace(/[०-९૦-૯]/gu,c=>String(c.charCodeAt(0)-(c>='૦'?0xae6:0x966)));
      const number=/^(?:(?:option|विकल्प|વિકલ્પ)\s+)?(\d+)$/.exec(digits);
      return number && q.options[Number(number[1])-1] ? [q.options[Number(number[1])-1]] : [];
    };
    const whole=get(text);
    const parts=whole.length===1?[whole]:q.type==='checkbox'?text.split(/[,;]|\s+(?:and|और|અને)\s+/iu).map(get):[whole];
    if(parts.every(p=>p.length===1)){
      const values=parts.flat();
      if(el('english')) el('english').value=values[0];
      else for(const field of el('answer').querySelectorAll('input')) field.checked=values.includes(field.value);
      save(); status('Review the matched options and confirm.');
    }else status('Choose the intended options manually.');
    return;
  }
  const target=el('english'), controller=new AbortController(); job=controller;
  try {
    status('Preparing an editable answer…');
    const value=nameOrAddress(q.label)?latinSuggestion(text):['date','time','number','email'].includes(q.type)?latinSuggestion(text):await provider.translate(text,lang,'en',{signal:controller.signal});
    if(controller.signal.aborted)return;
    target.value=value;
    if(!target.value){status('Enter the value in the field’s required format.');return;}
    save(); status('Check the suggested value, edit it if needed, then confirm.');
  }catch(error){if(!controller.signal.aborted)status(error.message);}
};
el('listen').onclick=()=>{
  const q=current(), lang=language(), text=label(q.label);
  if(!text){status('Prepare the question language first or read the original question.');return;}
  const synth=window.speechSynthesis;
  const voice=synth?.getVoices().find(v=>v.lang.split(/[-_]/)[0].toLowerCase()===lang);
  if(!voice){status('No matching read-aloud voice is available. Read the text on screen.');return;}
  stopVoice();
  const utterance=new SpeechSynthesisUtterance([text,label(q.instructions),...q.options.map(label)].filter(Boolean).join('. '));
  utterance.voice=voice; utterance.lang=voice.lang;
  utterance.onerror=event=>{if(!['interrupted','canceled'].includes(event.error))status('Read-aloud failed. Read the question on screen.');};
  synth.speak(utterance);
};
el('speak').onclick=()=>{
  if(recognizer){recognizer.stop(); status('Waiting for the transcript…');return;}
  const Recognition=speechRecognition(window);
  if(!Recognition){status('Speech recognition is unavailable in this browser. Type your answer.');return;}
  window.speechSynthesis?.cancel();
  const instance=new Recognition(); recognizer=instance;
  instance.lang=languageCodes[language()]; instance.interimResults=false;
  instance.onstart=()=>{if(recognizer===instance){speaking=true;el('speak').textContent='Done';status('Listening…');}};
  instance.onresult=event=>{
    if(recognizer!==instance)return;
    const transcript=[...event.results].filter(r=>r.isFinal).map(r=>r[0].transcript).join(' ').trim();
    if(transcript){el('original').value=transcript;save();status('Review and correct the transcript before preparing an answer.');speaking=false;}
  };
  instance.onerror=()=>{if(recognizer===instance){speaking=false;status('Speech was unavailable or permission was denied. Retry or type your answer.');}};
  instance.onend=()=>{if(recognizer===instance){recognizer=undefined;el('speak').textContent='Speak';if(speaking)status('No transcript was returned. Retry or type your answer.');speaking=false;}};
  try{instance.start();status('Waiting for microphone permission…');}catch{recognizer=undefined;status('Could not start speech recognition. Type your answer.');}
};
function review() {
  cancelWork(); screen('review-page'); status(''); el('consent').checked=false;
  el('summary').replaceChildren(...form.questions.map((q,i)=>{
    const row=document.createElement('article'), title=document.createElement('strong'), answer=document.createElement('p'), edit=document.createElement('button');
    const d=drafts.get(q.id);
    title.textContent=q.label+(q.required?' (required)':'');
    answer.textContent=q.reason ?? (d?.accepted && d.value.length ? 'Confirmed: '+d.value : q.required?'Required answer missing':'Optional answer will be skipped')+(d?.original?'\nYour words: '+d.original:'');
    edit.textContent='Edit answer'; edit.onclick=()=>go(i); row.append(title,answer,edit); return row;
  }));
  enableSubmit();
}
function enableSubmit(){
  el('submit').disabled=submitting||sent||form.blocked||!el('consent').checked||
    form.questions.some(q=>q.required&&(!drafts.get(q.id)?.accepted||!drafts.get(q.id)?.value.length));
}
el('review').onclick=review; el('retry').onclick=review; el('edit').onclick=()=>go(index);
el('consent').onchange=enableSubmit;
el('submit').onclick=async()=>{
  if(el('submit').disabled)return;
  submitting=true; enableSubmit(); el('clear').disabled=true; el('edit').disabled=true;
  el('summary').querySelectorAll('button').forEach(button=>button.disabled=true);
  status('Sending confirmed answers to Google Forms…');
  try{
    const result=await call({action:'submit',url:form.url,version:form.version,confirmed:true,
      answers:Object.fromEntries([...drafts].filter(([,d])=>d.accepted).map(([id,d])=>[id,d.value]))},AbortSignal.timeout(30000));
    if(result.submitted!==true)throw Error('Google did not confirm receipt.');
    sent=true; el('result-title').textContent='Response submitted'; el('result-message').textContent='Google Forms returned its confirmation page.';
  }catch(error){el('result-title').textContent='Submission not confirmed';el('result-message').textContent=error.name==='TimeoutError'?'The request timed out. Check whether Google received your answer before retrying.':error.message;}
  finally{submitting=false;el('clear').disabled=false;el('edit').disabled=false;el('retry').hidden=sent;screen('result');status('');}
};
window.addEventListener('pagehide',cancelWork);
