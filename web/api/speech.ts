import { nodeHandler } from '../http.ts';
import createEspeak from 'espeak-ng';
import { languages } from '../language.ts';
import { limitedText } from '../forms.ts';

let busy = false;
const voices = Object.fromEntries(Object.keys(languages).map(code=>[code,code==='zh'?'cmn':code]));
const reply = (error,status) => Response.json({error},{status,headers:{'Cache-Control':'no-store'}});

const handler = {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return reply('Use POST.',405);
    const origin = request.headers.get('origin');
    if (origin && origin !== new URL(request.url).origin) return reply('Use the FormSaathi page.',403);
    if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? ''))
      return reply('Expected JSON.',415);
    let data;
    try { data=JSON.parse(await limitedText(request,64000)); }
    catch { return reply('Could not read the speech request.',400); }
    const {text,language} = data ?? {};
    if (!Object.hasOwn(voices,language) || typeof text!=='string' || !text.trim() || text.length>16000 || text.includes('\0'))
      return reply('Send a supported language and up to 16,000 characters.',422);
    if (busy) return reply('The fallback voice is busy. Try again shortly.',503);
    busy=true;
    try {
      const engine=await createEspeak({arguments:['-v',voices[language],'-s',language==='gu'?'133':'155','-g','2','-b','1','-w','question.wav',' '+text],
        print:()=>{},printErr:()=>{}});
      const wav=engine.FS.readFile('question.wav');
      if(wav.byteLength<=44) return reply('The fallback voice returned no audio.',502);
      return new Response(wav,{headers:{'Content-Type':'audio/wav','Cache-Control':'no-store','X-FormSaathi-Voice':'espeak'}});
    }catch{return reply('The fallback voice could not generate audio.',503);}
    finally{busy=false;}
  }
};

export const handleRequest = handler.fetch;
export default nodeHandler(handleRequest);
