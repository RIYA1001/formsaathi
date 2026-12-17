# Web installation and deployment

With Node.js 22 installed, run these from the checkout:

\`\`\`sh
cd web
npm ci
npm test
npm start
\`\`\`

Open http://localhost:3000. Set the optional \`PORT\` environment variable if
3000 is busy. The web app does not need Docker, Ollama, or API keys.
The npm install includes the eSpeak NG runtime for Gujarati question audio.

For Vercel, import the repository after authorizing publication, choose
\`web\` as the Root Directory, and use the Other framework preset with Node.js 22.
\`vercel.json\` builds the static assets into \`dist\`. The \`api/forms.mjs\` Node
function handles same-origin form requests. The speech function uses the
bundled eSpeak NG WASM asset. Use the generated HTTPS URL in Chrome.
Deployment is a separate step and has not been performed for this change.
