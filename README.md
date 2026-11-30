# FormSaathi

FormSaathi discovers the visible questions on the current Google Forms respondent page. Desktop Chrome runs the extension. Compose builds its unpacked files and starts the translation API and Ollama. The first build needs internet access for images and dependencies. Inference runs locally.

## Windows setup

From the repository root in PowerShell with Docker Desktop running in Linux container mode:

```powershell
docker compose up -d --build
docker compose run --rm --no-deps extension
Get-Item .\build\chrome\manifest.json
```

The extension container exits after copying the build. In desktop Chrome open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select **build\chrome** inside this checkout (on this computer, `C:\Users\Desktop\formsaathi\build\chrome`). After rebuilding, click **Reload** on FormSaathi and refresh open forms.

For Docker Engine installed inside Ubuntu WSL, run the same Docker commands from this project directory in Ubuntu, or prefix each Docker command in PowerShell with `wsl -d Ubuntu --`. The host build folder is the same. If Ubuntu reports that docker-credential-desktop.exe is missing, open Ubuntu from PowerShell with `wsl -d Ubuntu` in the repository root and run:

```bash
export DOCKER_CONFIG="$(mktemp -d)"
docker compose up -d --build
docker compose run --rm --no-deps extension
docker compose exec ollama ollama pull translategemma:4b
```

This gives the current shell an empty client configuration for anonymous downloads. Keep the Ubuntu shell open while using the panel. To keep Compose attached from PowerShell after setup, run `wsl -d Ubuntu -- docker compose up` and leave that terminal running. The first CPU translation can take several minutes.

Install the model once into the named volume:

```powershell
docker compose exec ollama ollama pull translategemma:4b
Invoke-RestMethod http://127.0.0.1:8000/ready
```

Plain `docker compose up` also builds missing images and runs all services in the foreground. No .env file or API key is needed. The API listens on host loopback. Ollama is reachable inside Compose. Stop services with `docker compose down` to keep the model.

## Test in Chrome

1. Open a respondent link and open FormSaathi from Extensions. Select a text question and an answer language. Type, paste, or dictate with Wispr into **Your answer**.
2. English appears immediately in **English answer**. For Hindi or Gujarati click **Translate to English**, review spelling and digits, and edit the suggestion. You can always type the English answer yourself.
3. Click **Confirm and fill** and check the selected field. Choice questions use the form's original options. Complete uploads and unsupported composite controls on the form.
4. Start another translation and switch questions or tabs. The old suggestion should disappear. Try a second form. Leave test forms unsubmitted.
5. Run `docker compose stop api` and repeat with manual English. Restore the API with `docker compose start api`.

For extension development:

```powershell
cd extension
npm.cmd ci
npm.cmd run compile
npm.cmd run build
npm.cmd run dev
```


## Built-in voice

With Compose running, install the multilingual speech model once into its named volume:

```powershell
wsl -d Ubuntu -- docker compose exec api python voice.py
```

For Docker Desktop, omit `wsl -d Ubuntu --`. Reload the exported extension in Chrome. Select English, Hindi or Gujarati. The panel translates form text with the local Ollama model and numbers the original options. Listen reads the current question, instructions, required status and choices. A matching local Chrome voice handles playback when available, with eSpeak NG in the API container as fallback.

Select Give Answer to request microphone access in the side panel. If Chrome grants access, select Speak, say your answer, and select Done. After local transcription finishes, select Review to see and hear the recognized answer. Edit it, select Speak again, or accept it to prepare the English value. Confirm and fill writes the reviewed value to the selected field. If Chrome suppresses or denies the prompt, retry in the panel or type your answer. Chrome controls microphone permission.

After source changes, run `docker compose up --build` and reload the unpacked extension in Chrome. The exporter replaces the contents of `build/chrome`; reserve this folder for generated files.
## Judging prototype

From the repository root run `docker compose up --build`, then open
`http://localhost:3000`. No .env file, keys, or model downloads are required
to open the screen and type, review, and confirm a manual English answer.
The prototype question demonstrates the flow; the Chrome extension remains
the product for dynamically discovered Google Forms.

Install local models separately when voice and translation are wanted:

```powershell
docker compose exec api python voice.py
docker compose exec api python setup_gujarati.py
docker compose exec ollama ollama pull translategemma:4b
```

Gujarati audio uses Indic Tiny TTS Gujarati (CC-BY-4.0, sulabhkatiyar,
trained from AI4Bharat Rasa). Model source and license:
https://huggingface.co/sulabhkatiyar/indic-tiny-tts-gujarati
Keep Docker/WSL running while using the local services.

