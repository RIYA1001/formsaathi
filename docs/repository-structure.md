# Repository structure

[Back to FormSaathi](../README.md)

| Path | Role |
| --- | --- |
| [`extension/`](../extension/) | WXT and TypeScript Chrome extension. The content script discovers and fills form fields. The side panel handles language selection, voice, answer review, and confirmation. |
| [`translation/`](../translation/) | FastAPI service for question localization, answer translation, speech recognition, and text-to-speech. |
| [`web/`](../web/) | Dynamic public Google Forms application with a browser controller, TypeScript parser and server routes. npm start builds and serves the application. |
| [`compose.yaml`](../compose.yaml) | Defines the `web`, `extension`, `api`, and `ollama` services. |
| [`.env.example`](../.env.example) | Shows the default Ollama URL for API use outside Compose. Compose sets its own URL for the `api` service. |

| Product | Language scope | Form access |
| --- | --- | --- |
| Chrome extension | English, Hindi, Gujarati | Supported fields on a visible Google Form, including an authorized sign-in form. |
| Web application | English, Hindi, and international candidates after capability checks; no Gujarati or other Indian regional languages | Public Google Forms respondent URLs only. |

## How the extension works

1. The content script reads question labels, instructions, field types, and choices from the active Google Forms page.
2. The side panel sends audio or text to the local API as needed. The API uses Faster Whisper for transcription and Ollama with TranslateGemma for model-backed localization and translation.
3. For read-aloud, the extension prefers an available local browser voice. The API fallback uses eSpeak NG for English and Hindi and Indic Tiny TTS for Gujarati.
4. When the applicant confirms the answer, the content script fills the selected field on the original page.

Compose stores the Ollama models in the `models` volume and the speech models in the `speech-model` volume. The `extension` service exports the unpacked Chrome build to `build/chrome` and exits.

Continue to [Copyright and usage rights](../COPYRIGHT.md).
