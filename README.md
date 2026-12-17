# FormSaathi

## Web application

The web application loads public Google Forms dynamically. It runs without Docker
or the extension's model services. See [web installation](docs/web-installation.md),
[web usage](docs/using-formsaathi.md#web-application), and the
[product lifecycle](docs/web-lifecycle.md).

## Extension

FormSaathi is a voice-assisted Chrome extension for filling Google Forms. Its side panel reads questions from the open form and helps applicants understand them in English, Hindi, or Gujarati. Applicants can type or speak an answer, review it, and confirm which value goes into the selected field. FormSaathi never submits the form.

<!-- Add the FormSaathi Chrome extension screenshot here. -->

### Documentation

1. [Setup and installation](docs/installation-and-setup.md) — Start Docker, load the Chrome extension, and install the voice and translation models.
2. [Using FormSaathi](docs/using-formsaathi.md) — Try the web walkthrough or use the extension on a Google Form.
3. [Troubleshooting and service management](docs/troubleshooting-and-service-management.md) — Check model status, reload the extension, and stop or restart services.
4. [Repository structure](docs/repository-structure.md) — Find the extension, web walkthrough, and local API code.
5. [Copyright and usage rights](COPYRIGHT.md) — Read the project's copyright notice and permission terms.
