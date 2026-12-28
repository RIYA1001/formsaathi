import test from 'node:test';
import assert from 'node:assert/strict';
import * as speech from './api/speech.js';
import { loadForm } from './forms.js';
import { locales, tr } from './i18n.js';
import { selectVoice, finalTranscript, languageCodes, knownTerm, questionReadout, spokenChoices } from './language.js';

const url='https://docs.google.com/forms/d/e/1FAIpQLSdqAfO8I80GZajvcJyJVKGdiuXp-DSv3a7o0WvKOWSNHO7lGQ/viewform';

test('protected form redirects surface a handoff without following Google sign-in',async()=>{
  let calls=0;
  await assert.rejects(loadForm(url,async(_url,opts)=>{
    calls++;
    assert.equal(opts.redirect,'manual');
    return Response.redirect('https://accounts.google.com/',302);
  }),{code:'OPEN_IN_GOOGLE'});
  assert.equal(calls,1);
});

test('all selectable speech languages produce a real PCM WAV',async()=>{
  assert.deepEqual(Object.keys(languageCodes),['en','hi','es','fr','ar','de','tr','id','vi','ja','zh']);
  const texts={en:'What is your name?',hi:'आपका नाम क्या है?',es:'¿Cómo se llama?',fr:'Quel est votre nom ?',
    ar:'ما اسمك؟',de:'Wie heißen Sie?',tr:'Adınız nedir?',id:'Siapa nama Anda?',vi:'Bạn tên gì?',ja:'お名前は何ですか。',zh:'你叫什么名字？'};
  const request=(language)=>new Request('http://localhost/api/speech',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({language,text:texts[language]??'Unsupported language'})
  });
  assert.equal((await speech.handleRequest(request('unsupported'))).status,422);
  for(const removed of ['gu','bn','mr','ta','te','kn','ml','pa','ur','ne']){
    assert.equal(languageCodes[removed],undefined,removed);
    assert.equal((await speech.handleRequest(request(removed))).status,422,removed);
  }
  for(const language of Object.keys(languageCodes)){
    const response=await speech.handleRequest(request(language));
    assert.equal(response.status,200,language);
    assert.equal(response.headers.get('content-type'),'audio/wav');
    const wav=Buffer.from(await response.arrayBuffer());
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.equal(wav.toString('ascii',8,12),'WAVE');
    assert.ok(wav.length>1000);
  }
});

test('read-aloud includes the last dropdown option and preserves untranslated options',()=>{
  const options=Array.from({length:65},(_,i)=>'Option '+(i+1));
  const parts=questionReadout({label:'Question',instructions:'Instructions',options},'fr',
    value=>value==='Question'?'Une question':undefined);
  assert.equal(parts.length,67);
  assert.equal(parts[0],'Une question');
  assert.equal(parts[1],'Instructions');
  assert.equal(parts.at(-1),'65. Option 65');
});

test('the guide and review controls have copy in every locale',()=>{
  for(const locale of locales)
    for(const key of ['help','step1','step2','step3','step4','privacy','restricted','submit'])
      assert.ok(tr(locale,key));
  assert.notEqual(tr('fr','help'),tr('en','help'));
  assert.notEqual(tr('es','help'),tr('en','help'));
});

test('final dictation from an indexed browser result list preserves the last words',()=>{
  const results={0:{0:{transcript:'first'},isFinal:true},1:{0:{transcript:'last words'},isFinal:true},
    2:{0:{transcript:'unfinished'},isFinal:false},length:3};
  assert.equal(finalTranscript(results),'first last words');
});

for(const [lang,second,and] of [
  ['en','option two','and'],['hi','विकल्प दो','और'],
  ['es','opción dos','y'],['fr','option deux','et']
]){
  test(lang+' spoken labels, numbered dropdowns, and complete checkbox sets',()=>{
    const lookup=option=>knownTerm(option,lang);
    const options=['Identity Proof','Income Certificate','Caste Certificate'];
    const q={type:'radio',options};
    assert.deepEqual(spokenChoices(q,lookup(options[0])+'.',lang,lookup),[options[0]]);
    assert.deepEqual(spokenChoices({...q,type:'dropdown'},second,lang,lookup),[options[1]]);
    for(const join of [' ',' '+and+' ']){
      assert.deepEqual(spokenChoices({...q,type:'checkbox'},options.map(lookup).join(join),lang,lookup),options);
    }
    assert.deepEqual(spokenChoices({...q,type:'checkbox'},lookup(options[0])+' unknown',lang,lookup),[]);
    assert.deepEqual(spokenChoices(q,'same',lang,()=> 'same'),[]);
  });
}

test('voice selection uses the requested language and prefers neural pronunciation',()=>{
  const english={name:'English Neural',lang:'en-IN'};
  const hindi={name:'Hindi basic',lang:'hi-IN'};
  const natural={name:'Hindi Natural',lang:'hi-IN'};
  const robotic={name:'eSpeak Hindi',lang:'hi-IN'};
  assert.equal(selectVoice([english,hindi,natural],'hi'),natural);
  assert.equal(selectVoice([english,robotic],'hi'),undefined);
  assert.equal(selectVoice([english],'ar'),undefined);
});
