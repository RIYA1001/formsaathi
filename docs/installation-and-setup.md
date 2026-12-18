# Setup and installation

[Back to FormSaathi](../README.md)

## Requirements

Use Node.js 22, npm and desktop Chrome to build the extension. Built-in local
speech and translation additionally require Docker Desktop running Linux
containers or Docker Engine with Compose. Allow at least 9 GB free disk space
and internet access for initial images and models. No .env or API key is needed.

## Clone and build the extension

~~~powershell
git clone https://github.com/RIYA1001/formsaathi.git
cd formsaathi
git switch v1.3
cd extension
npm ci
npm run compile
npm run build
cd ..
~~~

At chrome://extensions enable Developer mode and select Load unpacked.
Choose extension/.output/chrome-mv3, the folder containing manifest.json.
Open a Google Forms respondent page and refresh it after installing or reloading
the extension. Open FormSaathi from the Extensions menu on the form's tab.

## Local model services

Run from the repository root with Docker running:

~~~powershell
docker compose up -d --build
docker compose exec ollama ollama pull translategemma:4b
docker compose exec api python voice.py
docker compose exec api python setup_gujarati.py
~~~

Wait for each model command to finish. Compose exports a second unpacked build
to build/chrome. The extension export container normally exits with code 0.
Use one unpacked copy in Chrome and reload that copy after rebuilding it.

Python voice dependencies are installed in the API image. Model files are in
named volumes, so container recreation reuses downloads. Keep Docker running
while using model features. Avoid docker compose down -v unless you intend
to remove downloaded models.

## Check readiness

~~~powershell
docker compose ps
curl.exe http://127.0.0.1:8000/health
curl.exe http://127.0.0.1:8000/ready
~~~

health reports API, transcription and Gujarati file readiness. ready checks
whether Ollama has the translation model. These checks report model availability;
verify actual synthesis and transcription before relying on voice quality.

If the API cannot be reached, check Docker, the published loopback port, and
docker compose logs api ollama. A running container does not imply installed
models. Keep manual input available while diagnosing models.

## Try the extension

Choose a supported question. Request microphone access through FormSaathi,
record, finish, review the transcript and accept it. Review the prepared English
value before Confirm and fill. Google submission remains manual.

Watch the [extension walkthrough](https://www.youtube.com/watch?v=HY-vChgaABI).
See [usage](using-formsaathi.md) and
[troubleshooting](troubleshooting-and-service-management.md).
