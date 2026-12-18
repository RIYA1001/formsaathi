// Run with node qa/voice-review.mjs. CHROME_PATH may point to a Chrome binary.
// Exercises the real web UI with controlled recognition events, without a mic
// or any Google Forms submission. No browser profile or account is reused.
import http from 'node:http';
import {spawn} from 'node:child_process';
import {readFile, mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

async function exercise(){
  const {knownTerm,languageCodes}=await import('/language.mjs');
  const by=id=>document.getElementById(id);
  const synth=window.speechSynthesis;
  Object.defineProperty(synth,'getVoices',{value:()=>Object.values(languageCodes).map(lang=>({name:'Test natural voice',lang}))});
  let omitGerman=true;
  window.Translator={availability:async pair=>omitGerman && pair.sourceLanguage==='de'?'unavailable':'available',
    create:async()=>({translate:async text=>'Translated '+text,destroy(){}})};
  let mic;
  window.SpeechRecognition=class {
    static async available(){return "available";}
    constructor(){mic=this;}
    start(){this.onstart();}
    stop(){this.onend();}
    abort(){}
  };
  const completed=[];
  try{
    synth.dispatchEvent(new Event('voiceschanged'));
    await new Promise(r=>setTimeout(r,20));
    if(by('language').querySelector('option[value="de"]'))throw Error('Missing translation offered');
    omitGerman=false;synth.dispatchEvent(new Event('voiceschanged'));
    await new Promise(r=>setTimeout(r,20));
    by('menu-toggle').click();
    if(getComputedStyle(by('header-controls')).display==='none')throw Error('Menu failed to open');
    by('about').click();
    if(by('dashboard-story').hidden || !by('form-tools').hidden)throw Error('Dashboard navigation failed');
    by('theme').click();
    if(by('theme').getAttribute('aria-pressed') !== String(document.documentElement.dataset.theme==='dark'))throw Error('Theme state failed');
    by('home').click();
    by('loader').requestSubmit();
    while(by('workspace').hidden)await new Promise(r=>setTimeout(r,20));
    by('language').value='de';by('language').dispatchEvent(new Event('change'));
    await new Promise(r=>setTimeout(r,50));
    if(![...by('question-picker').options].every(o=>o.text.includes('Translated Field')))throw Error('Unvisited questions missing translations');
    for(const lang of Object.keys(languageCodes)){
      by('language').value=lang;
      by('language').dispatchEvent(new Event('change'));
      for(const [index,type] of ['radio','dropdown','checkbox'].entries()){
        const nav=by('question-picker');
        nav.value=index;
        nav.dispatchEvent(new Event('change'));
        by('speak').click();
        if(mic.lang!==languageCodes[lang])throw Error('Wrong recording language');
        const transcript=type==='checkbox'?'1 2':'2';
        mic.onresult({results:{length:1,0:{isFinal:true,0:{transcript}}}});
        if(!by('accept').disabled)throw Error('Confirmation available during dictation');
        by('speak').click();
        const values=type==='dropdown'?[by('english').value]:[...by('answer').querySelectorAll(':checked')].map(o=>o.value);
        if(values.join()!==(type==='checkbox'?'Yes,No':'No') || by('original').value!==transcript)throw Error('Wrong preview');
        by('accept').click();
        if(!by('question-picker').selectedOptions[0].text.startsWith('✓'))throw Error('Confirmation failed');
      }
      // Editing an ambiguous transcript invalidates the old confirmation.
      by('original').value='?';
      by('original').dispatchEvent(new Event('input'));
      if(by('answer').querySelector(':checked') || by('question-picker').selectedOptions[0].text.startsWith('✓'))
        throw Error('Ambiguous transcript retained an old selection');
      // Late transcripts must be ignored after selecting a different question.
      by('speak').click();
      const previous=mic;
      by('question-picker').value=0;
      by('question-picker').dispatchEvent(new Event('change'));
      previous.onresult({results:{length:1,0:{isFinal:true,0:{transcript:'stale'}}}});
      if(by('original').value==='stale')throw Error('Late transcript reached another question');
      completed.push(lang);
    }
    await fetch('/report',{method:'POST',body:JSON.stringify(completed)});
  }catch(e){await fetch('/report',{method:'POST',body:JSON.stringify({error:e.message})});}
}
const root=new URL('../.compiled/',import.meta.url);
const html=await readFile(new URL('index.html',root),'utf8');
const profile=await mkdtemp(join(tmpdir(),'formsaathi-voice-qa-'));
const report=Promise.withResolvers();
const server=http.createServer(async(req,res)=>{
  if(req.url==='/report'){
    let body='';for await(const chunk of req)body+=chunk;
    res.end();report.resolve(JSON.parse(body));return;
  }
  if(req.url==='/api/forms'){
    res.setHeader('content-type','application/json');
    res.end(JSON.stringify({url:'https://docs.google.com/',title:'QA',description:'',sections:[{title:'',description:''}],
      questions:['radio','dropdown','checkbox'].map((type,i)=>({id:String(i),type,label:'Field '+i,instructions:'',required:true,section:0,options:['Yes','No']}))}));
    return;
  }
  if(req.url==='/api/language'){res.end('{"configured":false}');return;}
  if(req.url==='/'){
    res.setHeader('content-type','text/html; charset=utf-8');
    res.end(html.replace('</body>',`<script type="module">(${exercise.toString()})();</script></body>`));return;
  }
  if(['/language.mjs','/app.mjs','/i18n.mjs','/styles.css'].includes(req.url)){
    res.setHeader('content-type',req.url.endsWith('.css')?'text/css':'text/javascript');
    res.end(await readFile(new URL(req.url.slice(1),root)));return;
  }
  res.writeHead(404).end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const chrome=spawn(process.env.CHROME_PATH || (process.platform==='win32'?
  join(process.env.ProgramFiles,'Google','Chrome','Application','chrome.exe'):'google-chrome'),
  ['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--disable-extensions',
   '--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
chrome.once('error',report.reject);
let timeout;
try{
  timeout=setTimeout(()=>report.reject(Error('Chrome UI check timed out')),60000);
  const {languageCodes}=await import('../.compiled/language.mjs');
  assert.deepEqual(await report.promise,Object.keys(languageCodes));
  console.log('Chrome passed recognition-event, choice preview and explicit confirmation checks in '+Object.keys(languageCodes).length+' languages.');
}finally{
  clearTimeout(timeout);
  const closed=new Promise(resolve=>chrome.once('close',resolve));
  chrome.kill();await closed;
  server.closeAllConnections();server.close();
  await rm(profile,{recursive:true,force:true,maxRetries:10,retryDelay:300});
}
