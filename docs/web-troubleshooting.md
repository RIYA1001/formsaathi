# Web troubleshooting

- If the link is rejected, use the public respondent link ending in
  `/viewform` with a `/forms/d/e/` path. Private forms and edit URLs do not work.
- If loading fails, open the original form and check that it accepts
  responses without sign-in. Retry loading from FormSaathi.
- If Speak fails, use Chrome on HTTPS or localhost, check microphone
  permissions, or type. If Listen has no matching voice, read the text instead.
- If translation is unavailable, keep the original answer and enter the
  English value or preferred Latin spelling yourself.
- If submission is blocked by a field or section, use the original Google Form.
  An unconfirmed delivery may already have reached Google. Check before retrying.
# Sign-in and language availability

For a form that requires sign-in, choose **Open original Google Form** in the
handoff panel. Sign in there with an account the owner has authorized. Use
the Chrome extension on the open form if installed, and submit from Google.
When Google shows the questions, click **Open FormSaathi** above the form.
If it is missing after an extension update, reload FormSaathi at
`chrome://extensions`, then refresh the form. You can also open the side
panel from FormSaathi’s toolbar icon while the Google form is the active tab.

Listen uses a matching browser voice for the chosen language and prefers
natural or neural voices when available. English stays available for typing.
Hindi and international candidates appear only when a matching voice,
dictation path, and translation in both directions are reported available.
Browser language packs can require a first-use download. Microphone permission
is still required to dictate. Gujarati playback is an extension feature,
not a web language option.

For local development, set FORMSAATHI_LANGUAGE_API on the web **server** to the
base URL of a running FormSaathi FastAPI service. Compose already supplies its
internal API URL. Install the existing translation, transcription, and Gujarati
voice models using the extension setup docs. The ready service can translate
between English and the web's allowed languages, and adds an explicit
alternate recording button when the multilingual transcription model exists.
The standalone website still starts without these services.

For a choice question, say the displayed option, its number, or several
checkbox labels. After dictation finishes, check the selected controls and
choose **Confirm answer**. If the words match several interpretations, the
controls are cleared. You can edit the transcript or select the options.

To check the web review flow, run `npm run build`, then `node qa/voice-review.mjs` from `web/`.
It starts an isolated desktop Chrome profile and exercises recognition
events, choice controls and confirmation in the configured answer languages. Test the
microphone separately in the Chrome profile you use for FormSaathi.

International candidates beyond Spanish and French use English interface
labels. Availability of browser dictation and translation varies by browser
and language pair.
Configure the optional FormSaathi model service for another path. Review the
generated value before confirming, or edit it manually if a service is
unavailable.

## Vercel function errors

A FUNCTION_INVOCATION_FAILED response means the platform could not run the API
function. Check the deployment function logs for its underlying error. Deploy
from the web root using the current api/*.ts Node entry points and shared .ts
modules. Redeploy after changing source files. The local Node adapter tests
exercise both endpoints, including JSON errors. With no configured optional
backend, GET /api/language returns HTTP 200 with configured false.
