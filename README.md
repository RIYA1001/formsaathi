# FormSaathi

FormSaathi discovers the visible questions on the current Google Forms respondent page. Desktop Chrome runs the extension. Compose builds its unpacked files and starts the translation API and Ollama. The first build needs internet access for images and dependencies. Inference runs locally.

## Windows setup

From the repository root in PowerShell with Docker Desktop running in Linux container mode:

```powershell
docker compose up -d --build
docker compose run --rm --no-deps extension
Get-Item .\build\chrome\manifest.json
```

The extension container exits after copying the build. In desktop Chrome open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select **build\chrome** inside this checkout (on this computer, `C:\Users\Asus VivoBook\Desktop\formsaathi\build\chrome`). After rebuilding, click **Reload** on FormSaathi and refresh open forms.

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
