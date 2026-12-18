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
Docker services or API keys are required. Languages depend on available browser
voices, dictation and translation pairs. English manual entry is always available.

## Source and build output

TypeScript sources use .mts for shared modules and .ts for API handlers.
The build compiles them into .compiled for the local server and tests, then
exports browser assets into dist. app.mjs remains the browser controller.
i18n.mts contains interface copy. Imported form data is fetched dynamically.

npm start builds before starting .compiled/server.mts.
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
