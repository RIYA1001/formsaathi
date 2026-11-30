import '../sidepanel/style.css';
const allow = document.querySelector<HTMLButtonElement>('button')!;
const language = new URLSearchParams(location.search).get('lang');
document.documentElement.lang = language === 'hi' || language === 'gu' ? language : 'en';
document.querySelector('#instructions')!.textContent = language === 'hi'
  ? 'नीचे बटन दबाएँ और Chrome में माइक्रोफ़ोन की अनुमति दें। फिर अपना उत्तर रिकॉर्ड करने के लिए फ़ॉर्मसाथी में “बोलें” दबाएँ।'
  : language === 'gu' ? 'નીચેનું બટન દબાવો અને Chrome માં માઇક્રોફોનની પરવાનગી આપો. પછી જવાબ રેકોર્ડ કરવા ફોર્મસાથીમાં “બોલો” દબાવો.'
  : 'Allow microphone access when Chrome asks. Back in FormSaathi, select Speak when you’re ready to record.';
allow.textContent = language === 'hi' ? 'माइक्रोफ़ोन की अनुमति दें' : language === 'gu' ? 'માઇક્રોફોનની પરવાનગી આપો' : 'Allow microphone';
allow.onclick = async () => {
  allow.disabled = true;
  let granted = false;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio:true});
    granted = stream.getAudioTracks().some(track => track.readyState === 'live');
    stream.getTracks().forEach(track => track.stop());
  } finally {
    window.opener?.postMessage({type:'formsaathi:mic', granted}, location.origin);
  }
};
