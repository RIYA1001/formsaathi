import { nodeHandler } from '../http.ts';
import { FormError, limitedText, loadForm, submitForm } from '../forms.ts';

const handler = {
  async fetch(request: Request): Promise<Response> {
    const reply = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
    try {
      if (request.method !== 'POST') return reply({error:'Use POST.'},405);
      const origin = request.headers.get('origin');
      if (origin && origin !== new URL(request.url).origin) return reply({error:'Use FormSaathi to send this request.'},403);
      if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? ''))
        return reply({error:'Expected a form request.'},415);
      let body;
      try { body = JSON.parse(await limitedText(request,64_000)); }
      catch(error) { if (error instanceof FormError) throw error; return reply({error:'The request could not be read.'},400); }
      if (body?.action === 'load') {
        const {url,form} = await loadForm(body.url,fetch,request.signal);
        return reply({url,...form});
      }
      if (body?.action === 'submit') return reply(await submitForm(body,fetch,request.signal));
      return reply({error:'Unknown form action.'},400);
    } catch (error) {
      return reply(error instanceof FormError ? {error:error.message,code:error.code} : {error:'Something went wrong. Try again.'},error instanceof FormError ? error.status : 500);
    }
  }
};

export const handleRequest = handler.fetch;
export default nodeHandler(handleRequest);
