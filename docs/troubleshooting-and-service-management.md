# Troubleshooting and service management

[Back to FormSaathi](../README.md)

## Check the services and models

Run these commands from the repository root.

~~~sh
docker compose ps -a
docker compose logs api ollama
~~~

Open these endpoints on the computer running Docker.

| Endpoint | What to check |
| --- | --- |
| [`/health`](http://127.0.0.1:8000/health) | `api: true` means the API responds. `transcription: true` means the speech model file exists. |
| [`/ready`](http://127.0.0.1:8000/ready) | `ready: true` means Ollama reports the translation model as available. |

If a model is missing, follow the [model installation steps](installation-and-setup.md#4-install-the-voice-and-translation-models). Test playback by choosing **Listen to question** in each language in Chrome.

## Missing extension build

If `build/chrome/manifest.json` is missing after the initial build, run the export again.

~~~sh
docker compose run --rm --no-deps extension
~~~

After a rebuild, open `chrome://extensions`, click **Reload** on the FormSaathi card, and refresh the Google Form tab.

## Questions or voice controls are unavailable

- If the side panel shows no questions, open a Google Forms respondent page and refresh the tab after loading or reloading the extension.
- If recording fails, check that Chrome and your operating system allow microphone access. You can type the answer in the meantime.
- If Gujarati playback fails after recreating the API container, repeat the Gujarati Python package installation in the [setup guide](installation-and-setup.md#4-install-the-voice-and-translation-models).
- If translation is unavailable, check `/ready` and the API and Ollama logs. For text fields, you can review and enter an English answer manually.

## Pause or resume services

Run `docker compose stop` to stop the containers and `docker compose start` to restart them. Downloaded models remain in their Docker volumes.

Continue to [Repository structure](repository-structure.md).
