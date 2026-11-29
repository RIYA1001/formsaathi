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
  choices.hidden = !question?.choices.length;
  choiceList.replaceChildren(...textItems('li', question?.choices ?? []));
  answer.disabled = !question?.editable;
  confirm.disabled = !question?.editable || filling;
}

function selectQuestions(next: Question[], emptyMessage: string) {
  const before = picker.value;
  questions = next;
  picker.replaceChildren(...next.map(({ label, id }) => new Option(label, id)));
  picker.disabled = !next.length;
  if (next.some(({ id }) => id === before)) picker.value = before;
  if (picker.value !== before || !picker.value) {
    answer.value = '';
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
  answer.value = '';
  choices.open = false;
  status.textContent = currentQuestion()?.editable ? '' : 'Answer this question directly in Google Forms.';
  renderQuestion();
});

document.querySelector<HTMLFormElement>('#answer-form')!.addEventListener('submit', async (event) => {
  event.preventDefault();
  const question = currentQuestion();
  const tabId = activeTabId;
  if (tabId === undefined || !question?.editable || filling) return;

  filling = true;
  renderQuestion();
  const isCurrent = () => tabId === activeTabId && question.id === picker.value;
  try {
    const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.id !== tabId || !isCurrent()) return;
    const request: FormRequest = { type: 'formsaathi:fill', questionId: question.id, answer: answer.value };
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
language.addEventListener('change', () => localStorage.setItem('formsaathi-language', language.value));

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