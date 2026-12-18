// Candidates are offered only after the browser/service capability checks pass.
export const languages = {
  en: { name: 'English', locale: 'en-IN' }, hi: { name: 'हिन्दी', locale: 'hi-IN' }, gu: { name: 'ગુજરાતી', locale: 'gu-IN' },
  es: { name: 'Español', locale: 'es-ES' }, fr: { name: 'Français', locale: 'fr-FR' },
  bn: { name: 'বাংলা', locale: 'bn-IN' }, mr: { name: 'मराठी', locale: 'mr-IN' }, ta: { name: 'தமிழ்', locale: 'ta-IN' },
  te: { name: 'తెలుగు', locale: 'te-IN' }, kn: { name: 'ಕನ್ನಡ', locale: 'kn-IN' }, ml: { name: 'മലയാളം', locale: 'ml-IN' },
  pa: { name: 'ਪੰਜਾਬੀ', locale: 'pa-IN' }, ur: { name: 'اردو', locale: 'ur-IN' }, ne: { name: 'नेपाली', locale: 'ne-NP' },
  ar: { name: 'العربية', locale: 'ar-SA' }, de: { name: 'Deutsch', locale: 'de-DE' }, tr: { name: 'Türkçe', locale: 'tr-TR' },
  id: { name: 'Bahasa Indonesia', locale: 'id-ID' }, vi: { name: 'Tiếng Việt', locale: 'vi-VN' },
  ja: { name: '日本語', locale: 'ja-JP' }, zh: { name: '普通话', locale: 'zh-CN' }
};
export const languageCodes: Record<string, string> = Object.fromEntries(
  Object.entries(languages).map(([code, language]) => [code, language.locale]));

export function selectVoice(voices: readonly SpeechSynthesisVoice[], language: string) {
  const exact = voices.filter(voice => voice.lang.replaceAll('_', '-').split('-')[0].toLowerCase() === language
    && !/espeak|mbrola/i.test(voice.name));
  const score = (voice: SpeechSynthesisVoice) =>
    (/natural|neural|premium|enhanced|wavenet/i.test(voice.name) ? 16 : 0)
    + (/google/i.test(voice.name) ? 8 : 0)
    + (voice.lang.toLowerCase() === languageCodes[language]?.toLowerCase() ? 4 : 0)
    + Number(Boolean(voice.default));
  return exact.sort((a, b) => score(b) - score(a))[0];
}
export const naturalVoice = (voice?: SpeechSynthesisVoice) =>
  !!voice && /natural|neural|premium|enhanced|wavenet/i.test(voice.name);

export const speechRecognition = scope => scope.SpeechRecognition || scope.webkitSpeechRecognition;

// Web Speech result lists are indexed DOM objects, including in older Chrome.
export function finalTranscript(results: ArrayLike<{ isFinal: boolean;[index: number]: { transcript: string } }>) {
  return Array.from(results).filter(result => result.isFinal)
    .map(result => result[0]?.transcript?.trim()).filter(Boolean).join(' ');
}

const spokenNumbers = {
  en: 'one two three four five six seven eight nine ten',
  hi: 'एक दो तीन चार पाँच छह सात आठ नौ दस',
  gu: 'એક બે ત્રણ ચાર પાંચ છ સાત આઠ નવ દસ',
  es: 'uno dos tres cuatro cinco seis siete ocho nueve diez',
  fr: 'un deux trois quatre cinq six sept huit neuf dix'
};
const extraNumbers = {
  en: 'eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty',
  hi: 'ग्यारह|बारह|तेरह|चौदह|पंद्रह|सोलह|सत्रह|अठारह|उन्नीस|बीस',
  gu: 'અગિયાર|બાર|તેર|ચૌદ|પંદર|સોળ|સત્તર|અઢાર|ઓગણીસ|વીસ',
  es: 'once|doce|trece|catorce|quince|dieciséis|diecisiete|dieciocho|diecinueve|veinte',
  fr: 'onze|douze|treize|quatorze|quinze|seize|dix-sept|dix-huit|dix-neuf|vingt'
};
const optionPrefixes = {
  en: ['option'], hi: ['विकल्प', 'ऑप्शन', 'ऑप्शन नंबर'], gu: ['વિકલ્પ', 'ઓપ્શન', 'ઓપ્શન નંબર'],
  es: ['opción', 'opción número'], fr: ['option', 'option numéro']
};
const normalizeChoice = text => text.normalize('NFC').toLowerCase()
  .replace(/\p{Script=Latin}+/gu, word => word.normalize('NFD').replace(/\p{M}/gu, ''))
  .replace(/[०-९૦-૯]/gu, c => String(c.charCodeAt(0) - (c >= '૦' ? 0xae6 : 0x966)))
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

export function spokenChoices(question, transcript, lang, lookup) {
  const text = normalizeChoice(transcript.replace(/\p{Nd}/gu, digit => {
    const code = digit.codePointAt(0);
    let start = code;
    while (/\p{Nd}/u.test(String.fromCodePoint(start - 1))) start--;
    return String((code - start) % 10);
  }));
  if (!text || !question.options.length) return [];
  const aliases = new Map();
  function alias(phrase, option) {
    if (!phrase) return;
    const key = normalizeChoice(phrase);
    if (!key) return;
    if (!aliases.has(key)) aliases.set(key, new Set());
    aliases.get(key).add(option);
  }
  for (const option of question.options) {
    alias(option, option);
    alias(lookup(option), option);
  }
  // A literal option such as "10" takes priority over an unqualified index.
  if (aliases.has(text)) return aliases.get(text).size === 1 ? [...aliases.get(text)] : [];
  const numbers = [...(spokenNumbers[lang]?.split(' ') ?? []), ...(extraNumbers[lang]?.split('|') ?? [])];
  question.options.forEach((option, i) => {
    for (const number of [String(i + 1), numbers[i]].filter(Boolean)) {
      alias(number, option);
      for (const prefix of new Set(['option', ...(optionPrefixes[lang] ?? [])])) alias(prefix + ' ' + number, option);
    }
  });
  if (question.type !== 'checkbox') return aliases.get(text)?.size === 1 ? [...aliases.get(text)] : [];
  const connector = { en: 'and', hi: 'और', gu: 'અને', es: 'y', fr: 'et' }[lang];
  const words = text.split(' ');
  if (words.length > 250) return [];
  // Retain at most two distinct interpretations per suffix. Accept only a
  // complete, unique reading, including when labels contain a conjunction.
  const paths = new Map([[words.length, [[]]]]);
  for (let i = words.length - 1; i >= 0; i--) {
    const found = new Map();
    for (let end = i + 1; end <= words.length && found.size < 2; end++) {
      const options = aliases.get(words.slice(i, end).join(' '));
      if (!options) continue;
      const next = words[end] === connector && end + 1 < words.length ? [end, end + 1] : [end];
      for (const j of next) for (const tail of paths.get(j) ?? []) for (const option of options) {
        const set = [...new Set([option, ...tail])].sort();
        found.set(JSON.stringify(set), set);
        if (found.size >= 2) break;
      }
    }
    paths.set(i, [...found.values()].slice(0, 2));
  }
  const matches = paths.get(0);
  return matches.length === 1 ? question.options.filter(o => matches[0].includes(o)) : [];
}

export function questionReadout(question, language, lookup) {
  const text = value => lookup(value) || value;
  const numbering = new Intl.NumberFormat(language);
  return [
    text(question.label),
    ...(question.instructions ? [text(question.instructions)] : []),
    ...question.options.map((option, index) => numbering.format(index + 1) + '. ' + text(option))
  ];
}

export async function languageService(action, language, body, signal) {
  const response = await fetch('/api/language?' + new URLSearchParams({ action, language }), {
    method: 'POST', body: body instanceof Blob ? body : JSON.stringify(body),
    headers: { 'Content-Type': body instanceof Blob ? body.type : 'application/json' }, signal
  });
  if (!response.ok) throw Error('Language service unavailable');
  return response;
}

// Provider contract: translate(text, sourceLanguage, targetLanguage, {signal}).
export function browserTranslation(scope = globalThis) {
  return {
    async translate(text, sourceLanguage, targetLanguage, { signal }: { signal?: AbortSignal } = {}) {
      return (await this.translateMany([text], sourceLanguage, targetLanguage, { signal }))[0];
    },
    async translateMany(texts, sourceLanguage, targetLanguage, { signal }: { signal?: AbortSignal } = {}) {
      if (texts.some(text => !text.trim())) throw Error('Enter text before translating.');
      if (sourceLanguage === targetLanguage) return texts;
      const api = scope.Translator;
      if (!api) throw Error('Browser translation is unavailable. Enter the English value manually.');
      const deadline = AbortSignal.any([AbortSignal.timeout(45000), ...(signal ? [signal] : [])]);
      const pair = { sourceLanguage, targetLanguage };
      const abortable = promise => new Promise((resolve, reject) => {
        const abort = () => reject(deadline.reason);
        if (deadline.aborted) abort();
        else deadline.addEventListener('abort', abort, { once: true });
        Promise.resolve(promise).then(resolve, reject).finally(() => deadline.removeEventListener('abort', abort));
      });
      let translator;
      try {
        if (await abortable(api.availability(pair)) === 'unavailable')
          throw Error('This browser does not support this translation pair.');
        translator = await abortable(api.create({ ...pair, signal: deadline }));
        const output = [];
        for (const text of texts) {
          const value = await abortable(translator.translate(text, { signal: deadline }));
          if (typeof value !== 'string' || !value.trim() || value.length > 8000) throw Error('Invalid translation.');
          if (targetLanguage === 'en' && (text.match(/\d+/g) ?? []).join('|') !== (value.match(/\d+/g) ?? []).join('|'))
            throw Error('Translation changed a number. Enter the English value manually.');
          output.push(value.trim());
        }
        return output;
      } finally { translator?.destroy(); }
    }
  };
}

export const nameOrAddress = label => /\b(name|address|postal|pin code|email)\b/i.test(label);

// The scripts share these Unicode offsets. Suggestions preserve unknown characters.
export function latinSuggestion(text) {
  const consonants = 'k kh g gh ng ch chh j jh ny t th d dh n t th d dh n'.split(' ');
  const vowels = { 5: 'a', 6: 'aa', 7: 'i', 8: 'ee', 9: 'u', 10: 'oo', 15: 'e', 16: 'ai', 19: 'o', 20: 'au' };
  const signs = { 62: 'a', 63: 'i', 64: 'ee', 65: 'u', 66: 'oo', 67: 'ri', 69: 'e', 71: 'e', 72: 'ai', 73: 'o', 75: 'o', 76: 'au', 77: '' };
  return text.replace(/[\u0900-\u097f\u0a80-\u0aff]+/gu, word => {
    let result = '', inherent = false;
    for (const char of word) {
      const n = char.codePointAt(0) - (char >= '઀' ? 0xa80 : 0x900);
      if (Object.hasOwn(signs, n)) { result += signs[n]; inherent = false; continue; }
      if (inherent) result += 'a';
      const c = consonants[n - 21] ?? ({ 42: 'p', 43: 'ph', 44: 'b', 45: 'bh', 46: 'm', 47: 'y', 48: 'r', 50: 'l', 51: 'l', 53: 'v', 54: 'sh', 55: 'sh', 56: 's', 57: 'h' })[n];
      result += c ?? vowels[n] ?? (n === 1 || n === 2 ? 'n' : n >= 102 && n <= 111 ? String(n - 102) : char);
      inherent = Boolean(c);
    }
    return result.charAt(0).toUpperCase() + result.slice(1);
  });
}

const international = {
  'student scholarship application form': ['Solicitud de beca estudiantil', 'Demande de bourse étudiante'],
  'apply for financial assistance to support your education.': ['Solicita ayuda económica para tus estudios.', 'Demandez une aide financière pour vos études.'],
  'this is a demonstration prototype for formsaathi, not an official government of india form. please use fictional information only.': ['Este es un prototipo de demostración de FormSaathi, no un formulario oficial del Gobierno de la India. Usa solo datos ficticios.', 'Ceci est un prototype de démonstration de FormSaathi, pas un formulaire officiel du gouvernement indien. Utilisez uniquement des données fictives.'],
  "applicant's full name": ['Nombre completo del solicitante', 'Nom complet du demandeur'],
  "father's / guardian's name": ['Nombre del padre o tutor', 'Nom du père ou du tuteur'],
  'date of birth': ['Fecha de nacimiento', 'Date de naissance'],
  'gender': ['Género', 'Genre'], 'male': ['Masculino', 'Masculin'], 'female': ['Femenino', 'Féminin'],
  'other': ['Otro', 'Autre'], 'prefer not to say': ['Prefiero no responder', 'Je préfère ne pas répondre'],
  'residential address': ['Dirección de residencia', 'Adresse de résidence'],
  'state of residence': ['Estado de residencia', 'État de résidence'],
  "father's / guardian's occupation": ['Profesión del padre o tutor', 'Profession du père ou du tuteur'],
  'annual family income (₹)': ['Ingresos familiares anuales (₹)', 'Revenu familial annuel (₹)'],
  'enter the total yearly family income.': ['Indica los ingresos anuales totales de la familia.', 'Indiquez le revenu annuel total du foyer.'],
  'social category': ['Categoría social', 'Catégorie sociale'],
  'do you have a valid caste certificate?': ['¿Tienes un certificado de casta válido?', 'Avez-vous un certificat de caste valide ?'],
  'yes': ['Sí', 'Oui'], 'no': ['No', 'Non'], 'not applicable': ['No aplicable', 'Sans objet'],
  'current educational qualification': ['Nivel de estudios actual', 'Niveau d’études actuel'],
  'available supporting documents': ['Documentos justificativos disponibles', 'Pièces justificatives disponibles'],
  'identity proof': ['Documento de identidad', 'Justificatif d’identité'],
  'income certificate': ['Certificado de ingresos', 'Attestation de revenus'],
  'caste certificate': ['Certificado de casta', 'Certificat de caste'],
  'previous year marksheet': ['Boletín de notas del año anterior', 'Relevé de notes de l’année précédente'],
  'bonafide certificate': ['Certificado de matrícula', 'Certificat de scolarité'],
  'domicile certificate': ['Certificado de domicilio', 'Attestation de domicile']
};

export function knownTerm(text, locale) {
  if (locale === 'en') return text;
  const key = text.toLowerCase().replace(/[’‘]/g, "'").trim();
  if (locale === 'es' || locale === 'fr') return international[key]?.[locale === 'es' ? 0 : 1];
  if (locale !== 'hi' && locale !== 'gu') return undefined;
  const terms = {
    'date of birth': ['जन्म तिथि', 'જન્મતારીખ'], 'gender': ['लिंग', 'લિંગ'],
    'male': ['पुरुष', 'પુરુષ'], 'female': ['महिला', 'સ્ત્રી'], 'other': ['अन्य', 'અન્ય'],
    'yes': ['हाँ', 'હા'], 'no': ['नहीं', 'ના'], 'not applicable': ['लागू नहीं', 'લાગુ પડતું નથી'],
    'residential address': ['निवास का पता', 'રહેઠાણનું સરનામું'],
    'state of residence': ['निवास का राज्य', 'રહેઠાણનું રાજ્ય'],
    'social category': ['सामाजिक श्रेणी', 'સામાજિક શ્રેણી'],
    'full name': ['पूरा नाम', 'પૂરું નામ'], 'occupation': ['व्यवसाय', 'વ્યવસાય'],
    'email address': ['ईमेल पता', 'ઈમેલ સરનામું'],
    'student scholarship application form': ['विद्यार्थी छात्रवृत्ति आवेदन फ़ॉर्म', 'વિદ્યાર્થી શિષ્યવૃત્તિ અરજી ફોર્મ'],
    'apply for financial assistance to support your education.': ['अपनी पढ़ाई के लिए आर्थिक सहायता का आवेदन करें।', 'તમારા શિક્ષણ માટે આર્થિક સહાય મેળવવા અરજી કરો.'],
    'this is a demonstration prototype for formsaathi, not an official government of india form. please use fictional information only.': ['यह FormSaathi का प्रदर्शन नमूना है, भारत सरकार का आधिकारिक फ़ॉर्म नहीं। कृपया केवल काल्पनिक जानकारी भरें।', 'આ FormSaathiનું પ્રદર્શન નમૂનું છે, ભારત સરકારનું સત્તાવાર ફોર્મ નથી. કૃપા કરીને માત્ર કાલ્પનિક માહિતી ભરો.'],
    "father's / guardian's name": ['पिता या अभिभावक का नाम', 'પિતા અથવા વાલીનું નામ'],
    "father's / guardian's occupation": ['पिता या अभिभावक का व्यवसाय', 'પિતા અથવા વાલીનો વ્યવસાય'],
    'annual family income (₹)': ['परिवार की वार्षिक आय (₹)', 'કુટુંબની વાર્ષિક આવક (₹)'],
    'enter the total yearly family income.': ['परिवार की कुल वार्षिक आय लिखें।', 'પરિવારની કુલ વાર્ષિક આવક લખો.'],
    'do you have a valid caste certificate?': ['क्या आपके पास मान्य जाति प्रमाणपत्र है?', 'શું તમારી પાસે માન્ય જાતિનું પ્રમાણપત્ર છે?'],
    'current educational qualification': ['वर्तमान शैक्षिक योग्यता', 'હાલની શૈક્ષણિક લાયકાત'],
    'available supporting documents': ['उपलब्ध सहायक दस्तावेज़', 'ઉપલબ્ધ સહાયક દસ્તાવેજો'],
    'prefer not to say': ['बताना नहीं चाहते', 'જણાવવા માંગતા નથી'],
    'general (ur)': ['सामान्य (अनारक्षित)', 'સામાન્ય (બિનઅનામત)'],
    'class 10': ['कक्षा 10', 'ધોરણ 10'], 'class 12': ['कक्षा 12', 'ધોરણ 12'],
    'iti': ['आईटीआई', 'આઈટીઆઈ'], 'diploma': ['डिप्लोमा', 'ડિપ્લોમા'],
    'undergraduate': ['स्नातक', 'સ્નાતક'], 'postgraduate': ['स्नातकोत्तर', 'અનુસ્નાતક'],
    'identity proof': ['पहचान प्रमाण', 'ઓળખનો પુરાવો'], 'income certificate': ['आय प्रमाणपत्र', 'આવકનું પ્રમાણપત્ર'],
    'caste certificate': ['जाति प्रमाणपत्र', 'જાતિનું પ્રમાણપત્ર'],
    'previous year marksheet': ['पिछले वर्ष की अंकतालिका', 'ગયા વર્ષની ગુણપત્રક'],
    'bonafide certificate': ['बोनाफाइड प्रमाणपत्र', 'બોનાફાઇડ પ્રમાણપત્ર'],
    'domicile certificate': ['निवास प्रमाणपत्र', 'નિવાસ પ્રમાણપત્ર'],
    'gujarat': ['गुजरात', 'ગુજરાત'], 'maharashtra': ['महाराष्ट्र', 'મહારાષ્ટ્ર'],
    'delhi': ['दिल्ली', 'દિલ્હી'], 'rajasthan': ['राजस्थान', 'રાજસ્થાન'],
    'andaman and nicobar islands': ['अंडमान और निकोबार द्वीपसमूह', 'અંદમાન અને નિકોબાર ટાપુઓ'],
    'andhra pradesh': ['आंध्र प्रदेश', 'આંધ્ર પ્રદેશ'], 'arunachal pradesh': ['अरुणाचल प्रदेश', 'અરુણાચલ પ્રદેશ'],
    'assam': ['असम', 'આસામ'], 'bihar': ['बिहार', 'બિહાર'], 'chandigarh': ['चंडीगढ़', 'ચંડીગઢ'],
    'chhattisgarh': ['छत्तीसगढ़', 'છત્તીસગઢ'], 'dadra and nagar haveli and daman and diu': ['दादरा और नगर हवेली तथा दमन और दीव', 'દાદરા અને નગર હવેલી અને દમણ અને દીવ'],
    'goa': ['गोवा', 'ગોવા'], 'haryana': ['हरियाणा', 'હરિયાણા'], 'himachal pradesh': ['हिमाचल प्रदेश', 'હિમાચલ પ્રદેશ'],
    'jammu and kashmir': ['जम्मू और कश्मीर', 'જમ્મુ અને કાશ્મીર'], 'jharkhand': ['झारखंड', 'ઝારખંડ'],
    'karnataka': ['कर्नाटक', 'કર્ણાટક'], 'kerala': ['केरल', 'કેરળ'], 'ladakh': ['लद्दाख', 'લદ્દાખ'],
    'lakshadweep': ['लक्षद्वीप', 'લક્ષદ્વીપ'], 'madhya pradesh': ['मध्य प्रदेश', 'મધ્ય પ્રદેશ'],
    'manipur': ['मणिपुर', 'મણિપુર'], 'meghalaya': ['मेघालय', 'મેઘાલય'], 'mizoram': ['मिज़ोरम', 'મિઝોરમ'],
    'nagaland': ['नागालैंड', 'નાગાલૅન્ડ'], 'odisha': ['ओडिशा', 'ઓડિશા'], 'puducherry': ['पुदुचेरी', 'પુડુચેરી'],
    'punjab': ['पंजाब', 'પંજાબ'], 'sikkim': ['सिक्किम', 'સિક્કિમ'], 'tamil nadu': ['तमिलनाडु', 'તમિલનાડુ'],
    'telangana': ['तेलंगाना', 'તેલંગાણા'], 'tripura': ['त्रिपुरा', 'ત્રિપુરા'], 'uttar pradesh': ['उत्तर प्रदेश', 'ઉત્તર પ્રદેશ'],
    'uttarakhand': ['उत्तराखंड', 'ઉત્તરાખંડ'], 'west bengal': ['पश्चिम बंगाल', 'પશ્ચિમ બંગાળ'],
    'obc': ['अन्य पिछड़ा वर्ग (OBC)', 'અન્ય પછાત વર્ગ (OBC)'],
    'sc': ['अनुसूचित जाति (SC)', 'અનુસૂચિત જાતિ (SC)'], 'st': ['अनुसूचित जनजाति (ST)', 'અનુસૂચિત જનજાતિ (ST)']
  };
  const i = locale === 'hi' ? 0 : 1;
  if (key === "applicant's full name") return ['आवेदक का पूरा नाम', 'અરજદારનું પૂરું નામ'][i];
  return terms[key]?.[i];
}

export async function responseJson(response: Response): Promise<Record<string, any>> {
  let data;
  try { data = await response.json(); }
  catch { throw Error('FormSaathi service returned an unreadable response (HTTP '+response.status+'). Please retry.'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('FormSaathi service returned an invalid response. Please retry.');
  return data;
}
