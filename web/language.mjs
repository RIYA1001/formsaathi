export const languageCodes = { en:'en-IN', hi:'hi-IN', gu:'gu-IN' };
export const speechRecognition = scope => scope.SpeechRecognition || scope.webkitSpeechRecognition;

// Provider contract: translate(text, sourceLanguage, targetLanguage, {signal}).
export function browserTranslation(scope = globalThis) {
  return {
    async translate(text, sourceLanguage, targetLanguage, {signal} = {}) {
      if (!text.trim()) throw Error('Enter text before translating.');
      if (sourceLanguage === targetLanguage) return text;
      const api = scope.Translator;
      if (!api) throw Error('Browser translation is unavailable. Enter the English value manually.');
      const deadline = AbortSignal.any([AbortSignal.timeout(45000), ...(signal ? [signal] : [])]);
      const pair = {sourceLanguage,targetLanguage};
      const abortable = promise => new Promise((resolve,reject)=>{
        const abort = () => reject(deadline.reason);
        if (deadline.aborted) abort();
        else deadline.addEventListener('abort',abort,{once:true});
        Promise.resolve(promise).then(resolve,reject).finally(()=>deadline.removeEventListener('abort',abort));
      });
      let translator;
      try {
        if (await abortable(api.availability(pair)) === 'unavailable')
          throw Error('This browser does not support this translation pair.');
        translator = await abortable(api.create({...pair,signal:deadline}));
        const value = await abortable(translator.translate(text,{signal:deadline}));
        if (typeof value !== 'string' || !value.trim() || value.length > 8000) throw Error('Invalid translation.');
        if (targetLanguage === 'en' && (text.match(/\d+/g) ?? []).join('|') !== (value.match(/\d+/g) ?? []).join('|'))
          throw Error('Translation changed a number. Enter the English value manually.');
        return value.trim();
      } finally { translator?.destroy(); }
    }
  };
}

export const nameOrAddress = label => /\b(name|address|postal|pin code|email)\b/i.test(label);

// The scripts share these Unicode offsets. Suggestions preserve unknown characters.
export function latinSuggestion(text) {
  const consonants = 'k kh g gh ng ch chh j jh ny t th d dh n t th d dh n'.split(' ');
  const vowels = {5:'a',6:'aa',7:'i',8:'ee',9:'u',10:'oo',15:'e',16:'ai',19:'o',20:'au'};
  const signs = {62:'a',63:'i',64:'ee',65:'u',66:'oo',67:'ri',69:'e',71:'e',72:'ai',73:'o',75:'o',76:'au',77:''};
  return text.replace(/[\u0900-\u097f\u0a80-\u0aff]+/gu, word => {
    let result='', inherent=false;
    for (const char of word) {
      const n=char.codePointAt(0)-(char>='઀'?0xa80:0x900);
      if (Object.hasOwn(signs,n)) {result+=signs[n]; inherent=false; continue;}
      if (inherent) result+='a';
      const c=consonants[n-21] ?? ({42:'p',43:'ph',44:'b',45:'bh',46:'m',47:'y',48:'r',50:'l',51:'l',53:'v',54:'sh',55:'sh',56:'s',57:'h'})[n];
      result+=c ?? vowels[n] ?? (n===1||n===2?'n':n>=102&&n<=111?String(n-102):char);
      inherent=Boolean(c);
    }
    return result.charAt(0).toUpperCase()+result.slice(1);
  });
}

export function knownTerm(text, locale) {
  const terms = {
    'date of birth':['जन्म तिथि','જન્મતારીખ'], 'gender':['लिंग','લિંગ'],
    'male':['पुरुष','પુરુષ'], 'female':['महिला','સ્ત્રી'], 'other':['अन्य','અન્ય'],
    'yes':['हाँ','હા'], 'no':['नहीं','ના'], 'not applicable':['लागू नहीं','લાગુ પડતું નથી'],
    'residential address':['निवास का पता','રહેઠાણનું સરનામું'],
    'state of residence':['निवास का राज्य','રહેઠાણનું રાજ્ય'],
    'social category':['सामाजिक श्रेणी','સામાજિક શ્રેણી'],
    'full name':['पूरा नाम','પૂરું નામ'], 'occupation':['व्यवसाय','વ્યવસાય'],
    'email address':['ईमेल पता','ઈમેલ સરનામું']
  };
  const key = text.toLowerCase().replace(/[’‘]/g,"'").trim();
  const i = locale === 'hi' ? 0 : 1;
  if (locale === 'en') return text;
  if (key === "applicant's full name") return ['आवेदक का पूरा नाम','અરજદારનું પૂરું નામ'][i];
  return terms[key]?.[i];
}
