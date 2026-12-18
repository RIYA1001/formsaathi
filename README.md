# FormSaathi

Speak naturally. Complete forms independently.

FormSaathi helps people understand questions, speak or type answers, review the
English value and confirm it. The Chrome extension works beside the original
Google Form. The web application imports public respondent forms.

## Web application

Requires Node.js 22 and npm.

~~~powershell
git clone https://github.com/RIYA1001/formsaathi.git
cd formsaathi
git switch v1.3
cd web
npm ci
npm start
~~~

Open [localhost:3000](http://localhost:3000). The web app starts without Docker,
credentials or model downloads. Browser voice and translation capabilities
determine which interaction languages are offered. English typing remains
available. Review the prepared answer before confirming it.

<!-- Add the web application screenshot here. -->
<p align="center">
  <img src="/formsaathi.png" alt="FormSaathi" />
</p>

The app fetches form questions and choices dynamically from the supplied URL.
It supports common text, number, email, date, time and choice fields. Grids,
uploads, branching, and some multi-section configurations require completion
in Google Forms. Sign-in-required forms use the original Google page with the
extension installed. See [supported behavior and usage](docs/using-formsaathi.md).

The website submits only after explicit final confirmation and reports Google's
receipt result. Keep real answers private and use fictional data for testing.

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

## Extension

The WXT extension discovers questions on the Google Forms respondent page open
in Chrome. It offers English, Hindi and Gujarati interaction, transcript review,
English answer preparation and confirmed filling. Submission remains manual.

[Watch the extension walkthrough](https://www.youtube.com/watch?v=HY-vChgaABI)

### Build and load in Chrome

From the repository root, with Node.js 22 installed:

~~~powershell
cd extension
npm ci
npm run compile
npm run build
~~~

Open **chrome://extensions**, enable **Developer mode**, choose **Load unpacked**,
and select **extension/.output/chrome-mv3**. Refresh any Google Form already open.
Use Chrome's Extensions menu to open FormSaathi on that form.

Typed field filling works independently of the local model service. Built-in
transcription, translation and Gujarati neural speech require the local API
and installed models on the same computer. Hosting the website does not start
that API on another person's computer.

### Start the local services

From the repository root, with Docker running:

~~~powershell
docker compose up -d --build
docker compose exec ollama ollama pull translategemma:4b
docker compose exec api python voice.py
docker compose exec api python setup_gujarati.py
~~~

The first model downloads take time. Later starts reuse named volumes.
The API binds to **127.0.0.1:8000**. Docker also exports the extension to
**build/chrome**, which can be loaded instead of the npm build.
No API key or .env file is required.

See [complete installation and readiness checks](docs/installation-and-setup.md).
Public extension installation requires distribution through the Chrome Web
Store. The repository currently provides a development build.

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

## Direction

The extension currently targets Google Forms and fills supported controls on
the original website. The next steps are to validate accents and field types,
recruit about 100 pilot applicants, and use their feedback to guide compatibility
with government services, job applications and other digital forms worldwide.
These are planned milestones.
