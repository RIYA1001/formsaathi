# Setup and installation

[Back to FormSaathi](../README.md)

## 1. Check the requirements

- Git and desktop Google Chrome.
- Docker Desktop running Linux containers, or Docker Engine with Docker Compose.
- At least 9 GB of free disk space for Docker images, downloaded models, and the build cache.
- Internet access for the first build and model downloads.

Docker Compose requires no `.env` file or API key. Downloaded models are stored in Docker volumes.

## 2. Clone the repository and start Docker

~~~sh
git clone https://github.com/RIYA1001/formsaathi.git
cd formsaathi
docker compose up -d --build
~~~

Run the remaining Docker Compose commands from the cloned `formsaathi` directory. To try the sample question, open the [local web walkthrough](http://localhost:3000/).

## 3. Load the extension into Chrome

The Docker build exports the extension to the Git-ignored `build/chrome` folder. The `extension` container exits with code 0 when it finishes.

1. Check that `build/chrome/manifest.json` exists. In Windows PowerShell, run `Get-Item .\build\chrome\manifest.json`. If the file is missing, see [extension export troubleshooting](troubleshooting-and-service-management.md#missing-extension-build).
2. Open `chrome://extensions` in desktop Chrome and turn on **Developer mode**.
3. Click **Load unpacked** and select the `build/chrome` folder containing `manifest.json`.
4. Open a Google Forms respondent page. If it was already open, refresh it. Select **FormSaathi** in Chrome's Extensions menu to open the side panel.

Keep Docker running on the same computer as Chrome. The extension connects to the API at `127.0.0.1:8000`.

## 4. Install the voice and translation models

Run the commands for the features you want and wait for each command to finish.

**Speech recognition in English, Hindi, and Gujarati**

~~~sh
docker compose exec api python voice.py
~~~

**Gujarati read-aloud through the local API**

~~~sh
docker compose exec api python -m pip install --no-cache-dir huggingface_hub==0.34.4 numpy==2.2.6 onnxruntime==1.22.1
docker compose exec api python setup_gujarati.py
~~~

The Gujarati Python packages are installed in the current API container. Repeat the package installation if you rebuild or recreate that container.

**Hindi and Gujarati question localization and answer translation**

~~~sh
docker compose exec ollama ollama pull translategemma:4b
~~~

These features use local models and require no paid API. Translation on a CPU can take time, especially on the first request.

Continue to [Using FormSaathi](using-formsaathi.md).
