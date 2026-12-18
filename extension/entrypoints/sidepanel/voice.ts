import { t } from './locale';
import { reviewedDate } from '../../utils/date';
import type { Question } from '../../utils/protocol';

const api = 'http://127.0.0.1:8000';
const el = (id: string) => document.getElementById(id)!;
type Context = {
  question: () => Question | undefined;
  localized: (s: string) => string;
  ready: () => Promise<boolean>;
  resetAnswer: () => void;
  prepare: (options: string[]) => void;
  render: () => void;
};
type InputStage = 'permission' | 'ready' | 'recording' | 'transcribing' | 'review' | 'reviewed';

export function createVoice(ctx: Context) {
  let revision = 0;
  let request = new AbortController();
  let recording: MediaRecorder | undefined;
  let stream: MediaStream | undefined;
  let audio: HTMLAudioElement | undefined;
  let url = '';
  let timer = 0;
  let finishing = false;
  let inputStage: InputStage = 'permission';
  let transcript = '';
  let last = '';
  let phase = '';
  let review = false;
  let chosen: string[] | undefined;
  const answer = el('answer') as HTMLTextAreaElement;
  const button = (id: string) => el(id) as HTMLButtonElement;
  const lang = () => document.documentElement.lang;
  function renderInputButton() {
    const labels: Record<InputStage, string> = {
      permission: 'Give Answer', ready: 'Speak', recording: 'Done',
      transcribing: 'Transcribing…', review: 'Review', reviewed: 'Speak again',
    };
    const control = button('speak');
    control.querySelector('span:last-child')!.textContent = t(labels[inputStage]);
    control.dataset.action = inputStage;
    control.disabled = inputStage === 'transcribing' || phase === 'opening' || !ctx.question()?.editable;
    const busy = phase === 'opening' || inputStage === 'recording' || inputStage === 'transcribing';
    button('listen').disabled = busy || !ctx.question();
    button('replay').disabled = busy || !last;
  }
  function state(next = '', message = '') {
    phase = next;
    el('voice-tools').dataset.state = next;
    el('voice-status').textContent = t(message);
    answer.dataset.voiceState = next;
    button('replay').disabled = !last;
    el('heard-actions').hidden = !review;
    if (!review) el('date-proposal').textContent = '';
    else if (ctx.question()?.type === 'Date') el('date-proposal').textContent =
      reviewedDate(answer.value,ctx.question()?.dateFormat) || t('Check the date format on the form or speak again.')+' '+(ctx.question()?.dateFormat ?? '');
    ctx.render();
    renderInputButton();
  }
  function cancel() {
    revision++;
    request.abort();
    request = new AbortController();
    window.clearTimeout(timer);
    finishing = false;
    if (recording?.state === 'recording') recording.stop();
    recording = undefined;
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    window.speechSynthesis?.cancel();
    audio?.pause();
    audio = undefined;
    if (url) URL.revokeObjectURL(url);
    url = '';
    state();
  }
  function reset() {
    inputStage = 'permission';
    transcript = '';
    review = false;
    chosen = undefined;
    last = '';
    cancel();
    const id = revision;
    void navigator.permissions.query({name:'microphone' as PermissionName}).then(permission => {
      if (id === revision && permission.state === 'granted' && inputStage === 'permission') {
        inputStage = 'ready';
        state();
      }
    }).catch(() => {});
  }
  async function play(text: string) {
    cancel();
    const id = revision;
    last = text;
    state('loading', 'Preparing audio…');
    const done = () => { if (id === revision) state(); };
    const started = () => { if (id === revision) state('speaking', 'Speaking…'); };
    async function fallback() {
      if (id !== revision) return;
      try {
        const response = await fetch(api + '/speech', {method:'POST', signal:request.signal,
          headers:{'Content-Type':'application/json'}, body:JSON.stringify({language:lang(),text})});
        if (!response.ok) {
          const problem = await response.json().catch(()=>null);
          throw Error(problem?.detail || 'Audio service unavailable');
        }
        const data = await response.blob();
        if (id !== revision) return;
        url = URL.createObjectURL(data);
        audio = new Audio(url);
        audio.onplaying = started;
        audio.onended = done;
        audio.onerror = () => { if (id === revision) state('', 'Playback unavailable. Read the text on screen.'); };
        await audio.play();
      } catch (error) { if (id === revision) {
        state('', 'Playback unavailable. Read the text on screen.');
        if (error instanceof Error) el('voice-status').append(' '+error.message);
      } }
    }
    const synth = window.speechSynthesis;
    if (synth && !synth.getVoices().length) {
      await new Promise<void>(resolve => {
        const finish = () => { clearTimeout(timeout); synth.removeEventListener('voiceschanged',finish); resolve(); };
        const timeout = setTimeout(finish,500);
        synth.addEventListener('voiceschanged',finish);
      });
      if (id !== revision) return;
    }
    const voices = synth?.getVoices().filter(v => v.localService && v.lang.toLowerCase().split(/[-_]/)[0] === lang()) ?? [];
    const voice = voices.find(v => /natural|neural|enhanced|premium|wavenet/i.test(v.name)) ?? voices.find(v => v.default) ?? voices[0];
    if (!voice || (lang() === 'gu' && !/natural|neural|enhanced|premium|wavenet/i.test(voice.name))) return fallback();
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = voice;
    el('listen').title = voice.name+' ('+voice.lang+')';
    speech.lang = voice.lang;
    speech.onstart = started;
    speech.onend = done;
    speech.onerror = (event) => {
      if (id === revision && !['interrupted','canceled'].includes(event.error)) void fallback();
    };
    window.speechSynthesis.speak(speech);
  }
  function numbered(choices: string[]) {
    return choices.map((s,i) => new Intl.NumberFormat(lang()).format(i+1) + '. ' + ctx.localized(s));
  }
  function match(text: string, q: Question) {
    const clean = (s:string) => s.normalize('NFD').toLocaleLowerCase().replace(/[\u093c\u0abc]/gu,'').replace(/ँ/gu,'ं').replace(/[।.!?]+$/u,'').replace(/\s+/gu,' ').trim();
    const words = ['one एक એક','two दो બે','three तीन ત્રણ','four चार ચાર','five पाँच पांच પાંચ','six छह छः છ','seven सात સાત','eight आठ આઠ','nine नौ નવ','ten दस દસ'];
    const index = (part:string) => {
      const key = clean(part).replace(/^(?:option|ऑप्शन|ओप्शन|ઓપ્શન|વિકલ્પ|विकल्प)\s*/u,'').replace(/^(?:number|नंबर|नम्बर|નંબર)\s*/u,'');
      const digits = key.replace(/[०-९૦-૯]/gu,c => String(c.charCodeAt(0) - (c >= '૦' ? 2790 : 2406)));
      const n = /^\d+$/.test(digits) ? Number(digits)-1 : words.findIndex(w=>w.split(' ').includes(key));
      if (n >= 0 && n < q.choices.length) return q.choices[n];
      const hits = q.choices.filter(s=>[s,ctx.localized(s),...(q.optionValues ?? []).filter(([label])=>label===s).map(([,value])=>value)].some(v=>clean(v)===key));
      return hits.length === 1 ? hits[0] : undefined;
    };
    const single = index(text);
    if (single) return [single];
    if (q.choiceMode !== 'multiple') return [];
    let remaining = clean(text);
    const found: string[] = [];
    const aliases = q.choices.flatMap(option => [option, ctx.localized(option),
      ...(q.optionValues ?? []).filter(([label])=>label===option).map(([,value])=>value)]
      .map(label=>({option,label:clean(label)}))).filter(item=>item.label.length>1)
      .sort((a,b)=>b.label.length-a.label.length);
    for (const alias of aliases) {
      if (aliases.some(other=>other.label===alias.label && other.option!==alias.option)) continue;
      const escaped = alias.label.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
      const pattern = new RegExp('(^|[\\s,;])'+escaped+'(?=$|[\\s,;])','u');
      if (pattern.test(remaining)) {
        found.push(alias.option);
        remaining = remaining.replace(pattern,' ').trim();
      }
    }
    if (found.length && !remaining.replace(/\b(and)\b|और|અને|[,;\s]/gu,''))
      return [...new Set(found)];
    const parts = text.split(/\s+(?:and|और|एवं|तथा|અને|તથા|ને)\s+|[,،;]/u).filter(v=>v.trim()).map(index);
    return parts.every((v): v is string => !!v) ? [...new Set(parts)] : [];
  }
  function heard() {
    const q = ctx.question();
    if (!q) return '';
    if (!q.choiceMode) return t('You said') + '. ' + answer.value;
    const matches = chosen ?? match(answer.value,q);
    if (matches.length) {
      el('date-proposal').textContent = matches.map(ctx.localized).join(', ');
      return t('You said') + '. ' + matches.map(ctx.localized).join(', ');
    }
    const tokens = answer.value.trim().toLowerCase().split(/\s+/).filter(token=>token.length>1);
    const likely = q.choices.filter(option => tokens.some(token => [option,ctx.localized(option)].some(label=>label.toLowerCase().includes(token))));
    const suggestion = t('Choose the intended option on the panel.') + ' ' + likely.slice(0,5).map(ctx.localized).join('. ');
    el('date-proposal').textContent = suggestion;
    return suggestion;
  }
  function showError(message: string, error: unknown, next: InputStage) {
    inputStage = next;
    state('', message);
    const detail = error instanceof Error ? [error.name, error.message].filter(Boolean).join(': ') : String(error);
    el('voice-status').append(document.createElement('br'), document.createTextNode(detail));
    renderInputButton();
  }
  async function requestPermission() {
    cancel();
    const id = revision;
    state('opening','When Chrome asks, choose Allow to record your answer.');
    try {
      const popup = window.open('/microphone.html?lang='+lang(), '_blank', 'popup,width=420,height=300');
      if (!popup) throw Error('Permission window could not open. Try Give Answer again.');
      const signal = request.signal;
      await new Promise<void>((resolve,reject) => {
        const finish = (error?: string) => {
          clearInterval(timer);
          window.removeEventListener('message', receive);
          signal.removeEventListener('abort', abort);
          popup.close();
          if (error) reject(Error(error)); else resolve();
        };
        const abort = () => finish('Request cancelled.');
        const receive = (event: MessageEvent) => {
          if (event.origin !== location.origin || event.source !== popup || event.data?.type !== 'formsaathi:mic') return;
          finish(event.data.granted === true ? undefined : 'Microphone access was denied or dismissed. Allow FormSaathi in Chrome and Windows microphone permissions, then select Give Answer again. You can also type.');
        };
        const timer = window.setInterval(() => { if (popup.closed) finish('Permission window closed. Select Give Answer to retry.'); }, 300);
        window.addEventListener('message',receive);
        signal.addEventListener('abort',abort,{once:true});
      });
      if (id !== revision) return;
      inputStage = 'ready';
      state('', 'Microphone ready. Tap Speak to record your answer.');
    } catch (error) {
      if (id !== revision) return;
      const denied=error instanceof DOMException && error.name==='NotAllowedError';
      showError(denied ? 'Microphone permission was denied. You can retry or type your answer.'
        : 'Check that a microphone is connected and enabled, or type your answer.', error, 'permission');
    }
  }
  async function startRecording() {
    cancel();
    inputStage = 'ready';
    transcript = '';
    review = false;
    chosen = undefined;
    ctx.resetAnswer();
    const id = revision;
    state('opening','Opening microphone…');
    try {
      const mic = await navigator.mediaDevices.getUserMedia({audio:true});
      if (id !== revision) { mic.getTracks().forEach(track=>track.stop()); return; }
      stream = mic;
      const rec = new MediaRecorder(mic);
      recording = rec;
      finishing = false;
      const chunks: Blob[] = [];
      rec.ondataavailable = e => { if (id === revision && e.data.size) chunks.push(e.data); };
      rec.onstart = () => {
        if (id !== revision) return;
        inputStage = 'recording';
        state('listening','Listening…');
      };
      rec.onerror = event => {
        if (id !== revision) return;
        cancel();
        showError('Recording failed. Retry or type your answer.',
          new Error(`MediaRecorder: ${event.error?.message || 'recording failed'}`), 'ready');
      };
      rec.onstop = async () => {
        mic.getTracks().forEach(track=>track.stop());
        if (id !== revision) return;
        window.clearTimeout(timer);
        recording = undefined;
        stream = undefined;
        inputStage = 'transcribing';
        state('transcribing','Transcribing…');
        try {
          const recordingBlob = new Blob(chunks,{type:rec.mimeType});
          if (!recordingBlob.size) throw Error('No audio was recorded. Tap Speak and try again.');
          const response = await fetch(api+'/transcribe?language='+lang(), {
            method:'POST', body:recordingBlob, signal:AbortSignal.any([request.signal, AbortSignal.timeout(240000)])
          });
          if (!response.ok) {
            const problem = await response.json().catch(() => null);
            throw Error(typeof problem?.detail === 'string' ? problem.detail : 'HTTP ' + response.status);
          }
          const data = await response.json();
          if (id !== revision) return;
          if (!data.text?.trim()) throw Error('No speech was detected. Tap Speak and try again.');
          transcript = data.text.trim();
          inputStage = 'review';
          state('', 'Speech recognized. Tap Review to check what FormSaathi heard.');
        } catch (error) {
          if (id !== revision) return;
          showError('Transcription unavailable. Try again or type your answer.', error instanceof TypeError ? Error('Cannot reach the local API on port 8000. Start the Compose api service and retry.') : error, 'ready');
        }
      };
      rec.start(250);
      timer = window.setTimeout(finishRecording,90000);
    } catch (error) {
      if(id!==revision) return;
      cancel();
      const denied=error instanceof DOMException && error.name==='NotAllowedError';
      showError(denied ? 'Microphone permission was denied. You can retry or type your answer.'
        : 'Check that a microphone is connected and enabled, or type your answer.', error, denied ? 'permission' : 'ready');
    }
  }
  function finishRecording() {
    if (!recording || recording.state !== 'recording' || finishing) return;
    finishing = true;
    inputStage = 'transcribing';
    window.clearTimeout(timer);
    state('transcribing','Transcribing…');
    recording.stop();
  }
  async function reviewTranscript() {
    if (inputStage !== 'review' || !transcript) return;
    answer.value = transcript;
    review = true;
    inputStage = 'reviewed';
    state();
    const id = revision;
    const localized = !ctx.question()?.choiceMode || await ctx.ready();
    if (id === revision) {
      await play(localized ? heard() : answer.value);
    }
  }
  button('speak').onclick = () => {
    if (button('speak').disabled) return;
    switch (inputStage) {
      case 'permission': void requestPermission(); break;
      case 'ready': case 'reviewed': void startRecording(); break;
      case 'recording': finishRecording(); break;
      case 'review': void reviewTranscript(); break;
      case 'transcribing': break;
    }
  };
  button('listen').onclick = async () => {
    if (button('listen').disabled) return;
    cancel();
    const id = revision;
    const q = ctx.question();
    if (!q) return;
    state('loading','Localizing questions…');
    if (!await ctx.ready() || id!==revision) { if(id===revision) state('', 'Question translation unavailable. Retry with Listen.'); return; }
    await play([ctx.localized(q.label), t(q.required?'Required':'Optional'), ...q.instructions.map(ctx.localized), ...numbered(q.choices)].join('. '));
  };
  button('replay').onclick = () => { if(last) void play(last); };
  button('accept').onclick = () => {
    const q = ctx.question();
    if (!review || !q || !answer.value.trim()) return;
    if (q.type === 'Date' && !reviewedDate(answer.value,q.dateFormat)) {
      state('', 'Check the date format on the form or speak again.');
      return;
    }
    const options = q.choiceMode ? chosen ?? match(answer.value,q) : [];
    if(q.choiceMode && !options.length) { void play(heard()); return; }
    review = false;
    inputStage = 'ready';
    cancel();
    ctx.prepare(options);
  };
  window.addEventListener('pagehide',reset);
  return { reset, renderInputButton, selectOptions:(options:string[])=>{ chosen=options; if(review && options.length) void play(heard()); }, reviewing:()=>review, blocked:()=>review || inputStage === 'review' || inputStage === 'recording' || inputStage === 'transcribing' || ['opening','listening'].includes(phase),
    edited:()=>{ chosen=undefined; if(review){ cancel();last=heard();state(); } else if(phase) reset(); } };
}
