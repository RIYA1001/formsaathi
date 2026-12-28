# Web installation and deployment

[Back to FormSaathi](../README.md)

## Local development

Install Node.js 22, then run from the repository root:

~~~powershell
cd web
npm ci
npm run typecheck
npm test
npm start
~~~

Open http://localhost:3000. Set PORT before starting if needed. No .env file,
Docker services, or API keys are required. English manual entry is always
available.

| Web language group | Candidate languages | Availability |
| --- | --- | --- |
| Base | English, Hindi | English typing remains available; voice and Hindi translation depend on browser capabilities or an optional service. |
| International | Spanish, French, Arabic, German, Turkish, Indonesian, Vietnamese, Japanese, Mandarin Chinese | Shown only when matching speech input, playback voice, and translation are available. |

Gujarati and other Indian regional languages are outside the web selector.
The Chrome extension supports English, Hindi, and Gujarati.

## Source and build output

TypeScript shared modules use .ts, the server uses .mts, and API handlers use .ts.
The build compiles them into .compiled for the local server and tests, then
exports browser assets into dist. app.mjs remains the browser controller.
i18n.ts contains interface copy. Imported form data is fetched dynamically.

npm start builds before starting .compiled/server.mjs.
npm test builds before running the parser and language regression tests.

## Vercel

Choose web as the Root Directory, the Other framework preset and Node.js 22.
Use npm run build and dist as the output directory. The api/*.ts handlers run
server-side. The speech handler bundles its pinned eSpeak NG WASM asset.

Configure FORMSAATHI_LANGUAGE_API only when you operate a reachable compatible
backend. A deployed function cannot reach a user's localhost API. Browser
language features remain independent of this optional backend.

Publish the Chrome extension separately through the Chrome Web Store.
Deployment is a separate action.
