import { browser } from 'wxt/browser';
import type { FillResult, FormRequest, Question } from '../../utils/protocol';
import './style.css';
import { t, guide } from './locale';
import { questionText } from './question-text';
import { createVoice } from './voice';
import { reviewedDate } from '../../utils/date';

const language = document.querySelector<HTMLSelectElement>('#language')!;
const picker = document.querySelector<HTMLSelectElement>('#question')!;
const answer = document.querySelector<HTMLTextAreaElement>('#answer')!;
const confirm = document.querySelector<HTMLButtonElement>('#confirm')!;
const details = document.querySelector<HTMLParagraphElement>('#details')!;
const instructions = document.querySelector<HTMLDivElement>('#instructions')!;
const choices = document.querySelector<HTMLDetailsElement>('#choices')!;
const choiceList = document.querySelector<HTMLUListElement>('#choice-list')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
let activeTabId: number | undefined;
let questions: Question[] = [];
let refreshId = 0;
let filling = false;
let renderedChoices = '';
const choiceAnswer = document.querySelector<HTMLFieldSetElement>('#choice-answer')!;
const choiceOptions = document.querySelector<HTMLDivElement>('#choice-options')!;
const answerLabel = document.querySelector<HTMLLabelElement>('#answer-label')!;

const english = document.querySelector<HTMLTextAreaElement>('#english')!;
const translate = document.querySelector<HTMLButtonElement>('#translate')!;
const readiness = document.querySelector<HTMLParagraphElement>('#ready')!;
const api = 'http://127.0.0.1:8000';
let generation = 0;
let choiceResolved = true;

const local = questionText(()=>language.value, paintText, message => {
  document.querySelector('#local-status')!.textContent=t(message);
});
const voice = createVoice({
  question:currentQuestion, localized:local.display,
  ready:async()=>await local.load(currentQuestion(),questions) || await local.load(currentQuestion(),questions,true),
  render:renderQuestion,
  resetAnswer:()=>{ local.reset(); answer.value=''; invalidate(); english.value=''; choiceResolved=false; status.textContent=''; },
  prepare:(options)=>{
    invalidate();
    if(options.length) {
      const list=choiceOptions.querySelector('select');
      if(list) list.value=options[0]!;
      choiceOptions.querySelectorAll<HTMLInputElement>('input').forEach(input=>input.checked=options.includes(input.value));
      choiceResolved=true;
      english.value=options.join(', ');
    } else if(language.value!=='en' && !usesNativeFormat()) {
      renderQuestion(); translate.click();
    }
    renderQuestion();
  }
});
function paintControls() {
  document.documentElement.lang=language.value;
  const names=new Intl.DisplayNames([language.value],{type:'language'});
  for(const option of language.options) option.text=names.of(option.value) ?? option.text;
  const brand = language.value==='hi' ? 'फ़ॉर्मसाथी' : language.value==='gu' ? 'ફોર્મસાથી' : 'FormSaathi';
  document.title=brand;
  document.querySelector('h1')!.textContent=brand;
  readiness.textContent='';
  const controls: Record<string,string> = {
    'label[for=language]':'Answer language','#current-label':'Current question','#answer-label':'Your answer',
    'label[for=english]':'English answer','legend':'Original options','summary':'Choices','#translate':'Translate to English',
    '#confirm':'Confirm and fill','#listen span:nth-child(2)':'Listen to question','#speak span:nth-child(2)':'Give Answer',
    '#replay':'Replay','#accept':'Yes, that’s correct','#guide':guide
  };
  for(const [selector,label] of Object.entries(controls)) document.querySelector(selector)!.textContent=t(label);
}
function paintText() {
  for(const option of picker.options){
    const q=questions.find(item=>item.id===option.value);
    if(q) option.text=(option.index+1)+'. '+local.display(q.label);
  }
  const q=currentQuestion();
  document.querySelector('#question-title')!.textContent=q ? local.display(q.label) : '';
  choiceOptions.querySelector('select')?.setAttribute('aria-label',t('Your answer'));
  choiceOptions.querySelectorAll('option').forEach((o,i)=>o.text=i ? i+'. '+local.display(o.value) : t('Choose an option'));
  choiceOptions.querySelectorAll('label').forEach((row,i)=>{
    const input=row.querySelector('input')!;
    row.lastChild!.textContent=(i+1)+'. '+local.display(input.value);
  });
  instructions.replaceChildren(...textItems('p',(q?.instructions ?? []).map(local.display)));
  choiceList.replaceChildren(...textItems('li',(q?.choices ?? []).map((v,i)=>(i+1)+'. '+local.display(v))));
}
function resetContext() {
  local.reset(); voice.reset();
  document.querySelector('#local-status')!.textContent='';
}
function matchOriginalOption() {
  const question = currentQuestion();
  if (!question?.choiceMode) return;
  const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  const candidate = normalize(english.value || answer.value);
  const matches = question.choices.filter((option) => [option,local.display(option)].some(label=>normalize(label)===candidate));
  const matched = matches.length === 1 ? matches[0] : undefined;
  const list = choiceOptions.querySelector('select');
  if (list) list.value = matched ?? '';
  for (const input of choiceOptions.querySelectorAll<HTMLInputElement>('input')) {
    input.checked = input.value === matched;
  }
  choiceResolved = !!matched;
  status.textContent = matched ? t('Review the selected option.') : t('Choose the intended option on the panel.');
}

choiceOptions.addEventListener('change', () => {
  if(voice.reviewing()) { voice.selectOptions([...choiceOptions.querySelectorAll<HTMLOptionElement|HTMLInputElement>('input:checked,option:checked')].map(e=>e.value).filter(Boolean)); }
  generation++;
  pending?.abort();
  pending = undefined;
  choiceResolved = true;
  status.textContent = '';
  renderQuestion();
});
let pending: AbortController | undefined;

function usesNativeFormat() {
  const type = currentQuestion()?.type;
  return type === 'Date' || type === 'Time';
}

function invalidate() {
  generation++;
  pending?.abort();
  pending = undefined;
  english.value = language.value === 'en' || usesNativeFormat() ? answer.value : '';
  if (currentQuestion()?.type === 'Date') english.value = reviewedDate(answer.value,currentQuestion()?.dateFormat);
}

async function checkService() {
  try {
    const health = await fetch(api + '/health', { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    if (!health.ok) throw Error();
    readiness.textContent = t('Voice service available');
    const response = await fetch(api + '/ready', { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    if (!response.ok) throw Error();
    const state = await response.json();
    readiness.textContent = t('Voice service available')+' · '+(state.ready ? t('Translation ready') : t('Translation model unavailable'));
  } catch {
    readiness.textContent = t('Local service unavailable. Start Docker or WSL. You can type your answer.');
  }
}
void checkService();
window.setInterval(checkService, 10000);

answer.addEventListener('input', () => {
  voice.edited();
  if(voice.reviewing()) {english.value='';renderQuestion();return;}
  invalidate();
  status.textContent = '';
  matchOriginalOption();
  renderQuestion();
});
english.addEventListener('input', () => {
  generation++;
  pending?.abort();
  pending = undefined;
  status.textContent = '';
  matchOriginalOption();
  renderQuestion();
});
translate.addEventListener('click', async () => {
  const question = currentQuestion();
  if (voice.blocked() || !question?.editable || question.choiceMode || usesNativeFormat() || !answer.value.trim() || pending) return;
  const version = ++generation;
  const controller = new AbortController();
  pending = controller;
  const timeout = window.setTimeout(() => controller.abort(), 305000);
  renderQuestion();
  status.textContent = t('Translating…');
  try {
    const response = await fetch(api + '/translate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
      body: JSON.stringify({ source: language.value, target: 'en', text: answer.value,
        question: question.label, field_type: question.type }),
    });
    const data = await response.json();
    if (!response.ok || typeof data.english !== 'string' || !data.english.trim())
      throw Error(typeof data.detail === 'string' ? data.detail : 'Check the translation service.');
    if (generation !== version) return;
    english.value = data.english;
    status.textContent = t('Review the English answer before filling.');
    matchOriginalOption();
  } catch (error) {
    if (generation === version) status.textContent =
      t('Translation failed. Enter English manually or retry.');
  } finally {
    window.clearTimeout(timeout);
    if (generation === version) { pending = undefined; renderQuestion(); }
  }
});

function currentQuestion() {
  return questions.find((question) => question.id === picker.value);
}

function textItems(tag: 'p' | 'li', values: string[]) {
  return values.map((value) => {
    const element = document.createElement(tag);
    element.textContent = value;
    return element;
  });
}

function renderQuestion() {
  const question = currentQuestion();
  details.textContent = question ? [t(question.type), t(question.required ? 'Required' : 'Optional')].join(' · ') : '';
  instructions.replaceChildren(...textItems('p', question?.instructions ?? []));
  const choiceMode = question?.choiceMode;
  choices.hidden = !question?.choices.length || !!choiceMode;
  choiceAnswer.hidden = !choiceMode;
  answer.hidden = answerLabel.hidden = false;
  const choiceKey = JSON.stringify([question?.id, question?.choices, question?.selected]);
  if (choiceKey !== renderedChoices) {
    renderedChoices = choiceKey;
    if (choiceMode && question?.type === 'Dropdown') {
      const list = document.createElement('select');
      list.setAttribute('aria-label', 'Your answer');
      list.required = true;
      list.append(new Option('Choose an option', ''), ...question.choices.map((label) => new Option(label, label)));
      list.value = question.selected[0] ?? '';
      choiceOptions.replaceChildren(list);
    } else choiceOptions.replaceChildren(...(choiceMode ? question!.choices.map((label) => {
      const row = document.createElement('label');
      const input = document.createElement('input');
      input.type = choiceMode === 'multiple' ? 'checkbox' : 'radio';
      input.name = 'choice';
      input.value = label;
      input.checked = question!.selected.includes(label);
      input.required = choiceMode === 'single';
      row.append(input, document.createTextNode(label));
      return row;
    }) : []));
  }
  choiceList.replaceChildren(...textItems('li', question?.choices ?? []));
  answer.disabled = !question?.editable;
  const textReview = !!question?.editable && !choiceMode;
  document.querySelector<HTMLElement>('#review')!.hidden = !textReview && !(choiceMode && answer.value.trim());
  translate.hidden = !!choiceMode || language.value === 'en' || usesNativeFormat();
  english.placeholder = question?.dateFormat ?? '';
  translate.disabled = !!pending || !answer.value.trim();
  translate.toggleAttribute('data-translating', !!pending);
  translate.textContent = t(pending ? 'Translating…' : 'Translate to English');
  english.disabled=voice.blocked();
  translate.disabled ||= voice.blocked();
  voice.renderInputButton();
  paintText();
  confirm.disabled = voice.blocked() || !question?.editable || filling || !!pending || (!!choiceMode && !choiceResolved) || (textReview && !english.value.trim());
  if (question?.type === 'Date' && (!english.value || reviewedDate(english.value, question.dateFormat) !== english.value)) confirm.disabled = true;
}

function selectQuestions(next: Question[], emptyMessage: string) {
  const before = picker.value;
  questions = next;
  picker.replaceChildren(...next.map(({ label, id }) => new Option(label, id)));
  picker.disabled = !next.length;
  if (next.some(({ id }) => id === before)) picker.value = before;
  if (picker.value !== before || !picker.value) {
    resetContext();
    choiceResolved = true;
    answer.value = '';
    invalidate();
    choices.open = false;
    status.textContent = currentQuestion()?.editable ? '' : t('Answer this question directly in Google Forms.');
  }
  if (!next.length) status.textContent = t(emptyMessage);
  void local.load(currentQuestion(),questions);
  renderQuestion();
}

async function refresh() {
  const requestId = ++refreshId;
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (requestId !== refreshId) return;
  activeTabId = tab?.id;
  let next: Question[] = [];
  let emptyMessage = 'Open a Google Form to get started.';
  if (activeTabId !== undefined) {
    try {
      const request: FormRequest = { type: 'formsaathi:read' };
      next = await browser.tabs.sendMessage(activeTabId, request);
      emptyMessage = 'No questions are visible in this section.';
    } catch {
      // Tabs outside Google Forms have no content script.
    }
  }
  if (requestId === refreshId) selectQuestions(next, emptyMessage);
}

picker.addEventListener('change', () => {
  resetContext();
  void local.load(currentQuestion(),questions);
  choiceResolved = true;
  answer.value = '';
  invalidate();
  choices.open = false;
  status.textContent = currentQuestion()?.editable ? '' : t('Answer this question directly in Google Forms.');
  renderQuestion();
});

document.querySelector<HTMLFormElement>('#answer-form')!.addEventListener('submit', async (event) => {
  event.preventDefault();
  const question = currentQuestion();
  const tabId = activeTabId;
  if (tabId === undefined || !question?.editable || confirm.disabled) return;

  const list = choiceOptions.querySelector('select');
  const value = question.choiceMode
    ? list ? [list.value] : [...choiceOptions.querySelectorAll<HTMLInputElement>('input:checked')].map((input) => input.value)
    : english.value;
  const version = generation;
  filling = true;
  renderQuestion();
  const isCurrent = () => tabId === activeTabId && question.id === picker.value;
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (version !== generation || tab?.id !== tabId || !isCurrent()) return;
    const request: FormRequest = { type: 'formsaathi:fill', questionId: question.id, answer: value };
    const result: FillResult = await browser.tabs.sendMessage(tabId, request);
    if (isCurrent()) status.textContent = result.ok ? t('Filled')+' '+local.display(question.label) : t('Check the selected field and try again.');
  } catch {
    if (isCurrent()) status.textContent = t('Check the selected field and try again.');
  } finally {
    filling = false;
    renderQuestion();
  }
});

language.value = localStorage.getItem('formsaathi-language') ?? 'en';
paintControls();
void checkService();
language.addEventListener('change', () => {
  if(voice.blocked()) answer.value='';
  resetContext();
  paintControls();
  void checkService();
  void local.load(currentQuestion(),questions);
  localStorage.setItem('formsaathi-language', language.value);
  invalidate();
  status.textContent = '';
  if (answer.value.trim()) matchOriginalOption();
  renderQuestion();
});

const panelWindow = browser.windows.getCurrent();
browser.tabs.onActivated.addListener(async ({windowId}) => {
  if (windowId !== (await panelWindow).id) return;
  activeTabId = undefined;
  selectQuestions([], 'Looking for questions…');
  void refresh();
});
browser.tabs.onUpdated.addListener((tabId, change) => {
  if (tabId !== activeTabId) return;
  if (change.status === 'loading') selectQuestions([], 'Looking for questions…');
  if (change.status === 'complete' || change.url) void refresh();
});
browser.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === 'formsaathi:changed' && sender.tab?.id === activeTabId) void refresh();
});
void refresh();
