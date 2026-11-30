const terms: Record<string, [string,string]> = {
  "full name": [
    "पूरा नाम",
    "પૂરું નામ"
  ],
  "first name": [
    "पहला नाम",
    "પ્રથમ નામ"
  ],
  "last name": [
    "उपनाम",
    "અટક"
  ],
  "date of birth": [
    "जन्म तिथि",
    "જન્મતારીખ"
  ],
  "gender": [
    "लिंग",
    "લિંગ"
  ],
  "male": [
    "पुरुष",
    "પુરુષ"
  ],
  "female": [
    "महिला",
    "સ્ત્રી"
  ],
  "other": [
    "अन्य",
    "અન્ય"
  ],
  "prefer not to say": [
    "बताना नहीं चाहते",
    "જણાવવા માંગતા નથી"
  ],
  "residential address": [
    "निवास का पता",
    "રહેઠાણનું સરનામું"
  ],
  "permanent address": [
    "स्थायी पता",
    "કાયમી સરનામું"
  ],
  "state of residence": [
    "निवास का राज्य",
    "રહેઠાણનું રાજ્ય"
  ],
  "email address": [
    "ईमेल पता",
    "ઈમેલ સરનામું"
  ],
  "phone number": [
    "फ़ोन नंबर",
    "ફોન નંબર"
  ],
  "mobile number": [
    "मोबाइल नंबर",
    "મોબાઇલ નંબર"
  ],
  "annual family income": [
    "परिवार की वार्षिक आय",
    "કુટુંબની વાર્ષિક આવક"
  ],
  "occupation": [
    "व्यवसाय",
    "વ્યવસાય"
  ],
  "social category": [
    "सामाजिक श्रेणी",
    "સામાજિક વર્ગ"
  ],
  "yes": [
    "हाँ",
    "હા"
  ],
  "no": [
    "नहीं",
    "ના"
  ],
  "select all that apply": [
    "लागू होने वाले सभी विकल्प चुनें",
    "લાગુ પડતા બધા વિકલ્પો પસંદ કરો"
  ],
  "enter your full name": [
    "अपना पूरा नाम लिखें",
    "તમારું પૂરું નામ લખો"
  ]
};
const owners: Record<string,[string,string]> = {
  applicant:['आवेदक का','અરજદારનું'], student:['विद्यार्थी का','વિદ્યાર્થીનું'],
  father:['पिता का','પિતાનું'], mother:['माता का','માતાનું'], guardian:['अभिभावक का','વાલીનું']
};

export function formTerm(source:string, language:string) {
  if(language !== 'hi' && language !== 'gu') return undefined;
  const i = language === 'hi' ? 0 : 1;
  const key = source.toLowerCase().replace(/[’‘]/g,"'").trim().replace(/[.:?]$/,'').replace(/\s+/g,' ');
  const name = /^(applicant|student|father|mother|guardian)(?:'s)? (full name|name)$/.exec(key);
  if(name) return owners[name[1]!]![i]+' '+(name[2]==='full name' ? terms['full name']![i] : ['नाम','નામ'][i]);
  return terms[key]?.[i];
}
