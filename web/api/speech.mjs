import createEspeak from 'espeak-ng';
import { limitedText } from '../forms.mjs';

let busy = false;
const reply = (error,status) => Response.json({error},{status,headers:{'Cache-Control':'no-store'}});

export default {
  async fetch(request) {
    if (request.method !== 'POST') return reply('Use POST.',405);
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return reply('Use the FormSaathi page.',403);
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? ''))
      return reply('Expected JSON.',415);
    let data;
    try { data=JSON.parse(await limitedText(request,12000)); }
    catch { return reply('Could not read the speech request.',400); }
    const {text,language} = data ?? {};
    if (language!=='gu' || typeof text!=='string' || !text.trim() || text.length>2500 || text.includes('\0'))
      return reply('Send a Gujarati question of up to 2,500 characters.',422);
    if (busy) return reply('The Gujarati voice is busy. Try again shortly.',503);
    busy=true;
    try {
      const engine=await createEspeak({arguments:['-v','gu','-s','145','-b','1','-w','question.wav',' '+text],
        print:()=>{},printErr:()=>{}});
      const wav=engine.FS.readFile('question.wav');
      if(wav.byteLength<=44) return reply('The Gujarati voice returned no audio.',502);
      return new Response(wav,{headers:{'Content-Type':'audio/wav','Cache-Control':'no-store'}});
    }catch{return reply('The Gujarati voice could not generate audio.',503);}
    finally{busy=false;}
  }
};
