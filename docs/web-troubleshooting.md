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

Gujarati Listen uses a matching browser voice when one is installed.
Otherwise the web application's eSpeak NG endpoint generates WAV audio from
the localized question. If a translation is missing, the original question
stays visible. Arbitrary Gujarati translation depends on browser support.
