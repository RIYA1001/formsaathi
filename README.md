# FormSaathi

**Speak naturally. Complete forms independently.**

FormSaathi is a **beta voice-first tool** for people who are more comfortable
speaking or writing in their own language than filling a formal English form.
It helps them understand each question, prepare an answer, and review it before
filling or submitting. The current beta focuses on Google Forms. Government,
medical, civic, complaint, career, examination, scholarship, and loan forms
show the wider need; compatibility with their other form systems is a future
goal.

The **Chrome extension is the main product**: it works beside a Google Form on
its original website. The **web app** imports public Google Forms into a
separate workspace.

## Why FormSaathi?

Digital access should not depend on confident English typing. Formal terms
can be confusing even in someone's first language. Small inputs, dates,
dropdowns, and unfamiliar formats add friction. Some applicants then depend
on a relative, friend, or cybercafé operator to complete a personal form.
FormSaathi aims to give the applicant more control over that process.

## Current beta

| | Chrome extension | Web application |
| --- | --- | --- |
| Where it works | Beside the original Google Form in desktop Chrome | In a separate workspace for public respondent links |
| Languages | English, Hindi, Gujarati | English and Hindi, plus international language candidates when browser and service checks pass |
| Form access | Public forms and forms visible after Google grants the signed-in user access | Public respondent forms that load without Google sign-in |
| Completion | Fills each supported field after confirmation; user submits on Google | Reviews answers and submits supported public responses only after explicit final confirmation |

Both paths handle common text and choice questions, with compatible number,
date, and time controls. Uploads, grids, branching, and some special or
multi-section forms need manual work in Google Forms. FormSaathi shows
unsupported questions instead of silently discarding them. An **80% coverage
goal** describes the intended reach across common questions; it is **not a
measured success rate or a guarantee for any particular form**.

## Chrome extension

1. Open a Google Forms respondent page and choose English, Hindi, or Gujarati
   in the FormSaathi side panel.
2. Select a question. Listen to its localized wording, instructions, and
   available choices.
3. Speak or type an answer. If speaking, review the transcript; correct it or
   speak again.
4. Review the prepared English value or matched original choice. Correct any
   uncertain spelling or detail.
5. Confirm to fill that field. Repeat and submit manually in Google Forms.

The extension detects questions from the currently open form rather than from
a fixed scholarship URL. It can assist on an account-restricted form **after
Google grants that account access and the form is visible in Chrome**. It
does not bypass Google sign-in or owner restrictions. Uploads stay manual;
FormSaathi can explain the visible upload request in the chosen language.

[Watch the extension walkthrough](https://www.youtube.com/watch?v=HY-vChgaABI).

### Build and load in Chrome

Use Node.js 22 and npm. From a fresh clone:

```powershell
git clone https://github.com/RIYA1001/formsaathi.git
cd formsaathi
git switch v1.3
cd extension
npm ci
npm run compile
npm run build
```

Open `chrome://extensions`, enable **Developer mode**, choose **Load
unpacked**, and select `extension/.output/chrome-mv3`. Refresh any Google Form
already open, then open FormSaathi from Chrome's Extensions menu. This
repository provides a development build; deploying the website does not
install the extension for other users.

Typed answers and confirmed filling work without the local models. Built-in
transcription, translation, and Gujarati neural playback require the optional
API and installed models on the same computer.

### Start optional local model services

From the repository root, with Docker running:

```powershell
docker compose up -d --build
docker compose exec ollama ollama pull translategemma:4b
docker compose exec api python voice.py
docker compose exec api python setup_gujarati.py
```

The first downloads require disk space and time; later starts reuse named
volumes. The extension calls the API at `127.0.0.1:8000`, so keep Docker
running for model features. Compose also exports an unpacked extension to
`build/chrome`. No paid inference API key is required. See
[complete setup and readiness checks](docs/installation-and-setup.md).

## Web application

Paste a **public Google Forms respondent URL** or use the prefilled example.
FormSaathi fetches the real form structure dynamically. The workspace shows
original form text beside the assisted view, with question navigation and
editable answer review. It prepares supported answers for Google's response
fields. Submission requires an explicit final confirmation; success is shown
only when Google's response receipt is recognized.

The website cannot import a form that requires Google sign-in. Open that form
in an authorized Chrome profile and use the installed extension on the
original page. A FormSaathi website account would not grant access to someone
else's Google Form.

The web app focuses on **international languages, with Hindi as its only Indian
language**. The current candidate list is English, Hindi, Spanish, French,
Arabic, German, Turkish, Indonesian, Vietnamese, Japanese, and Mandarin
Chinese. A candidate appears in the selector only when the browser and any
configured service report a matching voice, speech input, and translation
path. Availability and pronunciation vary by device. Gujarati and other
Indian regional languages remain in the extension's scope, not the web
selector. Typing and manual English review remain available when voice or
translation cannot be used.

### Run without Docker

Use Node.js 22 and npm. From a fresh clone:

~~~powershell
git clone https://github.com/RIYA1001/formsaathi.git
cd formsaathi
git switch v1.3
cd web
npm ci
npm start
~~~

Open [localhost:3000](http://localhost:3000). The website starts without
Docker, credentials, or local model downloads.

<!-- Add the web application screenshot here. -->
<p align="center">
  <img src="formsaathi.png" alt="FormSaathi" />
</p>

See [supported behavior and usage](docs/using-formsaathi.md). Use a form you own
and fictional details for submission tests; leave the public example
unsubmitted during QA.

### Run checks

~~~powershell
npm run typecheck
npm test
npm run build
~~~

For Vercel, select **web** as the project root. The build command is
**npm run build** and output directory is **dist**. Server routes live in
**web/api**. See [web installation](docs/web-installation.md) and
[web architecture](docs/web-architecture.md).

## Technology and resilience

The extension uses **WXT and TypeScript** for Google Forms discovery and
confirmed field filling. Its optional local service uses **Python and
FastAPI**, **faster-whisper small on CPU INT8** for transcription,
**TranslateGemma 4B through Ollama** for translation, and a local Gujarati
voice model for playback. Chrome speech synthesis is used when a matching
voice is available. Voice quality, mixed-language recognition, model download
time, and CPU/RAM needs vary by device. If a model is unavailable, applicants
can retry or type and review the answer themselves.

The standalone web app uses **Node.js and TypeScript** for public-form parsing
and submission, and browser speech features where supported. It does not
require the extension's Docker models to start. Neither beta path requires
paid inference credits or an API key for its documented setup.

## Privacy, safety, and accuracy

This project does not use applicants' recordings or answers to train a model.
The web app keeps current drafts in page memory rather than permanently
storing answers by default. Browser storage holds interface preferences such
as theme; the extension remembers the selected language locally. **Cookies
are not the basis for a privacy or security guarantee.** Browser speech
providers and Google Forms can process data under their own terms when those
features are used. Check those terms before entering sensitive information.

Names, identifiers, addresses, and translated answers can be misheard or
misinterpreted. Review each value and use manual entry for sensitive details.
Before broader release, FormSaathi needs security testing, minimal
permissions, clearer data-handling disclosures, and testing with real accents
and form types. No completed privacy audit or measured accuracy is claimed.

## Direction and pilot goals

**One tool. More languages. More forms.** The extension is the priority
because it assists on the original website, including forms an authorized
applicant opens after Google sign-in. The web app serves public Google Forms.

1. **Validate Google Forms:** test accents, field types, accuracy, setup, and
   corrections with sample scholarship forms.
2. **Reach first users:** plan a pilot of about 100 applicants through
   colleges, student groups, and local partners.
3. **Expand carefully:** research AI safety and privacy, then add languages,
   accents, and compatibility with civic, government, career, examination,
   scholarship, loan, and medical forms. Each new website needs its own field
   mapping and verification.

Pilot targets of **80 out of 100 applicants completing a form independently**
and **95% of filled values matching confirmed answers** are goals, not
achieved results. Other measures include completion time, correction
frequency, feedback, and unsupported-field rate. The long-term vision is to
help people complete more digital forms in their own language on the original
website.

## Project documentation

- [Using FormSaathi](docs/using-formsaathi.md)
- [Installation and model setup](docs/installation-and-setup.md)
- [Local services and troubleshooting](docs/troubleshooting-and-service-management.md)
- [Web installation and deployment](docs/web-installation.md)
- [Web architecture](docs/web-architecture.md)
- [Web troubleshooting](docs/web-troubleshooting.md)
- [Web testing](docs/web-test.md)
- [Product lifecycle](docs/web-lifecycle.md)
- [Repository structure](docs/repository-structure.md)
- [Copyright and usage rights](COPYRIGHT.md)
