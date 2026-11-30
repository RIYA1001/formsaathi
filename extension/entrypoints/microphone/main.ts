const allow = document.querySelector<HTMLButtonElement>('button')!;
const language = new URLSearchParams(location.search).get('lang');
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
