# FormSaathi

**FormSaathi is a voice-assisted Chrome extension for filling Google Forms.** It opens beside an existing form, helps applicants understand questions in English, Hindi, or Gujarati, and lets them speak or type an answer. Applicants review each answer before FormSaathi fills the selected field. FormSaathi never submits the form.

The extension discovers questions from the Google Forms respondent page currently open in Chrome. It does not depend on a particular form.

## Before you start

You need Git, desktop Google Chrome, and Docker Desktop running Linux containers (or Docker Engine with Docker Compose).

**Disk space:** Allow **9 GB or more** for Docker images, local models, and build cache. The first build and model downloads need internet access. Models are downloaded separately and are not included in GitHub.

No `.env` file or API key is required to open the demonstration screen.

## 1. Clone and set up FormSaathi

From a terminal:

```sh
git clone https://github.com/RIYA1001/formsaathi.git
cd formsaathi
docker compose up -d --build
```

Docker Compose reads the repository’s `compose.yaml` automatically. Open [http://localhost:3000/](http://localhost:3000/) to see the FormSaathi walkthrough. This screen uses a sample question; the Chrome extension works with Google Forms.

To enable voice and translation, keep Docker running and open another terminal in the cloned `formsaathi` directory. Run these commands and wait for each to finish:

```sh
# English, Hindi, and Gujarati speech recognition
docker compose exec api python voice.py

# Gujarati read-aloud dependencies and model
docker compose exec api python -m pip install --no-cache-dir huggingface_hub==0.34.4 numpy==2.2.6 onnxruntime==1.22.1
docker compose exec api python setup_gujarati.py

# Hindi/Gujarati question localization and answer translation
docker compose exec ollama ollama pull translategemma:4b
```

The Gujarati package installation applies to the current API container. Repeat that installation if you rebuild or recreate the API container. Downloaded models are kept in Docker volumes. CPU translation can take time, especially on the first request. These features use local models and require no paid API.

## 2. Generate and add the Chrome extension

The Docker command generates **`build/chrome` on your computer**. This folder is ignored by Git, so it does not appear on GitHub. The `extension` container exits after exporting the files; exit code **0** is expected.

Confirm that `build/chrome/manifest.json` exists. In Windows PowerShell:

```powershell
Get-Item .\build\chrome\manifest.json
```

If the file was not generated, run this once from the repository directory:

```sh
docker compose run --rm --no-deps extension
```

Add FormSaathi to Chrome:

1. Open `chrome://extensions` in desktop Chrome.
2. Turn on **Developer mode**.
3. Click **Load unpacked**.
4. Select the generated **`build/chrome`** folder containing `manifest.json`.
5. Open a Google Forms respondent page. Click FormSaathi in Chrome’s Extensions menu to open its side panel. Refresh the form tab if it was already open.

Keep Docker running while using the extension. Chrome and Docker must run on the **same computer** because the extension connects to the local API at `127.0.0.1:8000`.

## 3. Test on a Google Form

Use any supported Google Forms respondent page. If you do not have one, use this [sample Google Form](https://docs.google.com/forms/d/e/1FAIpQLSdqAfO8I80GZajvcJyJVKGdiuXp-DSv3a7o0WvKOWSNHO7lGQ/viewform). Enter dummy details and leave the form unsubmitted.

1. Choose English, Hindi, or Gujarati in the FormSaathi side panel.
2. Select a discovered question. Read it or choose **Listen to question**.
3. Type an answer, or use **Give Answer → Speak → Done → Review** to record and check a spoken answer.
4. Correct the transcript if needed. Review the prepared English value or matched option.
5. Choose **Confirm and fill**, then check the field on the original Google Form.

Translated questions appear inside FormSaathi; the original Google Forms page is not rewritten. Check names, dates, numbers, and choices before filling. The applicant decides whether to submit.

## Check and stop services

Run `docker compose ps` to see the services. These addresses report model status:

- [http://127.0.0.1:8000/health](http://127.0.0.1:8000/health) — API and speech-recognition model file.
- [http://127.0.0.1:8000/ready](http://127.0.0.1:8000/ready) — translation-model availability.

Test Gujarati/Hindi/English playback with **Listen to question** in Chrome. After rebuilding the extension, click **Reload** for FormSaathi at `chrome://extensions` and refresh the form tab.

Use `docker compose stop` to pause the current containers and `docker compose start` to use them again. Downloaded models remain in Docker volumes.


## Copyright & Usage

Copyright © 2026 Riya Kushwaha. All rights reserved.
Test Gujarati/Hindi/English playback with **Listen to question** in Chrome. After rebuilding the extension, click **Reload** for FormSaathi at `chrome://extensions` and refresh the form tab.
This repository is publicly available for viewing and forking on GitHub. However, public availability does not grant permission to use, copy, modify, distribute, reproduce, or incorporate any part of this project's source code into other projects without prior written permission from the copyright owner.

Cloning or forking this repository does not grant any additional rights to use its contents outside the scope permitted by GitHub's Terms of Service.

Any unauthorized use, reproduction, modification, or redistribution of this project's code is prohibited.

For permission to use any part of this project, please contact the repository owner.

**No license is granted. All rights reserved.**
