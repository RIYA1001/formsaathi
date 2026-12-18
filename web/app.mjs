import { additionalLanguages, browserTranslation, knownTerm, languageCodes, languageService, latinSuggestion, nameOrAddress, questionReadout, speechRecognition, spokenChoices, finalTranscript } from './language.mjs';
import { locales, tr } from './i18n.mjs';

const el = id => document.getElementById(id);
const provider = browserTranslation();
const status = message => {
  const id=!el('workspace').hidden?'status':!el('review-page').hidden?'review-status':'load-status';
  el(id).textContent=message;el('status').classList.remove('processing');
};
const language = () => el('language').value;
const t = key => tr(language(),key);
const notice = key => {status(t(key));el('status').classList.toggle('processing',['transcribing','translating','audioLoading','openingMic'].includes(key));};
const draft = () => drafts.get(form.questions[index].id) ?? {original:'',value:'',accepted:false};
const current = () => form.questions[index];
const drafts = new Map();
const localized = new Map();
let form, index = 0, loading, job, recognizer, playing, audioURL, speaking = false, submitting = false, sent = false, resultError = '';
let recorder, mic, recordTimer;
let services = {configured:false,transcription:false};
let recognitionTimer;
let languageScan=0;
let localizationJob;
const rejectedSpeech=new Set();

async function checkLanguageService(){
  try{
    const response=await fetch('/api/language',{cache:'no-store',signal:AbortSignal.timeout(8000)});
    services=response.ok?await response.json():{configured:false,transcription:false};
  }catch{services={configured:false,transcription:false};}
  updateLocalRecord();
  void refreshLanguages();
}
function updateLocalRecord(){
  el('local-record').hidden=!services.transcription || !form || current().type==='unsupported' || !window.MediaRecorder || !navigator.mediaDevices?.getUserMedia;
  el('local-audio-hint').hidden=el('local-record').hidden;
}
window.addEventListener('load',checkLanguageService);
window.setInterval(checkLanguageService,20000);

async function call(body, signal) {
  const res = await fetch('/api/forms',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal});
  const data = await res.json();
  if (!res.ok) throw Object.assign(Error(data.error ?? t('loadError')),{code:data.code});
  return data;
}
function stopVoice() {
  clearTimeout(recognitionTimer);
  lockAnswer(false);
  const old = recognizer;
  recognizer = undefined;
  try { old?.abort(); } catch { /* already closed */ }
  clearTimeout(recordTimer);
  const oldRecorder=recorder; recorder=undefined;
  if(oldRecorder?.state==='recording')oldRecorder.stop();
  mic?.getTracks().forEach(track=>track.stop());mic=undefined;
  el('local-record').disabled=false;
  el('local-record').textContent=t('localRecord');
  speaking=false;
  window.speechSynthesis?.cancel();
  playing?.pause(); playing=undefined;
  if(audioURL) URL.revokeObjectURL(audioURL);
  audioURL=undefined;
  el('speak').textContent=t('speak');
}
function cancelWork() { job?.abort(); job = undefined; stopVoice(); }
function lockAnswer(locked){
  const disabled=locked || !form || current().type==='unsupported';
  el('accept').disabled=disabled;
  el('prepare').disabled=disabled;
}
function screen(id) {
  for (const name of ['onboard','workspace','review-page','result']) el(name).hidden=name!==id;
  el('clear').hidden=id==='onboard';
  for(const statusId of ['load-status','status','review-status'])
    if(statusId!==({onboard:'load-status',workspace:'status','review-page':'review-status'})[id])el(statusId).textContent='';
}
function reset() {
  if (submitting) return;
  localizationJob?.abort(); loading?.abort(); cancelWork(); drafts.clear(); localized.clear();
  form=undefined; index=0; sent=false; resultError=''; screen('onboard'); status('');
  el('handoff').hidden=true;
  for (const id of ['summary','answer','navigator']) el(id).replaceChildren();
  el('original').value='';
  el('url').focus();
}
const root = document.documentElement;
const theme = el('theme');
function setTheme(dark) {
  root.dataset.theme=dark?'dark':'light';
  theme.setAttribute('aria-pressed',String(dark));
  theme.title=dark?'Use light mode':'Use dark mode'; theme.setAttribute('aria-label',theme.title);
  theme.querySelector('path').setAttribute('d',dark
    ? 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19'
    : 'M20 15a8 8 0 0 1-11-11 9 9 0 1 0 11 11z');
}
setTheme((localStorage.getItem('formsaathi-theme') ??
  (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))==='dark');
theme.onclick=()=>{
  setTheme(root.dataset.theme!=='dark');
  localStorage.setItem('formsaathi-theme',root.dataset.theme);
};
function showAbout(visible) {
  el('form-tools').hidden=visible;
  el('dashboard-story').hidden=!visible;
  el('about').setAttribute('aria-expanded',String(visible));
  window.scrollTo(0,0);
}
el('about').onclick=()=>{
  const visible=el('dashboard-story').hidden;
  cancelWork();
  showAbout(visible);
  if(visible)el('dashboard-story').querySelector('h1').focus();
};
el('home').onclick=event=>{
  if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
  event.preventDefault();
  showAbout(false);
};
const menu=el('menu-toggle');
function closeMenu(){menu.setAttribute('aria-expanded','false');}
menu.onclick=()=>menu.setAttribute('aria-expanded',String(menu.getAttribute('aria-expanded')!=='true'));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){closeMenu();menu.focus();}
});
document.addEventListener('click',event=>{
  if(!event.target.closest('.top-bar') || event.target.closest('#about,#home,#clear,#help'))closeMenu();
});
matchMedia('(max-width:960px)').addEventListener('change',closeMenu);

function matchingVoice(lang) {
  const voices=(window.speechSynthesis?.getVoices() ?? []).filter(v=>
    v.lang.replaceAll('_','-').split('-')[0].toLowerCase()===lang);
  const rank=v=>(/natural|neural|premium|enhanced|wavenet/i.test(v.name)?8:0)
    + (/google/i.test(v.name)?4:0) + (v.lang===languageCodes[lang]?2:0) + Number(v.default);
  return voices.sort((a,b)=>rank(b)-rank(a))[0];
}
async function refreshLanguages(){
  const generation=++languageScan, Recognition=speechRecognition(window);
  const localMic=services.transcription && !!window.MediaRecorder && !!navigator.mediaDevices?.getUserMedia;
  const supported=await Promise.all(Object.keys(languageCodes).map(async code=>{
    if(code==='en')return code;
    if(!matchingVoice(code) && !(code==='gu' && services.gujaratiVoice))return;
    try{
      if(!localMic && (rejectedSpeech.has(code) || !Recognition?.available ||
          await Recognition.available({langs:[languageCodes[code]],processLocally:false,quality:'dictation'})!=='available'))return;
      if(!services.translation){
        if(!window.Translator)return;
        const pairs=await Promise.all([[code,'en'],['en',code]].map(([sourceLanguage,targetLanguage])=>
          window.Translator.availability({sourceLanguage,targetLanguage})));
        if(!pairs.every(result=>['available','downloadable','downloading'].includes(result)))return;
      }
      return code;
    }catch{return;}
  }));
  if(generation!==languageScan)return;
  const selector=el('language'),previous=selector.value,codes=supported.filter(Boolean);
  if([...selector.options].map(o=>o.value).join()===codes.join())return;
  const names={en:'English',hi:'हिन्दी',gu:'ગુજરાતી',es:'Español',fr:'Français',...additionalLanguages};
  selector.replaceChildren(...codes.map(code=>new Option(names[code],code)));
  selector.value=codes.includes(previous)?previous:'en';
  if(selector.value!==previous)selector.dispatchEvent(new Event('change'));
}
window.speechSynthesis?.addEventListener('voiceschanged',refreshLanguages);
el('clear').onclick=()=>{showAbout(false);reset();};
el('help').onclick=()=>el('guide').showModal();
el('close-guide').onclick=()=>el('guide').close();
function interfaceLanguage() {
  document.documentElement.lang=locales.includes(language())?language():'en';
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
    else if(error.code==='OPEN_IN_GOOGLE' && showGoogleHandoff(url)) status('');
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
  localizationJob?.abort();
  if(language()==='en' || !form || el('workspace').hidden) return;
  const lang=language(), controller=new AbortController();
  const missing=[...new Set([...form.questions.map(q=>q.label),...viewStrings()].filter(text=>!label(text)))];
  if(!missing.length) { if(explicit) status(''); return; }
  localizationJob=controller;
  if(explicit) notice('translating');
  try {
    let useBrowser=true;
    if (!explicit) {
      const available=await window.Translator?.availability({sourceLanguage:'en',targetLanguage:lang}).catch(()=>null);
      if (controller.signal.aborted) return;
      useBrowser=available==='available' || available==='downloadable' || available==='downloading';
      if(!useBrowser&&!services.translation)return;
    }
    for(let i=0;i<missing.length;i+=20){
      const texts=missing.slice(i,i+20);
      let values;
      if(useBrowser){
        try{values=await provider.translateMany(texts,'en',lang,{signal:controller.signal});}
        catch(error){if(!services.translation || controller.signal.aborted)throw error;useBrowser=false;}
      }
      if(!values){
        const response=await languageService('localize',lang,{language:lang,texts},controller.signal);
        values=(await response.json()).translations;
      }
      if(controller.signal.aborted || language()!==lang)return;
      if(!Array.isArray(values)||values.length!==texts.length||!values.every(v=>typeof v==='string'&&v.trim()))throw Error('Invalid translations');
      texts.forEach((text,j)=>localized.set(lang+'|'+text,values[j]));
      if(!el('workspace').hidden)progress();
    }
    if(!controller.signal.aborted && !el('workspace').hidden && language()===lang){
      const locked=el('accept').disabled;
      render(); if(locked)lockAnswer(true);
      if(explicit && el('status').textContent===t('translating'))status('');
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
  updateLocalRecord();
  el('original').value=d.original; el('original').disabled=!supported;
  el('speak').disabled=!supported; el('prepare').disabled=!supported;
  el('speak').textContent=t(speaking?'done':'speak');
  el('accept').disabled=!supported; el('chosen').textContent=el('language').selectedOptions[0].text;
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
  el('support').textContent=q.reason?t('manualField'):accepted?t('confirmed'):'';
  progress(); return value;
}
el('answer').oninput=()=>{cancelWork();save();};
el('original').oninput=()=>{
  cancelWork();
  if(current().options.length)previewChoices(el('original').value);
  else {el('english').value='';save();}
};
el('language').onchange=()=>{
  localizationJob?.abort();
  interfaceLanguage(); status(''); cancelWork();
  if(!form)return;
  if(!el('workspace').hidden){render();void translateView(true);}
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

function previewChoices(text) {
  const values=spokenChoices(current(),text,language(),label);
  if(el('english')) el('english').value=values[0] ?? '';
  else for(const field of el('answer').querySelectorAll('input')) field.checked=values.includes(field.value);
  save();
  notice(values.length?'checkAnswer':'chooseOriginal');
}
function receiveTranscript(text) {
  el('original').value=text;
  if(current().options.length) previewChoices(text);
  else {
    // A fresh transcript must never confirm a previous English draft.
    el('english').value='';
    save();
    notice('checkAnswer');
  }
}
el('prepare').onclick=async()=>{
  cancelWork(); const q=current(), text=el('original').value.trim(), lang=language();
  if(!text){notice('typeOrSpeak');return;}
  if(q.options.length){previewChoices(text);return;}
  const controller=new AbortController(); job=controller;
  try {
    notice('translating');
    let value;
    if(lang==='en')value=text;
    else if((nameOrAddress(q.label) && !Object.hasOwn(additionalLanguages,lang))||['date','time','number','email'].includes(q.type))value=latinSuggestion(text);
    else {
      try{value=await provider.translate(text,lang,'en',{signal:controller.signal});}
      catch(error){
        if(!services.configured)await checkLanguageService();
        if(!services.configured)throw error;
        if(controller.signal.aborted)throw error;
        const response=await languageService('translate',lang,{source:lang,target:'en',question:q.label,field_type:q.type,text},
          AbortSignal.any([controller.signal,AbortSignal.timeout(305000)]));
        value=(await response.json()).english;
        if(typeof value!=='string'||!value.trim()||value.length>8000)throw Error('Invalid translation');
      }
    }
    if(controller.signal.aborted)return;
    const target=el('english');
    target.value=value;
    if(!target.value){notice('enterAnswer');return;}
    save(); notice('checkAnswer');
  }catch{if(!controller.signal.aborted)notice('manualAnswer');}
};
el('listen').onclick=async()=>{
  const q=current(), lang=language();
  cancelWork();
  const synth=window.speechSynthesis;
  const parts=questionReadout(q,lang,label);
  const readout=parts.map(part=>part.replace(/[.?!।]+$/u,'')).join('.\n')+'.';
  const controller=new AbortController(); job=controller;
  let fellBack=false;
  const playAudio=async(response, message)=>{
    if(!response.ok)throw Error('Audio unavailable');
    const blob=await response.blob();
    if(controller.signal.aborted)return;
    const url=URL.createObjectURL(blob);
    audioURL=url; playing=new Audio(url);
    playing.onplaying=()=>{if(!controller.signal.aborted)notice(message);};
    playing.onended=()=>{if(audioURL===url){
      URL.revokeObjectURL(url);audioURL=undefined;playing=undefined;
      if(el('status').textContent===t(message))status('');
    }};
    playing.onerror=()=>{if(!controller.signal.aborted){stopVoice();notice('noVoice');}};
    await playing.play();
  };
  const fallback=async()=>{
    if(controller.signal.aborted || fellBack)return;
    fellBack=true;
    if(lang!=='gu' || !services.gujaratiVoice){notice('noVoice');return;}
    notice('audioLoading');
    try{
      const response=await languageService('speech',lang,{language:lang,text:readout},AbortSignal.any([controller.signal,AbortSignal.timeout(90000)]));
      await playAudio(response,'audioPlaying');
    }catch{if(!controller.signal.aborted)notice('noVoice');}
  };
  if(synth && !synth.getVoices().length){
    await new Promise(resolve=>{
      const finish=()=>{clearTimeout(timeout);synth.removeEventListener('voiceschanged',finish);resolve();};
      const timeout=setTimeout(finish,500); synth.addEventListener('voiceschanged',finish,{once:true});
    });
  }
  if(controller.signal.aborted)return;
  const voice=matchingVoice(lang);
  if(!voice){await fallback();return;}
  // A single very long native utterance can stop before the end of a dropdown.
  const speakPart=i=>{
    if(controller.signal.aborted||fellBack)return;
    if(i===parts.length){if(el('status').textContent===t('audioPlaying'))status('');return;}
    const utterance=new SpeechSynthesisUtterance(parts[i]);
    utterance.voice=voice;utterance.lang=voice.lang;
    utterance.onstart=()=>{if(!controller.signal.aborted)notice('audioPlaying');};
    utterance.onend=()=>speakPart(i+1);
    utterance.onerror=event=>{if(!['interrupted','canceled'].includes(event.error))void fallback();};
    synth.speak(utterance);
  };
  speakPart(0);
};
let finishRecognition;
el('speak').onclick=()=>{
  if(recognizer){if(speaking)finishRecognition();return;}
  const Recognition=speechRecognition(window);
  if(!Recognition || rejectedSpeech.has(language())){if(!el('local-record').hidden)el('local-record').click();else notice('browserSpeechLanguage');return;}
  cancelWork();
  const instance=new Recognition();
  recognizer=instance;
  lockAnswer(true);
  instance.lang=languageCodes[language()];
  instance.interimResults=false;
  instance.continuous=true;
  let received=false;
  function finish(message){
    if(recognizer!==instance)return;
    clearTimeout(recognitionTimer);
    recognizer=undefined;
    lockAnswer(false);
    speaking=false;
    el('speak').textContent=t('speak');
    notice(message);
  }
  const reviewMessage=()=>!received?'noTranscript':
    current().options.length&&!draft().value.length?'chooseOriginal':'checkAnswer';
  finishRecognition=()=>{
    speaking=false;
    notice('transcribing');
    clearTimeout(recognitionTimer);
    recognitionTimer=setTimeout(()=>{finish(reviewMessage());instance.abort();},5000);
    try{instance.stop();}catch{finish('speechError');}
  };
  instance.onstart=()=>{
    if(recognizer!==instance)return;
    speaking=true;
    el('speak').textContent=t('done');
    notice('listening');
    clearTimeout(recognitionTimer);
    recognitionTimer=setTimeout(finishRecognition,60000);
  };
  instance.onresult=event=>{
    if(recognizer!==instance)return;
    const transcript=finalTranscript(event.results);
    if(transcript){received=true;receiveTranscript(transcript);}
  };
  instance.onerror=event=>{
    if(recognizer!==instance)return;
    if(event.error==='language-not-supported'){rejectedSpeech.add(language());void refreshLanguages();}
    finish(event.error==='not-allowed'?'browserSpeechDenied':
    event.error==='language-not-supported'?'browserSpeechLanguage':event.error==='no-speech'?'noTranscript':'speechError');
  };
  instance.onend=()=>{if(recognizer===instance)finish(reviewMessage());};
  try{
    notice('openingMic');
    recognitionTimer=setTimeout(()=>{finish('speechError');instance.abort();},20000);
    instance.start();
  }catch{finish('speechError');}
};
el('local-record').onclick=async()=>{
  if(recorder?.state==='recording'){recorder.stop();return;}
  cancelWork();
  const controller=new AbortController();job=controller;
  const lang=language(), control=el('local-record');
  lockAnswer(true);control.disabled=true;notice('openingMic');
  let stream;
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(controller.signal.aborted){stream.getTracks().forEach(track=>track.stop());return;}
    mic=stream;
    const active=new MediaRecorder(stream), chunks=[];
    recorder=active;
    active.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
    active.onerror=()=>{if(!controller.signal.aborted){cancelWork();notice('speechError');}};
    active.onstop=async()=>{
      stream.getTracks().forEach(track=>track.stop());
      if(controller.signal.aborted)return;
      clearTimeout(recordTimer);
      recorder=undefined;mic=undefined;control.disabled=true;control.textContent=t('localRecord');notice('transcribing');
      try{
        const blob=new Blob(chunks,{type:active.mimeType});
        if(!blob.size){notice('noTranscript');return;}
        const response=await languageService('transcribe',lang,blob,AbortSignal.any([controller.signal,AbortSignal.timeout(200000)]));
        const {text}=await response.json();
        if(controller.signal.aborted)return;
        if(typeof text==='string' && text.trim()){receiveTranscript(text);}
        else notice('noTranscript');
      }catch{if(!controller.signal.aborted)notice('speechError');}
      finally{if(!controller.signal.aborted){control.disabled=false;lockAnswer(false);}}
    };
    active.start();control.textContent=t('done');control.disabled=false;notice('listening');
    recordTimer=setTimeout(()=>{if(active.state==='recording')active.stop();},60000);
  }catch{
    stream?.getTracks().forEach(track=>track.stop());
    if(!controller.signal.aborted){control.disabled=false;lockAnswer(false);notice('browserSpeechDenied');}
  }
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
