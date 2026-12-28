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
provider uses Chrome's Translator API when a pair is available. The browser
can need its own language pack. The web selector contains English, Hindi,
Spanish, French, Arabic, German, Turkish, Indonesian, Vietnamese, Japanese,
and Mandarin Chinese candidates. It excludes Gujarati and other Indian
regional languages. A small glossary uses shared terminology where relevant.
Latin spelling suggestions and all translations require review.
Answers stay in page memory, travel to Google only on submission, and
are never written to a database. Browser speech providers may process audio
remotely according to browser settings.

The assisted pane has reviewed English, Hindi, Spanish, and French interface
copy. Other eligible international languages use English interface labels
while browser or optional service translation prepares imported form content.
If translation fails, the original text remains visible. Listen requires a
matching browser voice. The web speech route can generate bounded eSpeak WAV
audio for allowed languages, but the current browser Listen control does not
call that fallback route. Gujarati neural playback belongs to the extension's
optional local service.

Shared parser, language and interface modules are TypeScript .ts sources.
The API handlers are .ts sources. tsc compiles them into .compiled for Node
and tests; browser language modules are copied to dist with the HTML, CSS and
app.mjs controller. Vercel builds the api/*.ts handlers separately. Generated
output is ignored by Git.

Google sign-in remains in the original respondent tab. On a restricted form,
FormSaathi offers a validated Google Forms link and explains how to use the
Chrome side panel after authorized sign-in.
