# Web installation and deployment

With Node.js 22 installed, run these from the checkout:

\`\`\`sh
cd web
npm test
npm start
\`\`\`

Open http://localhost:3000. Set the optional \`PORT\` environment variable if
3000 is busy. The web app does not need Docker, Ollama, API keys, or npm
dependencies.

For Vercel, import the repository after authorizing publication, choose
\`web\` as the Root Directory, and use the Other framework preset with Node.js 22.
\`vercel.json\` builds the static assets into \`dist\`. The \`api/forms.mjs\` Node
function handles same-origin form requests. Use the generated HTTPS URL in Chrome.
Deployment is a separate step and has not been performed for this change.
