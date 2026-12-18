# Web troubleshooting

- If the link is rejected, use the public respondent link ending in
  \`/viewform\` with a \`/forms/d/e/\` path. Private forms and edit URLs do not work.
- If loading fails, open the original form and check that it accepts
  responses without sign-in. Retry loading from FormSaathi.
- If Speak fails, use Chrome on HTTPS or localhost, check microphone
  permissions, or type. If Listen has no matching voice, read the text instead.
- If translation is unavailable, keep the original answer and enter the
  English value or preferred Latin spelling yourself.
- If submission is blocked by a field or section, use the original Google Form.
  An unconfirmed delivery may already have reached Google. Check before retrying.
# Sign-in and Gujarati speech

For a form that requires sign-in, choose **Open original Google Form** in the
handoff panel. Sign in there with an account the owner has authorized. Use
the Chrome extension on the open form if installed, and submit from Google.

Listen reads the question, instructions, and numbered options. With the
optional language service connected, Gujarati prefers the existing neural
Gujarati model. Otherwise it uses a matching browser voice or the basic
eSpeak NG voice. The basic voice sounds less natural.

For local development, set FORMSAATHI_LANGUAGE_API on the web **server** to the
base URL of a running FormSaathi FastAPI service. Compose already supplies its
internal API URL. Install the existing translation, transcription, and Gujarati
voice models using the extension setup docs. The ready service can translate
between English and Hindi, Gujarati, Spanish, or French, and adds an explicit
alternate recording button when the multilingual transcription model exists.
The standalone website still starts without these services.

For a choice question, say the displayed option, its number, or several
checkbox labels. After dictation finishes, check the selected controls and
choose **Confirm answer**. If the words match several interpretations, the
controls are cleared. You can edit the transcript or select the options.

To check the web review flow, run `node qa/voice-review.mjs` from `web/`.
It starts an isolated desktop Chrome profile and exercises recognition
events, choice controls and confirmation in all five languages. Test the
microphone separately in the Chrome profile you use for FormSaathi.
