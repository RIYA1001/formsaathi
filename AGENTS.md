# FormSaathi

- `web/` is the standalone Node.js web product. Run `npm start`, `npm test`,
  and `npm run build` from that directory. Vercel uses `web/` as its root.
- `extension/` is the WXT Chrome extension. Run `npm run compile` and
  `npm run build` there. Browser extension behavior is independent of the web UI.
- `translation/` contains optional local speech and translation services for
  the extension. The live web app uses browser language capabilities.
- The web language selector is English and Hindi plus international candidates
  (Spanish, French, Arabic, German, Turkish, Indonesian, Vietnamese, Japanese,
  and Mandarin Chinese), gated by actual voice, dictation, and translation
  availability. Keep Gujarati and other Indian regional languages out of the
  web selector; the extension supports English, Hindi, and Gujarati.
- Use public respondent URLs only. Never use a live Google Form for automated
  writes. Use a test form you own for submission QA and fictional data only.
- Keep original answers editable, keep sessions ephemeral, and do not log
  answers or claim a successful submission without Google confirmation.

## Architecture and ownership

- **web/index.html, styles.css, i18n.ts** define the responsive layout and
  interface translations. The original imported text stays in its own pane.
  The assisted pane uses the selected language and falls back to original
  text when a translation is unavailable.
- **web/app.mjs, language.ts** manage session drafts, review, browser speech,
  localization, and transliteration. Preserve edits when changing language.
  Cancel pending work on question changes, reset, and navigation.
- **web/forms.ts, api/forms.ts** parse public respondent pages, normalize
  field identifiers, and assemble submitted answers. Keep the origin and
  path allowlist, bounded requests, explicit redirect handling, validation,
  and response receipt checks. Never execute imported HTML.
- **web/api/speech.ts** produces WAV audio for the web language set via the
  pinned eSpeak NG WASM package. Keep request sizes and concurrency bounded
  and avoid writing or logging text and audio. Bundle the WASM file on Vercel.
- **extension/entrypoints/** contains the WXT background, content script,
  side panel, and microphone prompt. Discovery reads the current respondent
  page. Filling operates only on a confirmed answer in the active form.
  Google submission is manual in the extension.
- **translation/** contains the optional extension API for Whisper, Ollama,
  and Gujarati synthesis. Local model setup is independent of the website.
- **compose.yaml** manages local containers. **docs/** describes extension
  setup, web installation, service recovery, architecture, and testing.

## Run and verify

Use Node.js 22. From **web/** run npm ci, npm run typecheck, npm test, and npm start.
The default port is 3000. Vercel's root directory is **web/** and its static
output is **web/dist**. npm start builds TypeScript into **web/.compiled** before running the Node server.
Keep **.compiled**, **dist** and **node_modules** out of Git. The browser controller
**app.mjs** and verification runners remain JavaScript. **i18n.ts** is required
interface copy. Form questions and answers must come from the real form session.
The website starts without Docker, API credentials,
or the extension's models.

From **extension/** run npm ci, npm run compile, and npm run build. Load
**extension/.output/chrome-mv3** unpacked in Chrome or use **build/chrome**
after the Compose export. Consult the extension setup docs for local
services and model volumes. Keep generated output and model files out of Git.

Test the public sample in read-only mode. Verify imported field types, both
language panes, narrow viewports, preserved edits, fallback notices, and
session clearing. Use a form you own and fictional data for live submissions.
Use controlled responses for submission tests in CI.

## Account and data boundaries

Sign-in-required forms open directly in Google. Respondents authenticate
there and can use the Chrome side panel on supported fields if installed.
Do not collect passwords, cookies, or Google account tokens in the web app.

Keep drafts in page memory. Never log answers, transcripts, or credentials.
Require explicit confirmation and a current schema for web submission.
Treat ambiguous transport outcomes as unconfirmed and leave retry to the user.
Respect the task's branch and publication boundaries.
