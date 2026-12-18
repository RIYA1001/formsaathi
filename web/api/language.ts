import { nodeHandler } from '../http.ts';
import { limitedText } from '../forms.ts';

import { languageCodes } from '../language.ts';

const supported = new Set(Object.keys(languageCodes));
const reply = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const actions = {
  localize: {path:'/localize', limit:64_000, timeout:60_000},
  translate: {path:'/translate', limit:48_000, timeout:300_000},
  speech: {path:'/speech', limit:64_000, timeout:90_000},
  transcribe: {path:'/transcribe', limit:4_000_000, timeout:195_000}
};

const handler = {
  async fetch(request: Request): Promise<Response> {
    const url=new URL(request.url);
    const origin=request.headers.get('origin');
    if(origin && origin!==url.origin) return reply({error:'Use the FormSaathi page.'},403);
    const base=process.env.FORMSAATHI_LANGUAGE_API;
    if(request.method==='GET') {
      if(!base)return reply({configured:false});
      try {
        const response=await fetch(new URL('/health',base),{redirect:'error',signal:AbortSignal.timeout(6000)});
        const state=await response.json();
        const translation=await fetch(new URL('/ready',base),{redirect:'error',signal:AbortSignal.timeout(5000)})
          .then(async res=>res.ok && (await res.json()).ready===true).catch(()=>false);
        return reply({configured:response.ok && state.api===true,transcription:state.transcription===true,translation,gujaratiVoice:state.gujaratiVoice===true});
      } catch {return reply({configured:false});}
    }
    if(request.method!=='POST') return reply({error:'Use POST.'},405);
    if(!base) return reply({error:'The optional language service is not configured.'},503);
    const action=url.searchParams.get('action'), lang=url.searchParams.get('language');
    if(!Object.hasOwn(actions,action) || !supported.has(lang)) return reply({error:'Unsupported language operation.'},400);
    const {path,limit,timeout}=actions[action];
    const type=request.headers.get('content-type') ?? '';
    if(action==='transcribe' ? !/^audio\//i.test(type) : !/^application\/json(?:;|$)/i.test(type))
      return reply({error:'Unsupported input format.'},415);
    let body;
    try {
      if(action==='transcribe'){
        const chunks=[], reader=request.body.getReader();
        let total=0;
        try{
          for(;;){
            const {value,done}=await reader.read();
            if(done)break;
            total+=value.byteLength;
            if(total>limit)return reply({error:'Recording too long.'},413);
            chunks.push(value);
          }
        }finally{await reader.cancel().catch(()=>{});}
        body=Buffer.concat(chunks);
      } else {
        // The upstream host and path are operator-controlled, never user-supplied.
        body=await limitedText(request,limit);
      }
      const target=new URL(path,base);
      if(action==='transcribe')target.searchParams.set('language',lang);
      const result=await fetch(target,{method:'POST',headers:{'Content-Type':type},body,redirect:'error',
        signal:AbortSignal.any([request.signal,AbortSignal.timeout(timeout)])});
      if(!result.ok)return reply({error:'The language service could not complete this request.'},502);
      if(action==='speech'){
        if(!/^audio\/wav\b/i.test(result.headers.get('content-type')??''))return reply({error:'Invalid audio response.'},502);
        return new Response(result.body,{headers:{'Content-Type':'audio/wav','Cache-Control':'no-store','X-FormSaathi-Voice':'local-model'}});
      }
      return reply(await result.json());
    }catch{return reply({error:'The optional language service did not respond.'},503);}
  }
};

export const handleRequest = handler.fetch;
export default nodeHandler(handleRequest);
