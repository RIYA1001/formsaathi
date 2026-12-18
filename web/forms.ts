import { createHash } from 'node:crypto';

export interface Question {
  id: string;
  entry: number;
  label: string;
  instructions: string;
  section: number;
  type: string;
  required: boolean;
  options: string[];
  reason?: string;
}
export interface Form {
  title: string;
  description: string;
  sections: {title: string; description: string; page?: boolean}[];
  questions: Question[];
  blocked: boolean;
  version?: string;
}

export class FormError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 422, code?: string) { super(message); this.status = status; this.code = code; }
}

export function respondentUrl(input: unknown) {
  let url;
  try { url = new URL(typeof input === 'string' ? input.trim() : ''); } catch { /* handled below */ }
  if (!url || url.origin !== 'https://docs.google.com' || url.username || url.password ||
      !/^\/forms\/d\/e\/[A-Za-z0-9_-]{16,200}\/viewform\/?$/.test(url.pathname)) {
    throw new FormError('Enter a public Google Forms respondent link ending in /viewform.', 400);
  }
  return url.origin + url.pathname.replace(/\/$/, '');
}

export function parseForm(html: string) {
  if (/<form[^>]+action=["']https:\/\/accounts\.google\.com\//i.test(html))
    throw new FormError('Continue in Google Forms to sign in.',403,'OPEN_IN_GOOGLE');
  if (/id=["'](?:closedform|form-not-open)["']/i.test(html))
    throw new FormError('This form is closed.');
  const raw = html.match(/\bFB_PUBLIC_LOAD_DATA_\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/)?.[1];
  let data;
  try { data = JSON.parse(raw); } catch { throw new FormError('Google returned a form structure that FormSaathi could not read.'); }
  const rows = data?.[1]?.[1];
  if (!Array.isArray(rows) || rows.length > 250 || typeof data[3] !== 'string')
    throw new FormError('This form structure is unsupported.');
  const sections: Form["sections"] = [{ title: '', description: '' }];
  const questions: Question[] = [];
  const types = {0:'text',1:'paragraph',2:'radio',3:'dropdown',4:'checkbox',9:'date',10:'time'};
  let branching = false;
  for (const row of rows) {
    if (!Array.isArray(row)) throw new FormError('Invalid question structure.');
    const [id,label,description,code,entries] = row;
    if (code === 8 || code === 6) {
      sections.push({ title: String(label ?? ''), description: String(description ?? ''), page: code === 8 });
      continue;
    }
    const entry = entries?.[0];
    const required = entries?.some?.(field => field?.[2] === 1) ?? false;
    let type = types[code] ?? 'unsupported';
    const rule = entry?.[4]?.[0];
    if (type === 'text' && rule?.[0] === 1) type = 'number';
    if (type === 'text' && rule?.[0] === 2 && rule?.[1] === 102) type = 'email';
    const options = (entry?.[1] ?? []).filter?.(o => typeof o?.[0] === 'string').map(o => o[0]) ?? [];
    if (entry?.[1]?.some?.(o => typeof o?.[2] === 'number')) branching = true;
    if (!Number.isSafeInteger(entry?.[0]) || entries?.length !== 1 ||
        (['radio','dropdown','checkbox'].includes(type) && (!options.length || entry[1].some(o => o?.[4] === 1))) ||
        (type === 'date' && (entry[7]?.[0] === 1 || entry[7]?.[1] !== 1)) ||
        (type === 'time' && entry[6]?.[0] === 1)) type = 'unsupported';
    questions.push({ id: String(id), entry: entry?.[0], label: String(label ?? 'Untitled question'),
      instructions: String(description ?? ''), section: sections.length-1, type, required, options,
      reason: type === 'unsupported' ? 'Complete this field in Google Forms. This field configuration cannot be submitted safely here.' : undefined });
  }
  if (!questions.length || new Set(questions.map(q=>q.id)).size !== questions.length)
    throw new FormError('No usable question structure was found.');
  const form: Form = { title: data[3], description: String(data[1][0] ?? ''), sections, questions,
    blocked: branching || /\bname=["']emailAddress["']/i.test(html) ||
      sections.some(s=>s.page) || questions.some(q=>q.required && q.type==='unsupported') };
  form.version = createHash('sha256').update(JSON.stringify(form)).digest('hex');
  return form;
}

export async function limitedText(response: {body: ReadableStream<Uint8Array> | null}, limit: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new FormError('An empty response was received.');
  let size = 0;
  const decoder = new TextDecoder();
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.length;
      if (size > limit) throw new FormError('The request or form exceeds the supported size.', 413);
      text += decoder.decode(value, { stream: true });
    }
  } finally { await reader.cancel().catch(()=>{}); }
}

export async function loadForm(input, fetcher = fetch, signal) {
  const url = respondentUrl(input);
  let response;
  try {
    response = await fetcher(url, { redirect:'manual', signal: AbortSignal.any([AbortSignal.timeout(10000), ...(signal ? [signal] : [])]) });
    if ([401,403].includes(response.status))
      throw new FormError('Open the form in Google with an account that has access.',403,'OPEN_IN_GOOGLE');
    if (response.status >= 300 && response.status < 400) {
      const destination=URL.parse(response.headers.get('location') ?? '',url);
      if(destination?.origin==='https://accounts.google.com')
        throw new FormError('Google requires you to open this form with an authorized account.',403,'OPEN_IN_GOOGLE');
      throw new FormError('This link redirects. Open the form in Google and copy its current respondent link.');
    }
    if (!response.ok) throw new FormError('Google could not provide this form. Check that it is public and accepting answers.', 502);
    const html = await limitedText(response, 2_000_000);
    const form = parseForm(html);
    return {url, form, html};
  } catch (error) {
    if (error instanceof FormError) throw error;
    throw new FormError('Could not reach Google Forms. Try again.', 502);
  }
}

export function encodeAnswers(form, answers) {
  if (form.blocked) throw new FormError('This form requires manual submission in Google Forms.');
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) throw new FormError('Review your answers before submitting.');
  const params = new URLSearchParams();
  for (const q of form.questions) {
    if (q.type === 'unsupported') continue;
    const value = Object.hasOwn(answers,q.id) ? answers[q.id] : undefined;
    const empty = value == null || value === '' || (Array.isArray(value) && !value.length);
    if (empty && !q.required) continue;
    const invalid = () => { throw new FormError('Check the answer for “'+q.label+'”.'); };
    if (empty) invalid();
    const key = 'entry.'+q.entry;
    if (q.type === 'checkbox') {
      if (!Array.isArray(value) || !value.every(v=>q.options.includes(v))) invalid();
      for (const choice of new Set<string>(value)) params.append(key,choice);
      continue;
    }
    if (typeof value !== 'string' || !value.trim() || value.length > 8000) invalid();
    if (q.options.length && !q.options.includes(value)) invalid();
    if (q.type === 'number' && (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || !Number.isFinite(Number(value)))) invalid();
    if (q.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) invalid();
    if (q.type === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) invalid();
      const parsed = new Date(value+'T00:00:00Z');
      if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0,10)!==value) invalid();
      const [year,month,day] = value.split('-');
      params.set(key+'_year',year); params.set(key+'_month',month); params.set(key+'_day',day);
    } else if (q.type === 'time') {
      if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) invalid();
      const [hour,minute] = value.split(':');
      params.set(key+'_hour',hour); params.set(key+'_minute',minute);
    } else params.set(key,value);
  }
  return params;
}

export async function submitForm(body, fetcher = fetch, signal) {
  if (body.confirmed !== true) throw new FormError('Explicit submission confirmation is required.',400);
  const {url,form,html} = await loadForm(body.url,fetcher,signal);
  if (form.version !== body.version) throw new FormError('The form changed. Reload it before submitting.',409);
  const params = encodeAnswers(form,body.answers);
  for (const input of html.matchAll(/<input\b[^>]*>/gi)) {
    const name = input[0].match(/\bname="(fvv|fbzx|pageHistory|submissionTimestamp)"/)?.[1];
    const value = input[0].match(/\bvalue="(-?\d{1,30})"/)?.[1];
    if (name && value) params.set(name,value);
  }
  if (params.has('fbzx')) params.set('partialResponse',JSON.stringify([null,null,params.get('fbzx')]));
  let response, result;
  try {
    response = await fetcher(url.replace(/\/viewform$/,'/formResponse'), {
      method:'POST',body:params,redirect:'manual',
      signal:AbortSignal.any([AbortSignal.timeout(15000), ...(signal ? [signal] : [])])
    });
    result = await limitedText(response,2_000_000);
  } catch {
    throw new FormError('Google did not confirm receipt. Your response may have been sent. Check before retrying.',502);
  }
  if (!response.ok || !/\bclass=["'][^"']*\bvHW8K\b/.test(result) || /<form\b[^>]*\/formResponse/.test(result))
    throw new FormError('Google did not return its confirmation page. Check the original form for restrictions or validation errors.',502);
  return { submitted:true };
}
