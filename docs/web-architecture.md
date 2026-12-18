# Web architecture

The browser application and the Vercel function share a same-origin boundary.
The development server adapts Node HTTP requests to the same function.
The function fetches only canonical HTTPS Google Forms respondent URLs and
rejects redirects. It reads the embedded JSON data as text, bounds its size,
and never executes source HTML. Imported labels are rendered as text.

The server normalizes field types, native response IDs, choices, sections,
and a schema fingerprint. On submission it refetches the form and checks
the fingerprint and confirmed values before assembling URL-encoded answers.
Checkboxes use repeated entries and date/time parts use Google field suffixes.
Google's response HTML is checked for a receipt. A timeout or unrecognized
response is reported as unconfirmed and there is no automatic retry.

Multi-page and branching forms, forms collecting email through Google's
special respondent control, and forms with required unsupported fields
require manual submission. Ordinary email-validated questions are separate.
This uses Google's public responder page structure, which can change.

Browser recognition and synthesis are feature-detected. The translation
provider uses Chrome's Translator API when a pair is available. The
browser can need its own language pack, and Gujarati browser translation
may be unavailable. A small glossary uses the same terminology as the
extension. Latin spelling suggestions and all translations require review.
Answers stay in page memory, travel to Google only on submission, and
are never written to a database. Browser speech providers may process audio
remotely according to browser settings.

The assisted pane has English, Hindi, Gujarati, Spanish, and French interface
copy. It shows reviewed glossary entries when available and uses browser
translation for other supported language pairs. Missing translations display
the imported text with a notice. Listen prefers a matching natural browser voice. The optional configured service
can provide neural Gujarati speech. A bounded eSpeak speech route remains
available, but the current browser controller avoids the basic voice fallback.

Shared parser, language and interface modules are TypeScript .mts sources.
The API handlers are .ts sources. tsc compiles them into .compiled for Node
and tests; browser language modules are copied to dist with the HTML, CSS and
app.mjs controller. Vercel builds the api/*.ts handlers separately. Generated
output is ignored by Git.

Google sign-in remains in the original respondent tab. On a restricted form,
FormSaathi offers a validated Google Forms link and explains how to use the
Chrome side panel after authorized sign-in.
