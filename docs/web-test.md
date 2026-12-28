# Web verification

Run `npm test` from `web`. Then start the app and open it in desktop Chrome.

1. Load the prefilled public URL. Confirm the fetched scholarship title,
   required fields, dates, and option lists against the original.
2. Switch between Hindi and an offered international language such as Spanish.
   Confirm Gujarati and other Indian regional languages are absent from the
   web selector. Prepare a question, test Listen and Speak where supported,
   and deny microphone permission once to verify typing remains available.
3. Enter fictional text, a valid date and multiple choices. Prepare a suggestion
   where supported, edit it, confirm and revisit the question. The edit should
   remain. Edit again and verify the previous confirmation is invalidated.
4. Review with a required field blank. The submit button must stay disabled.
   Complete fields and inspect the answers. Do not submit the sample form.
5. To exercise real delivery, load a public test form that you own, with a
   date and checkbox group. Confirm the summary, tick the consent checkbox,
   and submit. Verify the response in Google Forms. Close the test form and
   try again to verify failure. Reopen it before an intentional retry.
6. Clear the session. Load again and confirm previous answers are gone.
   Try a required upload or multi-page test form and check that submission
   stays blocked and the original form link remains available.
