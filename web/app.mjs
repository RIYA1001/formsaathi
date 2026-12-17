import { browserTranslation, knownTerm, languageCodes, latinSuggestion, nameOrAddress, speechRecognition } from './language.mjs';
import { tr } from './i18n.mjs';

const el = id => document.getElementById(id);
const provider = browserTranslation();
const status = message => { el('status').textContent = message; };
const language = () => el('language').value;
const t = key => tr(language(),key);
const notice = key => status(t(key));
const draft = () => drafts.get(form.questions[index].id) ?? {original:'',value:'',accepted:false};
const current = () => form.questions[index];
const drafts = new Map();
const localized = new Map();
let form, index = 0, loading, job, recognizer, playing, audioURL, speaking = false, submitting = false, sent = false, resultError = '';

async function call(body, signal) {
  const res = await fetch('/api/forms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  const data = await res.json();
  if (!res.ok) throw Object.assign(Error(data.error ?? t('loadError')),{code:data.code});
  return data;
}
function stopVoice() {
  const old = recognizer;
  recognizer = undefined;
  try { old?.abort(); } catch { /* already closed */ }
  speaking=false;
  window.speechSynthesis?.cancel();
  playing?.pause(); playing=undefined;
  if(audioURL) URL.revokeObjectURL(audioURL);
  audioURL=undefined;
  el('speak').textContent=t('speak');
}
function cancelWork() { job?.abort(); job = undefined; stopVoice(); }
function screen(id) {
  for (const name of ['onboard','workspace','review-page','result']) el(name).hidden=name!==id;
  el('clear').hidden=id==='onboard';
}
function reset() {
  if (submitting) return;
  loading?.abort(); cancelWork(); drafts.clear(); localized.clear();
  form=undefined; index=0; sent=false; resultError=''; screen('onboard'); status('');
  el('handoff').hidden=true;
  for (const id of ['summary','answer','navigator']) el(id).replaceChildren();
  el('original').value='';
  el('url').focus();
}
el('clear').onclick=reset;
el('help').onclick=()=>el('guide').showModal();
el('close-guide').onclick=()=>el('guide').close();

function interfaceLanguage() {
  document.documentElement.lang=language();
  for(const node of document.querySelectorAll('[data-i18n]')) node.textContent=t(node.dataset.i18n);
}
function showGoogleHandoff(value) {
  let url;
  try { url=new URL(value); } catch { return false; }
  if (url.username || url.password || !(
    (url.origin==='https://docs.google.com' && /^\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[A-Za-z0-9_-]{16,200}\/viewform\/?$/.test(url.pathname)) ||
    (url.origin==='https://forms.gle' && /^\/[A-Za-z0-9]{6,100}\/?$/.test(url.pathname)))) return false;
  el('handoff-link').href=url.origin+url.pathname;
  el('handoff').hidden=false;
  return true;
}
el('loader').onsubmit=async event=>{
  event.preventDefault();
  if (loading) return;
  const controller = new AbortController();
  loading=controller; el('load').disabled=true; el('cancel').hidden=false; el('handoff').hidden=true;
  const url=el('url').value.trim();
  notice('loading');
  try {
    const result = await call({action:'load',url},AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]));
    form=result; index=0; drafts.clear(); localized.clear(); render(true); status(''); void translateView();
  } catch(error) {
    if (controller.signal.aborted) notice('cancelled');
    else if(showGoogleHandoff(url) && error.code==='OPEN_IN_GOOGLE') status('');
    else status(language()==='en'?error.message:t('loadError'));
  }
  finally {loading=undefined; el('load').disabled=false; el('cancel').hidden=true;}
};
el('cancel').onclick=()=>loading?.abort();

function label(text) { return localized.get(language()+'|'+text) ?? knownTerm(text,language()); }
const sourceText = text => text.replace(/<br\s*\/?>/gi,'\n');
const descriptionParts = () => sourceText(form.description).split(/\n+/).filter(Boolean);
function translated(text) { return label(text) || text; }
function go(i) { cancelWork(); index=i; status(''); render(true); void translateView(); }
function progress() {
  const confirmed=[...drafts.values()].filter(d=>d.accepted).length;
  const supported=form.questions.filter(q=>q.type!=='unsupported').length;
  el('progress').max=supported || 1; el('progress').value=confirmed;
  el('progress-label').textContent=[['confirmed',confirmed],['total',form.questions.length],['required',form.questions.filter(q=>q.required).length],['unsupported',form.questions.length-supported]].map(([key,count])=>t(key)+' '+count).join(' · ');
  const select=document.createElement('select');
  select.id='question-picker'; select.setAttribute('aria-label',t('questions'));
  select.append(...form.questions.map((q,i)=>new Option((drafts.get(q.id)?.accepted?'✓ ':q.type==='unsupported'?t('unsupported')+' · ':'')+(i+1)+'. '+translated(q.label),i)));
  select.value=index; select.onchange=()=>go(Number(select.value));
  el('navigator').replaceChildren(select);
}
function viewStrings() {
  const q=current(), section=form.sections[q.section];
  return [form.title,...descriptionParts(),section.title,section.description,q.label,q.instructions,...q.options].filter(Boolean);
}
async function translateView(explicit=false) {
  if(language()==='en' || !form || el('workspace').hidden) return;
  const lang=language(), controller=new AbortController();
  const missing=[...new Set(viewStrings().filter(text=>!label(text)))];
  if(!missing.length) { if(explicit) status(''); return; }
  cancelWork(); job=controller;
  if(explicit) notice('translating');
  try {
    if (!explicit) {
      const available=await window.Translator?.availability({sourceLanguage:'en',targetLanguage:lang});
      if (available!=='available' || controller.signal.aborted) return;
    }
    const values=await provider.translateMany(missing,'en',lang,{signal:controller.signal});
    if(!controller.signal.aborted){
      missing.forEach((text,i)=>localized.set(lang+'|'+text,values[i]));
      render(); if(explicit)status('');
    }
  }catch{if(explicit&&!controller.signal.aborted)notice('unavailable');}
}
function fillList(id, values) {
  el(id).replaceChildren(...values.map(value=>{const li=document.createElement('li');li.textContent=value;return li;}));
}
function render(focus=false) {
  if (!form) return;
  screen('workspace'); progress();
  const q=current(), d=draft(), section=form.sections[q.section];
  el('title').textContent=form.title; el('description').textContent=sourceText(form.description);
  el('localized-title').textContent=translated(form.title);
  el('localized-description').textContent=descriptionParts().map(translated).join('\n\n');
  el('original-link').href=form.url;
  el('warning').textContent=form.blocked?t('manualForm'):'';
  el('source-section').textContent=[section.title,section.description].filter(Boolean).join('\n');
  el('source-question').textContent=q.label+(q.required?' *':'');
  el('source-instructions').textContent=sourceText(q.instructions);
  fillList('source-options',q.options);
  el('section').textContent=[section.title,section.description].filter(Boolean).map(translated).join('\n');
  el('question').textContent=translated(q.label);
  el('required').textContent=t(q.required?'required':'optional');
  el('localized').textContent=viewStrings().some(text=>!label(text))?t('unavailable'):'';
  el('instructions').textContent=sourceText(translated(q.instructions));
  fillList('localized-options',q.options.map(translated));
  const supported=q.type!=='unsupported';
  el('support').textContent=q.reason?t('manualField'):d.accepted?t('confirmed'):'';
  el('original').value=d.original; el('original').disabled=!supported;
  el('speak').disabled=!supported; el('prepare').disabled=!supported;
  el('speak').textContent=t(speaking?'done':'speak');
  el('accept').disabled=!supported; el('localize').disabled=language()==='en';
  el('back').disabled=index===0; el('next').disabled=index===form.questions.length-1;
  const container=el('answer'); container.replaceChildren();
  if (q.options.length && supported) {
    if (q.type==='dropdown') {
      const select=document.createElement('select'); select.id='english';
      select.append(new Option(t('choose'),''),...q.options.map(o=>new Option(translated(o),o)));
      select.value=d.value; container.append(select);
    } else {
      const group=document.createElement('fieldset');
      const legend=document.createElement('legend'); legend.textContent=t('chooseOriginal'); group.append(legend);
      for (const option of q.options) {
        const row=document.createElement('label'), input=document.createElement('input');
        input.type=q.type==='checkbox'?'checkbox':'radio'; input.name='choice'; input.value=option;
        input.checked=Array.isArray(d.value)?d.value.includes(option):d.value===option;
        row.append(input,document.createTextNode(' '+translated(option))); group.append(row);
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
el('language').onchange=()=>{
  interfaceLanguage(); status(''); cancelWork();
  if(!form)return;
  if(!el('workspace').hidden){render();void translateView();}
  else if(!el('review-page').hidden)renderReview();
  else if(!el('result').hidden)renderResult();
};
el('back').onclick=()=>go(index-1);
el('next').onclick=()=>go(index+1);
el('accept').onclick=()=>{
  const value=save(), input=el('english');
  if ((!value.length && current().required) || input?.validity?.valid===false) {notice('enterAnswer');return;}
  save(true); el('support').textContent=t('confirmed'); notice('confirmed');
};
el('localize').onclick=()=>translateView(true);
el('prepare').onclick=async()=>{
  cancelWork(); const q=current(), text=el('original').value.trim(), lang=language();
  if(!text){notice('typeOrSpeak');return;}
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
      save(); notice('checkAnswer');
    }else notice('chooseOriginal');
    return;
  }
  const target=el('english'), controller=new AbortController(); job=controller;
  try {
    notice('translating');
    const value=nameOrAddress(q.label)?latinSuggestion(text):['date','time','number','email'].includes(q.type)?latinSuggestion(text):await provider.translate(text,lang,'en',{signal:controller.signal});
    if(controller.signal.aborted)return;
    target.value=value;
    if(!target.value){notice('enterAnswer');return;}
    save(); notice('checkAnswer');
  }catch{if(!controller.signal.aborted)notice('manualAnswer');}
};
el('listen').onclick=async()=>{
  const q=current(), lang=language(), text=label(q.label);
  if(!text){notice('unavailable');return;}
  cancelWork();
  const synth=window.speechSynthesis;
  const readout=[text,label(q.instructions),...q.options.map(option=>label(option))].filter(Boolean).join('. ');
  const controller=new AbortController(); job=controller;
  const fallback=async()=>{
    if(controller.signal.aborted)return;
    if(lang!=='gu'){notice('noVoice');return;}
    notice('audioLoading');
    try {
      const response=await fetch('/api/speech',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text:readout.slice(0,2500),language:lang}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])});
      if(!response.ok)throw Error();
      const blob=await response.blob();
      if(controller.signal.aborted)return;
      const url=URL.createObjectURL(blob);
      audioURL=url; playing=new Audio(url);
      playing.onplaying=()=>{if(!controller.signal.aborted)notice('audioPlaying');};
      playing.onended=()=>{if(audioURL===url){
        URL.revokeObjectURL(url);audioURL=undefined;playing=undefined;
        if(el('status').textContent===t('audioPlaying'))status('');
      }};
      playing.onerror=()=>{if(!controller.signal.aborted){stopVoice();notice('noVoice');}};
      await playing.play();
    } catch {if(!controller.signal.aborted){stopVoice();notice('noVoice');}}
  };
  const voice=synth?.getVoices().find(v=>v.lang.split(/[-_]/)[0].toLowerCase()===lang);
  if(!voice){await fallback();return;}
  const utterance=new SpeechSynthesisUtterance(readout);
  utterance.voice=voice; utterance.lang=voice.lang;
  utterance.onstart=()=>{if(!controller.signal.aborted)notice('audioPlaying');};
  utterance.onend=()=>{if(!controller.signal.aborted && el('status').textContent===t('audioPlaying'))status('');};
  utterance.onerror=event=>{if(!['interrupted','canceled'].includes(event.error))void fallback();};
  synth.speak(utterance);
};
el('speak').onclick=()=>{
  if(recognizer){if(speaking){recognizer.stop();speaking=false;notice('transcribing');}return;}
  const Recognition=speechRecognition(window);
  if(!Recognition){notice('speechError');return;}
  cancelWork();
  const instance=new Recognition(); recognizer=instance;
  instance.lang=languageCodes[language()]; instance.interimResults=false;
  instance.onstart=()=>{if(recognizer===instance){speaking=true;el('speak').textContent=t('done');notice('listening');}};
  let received=false, failed=false;
  instance.onresult=event=>{
    if(recognizer!==instance)return;
    const transcript=[...event.results].filter(r=>r.isFinal).map(r=>r[0].transcript).join(' ').trim();
    if(transcript){received=true;el('original').value=transcript;save();notice('checkAnswer');}
  };
  instance.onerror=()=>{if(recognizer===instance){failed=true;notice('speechError');}};
  instance.onend=()=>{if(recognizer===instance){recognizer=undefined;el('speak').textContent=t('speak');if(!received&&!failed)notice('noTranscript');speaking=false;}};
  try{instance.start();notice('openingMic');}catch{recognizer=undefined;notice('speechError');}
};
function review() {
  cancelWork(); screen('review-page'); status(''); el('consent').checked=false;
  renderReview();
}
function renderReview() {
  el('summary').replaceChildren(...form.questions.map((q,i)=>{
    const row=document.createElement('article'), title=document.createElement('strong'), answer=document.createElement('p'), edit=document.createElement('button');
    const d=drafts.get(q.id);
    title.textContent=translated(q.label)+(q.required?' · '+t('required'):'');
    answer.textContent=q.reason?t('manualField'):(d?.accepted && d.value.length ? t('confirmed')+' · '+d.value : t(q.required?'requiredMissing':'skipped'))+(d?.original?'\n'+t('originalWords')+' · '+d.original:'');
    edit.textContent=t('edit'); edit.disabled=submitting; edit.onclick=()=>go(i); row.append(title,answer,edit); return row;
  }));
  enableSubmit();
}
function enableSubmit(){
  el('submit').disabled=submitting||sent||form.blocked||!el('consent').checked||
    form.questions.some(q=>q.required&&(!drafts.get(q.id)?.accepted||!drafts.get(q.id)?.value.length));
}
el('review').onclick=review; el('retry').onclick=review; el('edit').onclick=()=>go(index);
el('consent').onchange=enableSubmit;
function renderResult(){
  el('result-title').textContent=t(sent?'submitted':'unconfirmed');
  el('result-message').textContent=sent?t('receipt'):language()==='en'&&resultError?resultError:t('deliveryHint');
  el('retry').hidden=sent;
}
el('submit').onclick=async()=>{
  if(el('submit').disabled)return;
  submitting=true; enableSubmit(); el('clear').disabled=true; el('edit').disabled=true;
  el('summary').querySelectorAll('button').forEach(button=>button.disabled=true);
  notice('sending');
  try{
    const result=await call({action:'submit',url:form.url,version:form.version,confirmed:true,
      answers:Object.fromEntries([...drafts].filter(([,d])=>d.accepted).map(([id,d])=>[id,d.value]))},AbortSignal.timeout(30000));
    if(result.submitted!==true)throw Error('Google did not confirm receipt.');
    sent=true;
  }catch(error){resultError=error.name==='TimeoutError'?t('deliveryHint'):error.message;}
  finally{submitting=false;el('clear').disabled=false;el('edit').disabled=false;renderResult();screen('result');status('');}
};
window.addEventListener('pagehide',cancelWork);
interfaceLanguage();
