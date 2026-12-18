import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { formMatch, type FillResult, type FormRequest, type Question } from '../utils/protocol';

const controlsSelector = 'input:not([type=hidden]), textarea, select, [role=radiogroup], [role=listbox], [role=checkbox], [role=radio]';
const choiceSelector = '[role=radio], [role=checkbox], [role=option], option';
const enabled = (element: HTMLElement) => !element.matches(':disabled, [aria-disabled=true]');
const visible = (element: HTMLElement) => element.checkVisibility({ visibilityProperty: true });
const selected = (element: HTMLElement) => element instanceof HTMLOptionElement
  ? element.selected : element.getAttribute('aria-checked') === 'true' || element.getAttribute('aria-selected') === 'true';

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
  const options = [...item.querySelectorAll<HTMLElement>(choiceSelector)].flatMap((element) => {
    if (element.getAttribute('data-value') === '' || (element instanceof HTMLOptionElement && !element.value)) return [];
    const label = (element.getAttribute('aria-label') || element.textContent || element.getAttribute('data-value') || '').trim();
    return label ? [{ label, element }] : [];
  });
  const choices = [...new Set(options.map(({ label }) => label))];
  const detected = fieldType(item, control);
  const textDate = detected === 'Short answer' && /^(?:date(?: of birth)?|birth date|dob|जन्म तिथि|जन्मतिथि|જન્મ તારીખ|જન્મતારીખ)(?:\s*\(yyyy-mm-dd\))?[ :*]*$/iu.test(label);
  const hints = [control.getAttribute('placeholder'),label,...instructions].join(' ').toUpperCase();
  const formats = [...new Set(hints.match(/\b(?:DD([-/.])MM\1YYYY|YYYY([-/.])MM\2DD|MM([-/.])DD\3YYYY)\b/g) ?? [])];
  const type = textDate || (detected === 'Short answer' && formats.length) ? 'Date' : detected;
  const dateFormat = control.matches('input[type=date]') ? 'YYYY-MM-DD' : formats.length === 1 ? formats[0] : undefined;
  const group = item.querySelector<HTMLElement>('select, [role=listbox], [role=radiogroup]');
  const choiceMode = choices.length && !item.querySelector('input[type=text], [role=row]')
    && (!group || enabled(group)) && options.some(({ element }) => enabled(element))
    ? type === 'Checkboxes' ? 'multiple' : 'single'
    : undefined;
  const input = (['Short answer', 'Paragraph', 'Number'].includes(detected)
    || control.matches('input[type=date], input[type=time]'))
    && (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)
    && !control.disabled && !control.readOnly && control.checkVisibility()
    ? control : undefined;

  const question: Question = {
    id,
    label,
    instructions,
    type,
    dateFormat,
    required: !!item.querySelector(`${requiredMarker}, [required], [aria-required=true]`),
    choices,
    optionValues: options.map(({label,element}) => [label, element instanceof HTMLOptionElement ? element.value : element.getAttribute('data-value') || label]),
    selected: [...new Set(options.filter(({ element }) => selected(element)).map(({ label }) => label))],
    choiceMode,
    editable: !!input || !!choiceMode,
  };
  return { question, input, options, group };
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
          const form = item.closest('form')!;
          if (!ids.has(form)) ids.set(form, crypto.randomUUID());
          const result = describeQuestion(item, JSON.stringify([location.href, ids.get(form), id]));
          return result ? [result] : [];
        });
    }

    const questions = () => scan().map(({ question }) => question);

    async function fill(questionId: string, answer: string | string[]): Promise<FillResult> {
      const field = scan().find(({ question }) => question.id === questionId);
      if (field?.question.choiceMode && Array.isArray(answer)) {
        const { question, options, group } = field;
        const error = { ok: false as const, error: 'Could not apply the selection. Check the question in Google Forms.' };
        const requested = new Set(answer);
        if (answer.some((label) => !question.choices.includes(label))
          || (question.choiceMode === 'single' && requested.size !== 1)) return error;
        const matches = options.filter(({ label }) => requested.has(label));
        if (group instanceof HTMLSelectElement) {
          const option = matches[0]?.element;
          if (!(option instanceof HTMLOptionElement) || !enabled(option)) return error;
          group.value = option.value;
          group.dispatchEvent(new Event('input', { bubbles: true }));
          group.dispatchEvent(new Event('change', { bubbles: true }));
          return { ok: true };
        }
        if (group?.matches('[role=listbox]')) {
          if (!matches.some(({ element }) => selected(element))) {
            if (group.getAttribute('aria-expanded') !== 'true') {
              const opener = group.querySelector<HTMLElement>('[jsname=LgbsSe]') ?? group;
              opener.click();
            }
            let option: HTMLElement | undefined;
            for (let attempt = 0; attempt < 30 && !option; attempt++) {
              await new Promise((resolve) => window.setTimeout(resolve, 25));
              const current = scan().find(({ question }) => question.id === questionId);
              const popup = group.querySelector('[jsname=V68bde]');
              option = current?.options.find(({ label, element }) =>
                requested.has(label) && enabled(element) && visible(element)
                && (popup ? popup.contains(element) : group.getAttribute('aria-expanded') === 'true'))?.element;
            }
            if (!option) return error;
            option.click();
          }
        } else {
          const changes = options.filter(({ label, element }) => question.choiceMode === 'multiple'
            ? requested.has(label) !== selected(element) : requested.has(label) && !selected(element));
          if (changes.some(({ element }) => !enabled(element) || !visible(element))) return error;
          changes.forEach(({ element }) => element.click());
        }
        for (let attempt = 0; attempt < 30; attempt++) {
          const actual = scan().find(({ question }) => question.id === questionId)?.question.selected;
          if (actual?.length === requested.size && actual.every((label) => requested.has(label))) return { ok: true };
          await new Promise((resolve) => window.setTimeout(resolve, 25));
        }
        return error;
      }
      if (typeof answer !== 'string' || !field?.input) return { ok: false, error: 'This field is unavailable. Select an editable question.' };
      const { input } = field;
      const previousAnswer = input.value;
      input.value = answer;
      if (input.value !== answer || !input.validity.valid) {
        input.value = previousAnswer;
        return { ok: false, error: 'Enter a value accepted by this field.' };
      }
      input.focus({ preventScroll: true });
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.blur();
      input.scrollIntoView({ block: 'nearest' });
      return input.value === answer ? { ok: true } : { ok: false, error: 'The form changed the answer. Review the field.' };
    }

    const onMessage: Parameters<typeof browser.runtime.onMessage.addListener>[0] = (raw) => {
      const message = raw as FormRequest | undefined;
      if (message?.type === 'formsaathi:read') return Promise.resolve(questions());
      if (message?.type === 'formsaathi:fill' && (typeof message.answer === 'string' || Array.isArray(message.answer))) {
        return fill(message.questionId, message.answer);
      }
    };
    browser.runtime.onMessage.addListener(onMessage);

    let previous = '';
    let timer: number | undefined;
    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.textContent = 'Open FormSaathi';
    launcher.style.cssText = 'display:block;margin:12px auto;padding:10px 18px;border:1px solid #6150ae;border-radius:12px;background:#f5f1ff;color:#302064;font:600 14px system-ui;cursor:pointer';
    launcher.onclick = async () => {
      const opened = await browser.runtime.sendMessage({ type: 'formsaathi:open' }).catch(() => false);
      if (!opened) launcher.textContent = 'Use FormSaathi in Chrome’s Extensions menu';
    };
    function announceChanges() {
      const visibleQuestions = questions();
      if (visibleQuestions.length && !launcher.isConnected && /\/viewform\/?$/.test(location.pathname)) {
        document.querySelector('form [role=listitem]')?.closest('form')?.before(launcher);
      }
      const next = JSON.stringify(visibleQuestions);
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
      attributeFilter: ['hidden', 'style', 'class', 'disabled', 'readonly', 'aria-hidden', 'aria-checked', 'aria-selected', 'aria-required', 'required'],
    });
    announceChanges();
    ctx.onInvalidated(() => {
      observer.disconnect();
      launcher.remove();
      window.clearTimeout(timer);
      browser.runtime.onMessage.removeListener(onMessage);
    });
  },
});
