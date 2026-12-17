# Using FormSaathi

[Back to FormSaathi](../README.md)

## Try the web walkthrough

After [starting Docker](installation-and-setup.md#2-clone-the-repository-and-start-docker), open the [local web walkthrough](http://localhost:3000/) to try the sample question. To fill a field on a Google Form, open the Chrome extension.

## Fill a field on a Google Form

Open a Google Forms respondent page in Chrome. You can practice with dummy details on the [sample Google Form](https://docs.google.com/forms/d/e/1FAIpQLSdqAfO8I80GZajvcJyJVKGdiuXp-DSv3a7o0WvKOWSNHO7lGQ/viewform) and leave it unsubmitted.

1. Open the FormSaathi side panel and choose English, Hindi, or Gujarati.
2. Select a question. Read it in the side panel or select **Listen to question**. Translated questions appear in the side panel.
3. Type your answer or choose an available option. To dictate, select **Give Answer** if prompted, allow microphone access, then select **Speak**, **Done**, and **Review**. Check the transcript and accept the reviewed answer when it is correct.
4. If needed, select **Translate to English**. Review the prepared English answer or selected option, paying particular attention to names, dates, numbers, and choices.
5. Select **Confirm and fill**, then check the field on the original form. Submit the form yourself when you are ready.

## Field support

FormSaathi fills supported text and number fields, compatible date and time fields, and selectable radio buttons, checkboxes, and dropdown options. Complete file uploads, grids, and any field the side panel cannot fill directly on the Google Form.

See [Troubleshooting and service management](troubleshooting-and-service-management.md) if a service or control is unavailable.
## Web application

Open the deployed HTTPS site or the local URL from
[web installation](web-installation.md). Paste a public respondent link,
choose a language and load the form. Select a question, then listen where
a matching voice is available. Speak or type, review the transcript, and
prepare an English value or enter it yourself. Confirm the edited answer.
Review every answer, explicitly consent, then select **Confirm and submit**.
Use **Clear session** to discard local answers. Unsupported fields and forms
can be completed through the original Google Forms link.

See [architecture](web-architecture.md), [troubleshooting](web-troubleshooting.md)
and [verification](web-test.md).
