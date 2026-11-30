import { formTerm } from './form-terms';
import { t } from './locale';
import type { Question } from '../../utils/protocol';

export function questionText(getLanguage:()=>string, refresh:()=>void, report:(s:string)=>void) {
  const cache = new Map<string,string>();
  let key = '', flight: Promise<boolean> | undefined;
  let controller: AbortController | undefined;
  function display(text:string) { return getLanguage()==='en' ? text : formTerm(text,getLanguage()) ?? cache.get(getLanguage()+'|'+text) ?? t('Localizing questions…'); }
  function reset() { key=''; controller?.abort(); flight=undefined; }
  function load(q:Question|undefined, all:Question[], retry=false):Promise<boolean> {
    if (!q || getLanguage()==='en') return Promise.resolve(!!q);
    const lang=getLanguage();
    const current=[q.label,...q.instructions,...q.choices];
    const labels=all.map(v=>v.label);
    const next=JSON.stringify([lang,q.id,current,labels]);
    if(next===key && flight && !retry) return flight;
    reset(); key=next;
    const active=new AbortController(); controller=active;
    async function batch(texts:string[]) {
      const missing=[...new Set(texts)].filter(s=>!formTerm(s,lang) && !cache.has(lang+'|'+s));
      for(let start=0;start<missing.length;start+=10){
        const texts=missing.slice(start,start+10);
        const r=await fetch('http://127.0.0.1:8000/localize',{method:'POST',signal:active.signal,
          headers:{'Content-Type':'application/json'},body:JSON.stringify({language:lang,texts})});
        if(!r.ok) throw Error();
        const {translations}=await r.json();
        if(active.signal.aborted) throw Error();
        texts.forEach((s,i)=>cache.set(lang+'|'+s,translations[i]));
        refresh();
      }
    }
    const fail=()=>{ if(!active.signal.aborted) report('Question translation unavailable. Retry with Listen.'); };
    flight=(async()=>{
      try {
        if(current.some(s=>!formTerm(s,lang) && !cache.has(lang+'|'+s))) report('Localizing questions…');
        refresh();
        await batch(current);
        if(active.signal.aborted) return false;
        report('');
        void batch(labels).catch(fail);
        return true;
      } catch {fail();return false;}
    })();
    return flight;
  }
  return {display,load,reset};
}
