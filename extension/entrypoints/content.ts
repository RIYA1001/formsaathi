import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { formMatch, type FillResult, type FormRequest, type Question } from '../utils/protocol';

const controlsSelector = 'input:not([type=hidden]), textarea, select, [role=radiogroup], [role=listbox], [role=checkbox], [role=radio]';
const choiceSelector = '[role=radio], [role=checkbox], [role=option], option';
const requiredMarker = '.vnumgf, [aria-label="Required question"]';

function fieldType(item: HTMLElement, control: HTMLElement) {
  if (item.querySelector('input[type=file], [data-upload-url], [aria-label="Add file"]')) return 'File upload';
  if (item.querySelector('input[type=date], input[aria-label="Month"], input[autocomplete=bday-month]')) return 'Date';
  if (item.querySelector('input[type=time], input[aria-label="Hour"]')) return 'Time';
  if (item.querySelector('[role=listbox], select')) return 'Dropdown';
  if (item.querySelector('[role=checkbox], input[type=checkbox]')) return 'Checkboxes';
  if (item.querySelector('[role=radiogroup], [role=radio], input[type=radio]')) return 'Multiple choice';
  if (control instanceof HTMLTextAreaElement) return 'Paragraph';
  if (control instanceof HTMLInputElement) {
    if (control.type === 'number') return 'Number';
    if (['text', 'email', 'tel', 'url'].includes(control.type)) return 'Short answer';
  }
  return 'Other';
}

function describeQuestion(item: HTMLElement, id: string) {
  const heading = item.querySelector<HTMLElement>('[role=heading]');
  const control = item.querySelector<HTMLElement>(controlsSelector)
    ?? item.querySelector<HTMLElement>('[role=button][aria-label="Add file"]');
  if (!heading || !control) return;

  const title = heading.cloneNode(true) as HTMLElement;
  title.querySelectorAll(requiredMarker).forEach((marker) => marker.remove());
  const label = title.textContent?.trim();
  if (!label) return;

  const describedBy = (control.getAttribute('aria-describedby') ?? '').split(/\s+/)
    .map((descriptionId) => document.getElementById(descriptionId))
    .filter((element): element is HTMLElement => !!element && item.contains(element) && !element.matches('[role=alert]'));
  const descriptions = [...item.querySelectorAll<HTMLElement>('.gubaDc'), ...describedBy];
  const instructions = [...new Set(descriptions.map((element) => element.innerText.trim()).filter(Boolean))];
  const choices = [...new Set([...item.querySelectorAll<HTMLElement>(choiceSelector)].map((element) => {
    if (element.getAttribute('data-value') === '' || (element instanceof HTMLOptionElement && !element.value)) return '';
    return (element.getAttribute('aria-label') || element.textContent || element.getAttribute('data-value') || '').trim();
  }).filter(Boolean))];
  const type = fieldType(item, control);
  const input = ['Short answer', 'Paragraph', 'Number'].includes(type)
    && (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)
    && !control.disabled && !control.readOnly && control.checkVisibility()
    ? control : undefined;

  const question: Question = {
    id,
    label,
    instructions,
    type,
    required: !!item.querySelector(`${requiredMarker}, [required], [aria-required=true]`),
    choices,
    editable: !!input,
  };
  return { question, input };
}

export default defineContentScript({
  matches: [formMatch],
  runAt: 'document_idle',
  main(ctx) {
    const ids = new WeakMap<HTMLElement, string>();

    function scan() {
      return [...document.querySelectorAll<HTMLElement>('form [role=listitem]')]
        .filter((item) => item.checkVisibility({ visibilityProperty: true }))
        .flatMap((item) => {
          let id = ids.get(item);
          if (!id) {
            id = crypto.randomUUID();
            ids.set(item, id);
          }
          const result = describeQuestion(item, id);
          return result ? [result] : [];
        });
    }

    const questions = () => scan().map(({ question }) => question);

    function fill(questionId: string, answer: string): FillResult {
      const field = scan().find(({ question }) => question.id === questionId);
      if (!field?.input) return { ok: false, error: 'This field is unavailable. Select an editable question.' };
      const { input } = field;
      const previousAnswer = input.value;
      input.value = answer;
      if (answer && !input.value) {
        input.value = previousAnswer;
        return { ok: false, error: 'Enter a value accepted by this field.' };
      }
      input.focus({ preventScroll: true });
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.blur();
      input.scrollIntoView({ block: 'nearest' });
      return { ok: true };
    }

    const onMessage: Parameters<typeof browser.runtime.onMessage.addListener>[0] = (raw) => {
      const message = raw as FormRequest | undefined;
      if (message?.type === 'formsaathi:read') return Promise.resolve(questions());
      if (message?.type === 'formsaathi:fill' && typeof message.answer === 'string') {
        return Promise.resolve(fill(message.questionId, message.answer));
      }
    };
    browser.runtime.onMessage.addListener(onMessage);

    let previous = '';
    let timer: number | undefined;
    function announceChanges() {
      const next = JSON.stringify(questions());
      if (next === previous) return;
      previous = next;
      void browser.runtime.sendMessage({ type: 'formsaathi:changed' }).catch(() => undefined);
    }

    const observer = new MutationObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(announceChanges, 100);
    });
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['hidden', 'style', 'class', 'disabled', 'readonly', 'aria-hidden', 'aria-required', 'required'],
    });
    announceChanges();
    ctx.onInvalidated(() => {
      observer.disconnect();
      window.clearTimeout(timer);
      browser.runtime.onMessage.removeListener(onMessage);
    });
  },
});