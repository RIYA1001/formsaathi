import test from 'node:test';
import assert from 'node:assert/strict';
import speech from './api/speech.mjs';
import { loadForm } from './forms.mjs';
import { locales, tr } from './i18n.mjs';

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

test('Gujarati speech produces a real PCM WAV and rejects other languages',async()=>{
  const request=(language)=>new Request('http://localhost/api/speech',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({language,text:'અરજદારનું પૂરું નામ જણાવો.'})
  });
  assert.equal((await speech.fetch(request('en'))).status,422);
  const response=await speech.fetch(request('gu'));
  assert.equal(response.status,200);
  assert.equal(response.headers.get('content-type'),'audio/wav');
  const wav=Buffer.from(await response.arrayBuffer());
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.toString('ascii',8,12),'WAVE');
  assert.ok(wav.length>1000);
});

test('the guide and review controls have copy in every locale',()=>{
  for(const locale of locales)
    for(const key of ['help','step1','step2','step3','step4','privacy','restricted','submit'])
      assert.ok(tr(locale,key));
  assert.notEqual(tr('fr','help'),tr('en','help'));
  assert.notEqual(tr('es','help'),tr('en','help'));
});
