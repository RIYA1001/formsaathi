import { browser } from 'wxt/browser';
import type { FillResult, FormRequest, Question } from '../../utils/protocol';
import './style.css';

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

function matchOriginalOption() {
  const question = currentQuestion();
  if (!question?.choiceMode) return;
  const normalize = (value: string) => value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
  const candidate = normalize(english.value || answer.value);
  const matches = question.choices.filter((option) => normalize(option) === candidate);
  const matched = matches.length === 1 ? matches[0] : undefined;
  const list = choiceOptions.querySelector('select');
  if (list) list.value = matched ?? '';
  for (const input of choiceOptions.querySelectorAll<HTMLInputElement>('input')) {
    input.checked = input.value === matched;
  }
  choiceResolved = !!matched;
  status.textContent = matched ? 'Review the selected option.' : 'Choose the intended option on the panel.';
}

choiceOptions.addEventListener('change', () => {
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
}

async function checkService() {
  try {
    const response = await fetch(api + '/ready', { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    if (!response.ok) throw Error();
    const state = await response.json();
    readiness.textContent = state.ready ? 'Translation ready' : 'Translation unavailable. ' + state.message;
  } catch {
    readiness.textContent = 'Translation unavailable. Start docker compose up or enter English manually.';
  }
}
void checkService();
window.setInterval(checkService, 10000);

answer.addEventListener('input', () => {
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
  if (!question?.editable || !answer.value.trim() || pending) return;
  const version = ++generation;
  const controller = new AbortController();
  pending = controller;
  const timeout = window.setTimeout(() => controller.abort(), 305000);
  renderQuestion();
  status.textContent = 'Preparing English answer?';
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
    status.textContent = 'Review the English answer before filling.';
    matchOriginalOption();
  } catch (error) {
    if (generation === version) status.textContent =
      'Translation failed. Enter English manually or retry. ' + (error instanceof Error ? error.message : '');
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
  details.textContent = question ? [question.type, question.required ? 'Required' : 'Optional'].join(' · ') : '';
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
  translate.hidden = language.value === 'en' || usesNativeFormat();
  translate.disabled = !!pending || !answer.value.trim();
  confirm.disabled = !question?.editable || filling || !!pending || (!!choiceMode && !choiceResolved) || (textReview && !english.value.trim());
}

function selectQuestions(next: Question[], emptyMessage: string) {
  const before = picker.value;
  questions = next;
  picker.replaceChildren(...next.map(({ label, id }) => new Option(label, id)));
  picker.disabled = !next.length;
  if (next.some(({ id }) => id === before)) picker.value = before;
  if (picker.value !== before || !picker.value) {
    choiceResolved = true;
    answer.value = '';
    invalidate();
    choices.open = false;
    status.textContent = currentQuestion()?.editable ? '' : 'Answer this question directly in Google Forms.';
  }
  if (!next.length) status.textContent = emptyMessage;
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
  choiceResolved = true;
  answer.value = '';
  invalidate();
  choices.open = false;
  status.textContent = currentQuestion()?.editable ? '' : 'Answer this question directly in Google Forms.';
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
    if (isCurrent()) status.textContent = result.ok ? `Filled ${question.label}.` : result.error;
  } catch {
    if (isCurrent()) status.textContent = 'The form changed. Select the question and try again.';
  } finally {
    filling = false;
    renderQuestion();
  }
});

language.value = localStorage.getItem('formsaathi-language') ?? 'en';
language.addEventListener('change', () => {
  localStorage.setItem('formsaathi-language', language.value);
  invalidate();
  status.textContent = '';
  if (answer.value.trim()) matchOriginalOption();
  renderQuestion();
});

browser.tabs.onActivated.addListener(() => {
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