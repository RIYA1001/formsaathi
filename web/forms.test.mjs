import test from 'node:test';
import assert from 'node:assert/strict';
import { respondentUrl, parseForm, encodeAnswers, loadForm, submitForm } from './forms.js';
import { browserTranslation, knownTerm, languageCodes, speechRecognition } from './language.js';
import * as api from './api/forms.js';

const url='https://docs.google.com/forms/d/e/1FAIpQLSdqAfO8I80GZajvcJyJVKGdiuXp-DSv3a7o0WvKOWSNHO7lGQ/viewform';
const row=(id,type, options=null, required=1, extra=[])=>[id,'Question '+id,null,type,[[id,options,required,...extra]]];
const html=(rows)=>'<script>var FB_PUBLIC_LOAD_DATA_ = '+JSON.stringify([null,['Description',rows],null,'Test'])+';</script>';
const fixture=html([row(1,0),row(2,1),row(3,0,null,1,[null,[[1,2]]]),row(4,9,null,1,[null,null,null,null,[null,1]]),
  row(5,2,[['Yes'],['No']]),row(6,4,[['A'],['B']]),row(7,3,[['One'],['Two']]),row(8,13,null,0),row(9,10)]);
const answers={1:'Edited English',2:'Paragraph\nline',3:'100.5',4:'2024-02-29',5:'Yes',6:['A','B'],7:'Two',9:'08:15'};
test('URL allowlist rejects edit, private paths, lookalikes and credentials',()=>{
  assert.equal(respondentUrl(url+'?usp=sharing'),url);
  for(const invalid of [url.replace('/viewform','/edit'),url.replace('/d/e/','/d/'),url.replace('docs.google.com','docs.google.com.evil.test'),
      url.replace('docs.google.com','someone@docs.google.com'),'file:///etc/passwd','invalid'])
    assert.throws(()=>respondentUrl(invalid),/public Google Forms/);
});
test('load errors and parser errors are explicit',async()=>{
  await assert.rejects(loadForm(url,async()=>new Response('',{status:302})),/redirects/);
  await assert.rejects(loadForm(url,async()=>{throw Error('internal');}),/Could not reach/);
  assert.throws(()=>parseForm('<html>'),/could not read/);
});
test('normalizes fields and preserves edited values in Google encoding',()=>{
  const form=parseForm(fixture);
  assert.deepEqual(form.questions.map(q=>q.type),['text','paragraph','number','date','radio','checkbox','dropdown','unsupported','time']);
  assert.equal(form.questions[0].required,true);
  const encoded=encodeAnswers(form,answers);
  assert.equal(encoded.get('entry.1'),'Edited English');
  assert.equal(encoded.get('entry.2'),'Paragraph\nline');
  assert.equal(encoded.get('entry.3'),'100.5');
  assert.equal(encoded.get('entry.4_day'),'29');
  assert.equal(encoded.get('entry.5'),'Yes');
  assert.deepEqual(encoded.getAll('entry.6'),['A','B']);
  assert.equal(encoded.get('entry.7'),'Two');
  assert.equal(encoded.get('entry.9_hour'),'08');
  assert.throws(()=>encodeAnswers(form,{...answers,1:''}),/Question 1/);
  assert.throws(()=>encodeAnswers(form,{...answers,4:'2023-02-29'}),/Question 4/);
  assert.throws(()=>encodeAnswers(parseForm(html([row(8,13)])),{}),/manual submission/);
});
test('confirmation, Google failure, explicit retry, receipt',async()=>{
  const version=parseForm(fixture).version;
  const request={url,version,answers,confirmed:true};
  let posts=0;
  const upstream=async (target,options)=>{
    if(options.method!=='POST') return new Response(fixture);
    assert.equal(target,url.replace('viewform','formResponse'));
    assert.equal(options.body.get('entry.1'),'Edited English');
    return new Response(++posts===1?'<form action="/formResponse"></form>':'<div class="vHW8K">Recorded</div>');
  };
  await assert.rejects(submitForm({...request,confirmed:false},upstream),/confirmation/);
  await assert.rejects(submitForm(request,upstream),/did not return/);
  assert.deepEqual(await submitForm(request,upstream),{submitted:true});
  assert.equal(posts,2);
});
test('Hindi web terms, excluded regional languages, and unsupported browser providers',async()=>{
  assert.equal(knownTerm('Date of Birth','hi'),'जन्म तिथि');
  assert.equal(languageCodes.gu,undefined);
  assert.equal(languageCodes.bn,undefined);
  assert.equal(speechRecognition({}),undefined);
  await assert.rejects(browserTranslation({}).translate('नमस्ते','hi','en'),/unavailable/);
});
test('API rejects cross-origin and oversized input before fetching',async()=>{
  const req=(body,origin)=>new Request('http://localhost/api/forms',{method:'POST',headers:{'Content-Type':'application/json',origin},body});
  assert.equal((await api.handleRequest(req('{}','https://elsewhere.test'))).status,403);
  assert.equal((await api.handleRequest(req(' '.repeat(64001),'http://localhost'))).status,413);
});
